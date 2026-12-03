/**
 * Persistência da coleção. Por enquanto é localStorage; a interface `CollectionStore`
 * existe para trocar por um backend depois sem mexer nos componentes.
 */
import type { MypListing } from "./myp/types";
import { defaultPrefs, type MypPrefs } from "./myp/prefs";

/** Quantidade de cópias de cada carta, por id do FM. Ausente = 0. */
export type Collection = Record<number, number>;

export type MypScan = {
  store: string;
  scannedAt: string;
  listings: MypListing[];
};

export type AppState = {
  version: 1;
  collection: Collection;
  /** Cartas marcadas como "quero" (prioridade de compra). */
  wishlist: number[];
  scans: MypScan[];
  /** Filtros/prioridade usados no scanner e nos resultados da MYP. */
  mypPrefs: MypPrefs;
};

export interface CollectionStore {
  load(): AppState;
  save(state: AppState): void;
}

const KEY = "fm-collection:v1";

export const emptyState = (): AppState => ({
  version: 1,
  collection: {},
  wishlist: [],
  scans: [],
  mypPrefs: defaultPrefs(),
});

export function parseState(raw: unknown): AppState {
  const s = raw as Partial<AppState> | null;
  if (!s || typeof s !== "object" || typeof s.collection !== "object") throw new Error("Arquivo inválido");
  return {
    version: 1,
    collection: s.collection ?? {},
    wishlist: Array.isArray(s.wishlist) ? s.wishlist : [],
    scans: Array.isArray(s.scans) ? s.scans : [],
    mypPrefs: { ...defaultPrefs(), ...(s.mypPrefs ?? {}) },
  };
}

export const localStore: CollectionStore = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? parseState(JSON.parse(raw)) : emptyState();
    } catch {
      return emptyState();
    }
  },
  save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  },
};
