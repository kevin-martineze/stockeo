import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { type Db, MongoClient } from "mongodb";

const globalForAuth = globalThis as unknown as { _authMongo?: MongoClient };

/**
 * Cliente vivo de Mongo para Better Auth. MongoClient conecta de forma perezosa en la
 * primera operación, pero si esa conexión falla deja la topología cerrada para siempre
 * y cada consulta siguiente responde "Topology is closed". En Vercel pasa cuando la
 * función se congela a mitad de la conexión. Por eso, al cerrarse, se descarta y la
 * siguiente operación crea uno nuevo.
 */
function liveClient() {
  let client = globalForAuth._authMongo;
  if (!client) {
    const fresh = new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/vitrina");
    fresh.once("topologyClosed", () => {
      if (globalForAuth._authMongo === fresh) globalForAuth._authMongo = undefined;
    });
    client = globalForAuth._authMongo = fresh;
  }
  return client;
}

/** `Db` que en cada uso apunta al cliente vivo: el adaptador pide `db.collection()` por operación. */
const db = new Proxy({} as Db, {
  get(_target, prop) {
    const current = liveClient().db();
    const value = Reflect.get(current, prop, current);
    return typeof value === "function" ? value.bind(current) : value;
  },
});

/**
 * En local manda BETTER_AUTH_URL. En Vercel no hace falta: se aceptan el dominio de
 * producción y el de cada despliegue, que Vercel expone como variables del sistema.
 */
const vercelHosts = [
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_URL,
].filter((h): h is string => Boolean(h));

export const auth = betterAuth({
  appName: "Stockeo",
  baseURL:
    process.env.BETTER_AUTH_URL ||
    (vercelHosts.length
      ? { allowedHosts: vercelHosts, protocol: "https", fallback: `https://${vercelHosts[0]}` }
      : undefined),
  // Sin `client`: el adaptador no usa transacciones (Mongo local es standalone).
  database: mongodbAdapter(db),
  emailAndPassword: {
    enabled: true,
    // Nadie se registra solo: el admin crea las cuentas desde Miembros.
    disableSignUp: true,
    minPasswordLength: 6,
  },
  user: {
    additionalFields: {
      phone: { type: "string", required: false },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  plugins: [
    username({ minUsernameLength: 3, maxUsernameLength: 24 }),
    admin({ defaultRole: "user", adminRoles: ["admin"] }), // roles: "admin" | "user"
    nextCookies(), // debe ir de último
  ],
});

/** Correo interno: Better Auth exige uno, pero aquí se entra con usuario. */
export function internalEmail(user: string) {
  return `${user.toLowerCase()}@vitrina.local`;
}
