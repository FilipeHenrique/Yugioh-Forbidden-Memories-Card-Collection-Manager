import { useEffect, useMemo, useRef, useState } from "react";
import { artPrints, binderShort, cardById, cards, imageUrl, normName, printsIn, SET_CODES, SETS, type Card } from "../data";
import { artStatus, type ArtStatus } from "../myp/artKey";
import { buildScannerScript } from "../myp/scanner";
import { buildCartScript } from "../myp/cartScript";
import { CONDITIONS, compareListings, conditionCode, matchesPrefs, rarityRank, type MypPrefs } from "../myp/prefs";
import type { MypListing, ScanQuery, ScanResult } from "../myp/types";
import type { MypScan } from "../storage";
import type { AppActions } from "../useAppState";
import { useToast } from "./Toast";
import { BestStores } from "./BestStores";
import { marketListings } from "../myp/marketScanner";

export type Scope = "missing" | "wish";
type Mode = "all" | "best" | "store";

const MODE_KEY = "fm-collection:myp-mode";
/** Máximo de cartas que o "comprar por lista" da MYP aceita de uma vez. */
const MYP_LIST_LIMIT = 100;
const NL = String.fromCharCode(10);

export const brl = (n: number | null) =>
  n == null ? "?" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** "hoje 13:37", "ontem", "3 dias". */
