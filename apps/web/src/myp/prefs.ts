import type { MypListing } from "./types";

export const CONDITIONS = [
  { code: "M", label: "M", title: "Nova" },
  { code: "NM", label: "NM", title: "Quase nova" },
  { code: "SP", label: "SP", title: "Pouco jogada" },
  { code: "MP", label: "MP", title: "Muito jogada" },
  { code: "HP", label: "HP", title: "Jogada demais" },
  { code: "DM", label: "DM", title: "Danificada" },
] as const;

/** Idiomas das cartas. `mypId` é o número do filtro de idioma da busca da MYP. */
export const LANGUAGES = [
  { code: "pt", label: "PT", title: "Português", mypId: 1 },
  { code: "en", label: "EN", title: "Inglês", mypId: 2 },
  { code: "es", label: "ES", title: "Espanhol", mypId: 3 },
  { code: "fr", label: "FR", title: "Francês", mypId: 4 },
  { code: "de", label: "DE", title: "Alemão", mypId: 5 },
  { code: "it", label: "IT", title: "Italiano", mypId: 6 },
  { code: "jp", label: "JP", title: "Japonês", mypId: 7 },
  { code: "kr", label: "KR", title: "Coreano", mypId: 8 },
] as const;

export const languageByName = (name: string) => LANGUAGES.find((l) => l.title === name);

/** Nomes e números da MYP para os idiomas aceitos ("Português-Inglês" vale para os dois). Vazio = qualquer um. */
export function acceptedLanguages(codes: string[]): { names: string[]; ids: number[] } {
  const on = LANGUAGES.filter((l) => codes.includes(l.code));
  const both = codes.includes("pt") || codes.includes("en");
  return {
    names: [...on.map((l) => l.title as string), ...(both ? ["Português-Inglês"] : [])],
    ids: [...on.map((l) => l.mypId as number), ...(both ? [11] : [])],
  };
}

export const matchesLanguage = (language: string, codes: string[]) =>
  !codes.length || !language || acceptedLanguages(codes).names.includes(language);

export type MypPrefs = {
  /** Idiomas aceitos (pt, en...). Vazio = qualquer um. */
  languages: string[];
  /** Códigos de estado aceitos (NM, SP, ...). Vazio = qualquer um. */
  conditions: string[];
  /** Critério para escolher o melhor anúncio de cada carta. */
  prefer: "price" | "rarity";
  /** Preço máximo por carta, em R$. null = sem limite. */
  maxPrice: number | null;
  /** Teto do total do carrinho de uma loja, em R$ (sem frete). null = sem teto. */
  cartBudget: number | null;
  /** Ao montar o carrinho, só seleciona cartas até este preço, em R$. null = sem limite. */
  cartMaxCard: number | null;
  /** Ao montar o carrinho, quanto aceita pagar por carta acima do menor preço da MYP, em R$. null = sem limite. */
  cartMaxOver: number | null;
  /** Carrinho perfeito (várias lojas): total em R$ com frete, preço por carta e número de lojas. null = sem limite. */
  perfectBudget: number | null;
  perfectMaxCard: number | null;
  perfectMaxStores: number | null;
  /** Frete estimado por loja, em R$: entra no custo-benefício do ranking e no carrinho perfeito. null = sem frete. */
  shipping: number | null;
  /** Esconde anúncios cuja arte não deu para confirmar (cartas com várias artes). */
  hideUnverifiedArt: boolean;
  /** Sets das boxes que você abriu (LOB, MRD...): as cartas que saem nelas ganham um selo na loja. */
  openedSets: string[];
};

export const defaultPrefs = (): MypPrefs => ({
  languages: ["pt", "en"],
  conditions: ["M", "NM", "SP"],
  prefer: "price",
  maxPrice: null,
  cartBudget: null,
  cartMaxCard: null,
  cartMaxOver: null,
  perfectBudget: null,
  perfectMaxCard: null,
  perfectMaxStores: 5,
  shipping: 20,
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
  if (!matchesLanguage(l.language, p.languages)) return false;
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
