/**
 * Processo principal da versão desktop.
 *
 * - Sobe a mesma API da web (@fm/api, em packages/api) numa porta aleatória de 127.0.0.1,
 *   protegida por um token que só este processo conhece.
 * - A janela abre fm://app/, um protocolo próprio que repassa tudo para essa API.
 *   Assim a origem é sempre a mesma (o cache local da página não se perde entre
 *   execuções) e o front continua falando com /api/state, sem mudar nada.
 * - O banco vem das Configurações (config.ts): arquivo em <userData> ou MongoDB.
 */
import { app, BrowserWindow, ipcMain, protocol, session, shell } from "electron";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { createApiHandler, createRepository, type StateRepository } from "@fm/api";
import {
  canEncrypt,
  configDir,
  dataFile,
  DEFAULT_DB,
  initEncryption,
  loadConfig,
  maskUri,
  saveConfig,
  storageLabel,
  type DesktopConfig,
} from "./config.ts";

const SCHEME = "fm";
const ORIGIN = `${SCHEME}://app`;

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// FM_USER_DATA: outra pasta de dados/configurações (testes e prints não mexem na do usuário)
if (process.env.FM_USER_DATA) app.setPath("userData", process.env.FM_USER_DATA);

if (!app.requestSingleInstanceLock()) app.quit();

/** Build do front: dentro do instalador em resources/web; em desenvolvimento, apps/web/dist. */
const webDist = () => (app.isPackaged ? join(process.resourcesPath, "web") : join(__dirname, "../../web/dist"));
const iconPath = () => join(__dirname, "../assets/icon.png");

// ---------- banco ----------
let config: DesktopConfig;
let repo: StateRepository | null = null;
let storageError: string | null = null;
/** Conexão inicial em andamento: a janela abre sem esperar por ela; a API e as Configurações esperam. */
let connecting: Promise<void> = Promise.resolve();

const connect = (c: DesktopConfig, timeoutMs = 10_000) =>
  createRepository({
    STORAGE_DRIVER: c.driver,
    DATA_FILE: dataFile(),
    MONGODB_URI: c.mongoUri,
    MONGODB_DB: c.mongoDb,
    MONGODB_TIMEOUT_MS: String(timeoutMs),
  });

const describeError = (e: unknown) => {
  const msg = (e as Error)?.message ?? String(e);
  // o Atlas encerra o TLS com o alerta 80 quando o IP não está liberado
  if (/SSL alert number 80|TLSV1_ALERT_INTERNAL_ERROR/i.test(msg))
    return "o Atlas recusou a conexão: libere seu IP atual em Network Access (o IP pode ter mudado)";
  if (/ENOTFOUND|querySrv|getaddrinfo/i.test(msg)) return "endereço do cluster não encontrado (confira a connection string e a internet)";
  if (/auth|bad auth|Authentication failed/i.test(msg)) return "usuário ou senha incorretos";
  if (/Server selection timed out|timed out/i.test(msg))
    return "o servidor não respondeu (no Atlas, libere seu IP em Network Access)";
  if (/Invalid scheme|Invalid connection string|URI/i.test(msg)) return "connection string inválida";
  if (/ECONNREFUSED/i.test(msg)) return "o servidor recusou a conexão (confira o endereço e a porta)";
  return msg;
};

async function applyConfig() {
  try {
    repo = await connect(config);
    storageError = null;
  } catch (e) {
    repo = null; // a página segue funcionando com o cache local ("só local")
    storageError = describeError(e);
    console.error("[desktop] banco indisponível:", e);
  }
}

