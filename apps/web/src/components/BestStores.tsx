/**
 * "Melhores lojas": varre a MYP inteira para as cartas que faltam e mostra quais lojas
 * têm mais delas, com o custo. Clicar numa loja abre a lista dela como em "Uma loja".
 *
 * No desktop o scan roda numa janela escondida da MYP (apps/desktop/src/main.ts); na web,
 * o script é colado no console de uma página da MYP e o resultado colado de volta aqui.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { artPrints, cardById, imageUrl, normName, shopName } from "../data";
import { artStatus } from "../myp/artKey";
import {
  buildMarketScript, marketListings, marketMinutes, MAX_PRINTS,
  type MarketProgress, type MarketScanResult, type MarketSnapshot,
} from "../myp/marketScanner";
import type { ScanQuery } from "../myp/types";
import { compareListings, matchesPrefs, type MypPrefs } from "../myp/prefs";
import type { MypListing } from "../myp/types";
import type { MarketScan } from "../storage";
import type { AppActions } from "../useAppState";
import { desktop } from "../desktop";
import { useToast } from "./Toast";
import { ago, brl, BoxesBar, FilterBar, LanguageChips, queriesFor, ScanTable, type Scope } from "./MypView";

type StoreListing = MypListing & { store: string };

type StoreRank = {
  store: string;
  /** Melhor anúncio de cada carta que falta, nessa loja. */
  best: Map<number, StoreListing>;
  cost: number;
  listings: StoreListing[];
};

/**
 * Progresso do scan do desktop fora do componente: trocar de tela no meio não perde o
 * andamento, e o resultado é guardado no estado mesmo assim.
 */
let scanProgress: MarketProgress | null = null;
const progressSubs = new Set<() => void>();
const setScanProgress = (p: MarketProgress | null) => {
  scanProgress = p;
  progressSubs.forEach((f) => f());
};
export const useScanProgress = () =>
  useSyncExternalStore(
    (cb) => {
      progressSubs.add(cb);
      return () => progressSubs.delete(cb);
    },
    () => scanProgress,
  );

/** "fresh" = busca nova (o resultado final substitui o anterior); "merge" = continuar/repetir erros (junta). */
type RunMode = "fresh" | "merge";

/**
 * Junta o que a busca já achou com o scan de antes. Usado a cada checkpoint (30 s) e no fim:
 * o estado vai para o banco, então fechar o app no meio deixa "Continuar" de onde parou.
 */
function combine(base: MarketScan | null, names: string[], snap: MarketSnapshot, mode: RunMode, final: boolean): MarketScan {
  const finished = new Set([...snap.done, ...snap.failed]);
  const notYet = names.filter((n) => !finished.has(n));
  const fresh = new Set(snap.prints.map((p) => p.printId));
  const replaceAll = mode === "fresh" && final && notYet.length === 0;
  const prints = replaceAll || !base ? snap.prints : [...snap.prints, ...base.prints.filter((p) => !fresh.has(p.printId))];
  const done = new Set(snap.done);
  const keepOld = (list: string[] | undefined) => (mode === "merge" ? (list ?? []).filter((n) => !names.includes(n) && !done.has(n)) : []);
  const failed = [...new Set([...keepOld(base?.failed), ...snap.failed])];
  const pending = [...new Set([...keepOld(base?.pending), ...notYet])];
  return {
    scannedAt: new Date().toISOString(),
    prints,
    failed,
    ...(pending.length ? { partial: true, pending } : {}),
  };
}

/**
 * Roda a busca no desktop. Fica fora dos componentes: continua (e salva) mesmo se a tela
 * de Melhores lojas for fechada no meio.
 */
