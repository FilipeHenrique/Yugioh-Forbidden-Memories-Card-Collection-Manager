/**
 * Script que roda NO NAVEGADOR DO USUÁRIO, na página de uma loja da MYP Cards
 * (ex.: https://mypcards.com/NomeDaLoja). Ele usa a busca da própria loja para cada
 * carta que falta e mostra um painel com o resultado e um botão para copiar o JSON,
 * que depois é importado no app.
 *
 * Rodar dentro da página (mesma origem, sessão do usuário) evita precisar de backend
 * e respeita a proteção da MYP — as buscas são as mesmas que você faria à mão,
 * feitas uma de cada vez com um intervalo entre elas.
 *
 * IMPORTANTE: `mypScanner` é serializada com Function.toString(), então precisa ser
 * autocontida (sem imports nem referências a nada fora dela).
 */
import type { ScanQuery } from "./types";
import { acceptedLanguages, RARITY_RANKS, type MypPrefs } from "./prefs";
import { createArtMatcher, type ArtPrints } from "./artKey";

type ArtMatcher = ReturnType<typeof createArtMatcher>;

type ScannerInput = {
  queries: ScanQuery[];
  prefs: MypPrefs;
  rarityRanks: [string, number][];
  /** Nomes dos idiomas aceitos (vazio = qualquer um). */
  languages: string[];
  /** Mapa de artes só das cartas buscadas (as demais têm arte única). */
  art: ArtPrints;
  delayMs: number;
  maxPages: number;
};