export function ago(iso: string) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return `hoje ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
  if (days === 1) return "ontem";
  return `${days} dias`;
}

/** Nome da loja a partir do link (mypcards.com/Borin/...) ou do próprio nome. */
function storeFromInput(s: string) {
  const t = s.trim();
  const m = t.match(/mypcards\.com\/([^/?#\s]+)/i);
  return (m ? m[1] : t.replace(/^\/+|\/+$/g, "")).trim();
}

/** Cartas que faltam (ou só as ★), agrupadas pelo nome do TCG. */
function missingCards(collection: Record<number, number>, wishlist: number[], scope: Scope) {
  const wish = new Set(wishlist);
  return cards.filter((c) => !collection[c.id] && (scope === "missing" || wish.has(c.id)));
}

export function MypView({ app }: { app: AppActions }) {
  const [mode, setModeState] = useState<Mode | null>(() => {
    try {
      const m = localStorage.getItem(MODE_KEY);
      return m === "all" || m === "best" || m === "store" ? m : null;
    } catch {
      return null;
    }
  });
  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {}
  };
  const { scans, pendingScans, market } = app.state;
  const missing = cards.filter((c) => !app.state.collection[c.id]).length;

  // Primeira vez: sem modo escolhido e nada escaneado.
  if (!mode && !scans.length && !pendingScans.length && !market)
    return <ChooseMode missing={missing} onPick={setMode} />;
  const current = mode ?? "store";

  return (
    <div className="buy">
      <div className="buy-head">
        <h1>Comprar na MYP</h1>
        <div className="seg buy-mode" role="group" aria-label="Modo">
          <button className={current === "all" ? "active" : ""} onClick={() => setMode("all")}>
            Todas as lojas
          </button>
          <button className={current === "best" ? "active" : ""} onClick={() => setMode("best")}>
            Melhores lojas
          </button>
          <button className={current === "store" ? "active" : ""} onClick={() => setMode("store")}>
            Uma loja
          </button>
        </div>
      </div>
      {current === "all" ? <AllStores app={app} /> : current === "best" ? <BestStores app={app} /> : <OneStore app={app} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Primeira vez                                                        */
/* ------------------------------------------------------------------ */

function ChooseMode({ missing, onPick }: { missing: number; onPick: (m: Mode) => void }) {
  return (
    <div className="choose">
      <h1>Faltam {missing} cartas</h1>
      <p className="hint">Como você quer procurar?</p>
      <div className="choose-cards">
        <button onClick={() => onPick("all")}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
          </svg>
          <b>Todas as lojas</b>
          <span>Copia a lista do que falta para o "comprar por lista" da MYP. Rápido, mas pode vir arte alternativa.</span>
          <small>segundos · partes de {MYP_LIST_LIMIT}</small>
        </button>
        <button onClick={() => onPick("best")}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          </svg>
          <b>Melhores lojas</b>
          <span>Busca o que falta em todas as lojas e mostra quais têm mais cartas, com o custo e a combinação sugerida.</span>
          <small>~1 h para tudo · roda no app desktop</small>
        </button>
        <button className="featured" onClick={() => onPick("store")}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6M3 9h18" />
          </svg>
          <b>Uma loja</b>
          <span>Escaneia uma loja e mostra só anúncios com a arte do FM, com preço, estado e raridade.</span>
          <small>~15 min por loja · roda no seu navegador</small>
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Todas as lojas: lista para "comprar por lista", em partes de 100    */
/* ------------------------------------------------------------------ */

function AllStores({ app }: { app: AppActions }) {
  const { collection, wishlist, scans, cartPicks, market } = app.state;
  const [scope, setScope] = useState<Scope>("missing");
  // Lojas com seleção salva: o que vou pegar nelas sai da lista geral (todas descontadas por padrão)
  const storesWithPicks = useMemo(() => {
    // anúncios conhecidos: scans de loja + Melhores lojas
    const byStock = new Map<string, MypListing>();
    for (const sc of scans) for (const l of sc.listings) byStock.set(l.stockId, l);
    for (const l of marketListings(market?.prints ?? [])) if (!byStock.has(l.stockId)) byStock.set(l.stockId, l);
    return Object.entries(cartPicks)
      .map(([store, ids]) => ({ store, fmIds: new Set(ids.flatMap((id) => byStock.get(id)?.fmIds ?? [])) }))
      .filter((x) => x.fmIds.size > 0);
  }, [scans, cartPicks, market]);
  const [notDiscounted, setNotDiscounted] = useState<Set<string>>(new Set());
  const covered = useMemo(() => {
    const ids = new Set<number>();
    for (const s of storesWithPicks) if (!notDiscounted.has(s.store)) s.fmIds.forEach((id) => ids.add(id));
    return ids;
  }, [storesWithPicks, notDiscounted]);
  const list = useMemo(() => {
    const target = missingCards(collection, wishlist, scope).filter((c) => !covered.has(c.id));
    const qty = new Map<string, number>();
    for (const c of target) if (c.tcgName) qty.set(c.tcgName, (qty.get(c.tcgName) ?? 0) + 1);
    const lines = [...qty].map(([name, n]) => ({ name, text: `${n} ${name}` }));
    const parts: (typeof lines)[] = [];
    for (let i = 0; i < lines.length; i += MYP_LIST_LIMIT) parts.push(lines.slice(i, i + MYP_LIST_LIMIT));
    const fmOnly = target.filter((c) => !c.tcgName);
    return { total: target.length, lines: lines.length, parts, fmOnly, merged: target.length - fmOnly.length - lines.length };
  }, [collection, wishlist, scope, covered]);

  const toast = useToast();
  /** Copia só aquela parte (até 100 linhas) e avisa. */
  const copyPart = async (i: number) => {
    const part = list.parts[i];
    const text = part.map((l) => l.text).join(NL);
    try {
      await navigator.clipboard.writeText(text);
      toast(`Parte ${i + 1} copiada (${part.length} cartas)`);
    } catch {
      prompt("Copie a lista abaixo:", text);
    }
  };

  return (
    <div className="all-stores">
      <section className="card all-main">
        <div className="all-summary">
          <div className="stat">
            <span>{scope === "wish" ? "★ que faltam" : "Faltam"}</span>
            <b>{list.total}</b>
          </div>
          <span className="stat-arrow" aria-hidden="true">
            →
          </span>
          <div className="stat">
            <span>Na lista</span>
            <b className="gold">{list.lines}</b>
          </div>
          <div className="seg small" role="group" aria-label="Quais cartas">
            <button className={scope === "missing" ? "active" : ""} onClick={() => setScope("missing")}>
              Todas que faltam
            </button>
            <button className={scope === "wish" ? "active" : ""} onClick={() => setScope("wish")}>
              Só ★ Quero
            </button>
          </div>
        </div>

        {storesWithPicks.length > 0 && (
          <div className="discount-row">
            <span>Descontar o que vou pegar em:</span>
            {storesWithPicks.map((s) => {
              const on = !notDiscounted.has(s.store);
              return (
                <button
                  key={s.store}
                  className={`fchip ${on ? "on" : ""}`}
                  aria-pressed={on}
                  onClick={() =>
                    setNotDiscounted((p) => {
                      const n = new Set(p);
                      if (n.has(s.store)) n.delete(s.store);
                      else n.add(s.store);
                      return n;
                    })
                  }
                  title="A seleção feita em Uma loja sai desta lista"
                >
                  {on ? "✓ " : ""}
                  {s.store}
                  <small>{s.fmIds.size}</small>
                </button>
              );
            })}
          </div>
        )}

        {list.parts.length > 0 ? (
          <>
            <p className="parts-info">
              {list.parts.length === 1
                ? "Clique para copiar a lista."
                : `A MYP aceita até ${MYP_LIST_LIMIT} cartas por vez: clique numa parte para copiar só ela.`}
            </p>
            <div className="parts">
              {list.parts.map((part, i) => {
                const from = i * MYP_LIST_LIMIT + 1;
                const to = from + part.length - 1;
                return (
                  <button key={i} className="part" onClick={() => copyPart(i)} title={`Copiar as cartas ${from} a ${to}`}>
                    <b>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="9" width="11" height="11" rx="2" />
                        <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                      </svg>
                      Parte {i + 1} · {from}–{to}
                    </b>
                    <span>
                      {part[0].name} … {part[part.length - 1].name}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <p className="hint">Nada para copiar com esse filtro.</p>
        )}

        {(list.fmOnly.length > 0 || list.merged > 0) && (
          <div className="all-notes">
            {list.fmOnly.length > 0 && (
              <details>
                <summary>{list.fmOnly.length} cartas só existem no FM e não entram</summary>
                <p>{list.fmOnly.map((c) => c.name).join(", ")}</p>
              </details>
            )}
            {list.merged > 0 && <p>{list.merged} têm o mesmo nome no TCG que outra e entram somadas na quantidade.</p>}
          </div>
        )}
      </section>

      <aside className="all-help">
        <h2>Como usar</h2>
        <ol>
          <li>Copie uma parte</li>
          <li>Cole no "comprar por lista" da MYP</li>
          <li>Adicione ao carrinho e volte para a próxima</li>
        </ol>
        <p className="warn-box">
          A busca é só pelo nome e pode trazer arte alternativa. Para garantir a arte do FM, use "Uma loja".
        </p>
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Uma loja: scan sem travar + resultados                               */
/* ------------------------------------------------------------------ */

function OneStore({ app }: { app: AppActions }) {
  const { scans, pendingScans, mypPrefs: prefs } = app.state;
  const [active, setActive] = useState<string>(scans[0]?.store ?? "");
  const [scanning, setScanning] = useState(false); // formulário de novo scan aberto
  const [pasteFor, setPasteFor] = useState<string | null>(null);
  const scan = scans.find((s) => s.store === active) ?? scans[0];
  const showForm = scanning || (!scans.length && !pendingScans.length);

  return (
    <div className="one-store">
      <div className="store-chips">
        {scans.map((s) => (
          <span key={s.store} className={`store-chip ${scan?.store === s.store ? "on" : ""}`}>
            <button onClick={() => setActive(s.store)}>
              {s.store} <small>· {ago(s.scannedAt)}</small>
            </button>
            <button
              className="x"
              aria-label={`Remover o scan da ${s.store}`}
              onClick={() => {
                if (confirm(`Remover o scan da ${s.store}?`)) app.removeScan(s.store);
              }}
            >
              ×
            </button>
          </span>
        ))}
        {pendingScans.map((p) => (
          <span key={`p-${p.store}`} className="store-chip pending">
            <button onClick={() => setPasteFor(p.store)} title="Colar o resultado deste scan">
              <i className="dot" aria-hidden="true" />
              {p.store} <small>· aguardando</small>
            </button>
          </span>
        ))}
        {!showForm && (
          <button className="store-chip add" onClick={() => setScanning(true)}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Escanear loja
          </button>
        )}
        {scan && (
          <a className="open-store" href={`https://mypcards.com/${scan.store}`} target="_blank" rel="noreferrer">
            abrir {scan.store} na MYP ↗
          </a>
        )}
      </div>

      {showForm && <NewScanForm app={app} onDone={() => setScanning(false)} canClose={scans.length > 0 || pendingScans.length > 0} />}
      {pendingScans.length > 0 && <PendingPanel app={app} onPaste={setPasteFor} />}

      {scan ? (
        <>
          <FilterBar prefs={prefs} onChange={app.setMypPrefs} />
          <BoxesBar prefs={prefs} onChange={app.setMypPrefs} />
          <ScanTable key={scan.store} scan={scan} prefs={prefs} app={app} />
        </>
      ) : (
        pendingScans.length > 0 && (
          <div className="waiting">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span>Os anúncios aparecem aqui quando você colar o resultado de uma loja.</span>
          </div>
        )
      )}

      {pasteFor && (
        <PasteModal
          store={pasteFor}
          app={app}
          onClose={() => setPasteFor(null)}
          onImported={(store) => {
            setPasteFor(null);
            setActive(store);
          }}
        />
      )}
    </div>
  );
}

