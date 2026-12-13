import type { StateRepository } from "./types.ts";

/**
 * MongoDB (ex.: Atlas). Env: MONGODB_URI (obrigatória), MONGODB_DB (padrão fm-collection).
 *
 * O driver é importado sob demanda e é uma dependência opcional: quem não usa Mongo
 * não precisa dele.
 */
export async function createMongoRepository(env: NodeJS.ProcessEnv): Promise<StateRepository> {
  const { MONGODB_URI, MONGODB_DB = "fm-collection" } = env;
  if (!MONGODB_URI) throw new Error("STORAGE_DRIVER=mongo exige MONGODB_URI (veja .env.example).");

  let mongodb: typeof import("mongodb");
  try {
    mongodb = await import("mongodb");
  } catch {
    throw new Error("Driver do Mongo não instalado. Rode: npm install mongodb");
  }

  const timeout = Number(env.MONGODB_TIMEOUT_MS) || undefined; // padrão do driver: 30 s
  const client = new mongodb.MongoClient(MONGODB_URI, { appName: "fm-collection", serverSelectionTimeoutMS: timeout });
  try {
    await client.connect();
    await client.db(MONGODB_DB).command({ ping: 1 });
  } catch (e) {
    await client.close().catch(() => {});
    throw e;
  }
  const col = client.db(MONGODB_DB).collection<{ _id: string; state: unknown; updatedAt: Date }>("state");
  const DOC_ID = "default";

  return {
    name: `MongoDB (db "${MONGODB_DB}")`,
    async get() {
      const doc = await col.findOne({ _id: DOC_ID });
      return doc ? { state: doc.state, updatedAt: doc.updatedAt } : null;
    },
    async put(state) {
      const updatedAt = new Date();
      await col.replaceOne({ _id: DOC_ID }, { state, updatedAt }, { upsert: true });
      return updatedAt;
    },
    close: () => client.close(),
  };
}