/** Junta o formulário da tela com o que já está salvo (connection string vazia = manter a atual). */
function fromForm(form: unknown): DesktopConfig {
  const f = (form ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return {
    driver: f.driver === "mongo" ? "mongo" : "file",
    mongoUri: str(f.mongoUri) || config.mongoUri,
    mongoDb: str(f.mongoDb) || DEFAULT_DB,
  };
}

ipcMain.handle("fm:get-info", async () => (await connecting, {
  driver: config.driver,
  mongoDb: config.mongoDb,
  hasMongoUri: Boolean(config.mongoUri),
  mongoUriMasked: maskUri(config.mongoUri),
  storageName: storageLabel(config),
  error: storageError,
  dataFile: dataFile(),
  configDir: configDir(),
  encrypted: canEncrypt(),
  version: app.getVersion(),
}));

ipcMain.handle("fm:test", async (_e, form) => {
  const c = fromForm(form);
  if (c.driver === "mongo" && !c.mongoUri) return { ok: false, error: "informe a connection string" };
  try {
    const r = await connect(c, 8_000);
    await r.close();
    return { ok: true, name: storageLabel(c) };
  } catch (e) {
    return { ok: false, error: describeError(e) };
  }
});

ipcMain.handle("fm:save", async (_e, form) => {
  const c = fromForm(form);
  if (c.driver === "mongo" && !c.mongoUri) return { ok: false, error: "informe a connection string" };
  let next: StateRepository;
  try {
    next = await connect(c, 10_000);
  } catch (e) {
    return { ok: false, error: describeError(e) }; // não salva uma configuração que não conecta
  }
  await connecting; // não deixar a conexão inicial sobrescrever a nova
  const old = repo;
  repo = next;
  storageError = null;
  config = c;
  await saveConfig(c);
  await old?.close().catch(() => {});
  return { ok: true, name: storageLabel(c) };
});

ipcMain.handle("fm:open-data-folder", () => shell.openPath(configDir()));

// ---------- Melhores lojas: scan da MYP numa janela escondida ----------
/**
 * A MYP recusa acesso de servidor (403), então o scanner (web/src/myp/marketScanner.ts)
 * roda dentro de uma página da própria mypcards.com, numa janela escondida com sessão
 * separada da do app. Se a MYP pedir a verificação do Cloudflare ao abrir, a janela
 * aparece para o usuário resolver; o scanner só começa depois.
 */
const MYP_START = "https://mypcards.com/yugioh";
let marketWin: BrowserWindow | null = null;
/** O script já está rodando na janela (antes disso, a MYP ainda está abrindo). */
let marketReady = false;
let marketPaused = false;
let marketCancelled = false;

const isChallenge = (title: string) => /just a moment|um momento|attention required/i.test(title);

function openMarketWindow(): Promise<BrowserWindow> {
  return new Promise((ok, fail) => {
    const w = new BrowserWindow({
      width: 1100,
      height: 800,
      show: false,
      title: "MYP Cards · FM Collection",
      autoHideMenuBar: true,
      webPreferences: {
        partition: "persist:myp",
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        // janela escondida: sem isto o Chromium atrasa os timers dela em até 1 minuto
        backgroundThrottling: false,
      },
    });
    marketWin = w;
    w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    const timer = setTimeout(() => {
      fail(new Error("a MYP não abriu (sem internet ou verificação não resolvida)"));
      w.destroy();
    }, 5 * 60_000);
    let settled = false; // depois de abrir, falhas de carregamento não derrubam a busca
    const check = () => {
      if (settled) return;
      const title = w.webContents.getTitle();
      if (isChallenge(title)) {
        w.show(); // verificação de segurança: o usuário resolve na janela
        return;
      }
      if (!w.webContents.getURL().includes("mypcards.com")) return;
      settled = true;
      clearTimeout(timer);
      w.hide();
      ok(w);
    };
    w.webContents.on("did-finish-load", check);
    w.webContents.on("page-title-updated", check);
    w.webContents.on("did-fail-load", (_e, code, desc, _url, isMain) => {
      if (settled || !isMain || code === -3) return; // -3 = navegação abortada (redirecionamento)
      settled = true;
      clearTimeout(timer);
      w.destroy();
      fail(new Error(`a MYP não abriu: ${desc}`));
    });
    w.on("closed", () => {
      clearTimeout(timer);
      if (marketWin === w) marketWin = null;
      if (!settled) fail(new Error("janela da MYP fechada"));
    });
    // a página escondida não pode sair da MYP nem recarregar no meio da busca
    w.webContents.on("will-navigate", (e) => settled && e.preventDefault());
    w.loadURL(MYP_START);
  });
}

/** Muda os flags do script e avisa, para a pausa/parada valer na hora. */
const signalMarket = (w: BrowserWindow, set: string) =>
  w.webContents.executeJavaScript(`${set}; window.__fmMarketSignal?.(); null`, true).catch(() => {});

ipcMain.handle("fm:market-scan", async (e, script: unknown) => {
  if (typeof script !== "string") return { ok: false, error: "script inválido" };
  if (marketWin) return { ok: false, error: "já tem um scan rodando" };
  marketReady = marketPaused = marketCancelled = false;
  const sender = e.sender;
  let poll: NodeJS.Timeout | undefined;
  let checkpoint: NodeJS.Timeout | undefined;
  try {
    const w = await openMarketWindow();
    const pull = (expr: string, channel: string) => {
      if (w.isDestroyed()) return;
      w.webContents
        .executeJavaScript(expr, true)
        .then((v) => !sender.isDestroyed() && v && sender.send(channel, v))
        .catch(() => {});
    };
    poll = setInterval(() => pull("window.__fmMarket || null", "fm:market-progress"), 1000);
    // o que já foi encontrado vai para a página a cada 30 s, que salva no banco: fechar o app no meio não perde tudo
    checkpoint = setInterval(
      () => pull("window.__fmMarketSnapshot ? window.__fmMarketSnapshot() : null", "fm:market-checkpoint"),
      30_000,
    );
    const gone = new Promise<never>((_ok, fail) => {
      w.once("closed", () => fail(new Error("janela da MYP fechada")));
      w.webContents.once("render-process-gone", () => fail(new Error("a página da MYP travou")));
    });
    const running = w.webContents.executeJavaScript(script, true);
    marketReady = true;
    if (marketPaused) await signalMarket(w, "window.__fmMarketPaused = true"); // pausado enquanto a MYP abria
    const result = await Promise.race([running, gone]);
    return { ok: true, result };
  } catch (err) {
    // "Parar" enquanto a MYP abria: nada foi buscado, e não é erro
    if (marketCancelled) return { ok: true, result: { prints: [], failed: [], done: [], partial: true } };
    return { ok: false, error: (err as Error)?.message ?? String(err) };
  } finally {
    clearInterval(poll);
    clearInterval(checkpoint);
    const w = marketWin as BrowserWindow | null; // quem atribui é openMarketWindow
    marketWin = null;
    marketReady = false;
    if (w && !w.isDestroyed()) w.destroy();
  }
});

ipcMain.handle("fm:market-pause", async (_e, paused: unknown) => {
  marketPaused = paused === true;
  if (marketReady && marketWin) await signalMarket(marketWin, `window.__fmMarketPaused = ${marketPaused}`);
});

ipcMain.handle("fm:market-cancel", async () => {
  if (!marketWin || marketWin.isDestroyed()) return;
  marketCancelled = true;
  if (marketReady) await signalMarket(marketWin, "window.__fmMarketPaused = false; window.__fmMarketCancel = true");
  else marketWin.destroy(); // a MYP ainda está abrindo: não há busca para parar
});

// ---------- servidor local + protocolo ----------
const token = randomBytes(24).toString("hex");

function startServer() {
  const handler = createApiHandler({ getRepo: () => connecting.then(() => repo), dist: webDist(), token });
  return new Promise<number>((ok) => {
    const server = createServer(handler).listen(0, "127.0.0.1", () => ok((server.address() as AddressInfo).port));
  });
}

function registerProtocol(port: number) {
  protocol.handle(SCHEME, async (req) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.set("x-api-token", token);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const res = await fetch(`http://127.0.0.1:${port}${url.pathname}${url.search}`, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
    });
    return new Response(res.body, { status: res.status, headers: res.headers });
  });
}

