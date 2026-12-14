/**
 * Configurações do app desktop, salvas em <userData>/config.json.
 *
 * A connection string do Mongo é criptografada com o safeStorage do Electron
 * (DPAPI no Windows, Keychain no macOS) quando o sistema oferece; senão fica em
 * texto, e a tela avisa.
 */
import { app, safeStorage } from "electron";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

export type StorageDriver = "file" | "mongo";

export type DesktopConfig = {
  driver: StorageDriver;
  mongoUri: string;
  mongoDb: string;
};

type ConfigFile = {
  driver?: StorageDriver;
  mongoDb?: string;
  /** base64 de safeStorage.encryptString */
  mongoUriEncrypted?: string;
  /** só quando não há criptografia disponível */
  mongoUri?: string;
};

export const DEFAULT_DB = "fm-collection";

export const configDir = () => app.getPath("userData");
export const dataFile = () => join(configDir(), "state.json");
const configFile = () => join(configDir(), "config.json");

let encryption: boolean | null = null;
/** O sistema oferece criptografia (só depois do app pronto). */
export async function initEncryption() {
  encryption = await safeStorage.isAsyncEncryptionAvailable().catch(() => false);
}
export const canEncrypt = () => encryption === true;

/** Nome legível de onde a coleção é salva. */
export const storageLabel = (c: DesktopConfig) =>
  c.driver === "mongo" ? `MongoDB (banco "${c.mongoDb}")` : "neste computador";

export async function loadConfig(): Promise<DesktopConfig> {
  let raw: ConfigFile = {};
  try {
    raw = JSON.parse(await readFile(configFile(), "utf8"));
  } catch {
    // primeira execução: tudo padrão
  }
  let mongoUri = raw.mongoUri ?? "";
  if (raw.mongoUriEncrypted) {
    try {
      mongoUri = (await safeStorage.decryptStringAsync(Buffer.from(raw.mongoUriEncrypted, "base64"))).result;
    } catch (e) {
      console.error("[config] não consegui ler a connection string guardada", e);
    }
  }
  return {
    driver: raw.driver === "mongo" ? "mongo" : "file",
    mongoUri,
    mongoDb: raw.mongoDb || DEFAULT_DB,
  };
}

export async function saveConfig(c: DesktopConfig) {
  const out: ConfigFile = { driver: c.driver, mongoDb: c.mongoDb };
  if (c.mongoUri) {
    if (canEncrypt()) out.mongoUriEncrypted = (await safeStorage.encryptStringAsync(c.mongoUri)).toString("base64");
    else out.mongoUri = c.mongoUri;
  }
  await mkdir(configDir(), { recursive: true });
  const tmp = `${configFile()}.tmp`;
  await writeFile(tmp, JSON.stringify(out, null, 2));
  await rename(tmp, configFile());
}

/** mongodb+srv://usuario:segredo@host → mongodb+srv://usuario:•••@host */
export function maskUri(uri: string) {
  return uri.replace(/^(mongodb(?:\+srv)?:\/\/[^:/@]+:)[^@]*@/, "$1•••@");
}
