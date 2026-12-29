/**
 * "Melhores lojas": varre a MYP inteira (não uma loja só) para as cartas que faltam.
 *
 * Para cada carta: busca geral da MYP (`/yugioh?ProdutoSearch[query]=...`, só itens à
 * venda) → impressões com o mesmo nome em inglês → página de cada impressão, que lista
 * as ofertas de todas as lojas (loja, raridade, estado, idioma, preço).
 *
 * Limite da MYP: a página do produto mostra 10 ofertas de lojistas + 10 dos demais
 * vendedores, do mais barato para o mais caro. Passar para a página 2 das ofertas cai na
 * verificação anti-robô do Cloudflare, então só lemos essas ~20 mais baratas de cada
 * impressão (para o ranking, são as que importam).
 *
 * Idioma: a mesma edição mistura idiomas. O filtro da busca da MYP (`idiomasSelecionados`)
 * tira as edições sem o idioma e põe `?idi=1,2` no link das outras, que lista as ofertas
 * desses idiomas primeiro. Assim as ~20 vagas não vão para idiomas que não interessam; as
 * que ainda sobram de outros idiomas são descartadas aqui.
 *
 * Roda dentro de uma página da mypcards.com (mesma origem): no desktop, numa janela
 * escondida do Electron; na web, colado no console. Por isso `mypMarketScan` é
 * serializada com Function.toString() e precisa ser AUTOCONTIDA.
 */
import type { ScanQuery } from "./types";
import { createArtMatcher, type ArtPrints } from "./artKey";
import { acceptedLanguages } from "./prefs";

type ArtMatcher = ReturnType<typeof createArtMatcher>;

export type MarketOffer = {
  /** id do estoque na MYP (o mesmo que o carrinho usa). */
  stockId: string;
  store: string;
  rarity: string;
  /** "1st", "Unlimited", "Limited" (vem junto da raridade na MYP: "Ultra Rare, 1st"). */
  printing: string;
  condition: string;
  language: string;
  price: number | null;
  quantity: number | null;
};

export type MarketPrint = {
  /** data-ga-item-id, ex.: "yugioh_sdy-006". */
  printId: string;
  fmIds: number[];
  nameEn: string;
  namePt: string;
  setCode: string;
  setName: string;
  url: string;
  image: string;
  /** Ofertas lidas (no máximo ~20, as mais baratas). */
  offers: MarketOffer[];
  /** Total de ofertas que a MYP diz ter (aba "Ofertas (57)"); maior que offers.length = cortado. */
  totalOffers: number | null;
};

export type MarketScanResult = {
  type: "fm-myp-market";
  scannedAt: string;
  prints: MarketPrint[];
  /** Cartas (nome do TCG) que não deu para buscar. */
  failed: string[];
  /** Interrompido pelo usuário antes do fim. */
  partial?: boolean;
  /** Cartas (nome do TCG) buscadas com sucesso nesta rodada. */
  done?: string[];
};

/** O que já foi encontrado até agora (o desktop salva isso no banco de tempos em tempos). */
export type MarketSnapshot = { prints: MarketPrint[]; failed: string[]; done: string[] };

export type MarketProgress = {
  i: number;
  n: number;
  q: string;
  /** Cartas terminadas (com sucesso ou erro) nesta rodada. */
  done: number;
  /** Segundos que faltam, estimados pelo ritmo até agora (null = sem estimativa). */
  etaSec: number | null;
  /** Segundos rodando, sem contar pausas. */
  elapsedSec: number;
  paused: boolean;
  /** "scan" = passando pelas cartas; "retry" = repetindo as que deram erro. */
  phase: "scan" | "retry";
  prints: number;
  offers: number;
  stores: number;
  throttles: number;
  failed: number;
  /** Texto de espera (ex.: "A MYP pediu para ir mais devagar…"), ou "". */
  waiting: string;
  /** Carta do FM sendo buscada (para a imagem). */
  fmId: number | null;
  /** O que está fazendo agora (ex.: "lendo as ofertas da edição 2 de 6"). */
  step: string;
  /** Segundos desde a última página que a MYP respondeu. */
  quietSec: number;
  /** Últimas cartas terminadas, da mais recente para a mais antiga. */
  recent: MarketRecent[];
};

export type MarketRecent = { fmId: number; q: string; ok: boolean; offers: number; lowest: number | null };

