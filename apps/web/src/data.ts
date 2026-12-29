import db from "./data/fm-db.json";
import artPrintsJson from "./data/art-prints.json";
import cardSetsJson from "./data/card-sets.json";
import firstPrintsJson from "./data/first-prints.json";
import { CENSORED, CENSORED_PRINTS, type Censored } from "./data/censored";
import type { ArtPrints } from "./myp/artKey";

export type Card = {
  id: number;
  name: string;
  /** Nome no TCG. null = nunca foi impressa em inglês. */
  tcgName: string | null;
  /** Nome em inglês das cartas que só saíram no Japão (OCG). */
  ocgName: string | null;
  /** Nome oficial em português (impressões PT do TCG), quando existe. */
  namePt: string | null;
  description: string;
  type: string;
  attribute: string | null;
  level: number | null;
  atk: number | null;
  def: number | null;
  gs1: string | null;
  gs2: string | null;
  password: string | null;
  starchips: number | null;
};

export type Duelist = { id: number; name: string };
export type Drop = { duelist: number; pool: string; card: number; prob: number };

export const cards = db.cards as Card[];
export const duelists = db.duelists as Duelist[];
export const drops = db.drops as Drop[];

/** Impressões com/sem a arte do FM, para cartas com várias artes (scripts/fetch-art-prints.ts). */
export const artPrints = withCensored(artPrintsJson as unknown as ArtPrints);

/** Junta as impressões censuradas (data/censored.ts) às que têm arte alternativa. */
function withCensored(art: ArtPrints): ArtPrints {
  const cards = { ...art.cards };
  for (const [id, c] of Object.entries(CENSORED_PRINTS)) {
    const cur = cards[id];
    // o que está em censored.ts foi conferido na imagem: vale sobre o que o hash decidiu
    const prints = Object.fromEntries(
      Object.entries(cur?.prints ?? {}).filter(([k]) => !(k.slice(0, k.lastIndexOf("|")) in c.base)),
    );
    cards[id] = { ...cur, tcgName: cur?.tcgName ?? "", fmArt: cur?.fmArt ?? 0, prints, base: { ...cur?.base, ...c.base }, fallback: c.fallback };
  }
  return { ...art, cards };
}

export type { Censored };
/** Cartas cuja arte foi alterada no TCG. */
export const censoredOf = (id: number): Censored | undefined => CENSORED[id];
/** O FM tem a arte original, então alguma impressão do TCG (ou todas) difere da do jogo. */
export const artDiffers = (id: number) => CENSORED[id]?.fm === "original";
export const artUrl = (id: number, which: "original" | "edited") => `/art/${id}-${which}.webp`;

export type FirstPrint = {
  code: string;
  rarity: string;
  also?: string[];
  set: { name: string; date: string; kind: "booster" | "deck" | "box" | "game" | "promo"; imageUrl: string | null };
};
/** Primeira impressão da carta no TCG (scripts/fetch-tcg-history.ts). */
export function firstPrint(id: number): FirstPrint | null {
  const c = (firstPrintsJson.cards as Record<string, { set: string; code: string; rarity: string; also?: string[] }>)[id];
  if (!c) return null;
  const s = (firstPrintsJson.sets as Record<string, { name: string; date: string; kind: string; image: string | null }>)[c.set];
  return {
    ...c,
    set: { name: s.name.replace(/ \(TCG\)$/, ""), date: s.date, kind: s.kind as FirstPrint["set"]["kind"], imageUrl: s.image ? `/sets/${c.set}.webp` : null },
  };
}