async function runDesktopScan(app: AppActions, queries: ScanQuery[], mode: RunMode, toast: (msg: string) => void) {
  if (!desktop || !queries.length || scanProgress) return;
  // busca nova: a atual vai para o histórico (dá para voltar a ela se clicou sem querer)
  const base = mode === "fresh" ? null : app.state.market;
  if (mode === "fresh") app.archiveMarket();
  const names = queries.map((q) => q.q);
  const empty: MarketSnapshot = { prints: [], failed: [], done: [] };
  // já marca tudo como pendente: se o app fechar antes do 1º checkpoint, "Continuar" sabe o que falta
  app.setMarket(combine(base, names, empty, mode, false));
  setScanProgress({
    i: 0, n: queries.length, q: queries[0].q, done: 0, etaSec: null, elapsedSec: 0, paused: false, phase: "scan",
    prints: 0, offers: 0, stores: 0, throttles: 0, failed: 0, waiting: "",
    fmId: queries[0].fmIds[0] ?? null, step: "abrindo a MYP", quietSec: 0, recent: [],
  });
  const offProgress = desktop.onMarketProgress(setScanProgress);
  const offCheckpoint = desktop.onMarketCheckpoint((snap) => app.setMarket(combine(base, names, snap, mode, false)));
  try {
    const reply = await desktop.marketScan(buildMarketScript(queries, artPrints, { ui: false, languages: app.state.mypPrefs.languages }));
    if (!reply.ok) toast(`A busca parou: ${reply.error}. O que já tinha sido encontrado ficou salvo.`);
    else if (reply.result) {
      const r = reply.result;
      const m = combine(base, names, { prints: r.prints, failed: r.failed, done: r.done ?? [] }, mode, true);
      app.setMarket(m);
      toast(
        m.pending?.length
          ? `Busca parada: faltam ${m.pending.length} cartas, dá para continuar depois`
          : m.failed.length
            ? `Pronto! ${m.failed.length} cartas deram erro mesmo depois de repetir`
            : "Pronto! Ranking das lojas atualizado",
      );
    }
  } finally {
    offProgress();
    offCheckpoint();
    setScanProgress(null);
  }
}

/** "1h05", "12 min", "40s". */
export const fmtDuration = (sec: number) =>
  sec < 60
    ? `${Math.max(1, Math.round(sec))}s`
    : sec < 3600
      ? `${Math.round(sec / 60)} min`
      : `${Math.floor(sec / 3600)}h${String(Math.round((sec % 3600) / 60)).padStart(2, "0")}`;

/** Cartas que ainda faltam na coleção, só com os nomes pedidos (continuar / repetir erros). */
const queriesNamed = (app: AppActions, names: string[]) => {
  const want = new Set(names);
  return queriesFor(app, "missing").filter((q) => want.has(q.q));
};

/** Quantas lojas a combinação sugerida usa, no máximo. */
const MAX_COMBO = 5;

/** Anúncios que servem (estado, preço, arte) agrupados por loja, do que tem mais cartas para o que tem menos. */
function rankStores(market: MarketScan, collection: Record<number, number>, prefs: MypPrefs) {
  const cmp = compareListings(prefs);
  const byStore = new Map<string, StoreRank>();
  const wanted = new Set<number>();
  for (const l of marketListings(market.prints) as StoreListing[]) {
    if (!matchesPrefs(l, prefs)) continue;
    for (const id of l.fmIds) {
      const c = cardById.get(id);
      if (!c || collection[id] || normName(l.nameEn) !== normName(shopName(c))) continue;
      const art = artStatus(id, l, artPrints);
      if (art === "alt" || (art === "unknown" && prefs.hideUnverifiedArt)) continue;
      wanted.add(id);
      let r = byStore.get(l.store);
      if (!r) byStore.set(l.store, (r = { store: l.store, best: new Map(), cost: 0, listings: [] }));
      if (!r.listings.includes(l)) r.listings.push(l);
      const cur = r.best.get(id);
      if (!cur || cmp(l, cur) < 0) r.best.set(id, l);
    }
  }
  const ranks = [...byStore.values()];
  for (const r of ranks) r.cost = [...r.best.values()].reduce((s, l) => s + (l.price ?? 0), 0);
  ranks.sort((a, b) => b.best.size - a.best.size || a.cost - b.cost || a.store.localeCompare(b.store));
  return { ranks, wanted };
}

/**
 * Combinação gulosa: pega a loja que cobre mais cartas ainda não cobertas (empate: a mais
 * barata nessas cartas), até MAX_COMBO lojas ou até a próxima acrescentar menos de 2.
 */
