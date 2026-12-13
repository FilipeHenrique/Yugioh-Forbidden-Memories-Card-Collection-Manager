import { useCallback, useEffect, useRef, useState } from "react";
import { localStore, remoteStore, type AppState, type CollectionStore, type MarketScan, type MypScan, type PendingScan, type SyncStatus } from "./storage";
import { marketListings } from "./myp/marketScanner";
import type { MypPrefs } from "./myp/prefs";

/** Buscas anteriores guardadas, no máximo. */
export const MAX_HISTORY = 5;
/** Tamanho máximo do histórico (o estado inteiro precisa caber num documento do Mongo). */
const HISTORY_BYTES = 8 * 1024 * 1024;

export function useAppState(store: CollectionStore = localStore) {
  const [state, setState] = useState<AppState>(() => store.load());

  const [sync, setSync] = useState<SyncStatus>("loading");
  // Só envia ao banco depois de ler o que já está lá (para não sobrescrever com o cache local).
  const remoteReady = useRef(false);

  useEffect(() => {
    let alive = true;
    remoteStore
      .load()
      .then(async (remote) => {
        if (!alive) return;
        if (remote) setState(remote);
        else await remoteStore.save(store.load()); // banco vazio: sobe o que está no navegador
        remoteReady.current = true;
        setSync("synced");
      })
      .catch(() => alive && setSync("offline"));
    return () => {
      alive = false;
    };
  }, [store]);

  // Estado ainda não enviado ao banco (a gravação espera 800 ms sem mudanças).
  const unsaved = useRef<AppState | null>(null);

  useEffect(() => {
    store.save(state); // cache local, sempre
    if (!remoteReady.current) return;
    setSync("saving");
    unsaved.current = state;
    const t = setTimeout(() => {
      unsaved.current = null;
      remoteStore
        .save(state)
        .then(() => setSync("synced"))
        .catch(() => setSync("error"));
    }, 800);
    return () => clearTimeout(t);
  }, [state, store]);

  // A versão desktop chama isto antes de fechar a janela, para não perder a última mudança.
  useEffect(() => {
    const w = window as unknown as { __fmFlush?: () => Promise<void> };
    w.__fmFlush = async () => {
      const pending = unsaved.current;
      if (!pending) return;
      unsaved.current = null;
      await remoteStore.save(pending).catch(() => {});
    };
    return () => {
      delete w.__fmFlush;
    };
  }, []);

  // Carta adicionada à coleção sai da seleção das lojas (o anúncio não atende mais nada que falta).
  useEffect(() => {
    setState((s) => {
      let changed = false;
      const cartPicks = { ...s.cartPicks };
      // anúncios conhecidos (scans de loja + Melhores lojas), pelo id do estoque
      const byStock = new Map<string, { fmIds: number[] }>();
      for (const sc of s.scans) for (const l of sc.listings) byStock.set(l.stockId, l);
      for (const l of marketListings(s.market?.prints ?? [])) if (!byStock.has(l.stockId)) byStock.set(l.stockId, l);
      for (const [store, ids] of Object.entries(cartPicks)) {
        if (!ids?.length) continue;
        const keep = ids.filter((id) => {
          const l = byStock.get(id);
          return !l || l.fmIds.some((f) => !s.collection[f]);
        });
        if (keep.length !== ids.length) {
          cartPicks[store] = keep;
          changed = true;
        }
      }
      return changed ? { ...s, cartPicks } : s;
    });
  }, [state.collection, state.scans, state.market]);

  /**
   * Busca de novo o que está no banco (ex.: cartas adicionadas na outra versão, web ou desktop).
   * Antes envia a última mudança daqui que ainda estava esperando. Falha se o banco estiver fora.
   */
  const refresh = useCallback(async () => {
    const pending = unsaved.current;
    if (pending) {
      unsaved.current = null;
      await remoteStore.save(pending);
    }
    const remote = await remoteStore.load();
    if (remote) setState(remote);
    remoteReady.current = true;
    setSync("synced");
  }, []);

  const setQty = useCallback((id: number, qty: number) => {
    setState((s) => {
      const collection = { ...s.collection };
      if (qty > 0) collection[id] = qty;
      else delete collection[id];
      return { ...s, collection };
    });
  }, []);

  const toggleOwned = useCallback((id: number) => {
    setState((s) => {
      const collection = { ...s.collection };
      if (collection[id]) delete collection[id];
      else collection[id] = 1;
      return { ...s, collection };
    });
  }, []);

  const toggleWish = useCallback((id: number) => {
    setState((s) => ({
      ...s,
      wishlist: s.wishlist.includes(id) ? s.wishlist.filter((x) => x !== id) : [...s.wishlist, id],
    }));
  }, []);

  const addScan = useCallback((scan: MypScan) => {
    setState((s) => ({
      ...s,
      scans: [scan, ...s.scans.filter((x) => x.store.toLowerCase() !== scan.store.toLowerCase())],
      pendingScans: s.pendingScans.filter((p) => p.store.toLowerCase() !== scan.store.toLowerCase()),
    }));
  }, []);

  const startPending = useCallback((p: PendingScan) => {
    setState((s) => ({
      ...s,
      pendingScans: [p, ...s.pendingScans.filter((x) => x.store.toLowerCase() !== p.store.toLowerCase())],
    }));
  }, []);

  const cancelPending = useCallback((store: string) => {
    setState((s) => ({ ...s, pendingScans: s.pendingScans.filter((x) => x.store !== store) }));
  }, []);

  const removeScan = useCallback((store: string) => {
    setState((s) => {
      const cartPicks = { ...s.cartPicks };
      delete cartPicks[store];
      return { ...s, scans: s.scans.filter((x) => x.store !== store), cartPicks };
    });
  }, []);

  const setMypPrefs = useCallback((patch: Partial<MypPrefs>) => {
    setState((s) => ({ ...s, mypPrefs: { ...s.mypPrefs, ...patch } }));
  }, []);

  const setBinder = useCallback((binder: AppState["binder"]) => {
    setState((s) => ({ ...s, binder }));
  }, []);

  const setMarket = useCallback((market: MarketScan | null) => {
    setState((s) => ({ ...s, market }));
  }, []);

  /**
   * Guarda a busca atual no histórico (antes de uma busca nova) e deixa a atual vazia.
   * Mantém no máximo MAX_HISTORY e cabe no limite do banco (documento do Mongo até 16 MB).
   */
  const archiveMarket = useCallback(() => {
    setState((s) => {
      if (!s.market?.prints.length) return { ...s, market: null };
      const history = [s.market, ...s.marketHistory].slice(0, MAX_HISTORY);
      while (history.length > 1 && JSON.stringify(history).length > HISTORY_BYTES) history.pop();
      return { ...s, market: null, marketHistory: history };
    });
  }, []);

  /** Volta para uma busca anterior; a atual vai para o histórico no lugar dela. */
  const restoreMarket = useCallback((index: number) => {
    setState((s) => {
      const chosen = s.marketHistory[index];
      if (!chosen) return s;
      const rest = s.marketHistory.filter((_, i) => i !== index);
      return { ...s, market: chosen, marketHistory: s.market?.prints.length ? [s.market, ...rest] : rest };
    });
  }, []);

  /** Apaga buscas do histórico (índices em marketHistory). */
  const removeHistory = useCallback((indices: number[]) => {
    const drop = new Set(indices);
    setState((s) => ({ ...s, marketHistory: s.marketHistory.filter((_, i) => !drop.has(i)) }));
  }, []);

  const setCartPicks = useCallback((store: string, ids: string[]) => {
    setState((s) => ({ ...s, cartPicks: { ...s.cartPicks, [store]: ids } }));
  }, []);

  return { state, sync, refresh, setBinder, setCartPicks, setMarket, archiveMarket, restoreMarket, removeHistory, startPending, cancelPending, setState, setQty, toggleOwned, toggleWish, addScan, removeScan, setMypPrefs };
}

export type AppActions = ReturnType<typeof useAppState>;
