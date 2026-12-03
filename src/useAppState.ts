import { useCallback, useEffect, useState } from "react";
import { localStore, type AppState, type CollectionStore, type MypScan } from "./storage";
import type { MypPrefs } from "./myp/prefs";

export function useAppState(store: CollectionStore = localStore) {
  const [state, setState] = useState<AppState>(() => store.load());

  useEffect(() => {
    store.save(state);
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
    setState((s) => ({ ...s, scans: [scan, ...s.scans.filter((x) => x.store !== scan.store)] }));
  }, []);

  const removeScan = useCallback((store: string) => {
    setState((s) => ({ ...s, scans: s.scans.filter((x) => x.store !== store) }));
  }, []);

  const setMypPrefs = useCallback((patch: Partial<MypPrefs>) => {
    setState((s) => ({ ...s, mypPrefs: { ...s.mypPrefs, ...patch } }));
  }, []);

  return { state, setState, setQty, toggleOwned, toggleWish, addScan, removeScan, setMypPrefs };
}

export type AppActions = ReturnType<typeof useAppState>;