function suggestCombo(ranks: StoreRank[]) {
  const covered = new Map<number, number>(); // carta → preço escolhido
  const picks: { store: string; added: number }[] = [];
  const pool = [...ranks];
  while (picks.length < MAX_COMBO) {
    let best: { r: StoreRank; added: number; cost: number } | null = null;
    for (const r of pool) {
      let added = 0;
      let cost = 0;
      for (const [id, l] of r.best)
        if (!covered.has(id)) {
          added++;
          cost += l.price ?? 0;
        }
      if (added && (!best || added > best.added || (added === best.added && cost < best.cost))) best = { r, added, cost };
    }
    if (!best || (picks.length > 0 && best.added < 2)) break;
    picks.push({ store: best.r.store, added: best.added });
    pool.splice(pool.indexOf(best.r), 1);
    for (const [id, l] of best.r.best) if (!covered.has(id)) covered.set(id, l.price ?? 0);
  }
  // custo final: cada carta na loja mais barata entre as escolhidas
  const chosen = ranks.filter((r) => picks.some((p) => p.store === r.store));
  let total = 0;
  for (const id of covered.keys()) total += Math.min(...chosen.filter((r) => r.best.has(id)).map((r) => r.best.get(id)!.price ?? 0));
  return { picks, cards: covered.size, total };
}

type RankKey = "store" | "cards" | "cost" | "avg";
/** Colunas do ranking; `dir` é o sentido do primeiro clique (mais cartas, mais barato). */
const RANK_COLUMNS: { key: RankKey; label: string; right: boolean; dir: 1 | -1 }[] = [
  { key: "store", label: "Loja", right: false, dir: 1 },
  { key: "cards", label: "Cartas", right: true, dir: -1 },
  { key: "cost", label: "Custo", right: true, dir: 1 },
  { key: "avg", label: "Média", right: true, dir: 1 },
];
const RANK_COMPARE: Record<RankKey, (a: StoreRank, b: StoreRank) => number> = {
  store: (a, b) => a.store.localeCompare(b.store, "pt-BR", { sensitivity: "base" }),
  cards: (a, b) => a.best.size - b.best.size,
  cost: (a, b) => a.cost - b.cost,
  avg: (a, b) => a.cost / a.best.size - b.cost / b.best.size,
};

