/**
 * Primeira impressão de cada carta do FM no TCG, com a imagem do booster/deck em que ela saiu,
 * e as duas artes (original e alterada) das cartas censuradas.
 *
 *   src/data/first-prints.json   set, código, raridade e data da estreia (vai para o git)
 *   public/sets/<slug>.webp      imagens dos produtos (fora do git, como as das cartas)
 *   public/art/<id>-*.webp       artes de src/data/censored.ts (fora do git)
 *
 * Fontes: impressões e datas do YGOPRODeck; imagens do Yugipedia (as do YGOPRODeck têm 100 px).
 *
 * Uso: node scripts/fetch-tcg-history.ts [--images]
 * Com --images, só baixa as imagens que faltam, a partir do JSON já gerado.
 */
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { CENSORED } from "../src/data/censored.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const DB = path.join(ROOT, "src/data/fm-db.json");
const OUT = path.join(ROOT, "src/data/first-prints.json");
const SETS_DIR = path.join(ROOT, "public/sets");
const ART_DIR = path.join(ROOT, "public/art");
const UA = "fm-collection-script/0.1 (personal collection tool)";

/** Início do TCG: antes disso só há amostras promocionais. */
const TCG_START = "2002-03-08";
/** Mesmo set com dois nomes: vale o da esquerda. */
const RENAMED: Record<string, string> = { "Spell Ruler": "Magic Ruler" };
/** "Imagem do set" que não mostra o produto. */
const NOT_A_PRODUCT = /logo/i;

