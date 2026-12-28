/**
 * Baixa a base de cartas do Yu-Gi-Oh! Forbidden Memories de https://yugioh-fm-db.pages.dev
 * e grava em src/data/fm-db.json. Com --images também baixa as imagens das cartas
 * para public/cards/<id>.webp.
 *
 * O site é um app Angular que embute toda a base num bundle JS. Este script:
 *   1. lê main-*.js para achar o chunk da rota /cards
 *   2. percorre os imports até achar o chunk com `[{CardId:1,CardName:`
 *   3. extrai os array literals (cartas, duelistas, pools de drop) e avalia num vm isolado
 *   4. cruza o Password de cada carta com a API do YGOPRODeck para obter o nome oficial do TCG
 *
 * Uso: node scripts/fetch-fm-db.ts [--images] [--lang eu|na|fr|de|it|es]
 */
import { mkdir, writeFile, access } from "node:fs/promises";
import vm from "node:vm";
import path from "node:path";

const BASE = "https://yugioh-fm-db.pages.dev/";
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_JSON = path.join(ROOT, "src/data/fm-db.json");
const OUT_IMG = path.join(ROOT, "public/cards");
const OUT_ICONS = path.join(ROOT, "public/icons");

/**
 * Cartas do FM que saíram no TCG com outro nome e outro password, e por isso não casam
 * sozinhas. Chave: CardId do FM; valor: nome oficial no TCG.
 * - 655 Cursebreaker: no TCG é De-Spell (no Japão as duas se chamam 魔法解除).
 * - 721 Dark Magic Ritual: no TCG é Black Magic Ritual (o FM não tem password para ela).
 */
const TCG_OVERRIDES: Record<number, string> = {
  655: "De-Spell",
  721: "Black Magic Ritual",
};

/**
 * Cartas do FM cujo nome existe no TCG, mas numa carta diferente: ficam como "só no FM",
 * senão as buscas na MYP trariam a carta errada.
 * - 695 Puppet Ritual: a do TCG é um suporte de "Gimmick Puppet", sem relação com a do FM.
 */
const TCG_NOT_SAME = new Set([695]);

const args = process.argv.slice(2);
const withImages = args.includes("--images");
const langIdx = args.indexOf("--lang");
const lang = langIdx >= 0 && args[langIdx + 1] ? args[langIdx + 1] : "eu";

async function get(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

/** Acha o chunk que contém a base varrendo o grafo de imports a partir de main-*.js. */
async function findDataChunk(): Promise<string> {
  const html = await get(BASE + "cards");
  const main = html.match(/src="(main-[A-Z0-9]+\.js)"/)?.[1];
  if (!main) throw new Error("main-*.js não encontrado");
  const seen = new Set<string>();
  const queue = [main];
  while (queue.length) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const src = await get(BASE + file);
    if (src.includes("[{CardId:1,CardName:")) return src;
    for (const m of src.matchAll(/\.\/(chunk-[A-Z0-9]+\.js)/g)) queue.push(m[1]);
  }
  throw new Error("chunk com a base de cartas não encontrado");
}

/** Recorta o array literal que começa em `start` (que aponta para '['), respeitando strings. */
function sliceArray(src: string, start: number): string {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      for (i++; i < src.length && src[i] !== ch; i++) if (src[i] === "\\") i++;
      continue;
    }
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") {
      depth--;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error("array literal sem fechamento");
}

function extract<T>(src: string, marker: string): T[] {
  const idx = src.indexOf(marker);
  if (idx < 0) throw new Error(`marcador não encontrado: ${marker}`);
  // Só literais: avaliado num contexto vazio e com timeout.
  return vm.runInNewContext(sliceArray(src, idx), Object.create(null), { timeout: 2000 }) as T[];
}

type RawCard = {
  CardId: number; CardName: string; Description: string;
  GuardianStar1: string; GuardianStar2: string; Level: number; Type: string;
  Attack: number; Defense: number; Attribute: string; Password: string; StarchipCost: number;
};
type RawDuelist = { DuelistId: number; Duelist: string; HandSize: number };
type RawPool = { PoolId: number; Duelist?: number; DuelistId?: number; PoolType: string; CardId: number; CardProbability: number };

