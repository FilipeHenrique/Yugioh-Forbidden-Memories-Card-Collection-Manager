/**
 * Descobre, para as cartas do FM que têm mais de uma arte no TCG, quais impressões
 * (set + variante) trazem a MESMA arte do FM. Grava src/data/art-prints.json, que o
 * crawler da MYP usa para descartar artes alternativas.
 *
 * Por que imagem: nenhuma fonte diz de forma estruturada qual arte sai em cada impressão.
 * O YGOPRODeck erra (diz que LOB-EN005 tem a arte 46986421), e no Yugipedia uma
 * impressão "sem AA" pode já ter arte nova (ex.: RA04-EN106 do Dark Magician).
 *
 * Passos, por carta:
 *   1. artes conhecidas = card_images do YGOPRODeck (imagem só da arte, "cards_cropped")
 *   2. arte do FM = a arte conhecida mais parecida com a imagem da carta no FM
 *   3. impressões = arquivos da "Card Gallery" da carta no Yugipedia (um por set/variante)
 *   4. cada impressão é classificada pela arte conhecida mais parecida
 *
 * A comparação é um hash perceptual (dHash) da área da arte. Como é uma escolha entre
 * poucas artes bem diferentes (2 a 9), não depende de um limiar fino.
 *
 * Uso: node scripts/fetch-art-prints.ts [--only "Dark Magician"] [--debug]
 * Requer public/cards (npm run fetch-data). Downloads ficam em cache em .cache/art.
 */
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { baseKey, fullKey, normNumber, type ArtPrints } from "../src/myp/artKey.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = path.join(ROOT, ".cache/art");
const OUT = path.join(ROOT, "src/data/art-prints.json");
const UA = "fm-collection-script/0.1 (personal collection tool)";

const args = process.argv.slice(2);
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;
const debug = args.includes("--debug");

/**
 * Regiões que interessam: a MYP vende basicamente EN e PT, e a arte de uma impressão não
 * muda com o idioma, então não vale baixar as outras.
 */
const TCG_REGIONS = new Set(["EN", "NA", "EU", "E", "A", "PT"]);
const EDITIONS = new Set(["1E", "UE", "LE", "DT", "FE"]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function cached(name: string, url: string, headers: Record<string, string> = {}): Promise<Buffer> {
  const file = path.join(CACHE, name.replace(/[^\w.-]/g, "_"));
  try {
    await access(file);
    return readFile(file);
  } catch {}
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, ...headers } });
    if (res.status === 429) {
      const wait = Math.max(30, Number(res.headers.get("retry-after")) || 0) * (attempt + 1);
      console.warn(`   limite de requisições (429) em ${new URL(url).host}; aguardando ${wait}s...`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(file, buf);
    await sleep(400); // educação com os servidores
    return buf;
  }
  throw new Error(`limite de requisições em ${url}`);
}

/**
 * Chamada à API do Yugipedia com cache em disco (as galerias quase não mudam) e respeito
 * ao limite de requisições: espaça as chamadas e, se vier 429, espera o que o servidor
 * pedir (Retry-After) antes de tentar de novo.
 */
async function wikiApi(params: Record<string, string>): Promise<any> {
  const qs = new URLSearchParams({ format: "json", formatversion: "2", ...params });
  const key = `api-${createHash("sha1").update(qs.toString()).digest("hex")}.json`;
  const file = path.join(CACHE, key);
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {}
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`https://yugipedia.com/api.php?${qs}`, { headers: { "User-Agent": UA } });
    if (res.status === 429) {
      const wait = Math.max(30, Number(res.headers.get("retry-after")) || 0) * (attempt + 1);
      console.warn(`   Yugipedia pediu para esperar (429); aguardando ${wait}s...`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Yugipedia ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    await writeFile(file, JSON.stringify(json));
    await sleep(1500);
    return json;
  }
  throw new Error("Yugipedia: limite de requisições, tente mais tarde");
}

