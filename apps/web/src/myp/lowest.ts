import { artPrints, cardById, normName, shopName } from "../data";
import { artStatus } from "./artKey";
import { marketListings, type MarketPrint } from "./marketScanner";
import { CONDITIONS, conditionCode, matchesLanguage } from "./prefs";
import type { MypListing } from "./types";

export type LowOffer = MypListing & { store: string };
/** Carta → estado (NM, SP...) → oferta mais barata da MYP, do melhor para o pior estado. */
export type LowestByCard = Map<number, [string, LowOffer][]>;

const ORDER: string[] = CONDITIONS.map((c) => c.code);

/**
 * Menor preço de cada carta na MYP inteira, por estado, a partir da busca de "Melhores lojas".
 * Só conta os idiomas aceitos e a arte do FM: a oferta de outra arte não resolve a carta que falta.
 */
export function lowestByCondition(prints: MarketPrint[], hideUnverifiedArt: boolean, languages: string[]): LowestByCard {
  const best = new Map<number, Map<string, LowOffer>>();
  for (const l of marketListings(prints)) {
    if (l.price == null || !matchesLanguage(l.language, languages)) continue;
    const cond = conditionCode(l.condition);
    if (!ORDER.includes(cond)) continue;
    for (const id of l.fmIds) {
      const c = cardById.get(id);
      if (!c || normName(l.nameEn) !== normName(shopName(c))) continue;
      const art = artStatus(id, l, artPrints);
      if (art === "alt" || (art === "unknown" && hideUnverifiedArt)) continue;
      let byCond = best.get(id);
      if (!byCond) best.set(id, (byCond = new Map()));
      const cur = byCond.get(cond);
      if (!cur || l.price < cur.price!) byCond.set(cond, l);
    }
  }
  return new Map([...best].map(([id, m]) => [id, [...m].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]))]));
}

/** Menor preço da carta na MYP entre os estados aceitos (null = sem oferta na busca). */
export function lowestAccepted(low: [string, LowOffer][] | undefined, conditions: string[]): number | null {
  const ok = (low ?? []).filter(([c]) => !conditions.length || conditions.includes(c)).map(([, o]) => o.price!);
  return ok.length ? Math.min(...ok) : null;
}

/** Quanto dá para economizar trocando este anúncio pelo mais barato da MYP num estado aceito. */
export function saving(price: number | null, low: [string, LowOffer][] | undefined, conditions: string[]): number {
  const min = lowestAccepted(low, conditions);
  return price == null || min == null ? 0 : Math.max(0, Math.round((price - min) * 100) / 100);
}
