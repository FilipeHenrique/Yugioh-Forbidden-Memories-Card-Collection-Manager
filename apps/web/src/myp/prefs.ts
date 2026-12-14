import type { MypListing } from "./types";

export const CONDITIONS = [
  { code: "M", label: "M", title: "Nova" },
  { code: "NM", label: "NM", title: "Quase nova" },
  { code: "SP", label: "SP", title: "Pouco jogada" },
  { code: "MP", label: "MP", title: "Muito jogada" },
  { code: "HP", label: "HP", title: "Jogada demais" },
  { code: "DM", label: "DM", title: "Danificada" },
] as const;

export type MypPrefs = {
  /** Códigos de estado aceitos (NM, SP, ...). Vazio = qualquer um. */
  conditions: string[];
  /** Critério para escolher o melhor anúncio de cada carta. */
  prefer: "price" | "rarity";
  /** Preço máximo por carta, em R$. null = sem limite. */
  maxPrice: number | null;
  /** Esconde anúncios cuja arte não deu para confirmar (cartas com várias artes). */
  hideUnverifiedArt: boolean;
  /** Sets das boxes que você abriu (LOB, MRD...): as cartas que saem nelas ganham um selo na loja. */
  openedSets: string[];
};

export const defaultPrefs = (): MypPrefs => ({
  conditions: ["M", "NM", "SP"],
  prefer: "price",
  maxPrice: null,
  hideUnverifiedArt: false,
  openedSets: [],
});

/**
 * Ranking de raridade por palavra-chave (o maior que casar vence). É dado puro para
 * poder ser serializado e usado também pelo script que roda na loja.
 */
export const RARITY_RANKS: [string, number][] = [
  ["common", 1],
  ["short print", 1.5],
  ["rare", 2],
  ["parallel", 2.5],
  ["super", 3],
  ["ultra", 4],
  ["gold", 4.5],
  ["secret", 5],
  ["ultimate", 5.5],
  ["prismatic secret", 6],
  ["platinum", 6],
  ["emblazoned", 6],
  ["collector", 6.5],
  ["prismatic ultimate", 6.5],
  ["ghost", 7],
  ["grand master", 7],
  ["starlight", 8],
  ["quarter century", 8],
];

export function rarityRank(rarity: string): number {
  const r = rarity.toLowerCase();
  let best = 0;
  for (const [k, v] of RARITY_RANKS) if (r.includes(k) && v > best) best = v;
  return best;
}

export const conditionCode = (condition: string) => condition.split(/\s|-/)[0].toUpperCase();

export function matchesPrefs(l: MypListing, p: MypPrefs): boolean {
  if (p.conditions.length && !p.conditions.includes(conditionCode(l.condition))) return false;
  if (p.maxPrice != null && (l.price == null || l.price > p.maxPrice)) return false;
  return true;
}

/** Ordena do melhor para o pior anúncio segundo a preferência. */
export function compareListings(p: MypPrefs) {
  const price = (l: MypListing) => l.price ?? Number.MAX_SAFE_INTEGER;
  return (a: MypListing, b: MypListing) =>
    p.prefer === "rarity"
      ? rarityRank(b.rarity) - rarityRank(a.rarity) || price(a) - price(b)
      : price(a) - price(b) || rarityRank(b.rarity) - rarityRank(a.rarity);
}
