import db from "./data/fm-db.json";
import artPrintsJson from "./data/art-prints.json";
import type { ArtPrints } from "./myp/artKey";

export type Card = {
  id: number;
  name: string;
  tcgName: string | null;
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
export const artPrints = artPrintsJson as unknown as ArtPrints;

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
  return [c.name, c.tcgName, c.namePt].some((n) => n && fold(n).includes(f));
};

export const imageUrl = (id: number) => `/cards/${id}.webp`;

/** Pasta de 3x3 por lado, frente e verso: 9 cartas por página, 18 por folha, em ordem de número. */
export const BINDER_SLOTS = 9;
export type BinderSlot = { page: number; sheet: number; side: "frente" | "verso"; row: number; col: number; slot: number };
export function binderSlot(id: number): BinderSlot {
  const i = id - 1;
  const page = Math.floor(i / BINDER_SLOTS) + 1;
  const slot = i % BINDER_SLOTS;
  return {
    page,
    sheet: Math.ceil(page / 2),
    side: page % 2 ? "frente" : "verso",
    row: Math.floor(slot / 3) + 1,
    col: (slot % 3) + 1,
    slot,
  };
}
export const binderShort = (id: number) => {
  const b = binderSlot(id);
  return `Folha ${b.sheet} (${b.side}) · Pág. ${b.page} · L${b.row} C${b.col}`;
};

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