/** Normaliza nome para comparação: "Meteor B. Dragon" ~ "meteorblackdragon". */
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\bb\.\s*/g, "black ")
    .replace(/[^a-z0-9]/g, "");
}

async function tcgNames(): Promise<{ byPassword: Map<string, string>; byName: Map<string, string>; printed: Set<string> }> {
  // Base completa do YGOPRODeck, indexada por password (id) e por nome normalizado.
  const res = await fetch("https://db.ygoprodeck.com/api/v7/cardinfo.php");
  if (!res.ok) throw new Error(`YGOPRODeck ${res.status}`);
  const json = (await res.json()) as { data: { id: number; name: string; card_images?: { id: number }[]; card_sets?: unknown[] }[] };
  const byPassword = new Map<string, string>();
  const byName = new Map<string, string>();
  // O YGOPRODeck também dá nome em inglês às cartas que só saíram no Japão: só as que têm
  // algum set do TCG foram mesmo impressas em inglês.
  const printed = new Set<string>();
  for (const c of json.data) {
    byPassword.set(String(c.id).padStart(8, "0"), c.name);
    for (const img of c.card_images ?? []) byPassword.set(String(img.id).padStart(8, "0"), c.name);
    byName.set(normName(c.name), c.name);
    if (c.card_sets?.length) printed.add(c.name);
  }
  return { byPassword, byName, printed };
}

/** Nomes oficiais em português (impressões PT do TCG), por password e por nome em inglês. */
async function ptNames(): Promise<{ byPassword: Map<string, string>; byEnName: Map<string, string> }> {
  const res = await fetch("https://db.ygoprodeck.com/api/v7/cardinfo.php?language=pt");
  if (!res.ok) throw new Error(`YGOPRODeck (pt) ${res.status}`);
  const json = (await res.json()) as {
    data: { id: number; name: string; name_en?: string; card_images?: { id: number }[] }[];
  };
  const byPassword = new Map<string, string>();
  const byEnName = new Map<string, string>();
  for (const c of json.data) {
    byPassword.set(String(c.id).padStart(8, "0"), c.name);
    for (const img of c.card_images ?? []) byPassword.set(String(img.id).padStart(8, "0"), c.name);
    if (c.name_en) byEnName.set(normName(c.name_en), c.name);
  }
  return { byPassword, byEnName };
}

/**
 * Ícones dos filtros: tipo vem do FM DB; atributo, do YGOPRODeck (o FM DB não tem). As guardian
 * stars usam os símbolos astronômicos no próprio app (o FM DB só tem o do Sol).
 * Ficam em public/icons/{types,attributes}/ (fora do git, como as imagens das cartas).
 */
async function downloadIcons(types: string[], attributes: string[]) {
  const jobs = [
    ...types.map((t) => [`${BASE}assets/images/types/${encodeURIComponent(t)}.png`, `types/${t}.png`]),
    ...attributes.map((a) => [`https://images.ygoprodeck.com/images/cards/icons/attributes/${a.toUpperCase()}.jpg`, `attributes/${a}.jpg`]),
  ];
  let ok = 0;
  for (const [url, rel] of jobs) {
    const file = path.join(OUT_ICONS, rel);
    await mkdir(path.dirname(file), { recursive: true });
    const res = await fetch(url, { headers: { "user-agent": "fm-collection-script/0.1 (personal collection tool)" } });
    if (res.ok && res.headers.get("content-type")?.startsWith("image")) {
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      ok++;
    } else console.warn(`ícone ${rel}: ${res.status}`);
  }
  console.log(`${ok}/${jobs.length} ícones em ${path.relative(ROOT, OUT_ICONS)}`);
}

