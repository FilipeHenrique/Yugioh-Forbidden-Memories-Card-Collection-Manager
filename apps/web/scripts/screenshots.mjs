// Refaz os prints do README (docs/screenshots/*.webp).
//
// Sobe uma instância ISOLADA do app: API com STORAGE_DRIVER=memory (nunca toca no banco
// real, nem lê .env) e um Vite próprio apontando para ela. Semeia uma coleção de exemplo,
// controla um navegador headless (Edge ou Chrome) pelo DevTools Protocol e salva os prints.
//
//   npm run screenshots
//   BROWSER="C:/caminho/chrome.exe" npm run screenshots   # outro navegador
//
// Requer as imagens das cartas (npm run fetch-data).
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "../../docs/screenshots"); // README e prints ficam na raiz do repo
// com npm workspaces o vite fica no node_modules da raiz
const VITE = [path.join(ROOT, "node_modules/vite/bin/vite.js"), path.join(ROOT, "../../node_modules/vite/bin/vite.js")].find((p) => fs.existsSync(p));
const API_PORT = 8790;
const WEB_PORT = 5180;
const DEBUG_PORT = 9335;
const BASE = `http://localhost:${WEB_PORT}/`;

const BROWSERS = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);
const browserPath = BROWSERS.find((p) => fs.existsSync(p));
if (!browserPath) throw new Error("Nenhum Edge/Chrome encontrado. Defina BROWSER com o caminho do executável.");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];
const cleanup = () => children.forEach((c) => c.kill());
process.on("exit", cleanup);
process.on("SIGINT", () => process.exit(1));
const killer = setTimeout(() => {
  console.error("Tempo esgotado.");
  process.exit(2);
}, 240_000);

// ---------- dados de exemplo (determinísticos) ----------
const db = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/fm-db.json"), "utf8"));
const scan = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/fixtures/scan-demo.json"), "utf8"));
const market = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/fixtures/market-demo.json"), "utf8"));
const inScan = new Set(scan.listings.flatMap((l) => l.fmIds));
let x = 7;
const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
const collection = {};
for (const c of db.cards) {
  if (inScan.has(c.id)) continue;
  const p = c.id <= 120 ? 0.7 : c.id <= 300 ? 0.45 : 0.2;
  if (rnd() < p) collection[c.id] = rnd() < 0.12 ? 2 : 1;
}
for (let id = 1; id <= 9; id++) collection[id] = collection[id] ?? 1;
// as cartas da busca geral de exemplo ficam faltando, para aparecerem em "Melhores lojas"
for (const id of market.prints.flatMap((p) => p.fmIds)) delete collection[id];
const now = Date.now();
const seed = JSON.stringify({
  state: {
    version: 1,
    collection,
    wishlist: [20, 350, 375, 700, 711, ...[...inScan].slice(0, 6)],
    scans: [{ store: scan.store, scannedAt: new Date(now - 2 * 3600e3).toISOString(), listings: scan.listings }],
    mypPrefs: { conditions: ["M", "NM", "SP"], prefer: "price", maxPrice: null, hideUnverifiedArt: false, perfectBudget: 100 },
    binder: { rows: 3, cols: 3 },
    // um anúncio já escolhido na loja: aparece selecionado no carrinho
    cartPicks: { [scan.store]: scan.listings.filter((l) => l.setCode === "LOB").map((l) => l.stockId).slice(0, 1) },
    market: { scannedAt: new Date(now - 26 * 3600e3).toISOString(), prints: market.prints, failed: [] },
    marketHistory: [],
    pendingScans: [
      { store: "OutraLoja", startedAt: new Date(now - 3600e3).toISOString(), scope: "missing" },
      { store: "TerceiraLoja", startedAt: new Date(now - 600e3).toISOString(), scope: "wish" },
    ],
  },
});
const pasted = JSON.stringify({ ...scan, scannedAt: new Date(now).toISOString() });

// ---------- instância isolada ----------
const node = process.execPath;
const env = { ...process.env, STORAGE_DRIVER: "memory", PORT: String(API_PORT), MONGODB_URI: "", DATA_FILE: "" };
children.push(spawn(node, ["server.ts"], { cwd: ROOT, env, stdio: "ignore" }));
children.push(
  spawn(node, [VITE, "--port", String(WEB_PORT), "--strictPort", "--bypass-lock"], {
    cwd: ROOT,
    env: { ...process.env, API_TARGET: `http://127.0.0.1:${API_PORT}` },
    stdio: "ignore",
  }),
);
for (let i = 0; i < 80; i++) {
  try {
    if ((await fetch(BASE + "api/health")).ok) break;
  } catch {}
  await sleep(250);
}
// garantia de isolamento: a API em memória começa vazia
const probe = await fetch(BASE + "api/state");
if (probe.status !== 404) throw new Error("A instância de prints não está vazia; abortando para não mexer em dados reais.");

