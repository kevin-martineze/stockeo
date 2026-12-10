// MongoDB local para desarrollo, sin instalar nada. Los datos quedan en .data/mongo.
// Uso: pnpm db   (déjalo corriendo en otra terminal)
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MongoMemoryServer } from "mongodb-memory-server";

const dbPath = fileURLToPath(new URL("../.data/mongo", import.meta.url));
mkdirSync(dbPath, { recursive: true });

const server = await MongoMemoryServer.create({
  instance: { port: 27017, dbPath, storageEngine: "wiredTiger" },
});

console.log(`MongoDB listo en ${server.getUri()} (datos en .data/mongo)`);

const stop = async () => {
  await server.stop({ doCleanup: false, force: false });
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
