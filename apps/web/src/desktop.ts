/**
 * Ponte com a versão desktop (Electron). No navegador `desktop` é undefined e nada
 * disso aparece; no app desktop o preload expõe
 * `window.fmDesktop` com estas funções (apps/desktop/src/preload.ts).
 */
import type { MarketProgress, MarketScanResult, MarketSnapshot } from "./myp/marketScanner";

export type StorageDriver = "file" | "mongo";

/** O que o usuário edita na tela de Configurações. */
export type StorageForm = {
  driver: StorageDriver;
  /** Connection string. Vazio ao salvar = manter a que já está guardada. */
  mongoUri: string;
  mongoDb: string;
};

export type DesktopInfo = {
  driver: StorageDriver;
  mongoDb: string;
  /** Já existe uma connection string guardada (ela nunca volta inteira para a tela). */
  hasMongoUri: boolean;
  /** Connection string com a senha escondida, para mostrar. */
  mongoUriMasked: string;
  /** Onde a coleção está sendo salva agora (ex.: MongoDB (db "x")). */
  storageName: string;
  /** Erro ao conectar no banco configurado (o app segue salvando só neste computador). */
  error: string | null;
  dataFile: string;
  configDir: string;
  /** A connection string é guardada criptografada pelo sistema (Windows/macOS). */
  encrypted: boolean;
  version: string;
};

export type DesktopResult = { ok: true; name: string } | { ok: false; error: string };

export type MarketScanReply = { ok: true; result: MarketScanResult | null } | { ok: false; error: string };

export interface DesktopBridge {
  getInfo(): Promise<DesktopInfo>;
  test(form: StorageForm): Promise<DesktopResult>;
  save(form: StorageForm): Promise<DesktopResult>;
  openDataFolder(): Promise<void>;
  /** Roda o script do marketScanner numa janela escondida da MYP e devolve o resultado. */
  marketScan(script: string): Promise<MarketScanReply>;
  /** Pede para o scan parar; ele devolve o que já juntou (partial). */
  cancelMarketScan(): Promise<void>;
  /** Pausa (true) ou continua (false) o scan. */
  pauseMarketScan(paused: boolean): Promise<void>;
  /** O que já foi encontrado, a cada 30 s (para salvar no banco). Devolve a função para parar de ouvir. */
  onMarketCheckpoint(cb: (s: MarketSnapshot) => void): () => void;
  /** Progresso do scan, a cada segundo. Devolve a função para parar de ouvir. */
  onMarketProgress(cb: (p: MarketProgress) => void): () => void;
}

export const desktop: DesktopBridge | undefined = (window as unknown as { fmDesktop?: DesktopBridge }).fmDesktop;