// ---------- navegador ----------
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "fm-shots-"));
children.push(
  spawn(browserPath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, "about:blank"], {
    stdio: "ignore",
  }),
);
let targets = [];
for (let i = 0; i < 60; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
    if (targets.some((t) => t.type === "page")) break;
  } catch {}
  await sleep(250);
}
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id) pending.get(m.id)?.(m);
  if (m.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: false });
});
const js = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(`${expression.slice(0, 80)} :: ${r.result.exceptionDetails.exception?.description}`);
  return r.result?.result?.value;
};
const imagesReady = () =>
  js(`(async () => { for (let i = 0; i < 60; i++) { const imgs = [...document.images].filter(im => { const r = im.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; }); if (imgs.every(im => im.complete)) break; await new Promise(r => setTimeout(r, 100)); } await new Promise(r => setTimeout(r, 300)); })()`);
const shot = async (name, clip) => {
  await imagesReady();
  const r = await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  await sharp(Buffer.from(r.result.data, "base64")).webp({ quality: 85 }).toFile(path.join(OUT, `${name}.webp`));
  console.log("ok", name);
};
const go = async (ls = {}) => {
  await fetch(BASE + "api/state", { method: "PUT", headers: { "content-type": "application/json" }, body: seed });
  await send("Page.navigate", { url: BASE });
  await sleep(600);
  await js(`localStorage.clear(); ${Object.entries(ls).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(typeof v === "string" ? v : JSON.stringify(v))});`).join("")}`);
  await send("Page.reload");
  await sleep(1500);
  await js(`(async () => { for (let i = 0; i < 50 && !document.querySelector(".sync-badge.synced"); i++) await new Promise(r => setTimeout(r, 100)); })()`);
};
const click = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click()`);
const clickText = (sel, text) => js(`[...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.textContent.includes(${JSON.stringify(text)})).click()`);

await send("Page.enable");
await send("Runtime.enable");
await send("Browser.grantPermissions", { origin: BASE.replace(/\/$/, ""), permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send("Page.bringToFront");
fs.mkdirSync(OUT, { recursive: true });

// ---------- prints ----------
const CLOSED = { "fm-collection:filters-open": "closed" };
const DRAGONS = { q: "", status: "missing", kind: [], type: ["Dragon", "Thunder"], attribute: [], star: [], tcg: "", minLevel: "", maxLevel: "", minAtk: "", sort: "atk", desc: true };

await go({ "fm-collection:view": "grid", ...CLOSED });
await shot("collection");

await go({ "fm-collection:view": "binder", ...CLOSED });
await click(".binder-arrow.right");
await sleep(900);
await shot("binder");
await click(".view-pasta > button");
await sleep(300);
await shot("binder-format", { x: 700, y: 0, width: 740, height: 260 });

await go({ "fm-collection:view": "grid", "fm-collection:filters": DRAGONS });
await shot("filters");

await go({ "fm-collection:view": "binder", "fm-collection:filters": DRAGONS, ...CLOSED });
await shot("binder-filtered");

await go({ "fm-collection:view": "grid", "fm-collection:filters": { ...DRAGONS, status: "all", type: [], sort: "id", desc: false, art: "differs" }, ...CLOSED });
await shot("censored");

await go({ "fm-collection:view": "grid", ...CLOSED });
await click(".tile .tile-name");
await sleep(700);
await shot("card-detail");

await go({ "fm-collection:myp-mode": "store" });
await clickText(".sb-nav button", "Comprar");
await sleep(600);
await click(".store-chip.on button");
await sleep(300);
await click(".listings thead input[type=checkbox]");
await sleep(400);
await shot("buy-store");
await click(".pending-panel li .primary");
await sleep(400);
await js(`(() => { const ta = document.querySelector(".paste-body textarea"); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(ta, ${JSON.stringify(pasted)}); ta.dispatchEvent(new Event("input", { bubbles: true })); })()`);
await sleep(400);
await shot("buy-paste");

await go({ "fm-collection:myp-mode": "best" });
await clickText(".sb-nav button", "Comprar");
await sleep(800);
await click(".perfect-form button");
await sleep(800);
await shot("buy-best");

ws.close();
clearTimeout(killer);
cleanup();
await sleep(1500); // o navegador ainda segura a pasta do perfil por um instante
try {
  fs.rmSync(profile, { recursive: true, force: true });
} catch {}
console.log(`Prints em ${path.relative(ROOT, OUT)}`);
process.exit(0);