type MarketInput = {
  queries: ScanQuery[];
  art: ArtPrints;
  delayMs: number;
  maxPages: number;
  /** Máximo de edições abertas por carta (as 2 mais baratas e as com mais unidades à venda). */
  maxPrints: number;
  /** Idiomas aceitos: nomes e números na MYP (vazio = qualquer um). */
  languages: { names: string[]; ids: number[] };
  /** true = mostra o painel na página (console); false = só devolve o resultado (desktop). */
  ui: boolean;
};

function mypMarketScan(input: MarketInput, matcher: ArtMatcher): Promise<MarketScanResult | null> {
  type W = Window & {
    __fmMarket?: MarketProgress;
    __fmMarketCancel?: boolean;
    __fmMarketPaused?: boolean;
    __fmMarketResult?: MarketScanResult;
    __fmMarketSnapshot?: () => MarketSnapshot;
    /** Chamado depois de mudar os flags de pausa/parada, para valer na hora. */
    __fmMarketSignal?: () => void;
  };
  const w = window as unknown as W;
  if (!location.hostname.endsWith("mypcards.com")) {
    alert("Abra qualquer página da MYP Cards (ex.: https://mypcards.com/yugioh) e rode de novo.");
    return Promise.resolve(null);
  }
  w.__fmMarketCancel = false;
  w.__fmMarketPaused = false;

  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/\bb\.\s*/g, "black ")
      .replace(/[^a-z0-9]/g, "");
  const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  // esperas em andamento: "Parar" acorda todas na hora
  const wakers = new Set<() => void>();
  const sleep = (ms: number) =>
    new Promise<void>((r) => {
      const wake = () => {
        clearTimeout(t);
        wakers.delete(wake);
        r();
      };
      const t = setTimeout(wake, ms);
      wakers.add(wake);
    });
  const parsePrice = (s: string) => {
    const m = s.replace(/\./g, "").match(/(\d+),(\d{2})/);
    return m ? Number(`${m[1]}.${m[2]}`) : null;
  };
  const cancelled = () => !!w.__fmMarketCancel;

  // ---- painel (só no modo console) ----
  let panel: HTMLDivElement | null = null;
  const render = (html: string) => {
    if (!input.ui) return;
    if (!panel) {
      document.getElementById("fm-market-panel")?.remove();
      panel = document.createElement("div");
      panel.id = "fm-market-panel";
      panel.style.cssText =
        "position:fixed;top:16px;right:16px;z-index:2147483647;width:380px;max-height:80vh;overflow:auto;" +
        "background:#14161c;color:#e8e8ea;font:13px/1.4 system-ui,sans-serif;border:1px solid #3a3f4b;" +
        "border-radius:10px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.5)";
      document.body.appendChild(panel);
    }
    panel.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">` +
      `<b>FM Collection · Melhores lojas</b><button id="fm-market-close" style="background:none;border:0;color:#aaa;font-size:18px;cursor:pointer" title="Parar">×</button></div>` +
      html;
    panel.querySelector("#fm-market-close")!.addEventListener("click", () => {
      w.__fmMarketCancel = true;
      panel?.remove();
    });
  };

  const prints = new Map<string, MarketPrint>();
  const failed: string[] = [];
  const done: string[] = [];
  const stores = new Set<string>();
  let offerCount = 0;
  let delay = input.delayMs;
  const MAX_DELAY = 8000;
  let throttles = 0;
  const progress: MarketProgress = {
    i: 0, n: input.queries.length, q: "", done: 0, etaSec: null, elapsedSec: 0, paused: false, phase: "scan",
    prints: 0, offers: 0, stores: 0, throttles: 0, failed: 0, waiting: "",
    fmId: null, step: "", quietSec: 0, recent: [],
  };
  /** Página sendo baixada agora (para "Parar" abortar). */
  let request: AbortController | null = null;
  const PAGE_TIMEOUT = 45_000;
  let lastPageAt = Date.now();
  const startedAt = Date.now();
  let pausedMs = 0;
  w.__fmMarketSnapshot = () => ({ prints: [...prints.values()], failed: [...failed], done: [...done] });

  const fmtTime = (sec: number) =>
    sec < 60
      ? `${Math.max(1, Math.round(sec))}s`
      : sec < 3600
        ? `${Math.round(sec / 60)} min`
        : `${Math.floor(sec / 3600)}h${String(Math.round((sec % 3600) / 60)).padStart(2, "0")}`;

  const report = () => {
    const elapsed = (Date.now() - startedAt - pausedMs) / 1000;
    const finished = done.length + failed.length;
    // ritmo real depois de 3 cartas; antes, ~8 s por carta (busca + algumas edições)
    const perCard = finished >= 3 ? elapsed / finished : 8;
    Object.assign(progress, {
      prints: prints.size, offers: offerCount, stores: stores.size, throttles, failed: failed.length,
      done: finished, elapsedSec: Math.round(elapsed), paused: !!w.__fmMarketPaused,
      quietSec: Math.round((Date.now() - lastPageAt) / 1000),
      etaSec: progress.phase === "scan" ? Math.round(perCard * Math.max(0, progress.n - finished)) : null,
    });
    w.__fmMarket = { ...progress };
    const { i, n, q } = progress;
    render(
      `<div>${progress.phase === "retry" ? "Repetindo com erro: " : `Carta ${i + 1}/${n}: `}<i>${esc(q)}</i>` +
        `${progress.etaSec != null ? ` <span style="color:#9aa">· faltam ~${fmtTime(progress.etaSec)}</span>` : ""}</div>` +
        `<div style="margin-top:6px;height:6px;background:#2a2e38;border-radius:3px"><div style="height:100%;width:${((i / n) * 100).toFixed(1)}%;background:#c9a227;border-radius:3px"></div></div>` +
        `<div style="margin-top:6px;color:#9aa">${prints.size} edições · ${offerCount} ofertas · ${stores.size} lojas · intervalo ${(delay / 1000).toFixed(1)}s` +
        `${throttles ? ` · ${throttles} ${throttles === 1 ? "pausa" : "pausas"}` : ""}${failed.length ? ` · ${failed.length} com erro` : ""}</div>` +
        (progress.waiting
          ? `<div style="margin-top:8px;padding:8px;border-radius:6px;background:#3a2a10;color:#f0c674">${esc(progress.waiting)}</div>`
          : ""),
    );
  };

  w.__fmMarketSignal = () => {
    if (cancelled()) {
      request?.abort();
      for (const wake of [...wakers]) wake();
    }
    report();
  };

  const waitWithCountdown = async (ms: number, why: string) => {
    const end = Date.now() + ms;
    while (!cancelled() && Date.now() < end) {
      progress.waiting = `${why} Tentando de novo em ${fmtTime((end - Date.now()) / 1000)}…`;
      report();
      await sleep(Math.min(1000, end - Date.now()));
    }
    progress.waiting = "";
  };

  /** Pausado pelo usuário: espera aqui (o tempo pausado não entra na estimativa). */
  const waitIfPaused = async () => {
    if (!w.__fmMarketPaused) return;
    const t = Date.now();
    while (w.__fmMarketPaused && !cancelled()) {
      progress.waiting = "Pausado.";
      report();
      await sleep(500);
    }
    pausedMs += Date.now() - t;
    progress.waiting = "";
    report();
  };

  /**
   * Baixa uma página e confere se veio o conteúdo esperado (`mustHave`). 429/503 e a
   * página de verificação do Cloudflare contam como "devagar": espera e tenta de novo
   * (no máximo 5 vezes; a verificação não é resolvida pelo script).
   */
  const fetchDoc = async (url: string, mustHave: string): Promise<Document | null> => {
    let backoff = 15000;
    let errors = 0;
    let slow = 0;
    while (!cancelled()) {
      await waitIfPaused();
      if (cancelled()) break;
      let status = 0;
      // sem limite, uma página que nunca responde prenderia a busca (e o "Parar") para sempre
      const ctrl = (request = new AbortController());
      const timer = setTimeout(() => ctrl.abort(), PAGE_TIMEOUT);
      try {
        const res = await fetch(url, { credentials: "include", signal: ctrl.signal });
        status = res.status;
        const html = await res.text();
        lastPageAt = Date.now();
        // só o título indica a verificação: páginas normais às vezes trazem o script
        // /cdn-cgi/challenge-platform do Cloudflare, e isso não é bloqueio
        const challenge = /<title>\s*(just a moment|um momento|attention required)/i.test(html);
        if (res.ok && !challenge && html.includes(mustHave)) {
          delay = Math.max(input.delayMs, delay * 0.95);
          return new DOMParser().parseFromString(html, "text/html");
        }
        if (res.ok && !challenge) return new DOMParser().parseFromString(html, "text/html"); // página sem a lista (ex.: nada à venda)
        if (challenge) status = 429;
      } catch (e) {
        if (cancelled()) break;
        status = 0;
        console.warn("[FM] erro de rede em", url, e);
      } finally {
        clearTimeout(timer);
        request = null;
      }
      if (status === 429 || status === 503 || status === 403) {
        throttles++;
        if (++slow > 5) return null;
        delay = Math.min(MAX_DELAY, Math.max(delay * 1.5, 1500));
        await waitWithCountdown(backoff, "A MYP pediu para ir mais devagar.");
        backoff = Math.min(backoff * 2, 5 * 60 * 1000);
        continue;
      }
      if (++errors >= 4) return null;
      await waitWithCountdown(5000 * errors, `Erro ${status || "de rede"}.`);
    }
    return null;
  };

  type Hit = Omit<MarketPrint, "offers" | "totalOffers" | "fmIds"> & { quantity: number; lowest: number | null };

  const parseSearch = (doc: Document): Hit[] =>
    [...doc.querySelectorAll("#produtos-lista-principal > li.stream-item")].flatMap((li) => {
      const card = li.querySelector(".card");
      const printId = card?.getAttribute("data-ga-item-id") ?? "";
      if (!printId.startsWith("yugioh_")) return []; // playmat, deck, sleeve...
      const link = li.querySelector<HTMLAnchorElement>("a.card-img-link");
      const h3 = li.querySelector(".card-name h3");
      const title = h3?.getAttribute("title") ?? text(h3);
      return [
        {
          printId,
          // algumas edições não têm o nome original preenchido; aí o título já vem em inglês
          nameEn: text(li.querySelector(".nome-original")) || title,
          namePt: title,
          setCode: text(li.querySelector(".card-edicao")),
          setName: li.querySelector(".card-edicao")?.getAttribute("title") ?? "",
          url: link ? new URL(link.getAttribute("href")!, location.origin).href : "",
          image: li.querySelector<HTMLImageElement>("img.card-thumb")?.getAttribute("src") ?? "",
          quantity: Number(text(li.querySelector(".quantidade-num"))) || 0,
          lowest: parsePrice(text(li.querySelector(".card-preco"))),
        },
      ];
    });

  const parseOffers = (doc: Document): { offers: MarketOffer[]; total: number | null } => {
    const { names } = input.languages;
    const offers: MarketOffer[] = [];
    for (const box of ["#pjax-estoque-certificados", "#pjax-estoque-outros"])
      for (const tr of doc.querySelectorAll(`${box} tbody tr[data-key]`)) {
        const chip = tr.querySelector(".qualidade-texto [title]");
        const [rarity, ...printing] = text(tr.querySelector("td.estoque-lista-nomeenfoil")).split(/\s*,\s*/);
        offers.push({
          stockId: tr.getAttribute("data-key") ?? "",
          store: text(tr.querySelector("a.nome-vendedor-apelido")),
          rarity,
          printing: printing.join(", "),
          condition: chip?.getAttribute("title") ?? text(chip),
          language: tr.querySelector(".flag-icon")?.getAttribute("title") ?? "",
          price: parsePrice(text(tr.querySelector("td.estoque-lista-precoestoque"))),
          quantity: parseInt(text(tr.querySelector("td.estoque-lista-quantidadeestoque")), 10) || null,
        });
      }
    const tab = [...doc.querySelectorAll("button, a, [role=tab]")].find((e) => /^\s*Ofertas\s*\(\d+\)/.test(e.textContent ?? ""));
    const m = tab?.textContent?.match(/\((\d+)\)/);
    return { offers: offers.filter((o) => o.stockId && o.store && (!names.length || !o.language || names.includes(o.language))), total: m ? Number(m[1]) : null };
  };

  /** A edição pode servir para alguma das cartas? (descarta só arte alternativa confirmada) */
  const artMayMatch = (fmIds: number[], printId: string) =>
    fmIds.some((id) => matcher.artStatus(id, { printId, rarity: "" }, input.art) !== "alt");

  /** Uma carta: busca + edições. false = alguma página não veio (a carta entra em "com erro"). */
  const scanCard = async ({ q, fmIds }: ScanQuery): Promise<boolean> => {
    const { maxPages } = input;
    {
      // 1) busca geral: edições com esse nome que têm algo à venda
      const hits = new Map<string, Hit>();
      let ok = true;
      progress.step = "procurando as edições à venda";
      report();
      for (let page = 1; page <= maxPages && !cancelled(); page++) {
        const url =
          `/yugioh?ProdutoSearch%5Bquery%5D=${encodeURIComponent(q)}&ProdutoSearch%5BexibirSomenteVenda%5D=1` +
          input.languages.ids.map((id) => `&ProdutoSearch%5BidiomasSelecionados%5D%5B%5D=${id}`).join("") +
          (page > 1 ? `&page=${page}` : "");
        const doc = await fetchDoc(url, "produtos-lista-principal");
        if (!doc) {
          ok = false;
          break;
        }
        const items = doc.querySelectorAll("#produtos-lista-principal > li.stream-item").length;
        for (const h of parseSearch(doc))
          if (norm(h.nameEn) === norm(q) && h.quantity > 0 && !hits.has(h.printId)) hits.set(h.printId, h);
        await sleep(delay);
        if (items < 20) break; // última página
      }
      // 2) página de cada edição: ofertas de todas as lojas. As 2 mais baratas vão primeiro, para
      // o menor preço da carta nunca ficar de fora; depois, as com mais unidades.
      const byQty = [...hits.values()].sort((a, b) => b.quantity - a.quantity);
      const cheapest = byQty
        .filter((h) => h.lowest != null && artMayMatch(fmIds, h.printId))
        .sort((a, b) => a.lowest! - b.lowest!)
        .slice(0, 2);
      const usable = byQty.filter((h) => !prints.has(h.printId) && artMayMatch(fmIds, h.printId)).length;
      const toOpen = Math.min(input.maxPrints, usable);
      let opened = 0;
      for (const h of new Set([...cheapest, ...byQty])) {
        if (cancelled()) break;
        const prev = prints.get(h.printId);
        if (prev) {
          prev.fmIds = [...new Set([...prev.fmIds, ...fmIds])];
          continue;
        }
        if (!artMayMatch(fmIds, h.printId)) continue;
        if (opened++ >= input.maxPrints) break;
        progress.step = `lendo as ofertas da edição ${opened} de ${toOpen}${h.setCode ? ` (${h.setCode})` : ""}`;
        report();
        const doc = await fetchDoc(h.url, "estoque-lista-precoestoque");
        await sleep(delay);
        if (!doc) {
          ok = false;
          continue;
        }
        const { offers, total } = parseOffers(doc);
        if (!offers.length) continue;
        const { quantity: _q, lowest: _l, ...rest } = h;
        prints.set(h.printId, { ...rest, fmIds: [...fmIds], offers, totalOffers: total });
        offerCount += offers.length;
        offers.forEach((o) => stores.add(o.store));
        report();
      }
      return ok;
    }
  };

  /** Põe a carta terminada no topo das recentes. */
  const remember = ({ q, fmIds }: ScanQuery, ok: boolean) => {
    const offers = [...prints.values()].filter((p) => p.fmIds.includes(fmIds[0])).flatMap((p) => p.offers);
    const prices = offers.flatMap((o) => (o.price == null ? [] : [o.price]));
    progress.recent = [
      { fmId: fmIds[0], q, ok, offers: offers.length, lowest: prices.length ? Math.min(...prices) : null },
      ...progress.recent.filter((r) => r.q !== q),
    ].slice(0, 8);
  };

  const run = async (): Promise<MarketScanResult> => {
    const { queries } = input;
    const tick = setInterval(report, 1000); // o painel anda mesmo com uma página lenta
    let streak = 0; // cartas seguidas com erro
    for (let i = 0; i < queries.length && !cancelled(); i++) {
      progress.i = i;
      progress.q = queries[i].q;
      progress.fmId = queries[i].fmIds[0] ?? null;
      report();
      const ok = await scanCard(queries[i]);
      if (cancelled()) break;
      remember(queries[i], ok);
      if (ok) {
        done.push(queries[i].q);
        streak = 0;
      } else {
        failed.push(queries[i].q);
        // várias seguidas: a MYP deve estar bloqueando; espera bem mais antes de seguir
        if (++streak >= 3) {
          await waitWithCountdown(10 * 60_000, "Várias cartas seguidas falharam: a MYP pode estar bloqueando.");
          streak = 0;
        }
      }
      report();
    }
    // no fim, repete uma vez as que deram erro
    if (failed.length && !cancelled()) {
      progress.phase = "retry";
      await waitWithCountdown(60_000, `${failed.length} ${failed.length === 1 ? "carta deu" : "cartas deram"} erro.`);
      for (const q of [...failed]) {
        if (cancelled()) break;
        const query = queries.find((x) => x.q === q)!;
        progress.q = q;
        progress.fmId = query.fmIds[0] ?? null;
        report();
        if (await scanCard(query)) {
          remember(query, true);
          failed.splice(failed.indexOf(q), 1);
          done.push(q);
        }
      }
    }
    clearInterval(tick);
    progress.i = progress.n;
    const result: MarketScanResult = {
      type: "fm-myp-market",
      scannedAt: new Date().toISOString(),
      prints: [...prints.values()],
      failed,
      done,
      ...(cancelled() ? { partial: true } : {}),
    };
    w.__fmMarketResult = result;
    report();
    if (input.ui && !panel?.isConnected) return result; // fechado pelo usuário
    const json = JSON.stringify(result);
    render(
      `<div>${result.partial ? "Interrompido. " : "Pronto! "}<b>${stores.size}</b> lojas com ofertas de <b>${new Set(result.prints.flatMap((p) => p.fmIds)).size}</b> cartas que faltam ` +
        `(${result.prints.length} edições, ${offerCount} ofertas).</div>` +
        (failed.length ? `<div style="margin-top:6px;color:#f0a0a0">Não deu para buscar ${failed.length}: ${failed.map(esc).join(", ")}.</div>` : "") +
        `<button id="fm-market-copy" style="margin:10px 0;width:100%;padding:8px;background:#c9a227;color:#111;border:0;border-radius:6px;font-weight:600;cursor:pointer">Copiar resultado (JSON)</button>` +
        `<div style="color:#9aa">No app: <b>Comprar → Melhores lojas → Colar resultado</b>.</div>`,
    );
    panel?.querySelector("#fm-market-copy")?.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      try {
        await navigator.clipboard.writeText(json);
        btn.textContent = "Copiado ✓";
      } catch {
        prompt("Copie o JSON abaixo:", json);
      }
    });
    return result;
  };
  return run();
}

