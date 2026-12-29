/**
 * "Carrinho perfeito": escolhe em quais lojas comprar para levar o maior número de cartas dentro
 * dos limites (no empate, a compra mais barata). O frete é pago uma vez por loja usada.
 *
 * Com as lojas decididas, a melhor compra é direta: cada carta na loja mais barata, da mais barata
 * para a mais cara, até acabar o dinheiro. O difícil é escolher as lojas; testar todas as
 * combinações é inviável, então parte de várias lojas iniciais e acrescenta, tira e troca lojas
 * enquanto a compra melhorar. Valores em centavos.
 */
export type CartOffer = { stockId: string; price: number | null };
export type CartStore<L extends CartOffer> = { store: string; /** Anúncio mais barato de cada carta. */ cheapest: Map<number, L> };
export type PerfectLimits = {
  /** Total em R$, com o frete. null = sem limite. */
  budget: number | null;
  maxCard: number | null;
  maxStores: number | null;
  /** Frete por loja, em R$. */
  shipping: number;
};
export type PerfectCart<L> = {
  stores: { store: string; items: { card: number; l: L }[]; cost: number }[];
  cards: number;
  /** Só as cartas, em R$. */
  cost: number;
  shipping: number;
  total: number;
};

const cents = (v: number) => Math.round(v * 100);
const NONE = 2 ** 31 - 1;
const STARTS = 8;

type Score = { cards: number; total: number };
const better = (a: Score, b: Score) => a.cards > b.cards || (a.cards === b.cards && a.total < b.total);

export function perfectCart<L extends CartOffer>(stores: CartStore<L>[], limits: PerfectLimits): PerfectCart<L> | null {
  const budget = limits.budget == null ? Infinity : cents(limits.budget);
  const maxCard = limits.maxCard == null ? Infinity : cents(limits.maxCard);
  const ship = cents(limits.shipping);
  const maxStores = limits.maxStores == null ? Infinity : Math.floor(limits.maxStores);
  if (maxStores < 1) return null;

  const cardIx = new Map<number, number>();
  const pool = stores.flatMap((s) => {
    const seen = new Set<string>(); // o mesmo anúncio não serve para duas cartas
    const ix: number[] = [];
    const price: number[] = [];
    const items: L[] = [];
    for (const [card, l] of s.cheapest) {
      if (l.price == null || cents(l.price) > maxCard || cents(l.price) + ship > budget || seen.has(l.stockId)) continue;
      seen.add(l.stockId);
      if (!cardIx.has(card)) cardIx.set(card, cardIx.size);
      ix.push(cardIx.get(card)!);
      price.push(cents(l.price));
      items.push(l);
    }
    return ix.length ? [{ store: s.store, ix, price, items }] : [];
  });
  if (!pool.length) return null;
  const n = cardIx.size;
  const buf = new Int32Array(n);

  /** Menor preço de cada carta entre as lojas dadas. */
  const lowest = (set: number[]) => {
    const low = new Int32Array(n).fill(NONE);
    for (const s of set) pool[s].ix.forEach((c, i) => (low[c] = Math.min(low[c], pool[s].price[i])));
    return low;
  };
  const tmp = new Int32Array(n);
  /** Quantas cartas cabem, e por quanto, com `low` mais a loja `extra`, pagando `count` fretes. */
  const score = (low: Int32Array, extra: number, count: number): Score => {
    let src = low;
    if (extra >= 0) {
      tmp.set(low);
      const { ix, price } = pool[extra];
      for (let i = 0; i < ix.length; i++) if (price[i] < tmp[ix[i]]) tmp[ix[i]] = price[i];
      src = tmp;
    }
    let k = 0;
    let sum = 0;
    for (let c = 0; c < n; c++)
      if (src[c] !== NONE) {
        buf[k++] = src[c];
        sum += src[c];
      }
    const fees = ship * count;
    if (sum + fees <= budget) return { cards: k, total: sum + fees };
    const sorted = buf.subarray(0, k).sort();
    let total = fees;
    let cards = 0;
    while (cards < k && total + sorted[cards] <= budget) total += sorted[cards++];
    return { cards, total };
  };

  const improve = (start: number[]) => {
    let set = start;
    let cur = score(lowest(set), -1, set.length);
    for (;;) {
      let next: number[] | null = null;
      let best = cur;
      const attempt = (base: number[], low: Int32Array, extra: number) => {
        const r = score(low, extra, base.length + (extra >= 0 ? 1 : 0));
        if (better(r, best)) {
          best = r;
          next = extra >= 0 ? [...base, extra] : base;
        }
      };
      const low = lowest(set);
      if (set.length < maxStores) for (let s = 0; s < pool.length; s++) if (!set.includes(s)) attempt(set, low, s);
      // trocar só quando acrescentar não ajuda mais: é a parte cara
      if (!next)
        for (const out of set) {
          const rest = set.filter((s) => s !== out);
          const restLow = lowest(rest);
          if (rest.length) attempt(rest, restLow, -1);
          for (let s = 0; s < pool.length; s++) if (!set.includes(s)) attempt(rest, restLow, s);
        }
      if (!next) return { set, score: cur };
      set = next;
      cur = best;
    }
  };

  const none = new Int32Array(n).fill(NONE);
  const starts = pool
    .map((_, s) => ({ s, r: score(none, s, 1) }))
    .sort((a, b) => (better(a.r, b.r) ? -1 : better(b.r, a.r) ? 1 : 0))
    .slice(0, STARTS);
  let best = improve([starts[0].s]);
  for (const { s } of starts.slice(1)) {
    const r = improve([s]);
    if (better(r.score, best.score)) best = r;
  }

  // monta a compra: cada carta na loja mais barata, da mais barata para a mais cara
  const idOf = [...cardIx.keys()];
  const pick = new Map<number, { s: number; i: number; price: number }>();
  for (const s of best.set)
    pool[s].ix.forEach((c, i) => {
      const cur = pick.get(c);
      if (!cur || pool[s].price[i] < cur.price) pick.set(c, { s, i, price: pool[s].price[i] });
    });
  const chosen = [...pick].sort((a, b) => a[1].price - b[1].price).slice(0, best.score.cards);
  const out = best.set
    .map((s) => {
      const mine = chosen.filter(([, p]) => p.s === s);
      return {
        store: pool[s].store,
        items: mine.map(([c, p]) => ({ card: idOf[c], l: pool[s].items[p.i] })).sort((a, b) => a.card - b.card),
        cost: mine.reduce((sum, [, p]) => sum + p.price, 0) / 100,
      };
    })
    .filter((s) => s.items.length)
    .sort((a, b) => b.items.length - a.items.length);
  const cost = chosen.reduce((sum, [, p]) => sum + p.price, 0);
  const fees = ship * out.length;
  return { stores: out, cards: chosen.length, cost: cost / 100, shipping: fees / 100, total: (cost + fees) / 100 };
}