// ---------- hash perceptual ----------

const HASH_W = 17;
const HASH_H = 16;

type Hash = { bits: Uint8Array; color: Float64Array };

/**
 * Hash da região [x,y,w,h] (frações da imagem): dHash em cinza + miniatura colorida 4x4.
 * O recorte "aperta" a área da arte para fugir de bordas e moldura.
 */
async function artHash(buf: Buffer, box: [number, number, number, number]): Promise<Hash> {
  const img = sharp(buf);
  const { width = 0, height = 0 } = await img.metadata();
  const [bx, by, bw, bh] = box;
  const region = {
    left: Math.round(width * bx),
    top: Math.round(height * by),
    width: Math.max(1, Math.round(width * bw)),
    height: Math.max(1, Math.round(height * bh)),
  };
  const gray = await sharp(buf).extract(region).resize(HASH_W, HASH_H, { fit: "fill" }).grayscale().raw().toBuffer();
  const bits = new Uint8Array((HASH_W - 1) * HASH_H);
  for (let y = 0; y < HASH_H; y++)
    for (let x = 0; x < HASH_W - 1; x++) bits[y * (HASH_W - 1) + x] = gray[y * HASH_W + x] < gray[y * HASH_W + x + 1] ? 1 : 0;
  const rgb = await sharp(buf).extract(region).resize(4, 4, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const color = new Float64Array(rgb.length);
  for (let i = 0; i < rgb.length; i++) color[i] = rgb[i] / 255;
  return { bits, color };
}

function distance(a: Hash, b: Hash): number {
  let ham = 0;
  for (let i = 0; i < a.bits.length; i++) ham += a.bits[i] ^ b.bits[i];
  let col = 0;
  for (let i = 0; i < a.color.length; i++) col += (a.color[i] - b.color[i]) ** 2;
  // estrutura pesa mais; cor ajuda a separar artes com composição parecida
  return ham / a.bits.length + 0.5 * Math.sqrt(col / a.color.length);
}

// Área da arte em frações da imagem.
const BOX_CROPPED: [number, number, number, number] = [0.1, 0.1, 0.8, 0.8]; // imagem já é só a arte
const BOX_TCG_CARD: [number, number, number, number] = [0.17, 0.235, 0.66, 0.46]; // carta inteira (scan)
const BOX_FM_CARD: [number, number, number, number] = [0.18, 0.235, 0.64, 0.42]; // render do FM

/** Diferença mínima entre a 1ª e a 2ª arte mais próximas para confiar na classificação. */
const MIN_MARGIN = 0.03;
/** Margem mínima para a imagem do FM decidir sozinha qual é a arte do FM. */
const FM_MARGIN = 0.05;

function nearest(h: Hash, refs: { id: number; hash: Hash }[]) {
  const scored = refs.map((r) => ({ id: r.id, d: distance(h, r.hash) })).sort((a, b) => a.d - b.d);
  return { best: scored[0], second: scored[1], scored };
}

// ---------- Yugipedia ----------

type Print = { file: string; set: string; num: string; variant: string; rarity: string };

/**
 * Lê as impressões da "Card Gallery" da carta. O texto da galeria tem o número da carta
 * (que o nome do arquivo não tem) e o nome do arquivo é derivado dele:
 *   bloco region=EN, linha "RA04-EN106; Quarter Century Stampede; QCScR; 1E; AA4"
 *   → arquivo "DarkMagician-RA04-EN-QCScR-1E-AA4.png"
 */
async function galleryPrints(cardName: string): Promise<Print[]> {
  const j = await wikiApi({ action: "parse", page: `Card Gallery:${cardName}`, prop: "wikitext|images", redirects: "1" });
  if (j.error) throw new Error(`galeria não encontrada: ${cardName} (${j.error.info})`);
  const images = new Map<string, string>(
    (j.parse.images as string[]).map((f) => [f.toLowerCase().replace(/ /g, "_"), f]),
  );
  const prefix = (j.parse.images as string[])[0]?.split("-")[0] ?? "";
  const prints: Print[] = [];
  for (const block of (j.parse.wikitext as string).matchAll(/\{\{Card gallery\|region=(\w+)\|([\s\S]*?)\}\}/g)) {
    const blockRegion = block[1].toUpperCase();
    for (const raw of block[2].split("\n")) {
      // Uma linha pode trocar a região do bloco: "... //region::EN; description::..."
      const region = (raw.match(/region::(\w+)/)?.[1] ?? blockRegion).toUpperCase();
      if (!TCG_REGIONS.has(region)) continue;
      const ext = raw.match(/extension::(\w+)/)?.[1] ?? "png";
      const line = raw.replace(/\/\/.*$/, "").replace(/::.*$/, "").trim();
      const f = line.split(";").map((x) => x.trim());
      if (f.length < 4) continue; // ex.: proxies oficiais sem raridade
      const [code, , rarity, edition, variant = ""] = f;
      const [set, rest] = code.split("-");
      const n = rest ? normNumber(rest) : null;
      if (!set || !n || !EDITIONS.has(edition)) continue;
      const name = `${prefix}-${set}-${region}-${rarity}-${edition}${variant ? `-${variant}` : ""}.${ext}`;
      const file = images.get(name.toLowerCase());
      if (file) prints.push({ file, set, num: n.num, variant, rarity });
    }
  }
  return prints;
}

async function imageUrls(files: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < files.length; i += 50) {
    const batch = files.slice(i, i + 50);
    const j = await wikiApi({
      action: "query",
      titles: batch.map((f) => `File:${f}`).join("|"),
      prop: "imageinfo",
      iiprop: "url", // o Yugipedia não gera miniaturas para clientes externos
    });
    for (const p of j.query.pages ?? []) {
      const url = p.imageinfo?.[0]?.url;
      if (url) out.set(p.title.replace(/^File:/, "").replace(/ /g, "_"), url);
    }
  }
  return out;
}