// ---------- janela ----------
let win: BrowserWindow | null = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1000,
    minHeight: 640,
    title: "FM Collection",
    backgroundColor: "#0f1116",
    icon: existsSync(iconPath()) ? iconPath() : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.once("ready-to-show", () => win?.show());

  // links externos (MYP, Yugipedia...) abrem no navegador padrão
  const external = (url: string) => /^https?:\/\//.test(url) && shell.openExternal(url);
  win.webContents.setWindowOpenHandler(({ url }) => {
    external(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (url.startsWith(ORIGIN)) return;
    e.preventDefault();
    external(url);
  });

  // antes de fechar, manda para o banco a última mudança que ainda estava esperando
  let flushed = false;
  win.on("close", (e) => {
    if (flushed || !win) return;
    e.preventDefault();
    flushed = true;
    const w = win;
    const flush = w.webContents.executeJavaScript("window.__fmFlush ? window.__fmFlush() : null", true);
    Promise.race([flush, new Promise((r) => setTimeout(r, 5000))])
      .catch(() => {})
      .finally(() => w.close());
  });

  win.loadURL(`${ORIGIN}/`);
  win.on("closed", () => {
    win = null;
    if (marketWin && !marketWin.isDestroyed()) marketWin.destroy(); // a janela escondida da MYP não segura o app aberto
  });
}

app.on("second-instance", () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(async () => {
  if (!existsSync(join(webDist(), "index.html"))) {
    console.error(`[desktop] build do front não encontrado em ${webDist()}. Rode: npm run build:web`);
  }
  // copiar listas e scripts para a área de transferência
  const allowed = new Set(["clipboard-sanitized-write", "clipboard-read"]);
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed.has(perm));

  await initEncryption();
  config = await loadConfig();
  // conecta ao banco em paralelo: a página abre na hora com o cache local e espera só a leitura do banco
  connecting = applyConfig();
  registerProtocol(await startServer());
  createWindow();
});

app.on("window-all-closed", () => app.quit());

let closing = false;
app.on("before-quit", (e) => {
  if (closing) return;
  e.preventDefault(); // espera a conexão e a última gravação terminarem
  closing = true;
  connecting
    .then(() => repo?.close())
    .catch(() => {})
    .finally(() => app.quit());
});