export function BestStores({ app }: { app: AppActions }) {
  const { market, mypPrefs: prefs, collection } = app.state;
  const [open, setOpen] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const progress = useScanProgress();
  const running = progress != null;
  const toast = useToast();
  const pendingQ = useMemo(() => queriesNamed(app, market?.pending ?? []), [market?.pending, collection]); // eslint-disable-line react-hooks/exhaustive-deps
  const failedQ = useMemo(() => queriesNamed(app, market?.failed ?? []), [market?.failed, collection]); // eslint-disable-line react-hooks/exhaustive-deps

  const ranked = useMemo(() => (market ? rankStores(market, collection, prefs) : null), [market, collection, prefs]);
  const [sort, setSort] = useState<{ key: RankKey; dir: 1 | -1 }>({ key: "cards", dir: -1 });
  // empate mantém a ordem do ranking (mais cartas, depois mais barata)
  const sorted = useMemo(
    () => (ranked ? [...ranked.ranks].sort((a, b) => sort.dir * RANK_COMPARE[sort.key](a, b)) : []),
    [ranked, sort],
  );
  const combo = useMemo(() => (ranked ? suggestCombo(ranked.ranks) : null), [ranked]);
  const opened = open && ranked?.ranks.find((r) => r.store === open);

  if (opened && market)
    return (
      <div className="best-stores">
        <div className="store-chips">
          <button className="link-btn" onClick={() => setOpen(null)}>
            ← ranking
          </button>
          <span className="store-chip on">
            <button>
              {opened.store} <small>· {opened.best.size} cartas</small>
            </button>
          </span>
          <a className="open-store" href={`https://mypcards.com/${opened.store}`} target="_blank" rel="noreferrer">
            abrir {opened.store} na MYP ↗
          </a>
        </div>
        <p className="hint best-note">
          Só as ofertas mais baratas de cada edição (a MYP mostra ~20 por edição). Para ver tudo o que a loja tem, use{" "}
          <b>Uma loja</b>.
        </p>
        <FilterBar prefs={prefs} onChange={app.setMypPrefs} />
        <BoxesBar prefs={prefs} onChange={app.setMypPrefs} />
        <ScanTable key={opened.store} scan={{ store: opened.store, scannedAt: market.scannedAt, listings: opened.listings }} prefs={prefs} app={app} />
      </div>
    );

  return (
    <div className="best-stores">
      {(showForm || !market) && !running && (
        <MarketScanForm app={app} onDone={() => setShowForm(false)} canClose={!!market} />
      )}
      {running && <ProgressPanel p={progress} />}
      {!market && app.state.marketHistory.length > 0 && <HistoryPanel app={app} disabled={running} />}

      {market && ranked && combo && (
        <>
          <div className="store-chips">
            <span className="hint">
              Scan de {ago(market.scannedAt)} · {market.prints.length} edições · {ranked.ranks.length} lojas
            </span>
            {!showForm && !running && (
              <button className="store-chip add" onClick={() => setShowForm(true)} title="Começa uma busca nova do zero">
                ↻ Buscar de novo
              </button>
            )}
          </div>
          {!running && (pendingQ.length > 0 || failedQ.length > 0) && (
            <div className="resume-bar">
              {pendingQ.length > 0 && (
                <>
                  <span>
                    A última busca parou antes do fim: faltam <b>{pendingQ.length}</b> cartas (~{marketMinutes(pendingQ.length)} min).
                  </span>
                  {desktop && (
                    <button className="primary" onClick={() => runDesktopScan(app, pendingQ, "merge", toast)}>
                      Continuar de onde parou
                    </button>
                  )}
                </>
              )}
              {failedQ.length > 0 && (
                <>
                  <span title={failedQ.map((q) => q.q).join(", ")}>
                    <b>{failedQ.length}</b> {failedQ.length === 1 ? "carta deu" : "cartas deram"} erro.
                  </span>
                  {desktop && (
                    <button className="ghost" onClick={() => runDesktopScan(app, failedQ, "merge", toast)}>
                      Tentar de novo só essas
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {app.state.marketHistory.length > 0 && <HistoryPanel app={app} disabled={running} />}
          <FilterBar prefs={prefs} onChange={app.setMypPrefs} />

          {combo.picks.length > 0 && (
            <section className="card combo">
              <h2>Combinação sugerida</h2>
              <p>
                {combo.picks.map((p, i) => (
                  <span key={p.store}>
                    {i > 0 && " + "}
                    <button className="link-btn" onClick={() => setOpen(p.store)}>
                      {p.store}
                    </button>{" "}
                    <small>
                      ({i > 0 ? "+" : ""}
                      {p.added})
                    </small>
                  </span>
                ))}
              </p>
              <p className="hint">
                <b className="gold">{combo.cards}</b> de {ranked.wanted.size} cartas encontradas, por <b className="gold">{brl(combo.total)}</b>{" "}
                (cada carta na loja mais barata entre essas; sem frete).
              </p>
            </section>
          )}

          {ranked.ranks.length ? (
            <div className="listings-box">
              <table className="listings ranking">
                <thead>
                  <tr>
                    <th className="r">#</th>
                    {RANK_COLUMNS.map((c) => {
                      const on = sort.key === c.key;
                      return (
                        <th
                          key={c.key}
                          className={`sortable ${c.right ? "r" : ""} ${on ? "sorted" : ""}`}
                          aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                          onClick={() => setSort(on ? { key: c.key, dir: sort.dir === 1 ? -1 : 1 } : { key: c.key, dir: c.dir })}
                        >
                          {c.label}
                          <span className="arrow">{on ? (sort.dir === 1 ? "▲" : "▼") : "↕"}</span>
                        </th>
                      );
                    })}
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.slice(0, 100).map((r, i) => (
                    <tr key={r.store} className="clickable" onClick={() => setOpen(r.store)}>
                      <td className="r num">{i + 1}</td>
                      <td>
                        <b>{r.store}</b>
                      </td>
                      <td className="r">
                        <b className="gold">{r.best.size}</b> <small className="muted">{((r.best.size / ranked.wanted.size) * 100).toFixed(0)}%</small>
                      </td>
                      <td className="r price">{brl(r.cost)}</td>
                      <td className="r">{brl(r.cost / r.best.size)}</td>
                      <td className="r">
                        <span className="link-btn">ver lista →</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="waiting">Nenhuma oferta passa nos filtros. Tente aceitar mais estados ou idiomas ou tirar o preço máximo.</div>
          )}
          {ranked.ranks.length > 100 && <p className="hint">Mostrando as 100 primeiras de {ranked.ranks.length} lojas.</p>}
        </>
      )}
    </div>
  );
}

/** Resumo de uma busca: data, edições, lojas, cartas. */
function scanSummary(m: MarketScan) {
  const stores = new Set(m.prints.flatMap((p) => p.offers.map((o) => o.store))).size;
  const cards = new Set(m.prints.flatMap((p) => p.fmIds)).size;
  const when = new Date(m.scannedAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return { when, stores, cards };
}

/** Buscas anteriores: voltar para uma delas, ou apagar uma ou várias. */
function HistoryPanel({ app, disabled }: { app: AppActions; disabled: boolean }) {
  const history = app.state.marketHistory;
  const [sel, setSel] = useState<Set<number>>(new Set());
  const toast = useToast();
  useEffect(() => setSel(new Set()), [history]); // índices mudam quando o histórico muda
  const toggle = (i: number) =>
    setSel((p) => {
      const n = new Set(p);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  const remove = (indices: number[]) => {
    const what = indices.length === 1 ? `a busca de ${scanSummary(history[indices[0]]).when}` : `${indices.length} buscas anteriores`;
    if (!confirm(`Apagar ${what}? Não dá para desfazer.`)) return;
    app.removeHistory(indices);
    toast(indices.length === 1 ? "Busca apagada" : `${indices.length} buscas apagadas`);
  };
  return (
    <details className="card history">
      <summary>
        Buscas anteriores <small>({history.length})</small>
      </summary>
      <p className="hint">
        Cada "Buscar de novo" guarda a busca atual aqui. "Usar esta" volta para ela (a atual vem para a lista).
      </p>
      <ul>
        {history.map((m, i) => {
          const s = scanSummary(m);
          return (
            <li key={`${m.scannedAt}-${i}`}>
              <input type="checkbox" checked={sel.has(i)} onChange={() => toggle(i)} disabled={disabled} aria-label={`Selecionar a busca de ${s.when}`} />
              <span className="grow">
                <b>{s.when}</b> · {s.cards} cartas · {m.prints.length} edições · {s.stores} lojas
                {m.pending?.length ? <small className="muted"> · parou faltando {m.pending.length}</small> : null}
              </span>
              <button className="link-btn" disabled={disabled} onClick={() => app.restoreMarket(i)}>
                Usar esta
              </button>
              <button className="link-btn del" disabled={disabled} onClick={() => remove([i])}>
                Apagar
              </button>
            </li>
          );
        })}
      </ul>
      <div className="history-actions">
        <button className="link-btn" disabled={disabled} onClick={() => setSel(sel.size === history.length ? new Set() : new Set(history.map((_, i) => i)))}>
          {sel.size === history.length ? "desmarcar todas" : "marcar todas"}
        </button>
        <button className="ghost" disabled={disabled || sel.size === 0} onClick={() => remove([...sel])}>
          Apagar selecionadas{sel.size ? ` (${sel.size})` : ""}
        </button>
      </div>
      {disabled && <p className="hint">Espere a busca atual terminar para mexer no histórico.</p>}
    </details>
  );
}

export const scanPercent = (p: MarketProgress) => (p.n ? Math.min(100, (p.done / p.n) * 100) : 0);

function ProgressPanel({ p }: { p: MarketProgress }) {
  const pct = scanPercent(p);
  /** Botão clicado e ainda não confirmado pela janela da busca. */
  const [asked, setAsked] = useState<"pause" | "resume" | "stop" | null>(null);
  useEffect(() => {
    if ((asked === "pause" && p.paused) || (asked === "resume" && !p.paused)) setAsked(null);
  }, [asked, p.paused]);
  const live =
    asked === "stop" ? { cls: "wait", text: "Parando…" }
    : asked === "pause" ? { cls: "wait", text: "Pausando…" }
    : asked === "resume" ? { cls: "wait", text: "Continuando…" }
    : p.paused ? { cls: "off", text: "Pausado" }
    : p.waiting ? { cls: "wait", text: p.waiting }
    : p.quietSec >= 15 ? { cls: "wait", text: `Esperando a MYP responder há ${fmtDuration(p.quietSec)}…` }
    : { cls: "on", text: `Buscando: ${p.step}` };
  return (
    <section className="card market-progress" aria-live="polite">
      <div className="mp-row">
        {p.fmId != null && <img className="mp-card" src={imageUrl(p.fmId)} alt="" />}
        <div className="mp-now">
          <b>{p.q}</b>
          <span className={`mp-live ${live.cls}`}>{live.text}</span>
          <small>
            {p.phase === "retry" ? "repetindo as que deram erro" : `${p.done} de ${p.n} cartas prontas (${pct.toFixed(pct < 10 ? 1 : 0)}%)`}
          </small>
        </div>
        <span className="mp-time">
          {p.paused ? "pausado" : p.etaSec != null ? `faltam ~${fmtDuration(p.etaSec)}` : ""}
          {p.elapsedSec > 0 && <small> · {fmtDuration(p.elapsedSec)} rodando</small>}
        </span>
        <button className="ghost" disabled={asked != null} onClick={() => {
          setAsked(p.paused ? "resume" : "pause");
          desktop?.pauseMarketScan(!p.paused);
        }}>
          {p.paused ? "▶ Continuar" : "❚❚ Pausar"}
        </button>
        <button className="ghost" disabled={asked === "stop"} onClick={() => {
          setAsked("stop");
          desktop?.cancelMarketScan();
        }} title="Para e guarda o que já foi encontrado; depois dá para continuar de onde parou">
          Parar e guardar
        </button>
      </div>
      <div className="mp-bar">
        <div style={{ width: `${pct.toFixed(1)}%` }} />
      </div>
      {p.recent.length > 0 && (
        <ul className="mp-recent" aria-label="Últimas cartas buscadas">
          {p.recent.map((r) => (
            <li key={r.q} title={`${r.q}: ${!r.ok ? "deu erro, repete no fim" : r.offers ? `${r.offers} ofertas` : "sem oferta"}`}>
              <img src={imageUrl(r.fmId)} alt={r.q} />
              <small className={!r.ok ? "err" : ""}>{!r.ok ? "erro" : r.lowest != null ? brl(r.lowest) : "sem oferta"}</small>
            </li>
          ))}
        </ul>
      )}
      <div className="hint">
        {p.prints} {p.prints === 1 ? "edição" : "edições"} · {p.offers} ofertas · {p.stores} {p.stores === 1 ? "loja" : "lojas"}{p.throttles ? ` · ${p.throttles} ${p.throttles === 1 ? "pausa" : "pausas"}` : ""}
        {p.failed ? ` · ${p.failed} com erro (repete no fim)` : ""} · salva a cada 30 s · dá para usar o resto do app enquanto isso
      </div>
    </section>
  );
}

/** Escolhe as cartas e começa o scan (desktop) ou copia o script (web). */
function MarketScanForm({ app, onDone, canClose }: { app: AppActions; onDone: () => void; canClose: boolean }) {
  const [scope, setScope] = useState<Scope>("missing");
  const [pasting, setPasting] = useState(false);
  const toast = useToast();
  const queries = useMemo(() => queriesFor(app, scope), [app.state.collection, app.state.wishlist, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Resultado colado (web): busca nova substitui; interrompida junta com o anterior. */
  const save = (r: MarketScanResult) => {
    if (!r.partial) app.archiveMarket();
    app.setMarket(
      combine(r.partial ? app.state.market : null, queries.map((q) => q.q), { prints: r.prints, failed: r.failed ?? [], done: r.done ?? queries.map((q) => q.q) }, r.partial ? "merge" : "fresh", true),
    );
    onDone();
  };

  const startDesktop = () => {
    onDone();
    runDesktopScan(app, queries, "fresh", toast);
  };

  const copyScript = async () => {
    const text = buildMarketScript(queries, artPrints, { ui: true, languages: app.state.mypPrefs.languages });
    try {
      await navigator.clipboard.writeText(text);
      toast("Script copiado: cole no console de uma página da MYP");
    } catch {
      prompt("Copie o script abaixo:", text);
    }
  };

  return (
    <section className="card market-form">
      <div className="mf-row">
        <div>
          <b>Buscar em todas as lojas da MYP</b>
          <p className="hint">
            Para cada carta, abre a busca da MYP e até {MAX_PRINTS} edições à venda (as mais baratas e as com mais unidades), e junta as ofertas por loja. A MYP
            só mostra as ~20 ofertas mais baratas de cada edição.
          </p>
        </div>
        {canClose && (
          <button type="button" className="strip-x" aria-label="Fechar" onClick={onDone}>
            ×
          </button>
        )}
      </div>
      <div className="mf-row">
        <span className="hint">Idiomas que você quer</span>
        <LanguageChips prefs={app.state.mypPrefs} onChange={app.setMypPrefs} />
      </div>
      <div className="mf-row">
        <div className="seg small" role="group" aria-label="Quais cartas buscar">
          <button type="button" className={scope === "missing" ? "active" : ""} onClick={() => setScope("missing")}>
            Todas que faltam
          </button>
          <button type="button" className={scope === "wish" ? "active" : ""} onClick={() => setScope("wish")}>
            Só ★
          </button>
        </div>
        <span className="hint">
          {queries.length} cartas · ~{marketMinutes(queries.length)} min
          {app.state.market?.prints.length ? " · a busca atual vai para Buscas anteriores" : ""}
        </span>
        <span className="grow" />
        {desktop ? (
          <button className="primary" disabled={!queries.length} onClick={startDesktop}>
            Buscar na MYP
          </button>
        ) : (
          <>
            <button className="ghost" disabled={!queries.length} onClick={copyScript}>
              Copiar script
            </button>
            <button className="primary" onClick={() => setPasting(true)}>
              Colar resultado
            </button>
          </>
        )}
      </div>
      {!desktop && (
        <p className="hint">
          Abra qualquer página da <a href="https://mypcards.com/yugioh" target="_blank" rel="noreferrer">MYP</a>, aperte <kbd>F12</kbd> → Console, cole
          o script e Enter. Quando o painel terminar, clique em <b>Copiar resultado</b> lá e em <b>Colar resultado</b> aqui.
        </p>
      )}
      {pasting && <PasteMarket onClose={() => setPasting(false)} onImport={save} />}
    </section>
  );
}

function PasteMarket({ onClose, onImport }: { onClose: () => void; onImport: (r: MarketScanResult) => void }) {
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const parsed = useMemo(() => {
    if (!text.trim()) return null;
    try {
      const r = JSON.parse(text) as MarketScanResult;
      return r.type === "fm-myp-market" && Array.isArray(r.prints) ? r : "bad";
    } catch {
      return "bad";
    }
  }, [text]);
  const ok = parsed && parsed !== "bad" ? parsed : null;
  return (
    <div className="modal-backdrop confirm-backdrop" onClick={onClose}>
      <section className="paste-modal" role="dialog" aria-label="Colar resultado · Melhores lojas" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Colar resultado · Melhores lojas</h2>
          <button className="modal-x" aria-label="Fechar" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="paste-body">
          <label>
            <span>
              No painel da MYP, clique em <b>Copiar resultado</b> e cole aqui (Ctrl+V):
            </span>
            <textarea ref={ref} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder='{"type":"fm-myp-market", ...}' />
          </label>
          {parsed === "bad" && <div className="paste-check bad">Isso não parece um resultado de Melhores lojas.</div>}
          {ok && (
            <div className="paste-check good">
              <span aria-hidden="true">✓</span>
              <div>
                <b>
                  {ok.prints.length} edições · {new Set(ok.prints.flatMap((p) => p.offers.map((o) => o.store))).size} lojas
                </b>
                <small>{ok.failed?.length ?? 0} cartas com erro</small>
              </div>
            </div>
          )}
        </div>
        <footer>
          <button className="ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="primary" disabled={!ok} onClick={() => ok && onImport(ok)}>
            Importar
          </button>
        </footer>
      </section>
    </div>
  );
}