// ---------- main ----------

type CardInfo = { id: number; name: string; card_images: { id: number }[] };

/** Junta votos: todas as amostras concordam → valor; senão null (inconclusivo). */
function decide(votes: Map<string, Set<boolean>>): Record<string, boolean | null> {
  const out: Record<string, boolean | null> = {};
  for (const [k, v] of [...votes].sort()) out[k] = v.size === 1 ? [...v][0] : null;
  return out;
}

const vote = (m: Map<string, Set<boolean>>, k: string, v: boolean) => {
  if (!m.has(k)) m.set(k, new Set());
  m.get(k)!.add(v);
};

async function main() {
  await mkdir(CACHE, { recursive: true });
  const db = JSON.parse(await readFile(path.join(ROOT, "src/data/fm-db.json"), "utf8"));
  const all = JSON.parse((await cached("ygoprodeck-cardinfo.json", "https://db.ygoprodeck.com/api/v7/cardinfo.php")).toString())
    .data as CardInfo[];
  const byName = new Map(all.map((c) => [c.name, c]));

  const multi = (db.cards as { id: number; tcgName: string | null; password: string | null }[])
    .filter((c) => c.tcgName && (byName.get(c.tcgName)?.card_images.length ?? 0) > 1)
    .filter((c) => !only || c.tcgName === only);
  console.log(`${multi.length} cartas com mais de uma arte`);

  let result: ArtPrints["cards"] = {};
  if (only) {
    try {
      result = JSON.parse(await readFile(OUT, "utf8")).cards ?? {};
    } catch {}
  }

  for (const card of multi) {
    const info = byName.get(card.tcgName!)!;
    try {
      // 1. artes conhecidas
      const refs = [];
      for (const im of info.card_images) {
        const buf = await cached(`ref-${im.id}.jpg`, `https://images.ygoprodeck.com/images/cards_cropped/${im.id}.jpg`);
        refs.push({ id: im.id, hash: await artHash(buf, BOX_CROPPED) });
      }
      // 2. qual delas é a do FM. Duas pistas, nenhuma infalível sozinha:
      //    - a imagem da carta no FM (render de baixa resolução, mas é a arte de fato);
      //    - o password guardado no FM (no Dian Keto e no Spellbinding Circle ele aponta
      //      para a OUTRA arte; no Blue-Eyes as 8 artes são parecidas demais para a imagem).
      //    A imagem decide quando tem margem clara; senão, o password desempata.
      const fmBuf = await readFile(path.join(ROOT, "public/cards", `${card.id}.webp`));
      const fm = nearest(await artHash(fmBuf, BOX_FM_CARD), refs);
      const pw = card.password ? Number(card.password) : NaN;
      const pwKnown = refs.some((r) => r.id === pw);
      const margin = fm.second.d - fm.best.d;
      let fmArt: number;
      let fmHow: string;
      if (margin >= FM_MARGIN || !pwKnown) {
        fmArt = fm.best.id;
        fmHow = `imagem do FM, margem ${margin.toFixed(3)}`;
      } else {
        fmArt = pw;
        fmHow = `password (imagem inconclusiva, margem ${margin.toFixed(3)})`;
      }
      if (pwKnown && fmArt !== pw) fmHow += ` — DIFERENTE do password ${pw}`;

      // 3/4. impressões do Yugipedia
      const prints = await galleryPrints(card.tcgName!);
      const urls = await imageUrls(prints.map((p) => p.file));
      const full = new Map<string, Set<boolean>>();
      const base = new Map<string, Set<boolean>>();
      for (const p of prints) {
        const url = urls.get(p.file.replace(/ /g, "_"));
        if (!url) continue;
        let isFm: boolean;
        try {
          const buf = await cached(`ygp-${p.file}`, url);
          const n = nearest(await artHash(buf, BOX_TCG_CARD), refs);
          // Empate técnico entre duas artes: não arrisca, a impressão fica inconclusiva.
          if (n.second && n.second.d - n.best.d < MIN_MARGIN) {
            if (debug) console.log(`   ${p.file}: inconclusivo (${n.best.d.toFixed(3)} vs ${n.second.d.toFixed(3)})`);
            vote(full, fullKey(p.set, p.num, p.variant, p.rarity), true);
            vote(full, fullKey(p.set, p.num, p.variant, p.rarity), false);
            vote(base, baseKey(p.set, p.num, p.variant), true);
            vote(base, baseKey(p.set, p.num, p.variant), false);
            continue;
          }
          isFm = n.best.id === fmArt;
          if (debug)
            console.log(
              `   ${`${p.set}-${p.num} ${p.rarity} ${p.variant}`.padEnd(32)} ${p.file.padEnd(48)} → ${n.best.id} ` +
                `(${n.best.d.toFixed(3)} vs ${n.second?.d.toFixed(3)}) ${isFm ? "FM" : "alt"}`,
            );
        } catch (e) {
          if (debug) console.warn(`   ${p.file}: ${(e as Error).message}`);
          continue;
        }
        vote(full, fullKey(p.set, p.num, p.variant, p.rarity), isFm);
        vote(base, baseKey(p.set, p.num, p.variant), isFm);
      }
      result[card.id] = { tcgName: card.tcgName!, fmArt, prints: decide(full), base: decide(base) };

      const n = Object.values(result[card.id].prints);
      console.log(
        `#${card.id} ${card.tcgName}: arte FM ${fmArt} (via ${fmHow}) · ` +
          `${n.filter((x) => x === true).length} impressões com a arte do FM, ${n.filter((x) => x === false).length} alt, ` +
          `${n.filter((x) => x === null).length} inconclusivas`,
      );
    } catch (e) {
      console.warn(`#${card.id} ${card.tcgName}: ${(e as Error).message}`);
    }
  }

  await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), cards: result }, null, 1));
  console.log(`Gravado ${path.relative(ROOT, OUT)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
