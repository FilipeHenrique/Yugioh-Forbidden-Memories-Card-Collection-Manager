import type { MypListing } from "./types";

export type BudgetOption = {
  l: MypListing;
  /** Carta marcada com ★: entra antes das outras. */
  wish: boolean;
};

const cents = (v: number) => Math.round(v * 100);

/** Quanto este preço fica acima do menor da MYP, em R$ (0 = igual ou mais barato; null = sem comparação). */
export function overLowest(price: number | null, lowest: number | null): number | null {
  if (price == null || lowest == null) return null;
  return Math.max(0, (cents(price) - cents(lowest)) / 100);
}

export type CardLimits = { maxCard: number | null; /** R$ acima do menor da MYP. */ maxOver: number | null };
export type SkipReason = "card" | "over" | "unknown";

/**
 * Primeiro anúncio da carta (já do melhor para o pior) que respeita os limites, ou o motivo de
 * nenhum servir. Com limite sobre o menor da MYP, carta sem preço na MYP fica de fora: não dá para comparar.
 */
export function pickWithin(items: MypListing[], limits: CardLimits, lowest: number | null): MypListing | SkipReason {
  const { maxCard, maxOver } = limits;
  const affordable = items.filter((l) => l.price != null && (maxCard == null || cents(l.price) <= cents(maxCard)));
  if (!affordable.length) return "card";
  if (maxOver == null) return affordable[0];
  if (lowest == null) return "unknown";
  return affordable.find((l) => cents(l.price!) - cents(lowest) <= cents(maxOver)) ?? "over";
}

/**
 * Completa a seleção até o teto (em R$) com o maior número de cartas: primeiro as ★ e depois as
 * outras, sempre da mais barata para a mais cara. O que já está selecionado (`spent`) conta no
 * teto (null = sem teto). Devolve só os anúncios a acrescentar.
 */
export function fillBudget(options: BudgetOption[], budget: number | null, spent: number): MypListing[] {
  let left = budget == null ? Infinity : cents(budget) - cents(spent);
  const added = new Map<string, MypListing>();
  const sorted = options
    .filter((o) => o.l.price != null)
    .sort((a, b) => Number(b.wish) - Number(a.wish) || a.l.price! - b.l.price!);
  for (const { l } of sorted) {
    const price = cents(l.price!);
    if (added.has(l.stockId) || price > left) continue;
    added.set(l.stockId, l);
    left -= price;
  }
  return [...added.values()];
}