/** Edições abertas por carta, no máximo (cada uma é uma requisição). */
export const MAX_PRINTS = 6;

/** Estimativa em minutos: busca (~1,5 página) + até MAX_PRINTS edições por carta, ~1,3 s cada. */
export const marketMinutes = (cards: number) => Math.ceil((cards * (1.5 + MAX_PRINTS * 0.8) * 1.3) / 60);

/**
 * Código que roda numa página da MYP. `ui: true` (console) mostra um painel com o botão de
 * copiar o JSON; `ui: false` (desktop) só devolve o resultado (a expressão é uma Promise).
 */
export function buildMarketScript(
  queries: ScanQuery[],
  art: ArtPrints,
  opts: { ui: boolean; languages: string[]; delayMs?: number; maxPages?: number; maxPrints?: number },
): string {
  const wanted = new Set(queries.flatMap((q) => q.fmIds));
  const input: MarketInput = {
    queries,
    art: { cards: Object.fromEntries(Object.entries(art.cards).filter(([id]) => wanted.has(Number(id)))) },
    delayMs: opts.delayMs ?? 1000,
    maxPages: opts.maxPages ?? 3,
    maxPrints: opts.maxPrints ?? MAX_PRINTS,
    languages: acceptedLanguages(opts.languages),
    ui: opts.ui,
  };
  return `(${mypMarketScan.toString()})(${JSON.stringify(input)}, (${createArtMatcher.toString()})());`;
}

/** Ofertas do scan do mercado no formato de anúncio usado pela tabela de "Uma loja". */
export function marketListings(prints: MarketPrint[]) {
  return prints.flatMap((p) =>
    p.offers.map((o) => ({
      store: o.store,
      stockId: o.stockId,
      printId: p.printId,
      fmIds: p.fmIds,
      nameEn: p.nameEn,
      namePt: p.namePt,
      setCode: p.setCode,
      setName: p.setName,
      rarity: o.rarity,
      condition: o.condition,
      language: o.language,
      printing: o.printing ?? "",
      price: o.price,
      quantity: o.quantity,
      url: p.url,
      image: p.image,
    })),
  );
}