async function main() {
  if (args.includes("--icons-only")) {
    // só os ícones, a partir da base já gerada
    const { readFile } = await import("node:fs/promises");
    const db = JSON.parse(await readFile(OUT_JSON, "utf8")) as { cards: { type: string; attribute: string | null }[] };
    const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
    await downloadIcons(uniq(db.cards.map((c) => c.type)), uniq(db.cards.map((c) => c.attribute)));
    return;
  }
  console.log("Procurando chunk de dados...");
  const src = await findDataChunk();
  const cards = extract<RawCard>(src, "[{CardId:1,CardName:");
  const duelists = extract<RawDuelist>(src, "[{DuelistId:");
  const pools = extract<RawPool>(src, "[{PoolId:");
  console.log(`${cards.length} cartas, ${duelists.length} duelistas, ${pools.length} entradas de drop`);

  console.log("Cruzando com YGOPRODeck...");
  const names = await tcgNames();
  const pt = await ptNames();

  const out = {
    source: BASE,
    fetchedAt: new Date().toISOString(),
    lang,
    cards: cards.map((c) => {
      const pw = c.Password ? String(c.Password).padStart(8, "0") : "";
      const notSame = TCG_NOT_SAME.has(c.CardId);
      const enName = notSame
        ? null
        : (TCG_OVERRIDES[c.CardId] ?? ((pw && names.byPassword.get(pw)) || names.byName.get(normName(c.CardName)) || null));
      const namePt = notSame
        ? null
        : (!TCG_OVERRIDES[c.CardId] && pw && pt.byPassword.get(pw)) || (enName && pt.byEnName.get(normName(enName))) || null;
      const inTcg = !!enName && names.printed.has(enName);
      return {
        id: c.CardId,
        name: c.CardName,
        tcgName: inTcg ? enName : null,
        ocgName: inTcg ? null : enName,
        namePt,
        description: c.Description?.replace(/\s+/g, " ").trim() ?? "",
        type: c.Type,
        attribute: c.Attribute ?? null,
        level: c.Level ?? null,
        atk: c.Attack ?? null,
        def: c.Defense ?? null,
        gs1: c.GuardianStar1 ?? null,
        gs2: c.GuardianStar2 ?? null,
        password: c.Password ?? null,
        starchips: c.StarchipCost ?? null,
      };
    }),
    duelists: duelists.map((d) => ({ id: d.DuelistId, name: d.Duelist })),
    drops: pools
      .filter((p) => p.CardProbability > 0)
      .map((p) => ({ duelist: p.DuelistId ?? p.Duelist ?? 0, pool: p.PoolType, card: p.CardId, prob: p.CardProbability })),
  };
  const ocg = out.cards.filter((c) => c.ocgName).length;
  const tcg = out.cards.filter((c) => c.tcgName).length;
  console.log(`${tcg} saíram no TCG, ${ocg} só no Japão, ${out.cards.length - tcg - ocg} só no FM`);
  console.log(`${out.cards.filter((c) => c.namePt).length} com nome em português`);

  await mkdir(path.dirname(OUT_JSON), { recursive: true });
  await writeFile(OUT_JSON, JSON.stringify(out));
  console.log(`Gravado ${path.relative(ROOT, OUT_JSON)}`);

  if (withImages) {
    const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
    await downloadIcons(
      uniq(out.cards.map((c) => c.type)),
      uniq(out.cards.map((c) => c.attribute)),
    );
    await mkdir(OUT_IMG, { recursive: true });
    let done = 0;
    const ids = out.cards.map((c) => c.id);
    const worker = async () => {
      while (ids.length) {
        const id = ids.shift()!;
        const file = path.join(OUT_IMG, `${id}.webp`);
        try { await access(file); done++; continue; } catch {}
        const nnn = String(id).padStart(3, "0");
        const res = await fetch(`${BASE}assets/images/cards/card/${lang}/${nnn}.webp`);
        if (res.ok && res.headers.get("content-type")?.includes("image")) {
          await writeFile(file, Buffer.from(await res.arrayBuffer()));
        } else console.warn(`imagem ${nnn}: ${res.status}`);
        if (++done % 100 === 0) console.log(`  ${done}/${out.cards.length} imagens`);
      }
    };
    await Promise.all(Array.from({ length: 8 }, worker));
    console.log(`Imagens em ${path.relative(ROOT, OUT_IMG)}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
