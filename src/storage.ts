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

/** Estado de sincronização com o backend (/api). */
export type SyncStatus = "loading" | "synced" | "saving" | "offline" | "error";

/**
 * Backend remoto: GET/PUT /api/state (server/index.ts). Retorna null quando ainda
 * não há nada salvo no banco.
 */
export const remoteStore = {
  async load(): Promise<AppState | null> {
    const res = await fetch("/api/state", { cache: "no-store" });
    if (res.status === 404) {
      const body = await res.json().catch(() => null);
      if (body?.error === "vazio") return null;
      throw new Error("API indisponível");
    }
    if (!res.ok) throw new Error(`API ${res.status}`);
    return parseState((await res.json()).state);
  },
  async save(state: AppState): Promise<void> {
    const res = await fetch("/api/state", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ state }),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
  },
};