/** Buscas do script (uma por nome do TCG) para as cartas que faltam ou só as ★. */
export function queriesFor(app: AppActions, sc: Scope): ScanQuery[] {
  const byName = new Map<string, number[]>();
  for (const c of missingCards(app.state.collection, app.state.wishlist, sc)) {
    const q = c.tcgName ?? c.name;
    byName.set(q, [...(byName.get(q) ?? []), c.id]);
  }
  return [...byName].map(([q, fmIds]) => ({ q, fmIds }));
}
async function copyScanScript(app: AppActions, sc: Scope) {
  const text = buildScannerScript(queriesFor(app, sc), app.state.mypPrefs, artPrints);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    prompt("Copie o script abaixo:", text);
  }
}
/** ~1 s de intervalo + tempo da requisição por busca (scanner.ts); pausas por 429 somam mais. */
const scanMinutes = (n: number) => Math.ceil((n * 1.6) / 60);

/** Novo scan: escolhe a loja e o escopo e copia o script. Pode haver vários ao mesmo tempo. */
function NewScanForm({ app, onDone, canClose }: { app: AppActions; onDone: () => void; canClose: boolean }) {
  const [storeText, setStoreText] = useState("");
  const [scope, setScope] = useState<Scope>("missing");
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus(), []);
  const queries = useMemo(() => queriesFor(app, scope), [app.state.collection, app.state.wishlist, scope]); // eslint-disable-line react-hooks/exhaustive-deps
  const store = storeFromInput(storeText);
  const already = app.state.pendingScans.some((p) => p.store.toLowerCase() === store.toLowerCase());

  const start = async () => {
    if (!store || !queries.length) return;
    await copyScanScript(app, scope);
    app.startPending({ store, startedAt: new Date().toISOString(), scope });
    toast(`Script da ${store} copiado: cole no console da loja`);
    setStoreText("");
    onDone();
  };

  return (
    <form
      className="scan-strip"
      onSubmit={(e) => {
        e.preventDefault();
        start();
      }}
    >
      <label className="strip-store">
        Loja
        <input ref={inputRef} value={storeText} onChange={(e) => setStoreText(e.target.value)} placeholder="mypcards.com/NomeDaLoja ou só o nome" />
      </label>
      <div className="seg small" role="group" aria-label="Quais cartas buscar">
        <button type="button" className={scope === "missing" ? "active" : ""} onClick={() => setScope("missing")}>
          Todas que faltam
        </button>
        <button type="button" className={scope === "wish" ? "active" : ""} onClick={() => setScope("wish")}>
          Só ★
        </button>
      </div>
      <span className="hint">
        {already ? "já aguardando: copia o script de novo" : `${queries.length} buscas · ~${scanMinutes(queries.length)} min`}
      </span>
      <button type="submit" className="primary" disabled={!store || !queries.length}>
        Copiar script
      </button>
      {canClose && (
        <button type="button" className="strip-x" aria-label="Fechar" onClick={onDone}>
          ×
        </button>
      )}
    </form>
  );
}

