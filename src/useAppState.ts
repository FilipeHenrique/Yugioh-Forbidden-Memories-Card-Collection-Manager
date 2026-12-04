import { useCallback, useEffect, useRef, useState } from "react";
import { localStore, remoteStore, type AppState, type CollectionStore, type MypScan, type PendingScan, type SyncStatus } from "./storage";
import type { MypPrefs } from "./myp/prefs";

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

  useEffect(() => {
    store.save(state); // cache local, sempre
    if (!remoteReady.current) return;
    setSync("saving");
    const t = setTimeout(() => {
      remoteStore
        .save(state)
        .then(() => setSync("synced"))
        .catch(() => setSync("error"));
    }, 800);
    return () => clearTimeout(t);
  }, [state, store]);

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

  const setCartPicks = useCallback((store: string, ids: string[]) => {
    setState((s) => ({ ...s, cartPicks: { ...s.cartPicks, [store]: ids } }));
  }, []);

  return { state, sync, setBinder, setCartPicks, startPending, cancelPending, setState, setQty, toggleOwned, toggleWish, addScan, removeScan, setMypPrefs };
}

export type AppActions = ReturnType<typeof useAppState>;
