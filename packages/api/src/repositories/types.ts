/**
 * Contrato de persistência do servidor. A API só conhece esta interface; o banco
 * concreto é escolhido por STORAGE_DRIVER (veja ./index.ts).
 *
 * Para suportar outro banco (Postgres, SQLite, Redis...), crie um arquivo nesta pasta
 * que implemente StateRepository e registre-o em DRIVERS, em ./index.ts.
 */
export type StoredState = {
  /** Estado do app (AppState do front), guardado como um documento opaco. */
  state: unknown;
  updatedAt: Date;
};

export interface StateRepository {
  /** Nome legível para logs. */
  readonly name: string;
  /** Estado salvo, ou null se ainda não há nada. */
  get(): Promise<StoredState | null>;
  /** Substitui o estado salvo. Retorna o momento da gravação. */
  put(state: unknown): Promise<Date>;
  /** Libera conexões/recursos. */
  close(): Promise<void>;
}
