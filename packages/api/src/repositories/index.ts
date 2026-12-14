import type { StateRepository } from "./types.ts";
import { createFileRepository } from "./file.ts";
import { createMemoryRepository } from "./memory.ts";
import { createMongoRepository } from "./mongo.ts";

export type { StateRepository, StoredState } from "./types.ts";

/** Drivers disponíveis. Para adicionar um banco, implemente StateRepository e registre aqui. */
const DRIVERS: Record<string, (env: NodeJS.ProcessEnv) => Promise<StateRepository>> = {
  file: createFileRepository,
  memory: createMemoryRepository,
  mongo: createMongoRepository,
};

/** Cria o repositório escolhido por STORAGE_DRIVER (padrão: file). */
export function createRepository(env: NodeJS.ProcessEnv = process.env): Promise<StateRepository> {
  const driver = (env.STORAGE_DRIVER ?? "file").toLowerCase();
  const factory = DRIVERS[driver];
  if (!factory)
    throw new Error(`STORAGE_DRIVER="${driver}" desconhecido. Opções: ${Object.keys(DRIVERS).join(", ")}.`);
  return factory(env);
}
