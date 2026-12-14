/**
 * Em quais sets do TCG sai cada carta do FM (ex.: Blue-Eyes White Dragon → LOB-001, SDK-001...).
 * Grava src/data/card-sets.json, usado na tela Comprar para marcar as cartas que podem ter
 * vindo das boxes que você abriu ("Boxes que abri").
 *
 * Fonte: card_sets do YGOPRODeck (o mesmo cardinfo.php que o fetch-fm-db já usa). O código
 * vira "SET-NNN" sem a região (LOB-EN001 e LOB-E001 → LOB-001), porque a numeração não muda
 * entre as regiões e as cartas de uma box seguem essa ordem.
 *
 * Uso: node scripts/fetch-card-sets.ts (requer src/data/fm-db.json)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/** Mesma normalização do fetch-fm-db ("Meteor B. Dragon" ~ "meteorblackdragon"). */
const normName = (s: string) =>
  s
    .toLowerCase()
    .replace(/\bb\.\s*/g, "black ")
    .replace(/[^a-z0-9]/g, "");

const ROOT = path.resolve(import.meta.dirname, "..");
const DB = path.join(ROOT, "src/data/fm-db.json");
const OUT = path.join(ROOT, "src/data/card-sets.json");

type ApiCard = {
  id: number;
  name: string;
  card_images?: { id: number }[];
  card_sets?: { set_name: string; set_code: string }[];
};

/** "LOB-EN001" / "LOB-E001" / "LOB-001" → { set: "LOB", num: "001" }. */
function parseCode(code: string) {
  const m = code.trim().match(/^([A-Z0-9]+)-[A-Z]*(\d+[A-Z]?)$/i);
  return m ? { set: m[1].toUpperCase(), num: m[2].toUpperCase() } : null;
}

async function main() {
  const db = JSON.parse(await readFile(DB, "utf8")) as { cards: { id: number; tcgName: string | null; password: string | null }[] };

  console.log("Baixando sets do YGOPRODeck...");
  const res = await fetch("https://db.ygoprodeck.com/api/v7/cardinfo.php");
  if (!res.ok) throw new Error(`YGOPRODeck ${res.status}`);
  const api = ((await res.json()) as { data: ApiCard[] }).data;
  const byPassword = new Map<string, ApiCard>();
  const byName = new Map<string, ApiCard>();
  for (const c of api) {
    byPassword.set(String(c.id).padStart(8, "0"), c);
    for (const img of c.card_images ?? []) byPassword.set(String(img.id).padStart(8, "0"), c);
    byName.set(normName(c.name), c);
  }

  const sets: Record<string, string> = {};
  const cards: Record<string, string[]> = {};
  for (const fm of db.cards) {
    const pw = fm.password ? String(fm.password).padStart(8, "0") : "";
    const c = (pw && byPassword.get(pw)) || (fm.tcgName ? byName.get(normName(fm.tcgName)) : undefined);
    if (!c?.card_sets?.length) continue;
    const codes = new Map<string, string>(); // um número por set (o primeiro)
    for (const s of c.card_sets) {
      const p = parseCode(s.set_code);
      if (!p) continue;
      sets[p.set] ??= s.set_name;
      if (!codes.has(p.set)) codes.set(p.set, `${p.set}-${p.num}`);
    }
    if (codes.size) cards[fm.id] = [...codes.values()].sort();
  }

  await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), sets, cards }));
  const count = (set: string) => Object.values(cards).filter((cs) => cs.some((x) => x.startsWith(`${set}-`))).length;
  console.log(`${Object.keys(cards).length} cartas do FM em ${Object.keys(sets).length} sets · LOB: ${count("LOB")} · MRD: ${count("MRD")}`);
  console.log(`Gravado ${path.relative(ROOT, OUT)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