/** Coleções em que alguma carta saiu pela primeira vez, da que tem mais cartas para a que tem menos. */
export const FIRST_SETS = (() => {
  const sets = Object.entries(firstPrintsJson.sets as Record<string, { name: string; date: string; image: string | null }>).map(([id, s]) => ({
    id,
    name: s.name.replace(/ \(TCG\)$/, ""),
    date: s.date,
    imageUrl: s.image ? `/sets/${id}.webp` : null,
    cards: new Set<number>(),
  }));
  for (const [card, p] of Object.entries(firstPrintsJson.cards as Record<string, { set: string; also?: string[] }>))
    for (const s of sets) if (s.id === p.set || p.also?.includes(s.name)) s.cards.add(Number(card));
  return sets.filter((s) => s.cards.size).sort((a, b) => b.cards.size - a.cards.size || a.date.localeCompare(b.date));
})();
const FIRST_SET_CARDS = new Map(FIRST_SETS.map((s) => [s.id, s.cards]));
export const inFirstSet = (id: number, set: string) => !!FIRST_SET_CARDS.get(set)?.has(id);

/** Sets do TCG: código → nome ("LOB" → "Legend of Blue Eyes White Dragon") (scripts/fetch-card-sets.ts). */
export const SETS = cardSetsJson.sets as Record<string, string>;
const CARD_SETS = cardSetsJson.cards as Record<string, string[]>;
/** Em que número a carta sai em cada um destes sets: ["LOB-005", "MRD-012"]. */
export const printsIn = (id: number, sets: string[]): string[] =>
  sets.length ? (CARD_SETS[id] ?? []).filter((code) => sets.includes(code.slice(0, code.lastIndexOf("-")))) : [];
/** Sets mais comuns primeiro (os que têm mais cartas do FM), para a lista de sugestões. */
export const SET_CODES = Object.keys(SETS).sort(
  (a, b) => countIn(b) - countIn(a) || a.localeCompare(b),
);
function countIn(set: string) {
  let n = 0;
  for (const codes of Object.values(CARD_SETS)) if (codes.some((c) => c.startsWith(`${set}-`))) n++;
  return n;
}

export const cardById = new Map(cards.map((c) => [c.id, c]));
export const duelistById = new Map(duelists.map((d) => [d.id, d]));

/** Drops de cada carta, por id da carta. */
export const dropsByCard = new Map<number, Drop[]>();
for (const d of drops) {
  const list = dropsByCard.get(d.card) ?? [];
  list.push(d);
  dropsByCard.set(d.card, list);
}

export const NON_MONSTER = new Set(["Magic", "Trap", "Equip", "Ritual"]);
export const isMonster = (c: Card) => !NON_MONSTER.has(c.type);

export const KINDS = ["Monstro", "Magic", "Equip", "Ritual", "Trap"] as const;
export type Kind = (typeof KINDS)[number];
export const kindOf = (c: Card): Kind => (isMonster(c) ? "Monstro" : (c.type as Kind));

export const MONSTER_TYPES = [...new Set(cards.filter(isMonster).map((c) => c.type))].sort();
export const ATTRIBUTES = [...new Set(cards.map((c) => c.attribute).filter(Boolean) as string[])].sort();
export const GUARDIAN_STARS = [
  ...new Set(cards.flatMap((c) => [c.gs1, c.gs2]).filter(Boolean) as string[]),
].sort();

export const POOL_LABEL: Record<string, string> = {
  SAPow: "S/A POW",
  SATec: "S/A TEC",
  BCD: "B/C/D",
  Deck: "Deck",
};

/** Rótulos em português (termos oficiais do TCG em PT-BR). Os valores internos continuam em inglês. */
const PT_LABELS: Record<string, string> = {
  // categorias
  Monstro: "Monstro", Magic: "Magia", Equip: "Equipamento", Ritual: "Ritual", Trap: "Armadilha",
  // tipos de monstro
  Aqua: "Aqua", Beast: "Besta", "Beast-Warrior": "Besta-Guerreira", Dinosaur: "Dinossauro", Dragon: "Dragão",
  Fairy: "Fada", Fiend: "Demônio", Fish: "Peixe", Insect: "Inseto", Machine: "Máquina", Plant: "Planta",
  Pyro: "Piro", Reptile: "Réptil", Rock: "Rocha", "Sea Serpent": "Serpente Marinha", Spellcaster: "Mago",
  Thunder: "Trovão", Warrior: "Guerreiro", "Winged Beast": "Besta Alada", Zombie: "Zumbi",
  // atributos
  Dark: "Trevas", Earth: "Terra", Fire: "Fogo", Light: "Luz", Water: "Água", Wind: "Vento",
  // guardian stars
  Sun: "Sol", Moon: "Lua", Mercury: "Mercúrio", Venus: "Vênus", Mars: "Marte", Jupiter: "Júpiter",
  Saturn: "Saturno", Uranus: "Urano", Neptune: "Netuno", Pluto: "Plutão",
};
export const pt = (v: string | null | undefined) => (v ? (PT_LABELS[v] ?? v) : "");
/** Ordena valores pelo rótulo em português. */
export const byPt = (a: string, b: string) => pt(a).localeCompare(pt(b), "pt-BR");