/** Scans aguardando resultado: um por loja, cada um rodando na aba da sua loja. */
function PendingPanel({ app, onPaste }: { app: AppActions; onPaste: (store: string) => void }) {
  const toast = useToast();
  const pending = app.state.pendingScans;
  return (
    <section className="pending-panel" aria-label="Scans aguardando resultado">
      <p className="pending-how">
        Em cada loja: abra, aperte <kbd>F12</kbd> → Console, cole o script e Enter. Quando o painel terminar, clique em{" "}
        <b>Copiar resultado</b> lá e em <b>Colar resultado</b> aqui. Dá para rodar várias lojas ao mesmo tempo, cada uma
        na sua aba. Se o Chrome bloquear a colagem, digite <code>allow pasting</code> antes.
      </p>
      <ul>
        {pending.map((p) => (
          <li key={p.store}>
            <i className="dot" aria-hidden="true" />
            <a href={`https://mypcards.com/${p.store}`} target="_blank" rel="noreferrer">
              {p.store} ↗
            </a>
            <small>
              {p.scope === "wish" ? "só ★" : "todas que faltam"} · script copiado {ago(p.startedAt)}
            </small>
            <span className="grow" />
            <button
              className="link-btn"
              onClick={async () => {
                await copyScanScript(app, p.scope);
                toast(`Script da ${p.store} copiado`);
              }}
            >
              Copiar script de novo
            </button>
            <button className="primary" onClick={() => onPaste(p.store)}>
              Colar resultado
            </button>
            <button className="strip-x" aria-label={`Cancelar o scan da ${p.store}`} onClick={() => app.cancelPending(p.store)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Modal curto para colar o resultado do script, com checagem antes de importar. */
function PasteModal({
  store, app, onClose, onImported,
}: { store: string; app: AppActions; onClose: () => void; onImported: (store: string) => void }) {
  const { collection, scans } = app.state;
  const [text, setText] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  type Check = { error: string } | { r: ScanResult; cards: number; alt: number; failed: number; old?: MypScan };
  const check = useMemo<Check | null>(() => {
    if (!text.trim()) return null;
    try {
      const r = JSON.parse(text) as ScanResult;
      if (r.type !== "fm-myp-scan" || !Array.isArray(r.listings)) return { error: "Isso não parece um resultado do scanner." };
      const missingIds = new Set(r.listings.flatMap((l) => l.fmIds).filter((id) => !collection[id]));
      const alt = r.listings.filter((l) => l.fmIds.some((id) => artStatus(id, l, artPrints) === "alt")).length;
      const old = scans.find((s) => s.store.toLowerCase() === r.store.toLowerCase());
      return { r, cards: missingIds.size, alt, failed: r.failed?.length ?? 0, old };
    } catch {
      return { error: "JSON incompleto ou inválido. Use o botão Copiar resultado do painel na loja." };
    }
  }, [text, collection, scans]);

  const ok = check && "r" in check ? check : null;
  const err = check && "error" in check ? check.error : null;

  return (
    <div className="modal-backdrop confirm-backdrop" onClick={onClose}>
      <section className="paste-modal" role="dialog" aria-label={`Colar resultado · ${store}`} onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Colar resultado · {store}</h2>
          <button className="modal-x" aria-label="Fechar" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="paste-body">
          <label>
            <span>
              No painel da loja, clique em <b>Copiar resultado</b> e cole aqui (Ctrl+V):
            </span>
            <textarea
              ref={ref}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='{"type":"fm-myp-scan", ...}'
            />
          </label>
          {err && <div className="paste-check bad">{err}</div>}
          {ok && (
            <>
              <div className="paste-check good">
                <span aria-hidden="true">✓</span>
                <div>
                  <b>
                    {ok.r.store} · {ok.r.listings.length} anúncios · {ok.cards} cartas que faltam
                  </b>
                  <small>
                    {ok.alt} com outra arte serão descartados · {ok.failed} buscas com erro
                  </small>
                </div>
              </div>
              {ok.r.store.toLowerCase() !== store.toLowerCase() && (
                <p className="paste-warn">
                  Este resultado é da <b>{ok.r.store}</b>, não da {store}. Ele vai entrar como {ok.r.store}
                  {app.state.pendingScans.some((p) => p.store.toLowerCase() === ok.r.store.toLowerCase()) ? " e resolver o scan pendente dela" : ""}; a {store} continua aguardando.
                </p>
              )}
              {ok.old && <p className="hint">Substitui o scan da {ok.old.store} de {ago(ok.old.scannedAt)}.</p>}
            </>
          )}
        </div>
        <footer>
          <button className="ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="primary"
            disabled={!ok}
            onClick={() => {
              if (!ok) return;
              app.addScan({ store: ok.r.store, scannedAt: ok.r.scannedAt, listings: ok.r.listings });
              onImported(ok.r.store);
            }}
          >
            Importar e ver anúncios
          </button>
        </footer>
      </section>
    </div>
  );
}

/** Preferências numa barra só, em cima da tabela. */
export function FilterBar({ prefs, onChange }: { prefs: MypPrefs; onChange: (p: Partial<MypPrefs>) => void }) {
  const toggleCond = (code: string) =>
    onChange({
      conditions: prefs.conditions.includes(code) ? prefs.conditions.filter((c) => c !== code) : [...prefs.conditions, code],
    });
  return (
    <div className="filter-bar">
      <span className="fb-label">Estado</span>
      <div className="fb-chips">
        {CONDITIONS.map((c) => (
          <button key={c.code} className={`chip ${prefs.conditions.includes(c.code) ? "on" : ""}`} title={c.title} onClick={() => toggleCond(c.code)}>
            {c.label}
          </button>
        ))}
      </div>
      <span className="fb-sep" />
      <label className="fb-field">
        Prioridade
        <select value={prefs.prefer} onChange={(e) => onChange({ prefer: e.target.value as MypPrefs["prefer"] })}>
          <option value="price">Mais barato</option>
          <option value="rarity">Maior raridade</option>
        </select>
      </label>
      <label className="fb-field">
        Até R$
        <input
          type="number"
          min={0}
          step={5}
          placeholder="—"
          value={prefs.maxPrice ?? ""}
          onChange={(e) => onChange({ maxPrice: e.target.value === "" ? null : Number(e.target.value) })}
        />
      </label>
      <span className="fb-sep" />
      <label className="fb-check">
        <input type="checkbox" checked={prefs.hideUnverifiedArt} onChange={(e) => onChange({ hideUnverifiedArt: e.target.checked })} />
        Só arte confirmada
      </label>
    </div>
  );
}

/** Sets sugeridos quando ainda não há nenhum (as primeiras coleções do TCG). */
const SUGGESTED_SETS = ["LOB", "MRD", "SRL", "SDK"];

/** "Boxes que abri": as cartas que saem nesses sets ganham um selo e um filtro na loja. */
export function BoxesBar({ prefs, onChange }: { prefs: MypPrefs; onChange: (p: Partial<MypPrefs>) => void }) {
  const [text, setText] = useState("");
  const opened = prefs.openedSets;
  const add = (raw: string) => {
    const code = raw.trim().toUpperCase().split(/\s/)[0];
    if (!code || !SETS[code] || opened.includes(code)) return false;
    onChange({ openedSets: [...opened, code] });
    return true;
  };
  return (
    <form
      className="filter-bar boxes-bar"
      onSubmit={(e) => {
        e.preventDefault();
        if (add(text)) setText("");
      }}
    >
      <span className="fb-label" title="As cartas que saem nesses sets ganham um selo: confira na sua pilha antes de comprar">
        Boxes que abri
      </span>
      {opened.map((code) => (
        <span key={code} className="box-chip" title={SETS[code]}>
          {code}
          <button type="button" aria-label={`Tirar ${code}`} onClick={() => onChange({ openedSets: opened.filter((c) => c !== code) })}>
            ×
          </button>
        </span>
      ))}
      {SUGGESTED_SETS.filter((c) => !opened.includes(c) && SETS[c]).map((code) => (
        <button key={code} type="button" className="chip" title={SETS[code]} onClick={() => add(code)}>
          + {code}
        </button>
      ))}
      <label className="fb-field">
        <input
          className="box-input"
          list="fm-sets"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="outro set (ex.: SDK)"
          aria-label="Adicionar set"
        />
        <datalist id="fm-sets">
          {SET_CODES.map((c) => (
            <option key={c} value={c}>
              {SETS[c]}
            </option>
          ))}
        </datalist>
      </label>
      {text.trim() && !SETS[text.trim().toUpperCase()] && <span className="hint">set não encontrado</span>}
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Tabela de anúncios + carrinho                                        */
/* ------------------------------------------------------------------ */

type SortKey = "card" | "set" | "rarity" | "condition" | "price";
type Sort = { key: SortKey; dir: 1 | -1 };
type Row = { card: Card; l: MypListing; art: ArtStatus; boxes: string[] };
type BoxFilter = "all" | "only" | "without";

const CONDITION_ORDER = CONDITIONS.map((c) => c.code as string);
const sortValue: Record<Exclude<SortKey, "card">, (l: MypListing) => number | string> = {
  set: (l) => l.setCode,
  rarity: (l) => rarityRank(l.rarity),
  condition: (l) => {
    const i = CONDITION_ORDER.indexOf(conditionCode(l.condition));
    return i < 0 ? CONDITION_ORDER.length : i;
  },
  price: (l) => l.price ?? Number.MAX_SAFE_INTEGER,
};

/** "Inglês 1st" → "EN", "Português" → "PT". */
const langShort = (l: string) => {
  const s = l.toLowerCase();
  if (s.startsWith("ingl")) return "EN";
  if (s.startsWith("portug")) return "PT";
  if (s.startsWith("espan")) return "ES";
  if (s.startsWith("japon")) return "JP";
  return l.slice(0, 2).toUpperCase();
};

export function ScanTable({ scan, prefs, app }: { scan: MypScan; prefs: MypPrefs; app: AppActions }) {
  const { collection, binder } = app.state;
  const [bestOnly, setBestOnly] = useState(true);
  // seleção salva por loja: vale para o carrinho e para descontar da lista "Todas as lojas"
  const picked = useMemo(() => new Set(app.state.cartPicks[scan.store] ?? []), [app.state.cartPicks, scan.store]);
  const setPicked = (fn: Set<string> | ((p: Set<string>) => Set<string>)) =>
    app.setCartPicks(scan.store, [...(typeof fn === "function" ? fn(picked) : fn)]);
  const [sort, setSort] = useState<Sort>({ key: "card", dir: 1 });
  const [boxFilter, setBoxFilter] = useState<BoxFilter>("all");
  const [pileOpen, setPileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const toast = useToast();
  const opened = prefs.openedSets;

  /** Busca a coleção mais recente no banco: o que foi adicionado em outro lugar sai da lista. */
  const refresh = async () => {
    setRefreshing(true);
    try {
      await app.refresh();
      toast("Lista atualizada com a coleção do banco");
    } catch {
      toast("Sem conexão com o banco: a lista continua com a coleção deste aparelho");
    } finally {
      setRefreshing(false);
    }
  };

  /** Anúncios por carta que falta (já filtrados por estado, preço e arte), do melhor para o pior. */
  const { groups, altOut } = useMemo(() => {
    const cmp = compareListings(prefs);
    // só a arte original pelo nome: descarta "(9th artwork)", "(2020)" etc.
    const sameArt = (l: MypListing, id: number) => {
      const c = cardById.get(id);
      return !!c && normName(l.nameEn) === normName(c.tcgName ?? c.name);
    };
    let altOut = 0;
    const byCard = new Map<number, { l: MypListing; art: ArtStatus }[]>();
    for (const l of scan.listings) {
      if (!matchesPrefs(l, prefs)) continue;
      for (const id of l.fmIds) {
        if (collection[id] || !sameArt(l, id)) continue;
        const art = artStatus(id, l, artPrints);
        if (art === "alt") {
          altOut++;
          continue;
        }
        if (art === "unknown" && prefs.hideUnverifiedArt) continue;
        byCard.set(id, [...(byCard.get(id) ?? []), { l, art }]);
      }
    }
    const groups = [...byCard]
      .map(([id, ls]) => ({ card: cardById.get(id)!, items: ls.sort((a, b) => cmp(a.l, b.l)), boxes: printsIn(id, prefs.openedSets) }))
      .filter((g) => g.card)
      .sort((a, b) => a.card.id - b.card.id);
    return { groups, altOut };
  }, [scan, collection, prefs]);

  /** Cartas da lista que podem ter vindo das boxes abertas. */
  const inBoxes = useMemo(() => groups.filter((g) => g.boxes.length > 0), [groups]);
  const shown = useMemo(
    () => (boxFilter === "all" || !opened.length ? groups : groups.filter((g) => (boxFilter === "only") === g.boxes.length > 0)),
    [groups, boxFilter, opened.length],
  );

  const rows = useMemo<Row[]>(() => {
    const flat = shown.flatMap((g) =>
      (bestOnly ? g.items.slice(0, 1) : g.items).map((it) => ({ card: g.card, boxes: g.boxes, ...it })),
    );
    if (sort.key === "card") return sort.dir === 1 ? flat : [...flat].reverse();
    const val = sortValue[sort.key];
    return [...flat].sort((a, b) => {
      const va = val(a.l);
      const vb = val(b.l);
      const c = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
      return sort.dir * c || a.card.id - b.card.id;
    });
  }, [shown, bestOnly, sort]);

  const sortBy = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "rarity" ? -1 : 1 }));
  const Th = ({ k, children, right }: { k: SortKey; children: string; right?: boolean }) => (
    <th className={`sortable ${right ? "r" : ""} ${sort.key === k ? "sorted" : ""}`} onClick={() => sortBy(k)}>
      {children}
      <span className="arrow">{sort.key === k ? (sort.dir === 1 ? "▲" : "▼") : "↕"}</span>
    </th>
  );

  const visibleIds = rows.map((r) => r.l.stockId);
  const allPicked = visibleIds.length > 0 && visibleIds.every((id) => picked.has(id));
  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const pickedList = scan.listings.filter((l) => picked.has(l.stockId));
  const pickedTotal = pickedList.reduce((s, l) => s + (l.price ?? 0), 0);

  const copy = async (which: "myp" | "links", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(which === "myp" ? `Lista MYP copiada (${pickedList.length} cartas)` : `Lista com links copiada (${pickedList.length} anúncios)`);
    } catch {
      prompt("Copie o texto abaixo:", text);
    }
  };
  /** Script que põe a seleção no carrinho da MYP (colar no console de uma página da MYP, logado). */
  const copyCartScript = async () => {
    const text = buildCartScript(pickedList.map((l) => ({ stockId: l.stockId, name: `${l.nameEn} (${l.setCode})`, price: l.price })));
    try {
      await navigator.clipboard.writeText(text);
      toast(`Script do carrinho copiado (${pickedList.length} anúncios): cole no console da MYP, logado`);
    } catch {
      prompt("Copie o script abaixo:", text);
    }
  };
  const copyMypList = () => {
    const qty = new Map<string, number>();
    for (const l of pickedList) qty.set(l.nameEn, (qty.get(l.nameEn) ?? 0) + 1);
    copy("myp", [...qty].map(([name, n]) => `${n} ${name}`).join("\n"));
  };
  const copyLinks = () =>
    copy(
      "links",
      `${scan.store} — ${pickedList.length} cartas — ${brl(pickedTotal)}\n` +
        pickedList.map((l) => `${l.nameEn} — ${l.setCode} ${l.rarity} (${l.condition}, ${l.language}) — ${brl(l.price)} — ${l.url}`).join("\n"),
    );

  return (
    <>
      <div className="table-tools">
        <label className="fb-check">
          <input type="checkbox" checked={bestOnly} onChange={(e) => setBestOnly(e.target.checked)} />
          Só a melhor de cada
        </label>
        {opened.length > 0 && (
          <div className="seg small" role="group" aria-label="Cartas das boxes que abri">
            <button className={boxFilter === "all" ? "active" : ""} onClick={() => setBoxFilter("all")}>
              Todas
            </button>
            <button className={boxFilter === "only" ? "active" : ""} onClick={() => setBoxFilter("only")} title="Só as que podem estar na sua pilha">
              Só {opened.join("/")} <small>{inBoxes.length}</small>
            </button>
            <button className={boxFilter === "without" ? "active" : ""} onClick={() => setBoxFilter("without")} title="Só as que as boxes não têm: dá para comprar sem conferir">
              Sem {opened.join("/")}
            </button>
          </div>
        )}
        {inBoxes.length > 0 && (
          <button className="ghost small-btn" onClick={() => setPileOpen(true)} title="Lista para conferir na pilha das boxes, em ordem de número">
            Conferir na pilha ({inBoxes.length})
          </button>
        )}
        <button className="link-btn" onClick={refresh} disabled={refreshing} title="Busca a coleção no banco: cartas adicionadas na web ou no desktop saem da lista">
          {refreshing ? "atualizando…" : "↻ Atualizar"}
        </button>
        <span className="hint">
          {shown.length} cartas{altOut > 0 ? ` · ${altOut} anúncios com outra arte ocultos` : ""}
        </span>
      </div>

      {rows.length ? (
        <div className="listings-box">
          <table className="listings">
            <thead>
              <tr>
                <th className="pick">
                  <input
                    type="checkbox"
                    checked={allPicked}
                    onChange={() =>
                      setPicked((p) => {
                        const n = new Set(p);
                        visibleIds.forEach((id) => (allPicked ? n.delete(id) : n.add(id)));
                        return n;
                      })
                    }
                    aria-label="Selecionar todas as linhas"
                  />
                </th>
                <Th k="card">Carta</Th>
                <Th k="set">Edição</Th>
                <Th k="rarity">Raridade</Th>
                <Th k="condition">Estado</Th>
                <Th k="price" right>
                  Preço
                </Th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ card, l, art, boxes }) => (
                <tr key={`${card.id}-${l.stockId}`} className={picked.has(l.stockId) ? "picked" : ""}>
                  <td className="pick">
                    <input type="checkbox" checked={picked.has(l.stockId)} onChange={() => toggle(l.stockId)} aria-label={`Selecionar ${l.nameEn}`} />
                  </td>
                  <td>
                    <div className="card-cell">
                      <img src={imageUrl(card.id)} alt="" />
                      <div>
                        <div>
                          <span className="num">#{String(card.id).padStart(3, "0")}</span> {l.nameEn}
                          {boxes.map((code) => (
                            <span key={code} className="box-tag" title={`Sai em ${SETS[code.slice(0, code.lastIndexOf("-"))]}: confira se já não está na sua pilha`}>
                              {code}
                            </span>
                          ))}
                          {art === "match" && <span className="art-dot ok" title="Impressão confirmada com a mesma arte do FM">● arte do FM</span>}
                          {art === "unknown" && (
                            <span className="art-dot warn" title="Esta carta tem várias artes no TCG e não deu para confirmar a desta impressão">
                              ● arte não verificada
                            </span>
                          )}
                        </div>
                        <div className="sub">
                          {l.namePt || card.namePt} · {binderShort(card.id, binder)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td title={l.setName}>{l.setCode}</td>
                  <td>{l.rarity}</td>
                  <td title={`${l.condition} · ${l.language} ${l.printing}`}>
                    {conditionCode(l.condition)} · {langShort(l.language)}
                  </td>
                  <td className="r price">{brl(l.price)}</td>
                  <td>
                    <a href={l.url} target="_blank" rel="noreferrer" aria-label={`Abrir anúncio de ${l.nameEn} na MYP`}>
                      ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="waiting">
          {boxFilter !== "all" && groups.length
            ? "Nenhuma carta com esse filtro de boxes."
            : "Nenhum anúncio passa nos filtros. Tente aceitar mais estados ou tirar o preço máximo."}
        </div>
      )}

      {pileOpen && <PileModal groups={inBoxes} picked={picked} app={app} onClose={() => setPileOpen(false)} />}

      {pickedList.length > 0 && (
        <footer className="cart-footer">
          <div className="cart-inner">
            <span>
              <b>{pickedList.length}</b> selecionadas · <b className="gold">{brl(pickedTotal)}</b>
            </span>
            <button className="link-btn" onClick={() => setPicked(new Set())}>
              limpar
            </button>
            <button className="ghost" onClick={copyLinks}>
              Copiar com links
            </button>
            <button className="ghost" onClick={copyMypList}>
              Copiar lista MYP
            </button>
            <button className="primary" onClick={copyCartScript} title="Gera um script para colar no console da MYP (logado) que põe a seleção no carrinho">
              Adicionar ao carrinho da MYP
            </button>
          </div>
        </footer>
      )}
    </>
  );
}

/**
 * Lista das cartas da loja que podem ter vindo das boxes abertas, em ordem de número do set
 * (a ordem da pilha). "Tenho" adiciona a carta à coleção, e ela sai da lista da loja e da seleção.
 */
function PileModal({
  groups, picked, app, onClose,
}: {
  groups: { card: Card; items: { l: MypListing }[]; boxes: string[] }[];
  picked: Set<string>;
  app: AppActions;
  onClose: () => void;
}) {
  // fotografia de quando abriu: as que você marcar continuam visíveis, com "Desfazer"
  const [list] = useState(() =>
    groups
      .map((g) => ({ ...g, code: g.boxes[0], isPicked: g.items.some((it) => picked.has(it.l.stockId)) }))
      .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true })),
  );
  const owned = app.state.collection;
  const added = list.filter((g) => owned[g.card.id]).length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop confirm-backdrop" onClick={onClose}>
      <section className="paste-modal pile-modal" role="dialog" aria-label="Conferir na pilha" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>Conferir na pilha</h2>
          <button className="modal-x" aria-label="Fechar" onClick={onClose}>
            ×
          </button>
        </header>
        <p className="pile-how">
          Estas {list.length} cartas da loja saem nas boxes que você abriu. Procure cada uma na pilha pelo número; se achar, clique em{" "}
          <b>Tenho</b> e ela é adicionada à coleção e sai da lista da loja.
        </p>
        <ul className="pile-list">
          {list.map((g) => {
            const has = !!owned[g.card.id];
            return (
              <li key={g.card.id} className={has ? "has" : ""}>
                <span className="box-tag">{g.code}</span>
                <img src={imageUrl(g.card.id)} alt="" />
                <div className="pile-name">
                  <b>{g.card.tcgName ?? g.card.name}</b>
                  <small>
                    {g.card.namePt ?? ""}
                    {g.boxes.length > 1 ? ` · também ${g.boxes.slice(1).join(", ")}` : ""}
                    {g.isPicked && !has ? " · na seleção" : ""}
                  </small>
                </div>
                {has ? (
                  <button className="link-btn" onClick={() => app.setQty(g.card.id, 0)}>
                    ✓ adicionada · desfazer
                  </button>
                ) : (
                  <button className="primary" onClick={() => app.setQty(g.card.id, 1)}>
                    Tenho
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <footer>
          <span className="hint grow">{added > 0 ? `${added} adicionadas à coleção` : "Nenhuma adicionada ainda"}</span>
          <button className="ghost" onClick={onClose}>
            Fechar
          </button>
        </footer>
      </section>
    </div>
  );
}
