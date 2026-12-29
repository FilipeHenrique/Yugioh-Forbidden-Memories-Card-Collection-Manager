import type { MypListing } from "./types";

export type BudgetOption = {
  l: MypListing;
  /** Carta marcada com ★: entra antes das outras. */
  wish: boolean;
};

const cents = (v: number) => Math.round(v * 100);

/**
 * Completa a seleção até o teto (em R$) com o maior número de cartas: primeiro as ★ e depois as
 * outras, sempre da mais barata para a mais cara. O que já está selecionado (`spent`) conta no
 * teto. Devolve só os anúncios a acrescentar.
 */
export function fillBudget(options: BudgetOption[], budget: number, spent: number): MypListing[] {
  let left = cents(budget) - cents(spent);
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
