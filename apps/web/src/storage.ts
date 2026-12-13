/**
 * Persistência da coleção. Por enquanto é localStorage; a interface `CollectionStore`
 * existe para trocar por um backend depois sem mexer nos componentes.
 */
import type { MypListing } from "./myp/types";
import type { MarketPrint } from "./myp/marketScanner";
import { defaultPrefs, type MypPrefs } from "./myp/prefs";
import { DEFAULT_BINDER, type BinderLayout } from "./data";

/** Quantidade de cópias de cada carta, por id do FM. Ausente = 0. */
export type Collection = Record<number, number>;

export type MypScan = {
  store: string;
  scannedAt: string;
  listings: MypListing[];
};

/** Resultado de "Melhores lojas": ofertas de todas as lojas para as cartas que faltam. */
export type MarketScan = {
  scannedAt: string;
  prints: MarketPrint[];
  failed: string[];
  /** Interrompido antes do fim (parado, ou o app fechou no meio). */
  partial?: boolean;
  /** Cartas (nome do TCG) que a última busca ainda não tinha feito: "Continuar" busca só elas. */
  pending?: string[];
};

export type AppState = {
  version: 1;
  collection: Collection;
  /** Cartas marcadas como "quero" (prioridade de compra). */
  wishlist: number[];
  scans: MypScan[];
  /** Filtros/prioridade usados no scanner e nos resultados da MYP. */
  mypPrefs: MypPrefs;
  /** Formato da página da pasta (padrão 3x3). */
  binder: BinderLayout;
  /** Lojas com script copiado e resultado ainda não colado. */
  pendingScans: PendingScan[];
  /** Anúncios selecionados em cada loja (stockIds), para o carrinho e para descontar da lista geral. */
  cartPicks: Record<string, string[]>;
  /** Último scan de "Melhores lojas" (null = nunca rodou). */
  market: MarketScan | null;
  /** Buscas anteriores (mais recente primeiro): "Buscar de novo" guarda a atual aqui. */
  marketHistory: MarketScan[];
};

export type PendingScan = { store: string; startedAt: string; scope: "missing" | "wish" };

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
  binder: DEFAULT_BINDER,
  pendingScans: [],
  cartPicks: {},
  market: null,
  marketHistory: [],
});

const validBinder = (b: unknown): b is BinderLayout => {
  const l = b as BinderLayout | null;
  return !!l && Number.isInteger(l.rows) && Number.isInteger(l.cols) && l.rows >= 1 && l.cols >= 1 && l.rows <= 6 && l.cols <= 6;
};

const validMarket = (m: unknown): m is MarketScan => !!m && typeof m === "object" && Array.isArray((m as MarketScan).prints);

export function parseState(raw: unknown): AppState {
  const s = raw as Partial<AppState> | null;
  if (!s || typeof s !== "object" || typeof s.collection !== "object") throw new Error("Arquivo inválido");
  return {
    version: 1,
    collection: s.collection ?? {},
    wishlist: Array.isArray(s.wishlist) ? s.wishlist : [],
    scans: Array.isArray(s.scans) ? s.scans : [],
    mypPrefs: { ...defaultPrefs(), ...(s.mypPrefs ?? {}) },
    binder: validBinder(s.binder) ? s.binder : DEFAULT_BINDER,
    cartPicks: s.cartPicks && typeof s.cartPicks === "object" ? s.cartPicks : {},
    pendingScans: Array.isArray(s.pendingScans) ? s.pendingScans.filter((p) => p && typeof p.store === "string") : [],
    market: validMarket(s.market) ? s.market : null,
    marketHistory: Array.isArray(s.marketHistory) ? s.marketHistory.filter(validMarket) : [],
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
 * Backend remoto: GET/PUT /api/state (@fm/api, servido por apps/web/server.ts ou pelo desktop). Retorna null quando ainda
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
