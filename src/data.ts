import db from "./data/fm-db.json";

export type Card = {
  id: number;
  name: string;
  tcgName: string | null;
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

export const imageUrl = (id: number) => `/cards/${id}.webp`;

/** Normaliza nome de carta para comparação entre FM, TCG e MYP. */
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, "") // "Dark Magician (9th artwork)"
    .replace(/\bb\.\s*/g, "black ")
    .replace(/[^a-z0-9]/g, "");
}
