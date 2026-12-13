// Print da tela de Configurações do desktop para o README (docs/screenshots/desktop-settings.webp).
//
// Abre o app com uma pasta de dados TEMPORÁRIA (FM_USER_DATA), então não lê nem grava
// as configurações nem a coleção de quem está rodando. Requer o build da web e do main:
//   npm run build:web && npm run build:main && npm run screenshots
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "../../docs/screenshots");
const require = createRequire(path.join(ROOT, "package.json"));
const sharp = require("sharp");
const electron = require("electron");
const PORT = 9337;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const userData = fs.mkdtempSync(path.join(os.tmpdir(), "fm-desktop-shots-"));
const child = spawn(electron, [".", `--remote-debugging-port=${PORT}`], {
  cwd: ROOT,
  env: { ...process.env, FM_USER_DATA: userData },
  stdio: "ignore",
});
const killer = setTimeout(() => {
  console.error("Tempo esgotado.");
  child.kill();
  process.exit(2);
}, 90_000);

let page;
for (let i = 0; i < 120 && !page; i++) {
  try {
    page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.url.startsWith("fm://"));
  } catch {}
  if (!page) await sleep(500);
}
if (!page) throw new Error("A janela do app não abriu.");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id) pending.get(m.id)?.(m);
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const js = (expression) => send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });

await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await sleep(2500);
await js(`[...document.querySelectorAll('.sb-nav button')].find(b => b.textContent.includes('Configurações')).click()`);
await sleep(800);
await js(`document.querySelectorAll('.settings-options input')[1].click()`);
await sleep(300);
// a pasta real é temporária e tem o nome do usuário do Windows: mostra o caminho padrão
await js(`document.querySelectorAll('.settings-card code').forEach(c => { if (c.textContent.includes('fm-desktop-shots')) c.textContent = '%APPDATA%\\\\FM Collection'; })`);
await sleep(300);
const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: 1000, height: 760, scale: 1 } });
fs.mkdirSync(OUT, { recursive: true });
await sharp(Buffer.from(shot.result.data, "base64")).webp({ quality: 85 }).toFile(path.join(OUT, "desktop-settings.webp"));
console.log("ok desktop-settings");

ws.close();
child.kill();
clearTimeout(killer);
await sleep(1500);
try {
  fs.rmSync(userData, { recursive: true, force: true });
} catch {}
process.exit(0);
