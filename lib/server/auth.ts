import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { admin, username } from "better-auth/plugins";
import { MongoClient } from "mongodb";

const globalForAuth = globalThis as unknown as { _authMongo?: MongoClient };

// MongoClient conecta de forma perezosa en la primera operación.
const client = (globalForAuth._authMongo ??= new MongoClient(
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/vitrina",
));

export const auth = betterAuth({
  appName: "Stockeo",
  // Sin `client`: el adaptador no usa transacciones (Mongo local es standalone).
  database: mongodbAdapter(client.db()),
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