/** Texto para busca: minúsculo e sem acento ("Dragão" casa com "dragao"). */
export const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** A carta casa com a busca pelo nome do FM, do TCG ou em português. */
export const matchesName = (c: Card, q: string) => {
  const f = fold(q);
  return [c.name, c.tcgName, c.ocgName, c.namePt].some((n) => n && fold(n).includes(f));
};

export const imageUrl = (id: number) => `/cards/${id}.webp`;

/** Formato da página da pasta (bolsos por lado). Frente e verso; cartas em ordem de número. */
export type BinderLayout = { rows: number; cols: number };
export const DEFAULT_BINDER: BinderLayout = { rows: 3, cols: 3 };
export const BINDER_PRESETS: BinderLayout[] = [
  { rows: 2, cols: 2 },
  { rows: 3, cols: 3 },
  { rows: 4, cols: 3 },
  { rows: 4, cols: 4 },
];
export const binderLabel = (l: BinderLayout) => `${l.rows * l.cols} por página (${l.cols}×${l.rows})`;
export const sameLayout = (a: BinderLayout, b: BinderLayout) => a.rows === b.rows && a.cols === b.cols;

export type BinderSlot = { page: number; sheet: number; side: "frente" | "verso"; row: number; col: number; slot: number };
export function binderSlot(id: number, layout: BinderLayout = DEFAULT_BINDER): BinderSlot {
  const per = layout.rows * layout.cols;
  const i = id - 1;
  const page = Math.floor(i / per) + 1;
  const slot = i % per;
  return {
    page,
    sheet: Math.ceil(page / 2),
    side: page % 2 ? "frente" : "verso",
    row: Math.floor(slot / layout.cols) + 1,
    col: (slot % layout.cols) + 1,
    slot,
  };
}
export const binderShort = (id: number, layout: BinderLayout = DEFAULT_BINDER) => {
  const b = binderSlot(id, layout);
  return `Folha ${b.sheet} (${b.side}) · Pág. ${b.page} · L${b.row} C${b.col}`;
};
/** Páginas como num fichário aberto: a 1ª sozinha à direita, depois pares verso | frente. */
export function binderSpreads(layout: BinderLayout, total = cards.length): (number | null)[][] {
  const pages = Math.ceil(total / (layout.rows * layout.cols));
  const spreads: (number | null)[][] = [[null, 1]];
  for (let p = 2; p <= pages; p += 2) spreads.push([p, p + 1 <= pages ? p + 1 : null]);
  return spreads;
}

/**
 * Normaliza nome de carta para comparação entre FM, TCG e MYP. Mantém o que vem entre
 * parênteses de propósito: a MYP marca artes alternativas assim ("Dark Magician (9th
 * artwork)", "Dark Magician Girl (2020)") e só queremos a arte original, que é a do FM.
 */
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\bb\.\s*/g, "black ")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * A carta existe no TCG com outro nome (ex.: Cursebreaker → De-Spell, Oscillo Hero #2 → Wattkid). As
 * buscas na MYP usam sempre o nome do TCG, por isso vale avisar quando ele é outro.
 */
export const tcgRenamed = (c: Card) => !!c.tcgName && normName(c.tcgName) !== normName(c.name);
/** Nome em inglês para achar a carta em lojas: o do TCG, ou o do Japão se ela não saiu aqui. */
export const shopName = (c: Card) => c.tcgName ?? c.ocgName ?? c.name;