type Kind = "booster" | "deck" | "box" | "game" | "promo";
type FirstSet = { name: string; date: string; kind: Kind; image: string | null };
type FirstPrints = {
  generatedAt: string;
  sets: Record<string, FirstSet>;
  /** `also`: outros sets lançados no mesmo dia com a carta. */
  cards: Record<string, { set: string; code: string; rarity: string; also?: string[] }>;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const slug = (s: string) => s.toLowerCase().replace(/['!.]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const exists = (f: string) => access(f).then(() => true, () => false);

async function get(url: string, attempt = 0): Promise<Response> {
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (res.status === 429 && attempt < 4) {
    const wait = Math.max(30, Number(res.headers.get("retry-after")) || 0);
    console.warn(`limite de requisições em ${new URL(url).host}; aguardando ${wait}s...`);
    await sleep(wait * 1000);
    return get(url, attempt + 1);
  }
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

/** Consulta o Yugipedia em lotes de 50 títulos; devolve título pedido → página. */
async function wiki(titles: string[], params: Record<string, string>) {
  const out = new Map<string, any>();
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const qs = new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", titles: batch.join("|"), ...params });
    const { query } = (await (await get(`https://yugipedia.com/api.php?${qs}`)).json()) as any;
    const next = new Map<string, string>([...(query.normalized ?? []), ...(query.redirects ?? [])].map((r: any) => [r.from, r.to]));
    const pages = new Map<string, any>(query.pages.map((p: any) => [p.title, p]));
    for (const t of batch) {
      let to = t;
      for (let hop = 0; next.has(to) && hop < 4; hop++) to = next.get(to)!;
      if (pages.has(to)) out.set(t, pages.get(to));
    }
    await sleep(1000);
  }
  return out;
}

const kindOf = (file: string): Kind =>
  /VideoGame/i.test(file) ? "game" : /Booster/i.test(file) ? "booster" : /Deck/i.test(file) ? "deck" : /Box/i.test(file) ? "box" : "promo";

async function buildJson(): Promise<FirstPrints> {
  type Fm = { id: number; tcgName: string | null };
  type ApiCard = { name: string; card_sets?: { set_name: string; set_code: string; set_rarity: string }[] };
  const fm = (JSON.parse(await readFile(DB, "utf8")) as { cards: Fm[] }).cards.filter((c) => c.tcgName);
  console.log("Baixando impressões e datas do YGOPRODeck...");
  const [cardsRes, setsRes] = await Promise.all([
    get("https://db.ygoprodeck.com/api/v7/cardinfo.php"),
    get("https://db.ygoprodeck.com/api/v7/cardsets.php"),
  ]);
  const byName = new Map(((await cardsRes.json()) as { data: ApiCard[] }).data.map((c) => [c.name, c]));
  const dates = new Map(((await setsRes.json()) as { set_name: string; tcg_date?: string }[]).map((s) => [s.set_name.trim().toLowerCase(), s.tcg_date]));

  const cards: FirstPrints["cards"] = {};
  const used = new Map<string, string>(); // nome do set → data
  for (const c of fm) {
    const prints = (byName.get(c.tcgName!)?.card_sets ?? [])
      .map((p) => ({ name: RENAMED[p.set_name.trim()] ? null : p.set_name.trim(), code: p.set_code, rarity: p.set_rarity, date: dates.get(p.set_name.trim().toLowerCase()) ?? "" }))
      .filter((p): p is typeof p & { name: string } => !!p.name && p.date >= TCG_START && !/sample/i.test(p.name))
      .sort((a, b) => a.date.localeCompare(b.date) || a.code.localeCompare(b.code));
    const first = prints[0];
    if (!first) {
      console.warn(`#${c.id} ${c.tcgName}: sem impressão com data`);
      continue;
    }
    const also = [...new Set(prints.filter((p) => p.date === first.date && p.name !== first.name).map((p) => p.name))];
    cards[c.id] = { set: slug(first.name), code: first.code.replace(/-E(?=\d)/, "-"), rarity: first.rarity, ...(also.length ? { also } : {}) };
    used.set(first.name, first.date);
  }

  console.log(`${Object.keys(cards).length} cartas, ${used.size} sets de estreia. Procurando as imagens no Yugipedia...`);
  const pages = await wiki([...used.keys()], { prop: "pageimages", piprop: "name", pilimit: "50" });
  const sets: FirstPrints["sets"] = {};
  for (const [name, date] of [...used].sort((a, b) => a[1].localeCompare(b[1]))) {
    const file: string | null = pages.get(name)?.pageimage ?? null;
    sets[slug(name)] = { name, date, kind: kindOf(file ?? ""), image: file && !NOT_A_PRODUCT.test(file) ? file : null };
  }
  const out = { generatedAt: new Date().toISOString(), sets, cards };
  await writeFile(OUT, JSON.stringify(out));
  console.log(`Gravado ${path.relative(ROOT, OUT)}`);
  return out;
}

async function downloadImages(data: FirstPrints) {
  await mkdir(SETS_DIR, { recursive: true });
  await mkdir(ART_DIR, { recursive: true });
  const jobs: { file: string; dest: string; width: number; height: number }[] = [];
  for (const [id, s] of Object.entries(data.sets)) if (s.image) jobs.push({ file: s.image, dest: path.join(SETS_DIR, `${id}.webp`), width: 400, height: 400 });
  for (const [id, c] of Object.entries(CENSORED)) {
    jobs.push({ file: c.files[0], dest: path.join(ART_DIR, `${id}-original.webp`), width: 512, height: 512 });
    jobs.push({ file: c.files[1], dest: path.join(ART_DIR, `${id}-edited.webp`), width: 512, height: 512 });
  }
  const todo: typeof jobs = [];
  for (const j of jobs) if (!(await exists(j.dest))) todo.push(j);
  if (!todo.length) return console.log(`${jobs.length} imagens de sets e artes já estavam baixadas`);

  const title = (f: string) => `File:${f.replace(/_/g, " ")}`;
  const info = await wiki([...new Set(todo.map((j) => title(j.file)))], { prop: "imageinfo", iiprop: "url" });
  let ok = 0;
  const worker = async () => {
    for (let j = todo.shift(); j; j = todo.shift()) {
      try {
        const url = info.get(title(j.file))?.imageinfo?.[0]?.url;
        if (!url) throw new Error("arquivo não encontrado");
        const buf = Buffer.from(await (await get(url)).arrayBuffer());
        await sharp(buf).resize({ width: j.width, height: j.height, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toFile(j.dest);
        ok++;
      } catch (e) {
        console.warn(`${j.file}: ${(e as Error).message}`);
      }
      await sleep(200);
    }
  };
  const total = todo.length;
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(`${ok}/${total} imagens de sets e artes baixadas`);
}

async function main() {
  const onlyImages = process.argv.includes("--images");
  await downloadImages(onlyImages ? JSON.parse(await readFile(OUT, "utf8")) : await buildJson());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