function mypScanner(input: ScannerInput, matcher: ArtMatcher) {
  const store = location.hostname.endsWith("mypcards.com") ? location.pathname.split("/")[1] : "";
  if (!store) {
    alert("Abra a página de uma loja da MYP Cards (ex.: https://mypcards.com/NomeDaLoja) e rode de novo.");
    return;
  }

  // Nome exato (com parênteses): "Dark Magician (9th artwork)" é arte alternativa e não conta.
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/\bb\.\s*/g, "black ")
      .replace(/[^a-z0-9]/g, "");
  const text = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  const esc = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const parsePrice = (s: string) => {
    const m = s.replace(/\./g, "").match(/(\d+),(\d{2})/);
    return m ? Number(`${m[1]}.${m[2]}`) : null;
  };

  // ---- painel ----
  document.getElementById("fm-scan-panel")?.remove();
  const panel = document.createElement("div");
  panel.id = "fm-scan-panel";
  panel.style.cssText =
    "position:fixed;top:16px;right:16px;z-index:2147483647;width:380px;max-height:80vh;overflow:auto;" +
    "background:#14161c;color:#e8e8ea;font:13px/1.4 system-ui,sans-serif;border:1px solid #3a3f4b;" +
    "border-radius:10px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.5)";
  document.body.appendChild(panel);
  let cancelled = false;
  const render = (html: string) => {
    panel.innerHTML =
      `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">` +
      `<b>FM Collection · ${esc(store)}</b><button id="fm-scan-close" style="background:none;border:0;color:#aaa;font-size:18px;cursor:pointer">×</button></div>` +
      html;
    panel.querySelector("#fm-scan-close")!.addEventListener("click", () => {
      cancelled = true;
      panel.remove();
    });
  };

  type Listing = {
    stockId: string; printId: string; fmIds: number[]; nameEn: string; namePt: string; setCode: string; setName: string;
    rarity: string; condition: string; language: string; printing: string; price: number | null;
    quantity: number | null; url: string; image: string;
  };
  const found = new Map<string, Listing>();

  const parsePage = (html: string): Listing[] => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return [...doc.querySelectorAll("#produtos-lista-principal > li.stream-item")].map((li) => {
      const link = li.querySelector<HTMLAnchorElement>("a.card-img-link");
      const qual = li.querySelectorAll(".card-qualidade > span");
      const chip = li.querySelector(".card-qualidade [class*=chip]");
      return {
        stockId: li.querySelector<HTMLElement>("[data-idestoque]")?.dataset.idestoque ?? li.getAttribute("data-key") ?? "",
        printId: li.querySelector(".card")?.getAttribute("data-ga-item-id") ?? "",
        fmIds: [],
        nameEn: text(li.querySelector(".nome-original")),
        namePt: text(li.querySelector(".card-name h3")),
        setCode: text(li.querySelector(".card-edicao")),
        setName: li.querySelector(".card-edicao")?.getAttribute("title") ?? "",
        rarity: qual.length ? qual[qual.length - 1].getAttribute("title") ?? text(qual[qual.length - 1]) : "",
        condition: chip?.getAttribute("title") ?? text(chip),
        language: li.querySelector(".flag-icon")?.getAttribute("title") ?? "",
        printing: text(li.querySelector(".card-printing")),
        price: parsePrice(text(li.querySelector(".card-preco"))),
        quantity: Number(text(li.querySelector(".quantidade-num"))) || null,
        url: link ? new URL(link.getAttribute("href")!, location.origin).href : "",
        image: li.querySelector<HTMLImageElement>("img.card-thumb")?.getAttribute("src") ?? "",
      };
    });
  };

  // Ritmo adaptativo: sobe quando a MYP responde 429 e desce devagar quando volta ao normal.
  let delay = input.delayMs;
  const MAX_DELAY = 8000;
  let throttles = 0;
  const failed: string[] = [];
  let progress = { i: 0, q: "" };

  /** Cartas do FM diferentes com pelo menos um anúncio (o que importa para a coleção). */
  const cardsFound = () => new Set([...found.values()].flatMap((l) => l.fmIds)).size;

  const showProgress = (extra = "") => {
    const { i, q } = progress;
    const n = input.queries.length;
    render(
      `<div>Buscando ${i + 1}/${n}: <i>${esc(q)}</i></div>` +
        `<div style="margin-top:6px;height:6px;background:#2a2e38;border-radius:3px"><div style="height:100%;width:${((i / n) * 100).toFixed(1)}%;background:#c9a227;border-radius:3px"></div></div>` +
        `<div style="margin-top:6px;color:#9aa"><b style="color:#e8e8ea">${cardsFound()}</b> ${cardsFound() === 1 ? "carta encontrada" : "cartas encontradas"} (${found.size} anúncios) · intervalo ${(delay / 1000).toFixed(1)}s` +
        `${throttles ? ` · ${throttles} pausas por excesso de requisições` : ""}${failed.length ? ` · ${failed.length} com erro` : ""}</div>` +
        extra,
    );
  };

  /** Espera `ms` mostrando a contagem regressiva; retorna cedo se cancelar. */
  const waitWithCountdown = async (ms: number, why: string) => {
    const end = Date.now() + ms;
    while (!cancelled && Date.now() < end) {
      const left = Math.ceil((end - Date.now()) / 1000);
      showProgress(`<div style="margin-top:8px;padding:8px;border-radius:6px;background:#3a2a10;color:#f0c674">${why} Tentando de novo em <b>${left}s</b>…</div>`);
      await sleep(Math.min(1000, end - Date.now()));
    }
  };

  /**
   * Busca uma página. Em 429/503 (excesso de requisições) espera e repete A MESMA página
   * até passar — nunca pula carta por isso. Outros erros: até 4 tentativas.
   * Retorna null só se desistiu (erro persistente ou cancelado).
   */
  const fetchPage = async (url: string): Promise<Listing[] | null> => {
    let backoff = 15000;
    let errors = 0;
    while (!cancelled) {
      let status = 0;
      try {
        const res = await fetch(url, { credentials: "include" });
        status = res.status;
        if (res.ok) {
          const html = await res.text();
          // às vezes o limite vem como página 200 de desafio/bloqueio, sem a lista
          if (!html.includes("produtos-lista-principal") && /too many requests|cf-challenge|attention required/i.test(html))
            status = 429;
          else {
            delay = Math.max(input.delayMs, delay * 0.95); // volta ao normal aos poucos
            return parsePage(html);
          }
        }
      } catch (e) {
        console.warn("[FM] erro de rede em", url, e);
      }
      if (status === 429 || status === 503) {
        throttles++;
        delay = Math.min(MAX_DELAY, Math.max(delay * 1.5, 1500));
        await waitWithCountdown(backoff, "A MYP pediu para ir mais devagar (muitas requisições).");
        backoff = Math.min(backoff * 2, 5 * 60 * 1000);
        continue;
      }
      if (++errors >= 4) {
        console.warn("[FM] desisti de", url, "status", status);
        return null;
      }
      await waitWithCountdown(5000 * errors, `Erro ${status || "de rede"}.`);
    }
    return null;
  };

  const run = async () => {
    const { queries, maxPages } = input;
    for (let i = 0; i < queries.length && !cancelled; i++) {
      const { q, fmIds } = queries[i];
      progress = { i, q };
      showProgress();
      const seen = new Set<string>();
      for (let page = 1; page <= maxPages && !cancelled; page++) {
        const url = `/${store}/yugioh?PastaSearch%5Bquery%5D=${encodeURIComponent(q)}${page > 1 ? `&page=${page}` : ""}`;
        const items = await fetchPage(url);
        if (items == null) {
          if (!cancelled) failed.push(q);
          break;
        }
        const fresh = items.filter((it) => it.stockId && !seen.has(it.stockId));
        fresh.forEach((it) => seen.add(it.stockId));
        for (const it of fresh) {
          if (norm(it.nameEn) !== norm(q)) continue;
          const prev = found.get(it.stockId);
          if (prev) prev.fmIds = [...new Set([...prev.fmIds, ...fmIds])];
          else found.set(it.stockId, { ...it, fmIds: [...fmIds] });
        }
        await sleep(delay);
        if (fresh.length < 20) break; // última página da busca
      }
    }

    const result = {
      type: "fm-myp-scan",
      store,
      scannedAt: new Date().toISOString(),
      listings: [...found.values()],
      failed,
    };
    (window as unknown as { __fmScan: unknown }).__fmScan = result;
    const json = JSON.stringify(result);
    // Melhor anúncio de cada carta segundo as preferências (o JSON leva todos).
    const { prefs, rarityRanks } = input;
    const rank = (r: string) => {
      const s = r.toLowerCase();
      let best = 0;
      for (const [k, v] of rarityRanks) if (s.includes(k) && v > best) best = v;
      return best;
    };
    const cond = (c: string) => c.split(/\s|-/)[0].toUpperCase();
    const price = (l: Listing) => l.price ?? Number.MAX_SAFE_INTEGER;
    const ok = (l: Listing) =>
      (!prefs.conditions.length || prefs.conditions.includes(cond(l.condition))) &&
      (!input.languages.length || !l.language || input.languages.includes(l.language)) &&
      (prefs.maxPrice == null || (l.price != null && l.price <= prefs.maxPrice));
    const cmp = (a: Listing, b: Listing) =>
      prefs.prefer === "rarity"
        ? rank(b.rarity) - rank(a.rarity) || price(a) - price(b)
        : price(a) - price(b) || rank(b.rarity) - rank(a.rarity);
    const best = new Map<number, Listing>();
    // Arte: descarta impressões com outra arte (e as não verificadas, se pedido).
    const artOk = (id: number, l: Listing) => {
      const st = matcher.artStatus(id, l, input.art);
      return st !== "alt" && !(st === "unknown" && prefs.hideUnverifiedArt);
    };
    for (const l of result.listings.filter(ok))
      for (const id of l.fmIds) {
        if (!artOk(id, l)) continue;
        const cur = best.get(id);
        if (!cur || cmp(l, cur) < 0) best.set(id, l);
      }
    const picks = [...best.values()];
    const total = picks.reduce((s, l) => s + (l.price ?? 0), 0);
    const rows = picks
      .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
      .map(
        (l) =>
          `<li style="margin:2px 0"><a href="${esc(l.url)}" target="_blank" style="color:#e6c14a">${esc(l.nameEn)}</a> ` +
          `<span style="color:#9aa">${esc(l.setCode)} · ${esc(l.rarity)} · ${esc(cond(l.condition))} · R$ ${l.price?.toFixed(2) ?? "?"}</span></li>`,
      )
      .join("");
    const filterDesc =
      `${prefs.conditions.length ? prefs.conditions.join("/") : "qualquer estado"}` +
      `${input.languages.length ? ` · ${input.languages.filter((x) => x !== "Português-Inglês").join("/")}` : ""}` +
      `${prefs.maxPrice != null ? ` · até R$ ${prefs.maxPrice}` : ""}` +
      ` · ${prefs.prefer === "rarity" ? "maior raridade" : "mais barato"}` +
      ` · só a arte do FM`;
    render(
      `<div>${cancelled ? "Interrompido. " : "Pronto! "}<b>${best.size}</b> ${best.size === 1 ? "carta que falta atende" : "cartas que faltam atendem"} aos filtros ` +
        `(${esc(filterDesc)}), total <b>R$ ${total.toFixed(2)}</b>.</div>` +
        `<div style="color:#9aa;margin-top:4px">${cardsFound()} ${cardsFound() === 1 ? "carta" : "cartas"} com anúncio na loja (${result.listings.length} anúncios no total). No app dá para mudar os filtros sem escanear de novo.</div>` +
        (failed.length
          ? `<div style="margin-top:6px;color:#f0a0a0">Não consegui buscar ${failed.length} carta(s) por erro persistente: ${failed.map(esc).join(", ")}. Rode de novo mais tarde só com elas (marque como ★ Quero).</div>`
          : "") +
        `<button id="fm-scan-copy" style="margin:10px 0;width:100%;padding:8px;background:#c9a227;color:#111;border:0;border-radius:6px;font-weight:600;cursor:pointer">Copiar resultado (JSON)</button>` +
        `<div style="color:#9aa;margin-bottom:6px">No app: <b>Comprar → Colar resultado</b>.</div>` +
        `<ul style="padding-left:16px;margin:0">${rows}</ul>`,
    );
    panel.querySelector("#fm-scan-copy")!.addEventListener("click", async (ev) => {
      const btn = ev.currentTarget as HTMLButtonElement;
      try {
        await navigator.clipboard.writeText(json);
        btn.textContent = "Copiado ✓";
      } catch {
        prompt("Copie o JSON abaixo:", json);
      }
    });
  };
  run();
}

/** Gera o código para colar no console (F12) da página da loja. */
export function buildScannerScript(
  queries: ScanQuery[],
  prefs: MypPrefs,
  art: ArtPrints,
  opts?: { delayMs?: number; maxPages?: number },
): string {
  const wanted = new Set(queries.flatMap((q) => q.fmIds));
  const input: ScannerInput = {
    queries,
    prefs,
    rarityRanks: RARITY_RANKS,
    languages: acceptedLanguages(prefs.languages).names,
    art: { cards: Object.fromEntries(Object.entries(art.cards).filter(([id]) => wanted.has(Number(id)))) },
    delayMs: opts?.delayMs ?? 1000,
    maxPages: opts?.maxPages ?? 3,
  };
  return `(${mypScanner.toString()})(${JSON.stringify(input)}, (${createArtMatcher.toString()})());`;
}
