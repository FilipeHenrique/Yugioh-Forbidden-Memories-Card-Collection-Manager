import { useEffect, useMemo, useRef, useState } from "react";
import {
  ATTRIBUTES, GUARDIAN_STARS, KINDS, MONSTER_TYPES, byPt, matchesName, pt, BINDER_PRESETS, binderLabel, binderSlot, binderSpreads, sameLayout, type BinderLayout, cards, dropsByCard, duelists, imageUrl, isMonster, kindOf,
  type Card,
} from "../data";
import type { AppActions } from "../useAppState";
import { CardModal } from "./CardModal";
import { useDebounced } from "../useDebounced";
import { useConfirm } from "./ConfirmDialog";

type Status = "all" | "owned" | "missing" | "wish";
type SortKey = "id" | "name" | "atk" | "def" | "level";

type Filters = {
  q: string;
  status: Status;
  kind: string;
  type: string;
  attribute: string;
  star: string;
  duelist: string;
  tcg: "" | "yes" | "no";
  minLevel: string;
  maxLevel: string;
  minAtk: string;
  sort: SortKey;
  desc: boolean;
};

const DEFAULT_FILTERS: Filters = {
  q: "", status: "all", kind: "", type: "", attribute: "", star: "", duelist: "", tcg: "",
  minLevel: "", maxLevel: "", minAtk: "", sort: "id", desc: false,
};

const FILTERS_KEY = "fm-collection:filters";
const VIEW_KEY = "fm-collection:view";
type View = "grid" | "binder";



function loadFilters(): Filters {
  try {
    return { ...DEFAULT_FILTERS, ...JSON.parse(localStorage.getItem(FILTERS_KEY) ?? "{}") };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function CollectionView({ app }: { app: AppActions }) {
  const { collection, wishlist } = app.state;
  const [f, setF] = useState<Filters>(loadFilters);
  const [selected, setSelected] = useState<Card | null>(null);
  const confirm = useConfirm();
  const [view, setViewState] = useState<View>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === "binder" ? "binder" : "grid";
    } catch {
      return "grid";
    }
  });
  const setView = (v: View) => {
    setViewState(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  };

  const clickTile = async (c: Card) => {
    const qty = app.state.collection[c.id] ?? 0;
    if (
      qty > 0 &&
      !(await confirm({
        title: "Desmarcar carta?",
        image: imageUrl(c.id),
        message: (
          <>
            <b>
              #{String(c.id).padStart(3, "0")} {c.name}
            </b>{" "}
            vai voltar para "faltam"{qty > 1 ? ` (você tem ${qty} cópias)` : ""}.
          </>
        ),
        confirmLabel: "Desmarcar",
        danger: true,
      }))
    )
      return;
    app.toggleOwned(c.id);
  };
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(f));
    } catch {}
  }, [f]);

  const wishSet = useMemo(() => new Set(wishlist), [wishlist]);

  const searchQ = useDebounced(f.q, 200);
  const filtered = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const qNum = /^\d+$/.test(q) ? Number(q) : null;
    const duelistId = f.duelist ? Number(f.duelist) : null;
    const list = cards.filter((c) => {
      const owned = !!collection[c.id];
      if (f.status === "owned" && !owned) return false;
      if (f.status === "missing" && owned) return false;
      if (f.status === "wish" && !wishSet.has(c.id)) return false;
      if (q) {
        const hit =
          qNum !== null
            ? c.id === qNum
            : matchesName(c, q);
        if (!hit) return false;
      }
      if (f.kind && kindOf(c) !== f.kind) return false;
      if (f.type && c.type !== f.type) return false;
      if (f.attribute && c.attribute !== f.attribute) return false;
      if (f.star && c.gs1 !== f.star && c.gs2 !== f.star) return false;
      if (f.tcg === "yes" && !c.tcgName) return false;
      if (f.tcg === "no" && c.tcgName) return false;
      if (f.minLevel && (c.level ?? 0) < Number(f.minLevel)) return false;
      if (f.maxLevel && (c.level ?? 99) > Number(f.maxLevel)) return false;
      if (f.minAtk && (!isMonster(c) || (c.atk ?? 0) < Number(f.minAtk))) return false;
      if (duelistId !== null && !dropsByCard.get(c.id)?.some((d) => d.duelist === duelistId)) return false;
      return true;
    });
    const dir = f.desc ? -1 : 1;
    const key = f.sort;
    list.sort((a, b) => {
      if (key === "name") return dir * a.name.localeCompare(b.name);
      const av = a[key] ?? -1;
      const bv = b[key] ?? -1;
      return dir * (av - bv) || a.id - b.id;
    });
    return list;
  }, [f, searchQ, collection, wishSet]);

  // "Ir para": não filtra, só rola até a carta (dentro do que está filtrado).
  const [jump, setJump] = useState("");
  const [jumpIdx, setJumpIdx] = useState(0);
  const [flashId, setFlashId] = useState<number | null>(null);
  const jumpRef = useRef<HTMLInputElement>(null);
  const matchesFor = (text: string) => {
    const q = text.trim().toLowerCase();
    if (!q) return [];
    if (/^\d+$/.test(q)) return filtered.filter((c) => c.id === Number(q));
    return filtered.filter((c) => matchesName(c, q));
  };
  const jumpQ = useDebounced(jump, 250);
  const jumpMatches = matchesFor(jumpQ);
  const goTo = (text: string, idx: number) => {
    setJumpIdx(idx);
    const c = matchesFor(text)[idx];
    if (!c) return;
    // na pasta o salto é instantâneo (atravessar várias aberturas animando demora)
    document
      .getElementById(`tile-${c.id}`)
      ?.scrollIntoView({ behavior: view === "binder" ? "instant" : "smooth", block: "center", inline: "center" });
    setFlashId(c.id);
  };
  // rola até o primeiro resultado depois que a digitação para
  useEffect(() => {
    goTo(jumpQ, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpQ]);
  useEffect(() => {
    if (flashId == null) return;
    const t = setTimeout(() => setFlashId(null), 1600);
    return () => clearTimeout(t);
  }, [flashId, jumpIdx]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) {
        e.preventDefault();
        jumpRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ownedInView = filtered.filter((c) => collection[c.id]).length;
  const activeFilters = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter(
    (k) => k !== "sort" && k !== "desc" && f[k] !== DEFAULT_FILTERS[k],
  ).length;

  const markAll = async (owned: boolean) => {
    const ok = await confirm({
      title: owned ? `Marcar ${filtered.length} cartas como "tenho"?` : `Desmarcar ${filtered.length} cartas?`,
      message: owned
        ? "Todas as cartas que aparecem com os filtros atuais serão marcadas."
        : "Todas as cartas que aparecem com os filtros atuais voltam para \"faltam\", incluindo a quantidade de cópias.",
      confirmLabel: owned ? "Marcar" : "Desmarcar",
      danger: !owned,
    });
    if (!ok) return;
    app.setState((s) => {
      const collection = { ...s.collection };
      for (const c of filtered) {
        if (owned) collection[c.id] = collection[c.id] || 1;
        else delete collection[c.id];
      }
      return { ...s, collection };
    });
  };

  return (
    <div className="collection">
      <aside className="filters">
        <input
          className="search"
          placeholder="Nome (FM, TCG ou PT) ou nº…"
          value={f.q}
          onChange={(e) => set("q", e.target.value)}
          autoFocus
        />

        <div className="seg">
          {(
            [
              ["all", "Todas"],
              ["owned", "Tenho"],
              ["missing", "Faltam"],
              ["wish", "★ Quero"],
            ] as [Status, string][]
          ).map(([v, label]) => (
            <button key={v} className={f.status === v ? "active" : ""} onClick={() => set("status", v)}>
              {label}
            </button>
          ))}
        </div>

        <label>
          Categoria
          <select value={f.kind} onChange={(e) => set("kind", e.target.value)}>
            <option value="">Todas</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {pt(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo de monstro
          <select value={f.type} onChange={(e) => set("type", e.target.value)}>
            <option value="">Todos</option>
            {[...MONSTER_TYPES].sort(byPt).map((t) => (
              <option key={t} value={t}>
                {pt(t)}
              </option>
            ))}
          </select>
        </label>
        <div className="row2">
          <label>
            Atributo
            <select value={f.attribute} onChange={(e) => set("attribute", e.target.value)}>
              <option value="">Todos</option>
              {[...ATTRIBUTES].sort(byPt).map((t) => (
                <option key={t} value={t}>
                  {pt(t)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Guardian Star
            <select value={f.star} onChange={(e) => set("star", e.target.value)}>
              <option value="">Todas</option>
              {[...GUARDIAN_STARS].sort(byPt).map((t) => (
                <option key={t} value={t}>
                  {pt(t)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row3">
          <label>
            Nível mín
            <input type="number" min={1} max={12} value={f.minLevel} onChange={(e) => set("minLevel", e.target.value)} />
          </label>
          <label>
            Nível máx
            <input type="number" min={1} max={12} value={f.maxLevel} onChange={(e) => set("maxLevel", e.target.value)} />
          </label>
          <label>
            ATK mín
            <input type="number" step={100} value={f.minAtk} onChange={(e) => set("minAtk", e.target.value)} />
          </label>
        </div>
        <label>
          Dropada por
          <select value={f.duelist} onChange={(e) => set("duelist", e.target.value)}>
            <option value="">Qualquer duelista</option>
            {duelists.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Existe no TCG
          <select value={f.tcg} onChange={(e) => set("tcg", e.target.value as Filters["tcg"])}>
            <option value="">Tanto faz</option>
            <option value="yes">Sim</option>
            <option value="no">Só no FM</option>
          </select>
        </label>
        <div className="row2">
          <label>
            Ordenar
            <select value={f.sort} onChange={(e) => set("sort", e.target.value as SortKey)}>
              <option value="id">Nº</option>
              <option value="name">Nome</option>
              <option value="atk">ATK</option>
              <option value="def">DEF</option>
              <option value="level">Nível</option>
            </select>
          </label>
          <label>
            &nbsp;
            <button className="ghost" onClick={() => set("desc", !f.desc)}>
              {f.desc ? "↓ Desc" : "↑ Asc"}
            </button>
          </label>
        </div>
        {activeFilters > 0 && (
          <button className="ghost" onClick={() => setF({ ...DEFAULT_FILTERS, sort: f.sort, desc: f.desc })}>
            Limpar filtros ({activeFilters})
          </button>
        )}
        <div className="bulk">
          <button className="ghost" onClick={() => markAll(true)}>
            Marcar filtradas
          </button>
          <button className="ghost" onClick={() => markAll(false)}>
            Desmarcar filtradas
          </button>
        </div>
      </aside>

      <section className="results">
        <div className="results-head">
          <span>
            {filtered.length} cartas · {ownedInView} tenho · {filtered.length - ownedInView} faltam
          </span>
          <div className="seg view-toggle" role="group" aria-label="Visualização">
            <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} title="Grade, com filtros e ordenação">
              ▦ Grade
            </button>
            <button className={view === "binder" ? "active" : ""} onClick={() => setView("binder")} title="Como na pasta: 3×3, frente e verso">
              ▤ Pasta
            </button>
          </div>
          {view === "binder" && <BinderFormatPicker value={app.state.binder} onChange={app.setBinder} />}
          <div className="jump">
            <input
              ref={jumpRef}
              type="search"
              placeholder="Ir para carta… (nome ou nº)  /"
              value={jump}
              onChange={(e) => {
                setJump(e.target.value);
              }}
              onKeyDown={(e) => {
                const n = matchesFor(jump).length; // sem esperar o debounce
                const step =
                  e.key === "ArrowDown" || (e.key === "Enter" && !e.shiftKey)
                    ? 1
                    : e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey)
                      ? -1
                      : 0;
                if (step && n) {
                  e.preventDefault();
                  // se o debounce ainda não rodou, começa do primeiro resultado
                  goTo(jump, jump === jumpQ ? (jumpIdx + step + n) % n : 0);
                } else if (e.key === "Escape") {
                  setJump("");
                  e.currentTarget.blur();
                }
              }}
              title="↓ ou Enter: próxima · ↑ ou Shift+Enter: anterior · Esc: limpar"
            />
            {jumpQ.trim() && (
              <span className={`jump-count ${jumpMatches.length ? "" : "none"}`}>
                {jumpMatches.length ? `${jumpIdx + 1}/${jumpMatches.length}` : "nenhuma nos filtros"}
              </span>
            )}
          </div>
        </div>
        {view === "binder" ? (
          <BinderView
            filtered={filtered}
            collection={collection}
            wishSet={wishSet}
            flashId={flashId}
            onToggle={clickTile}
            onInfo={setSelected}
            layout={app.state.binder}
          />
        ) : (
        <div className="grid">
          {filtered.map((c) => {
            const qty = collection[c.id] ?? 0;
            return (
              <div key={c.id} id={`tile-${c.id}`} className={`tile ${qty ? "owned" : ""} ${flashId === c.id ? "flash" : ""}`}>
                <button className="tile-img" onClick={() => clickTile(c)} title={c.tcgName ?? c.name}>
                  <img src={imageUrl(c.id)} alt={c.name} loading="lazy" />
                  {qty > 1 && <span className="qty">×{qty}</span>}
                  {qty > 0 && <span className="owned-badge">✓</span>}
                  <BinderTag id={c.id} layout={app.state.binder} />
                </button>
                <div className="tile-foot">
                  <span className="num">#{String(c.id).padStart(3, "0")}</span>
                  <button className="tile-name" onClick={() => setSelected(c)} title="Ver detalhes">
                    {c.name}
                  </button>
                  <button
                    className={`star ${wishSet.has(c.id) ? "on" : ""}`}
                    onClick={() => app.toggleWish(c.id)}
                    title="Quero"
                  >
                    ★
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {selected && <CardModal card={selected} app={app} onClose={() => setSelected(null)} />}
    </div>
  );
}

function BinderTag({ id, layout }: { id: number; layout: BinderLayout }) {
  const b = binderSlot(id, layout);
  return (
    <span
      className="binder-tag"
      title={`Folha ${b.sheet}, ${b.side} · página ${b.page} · linha ${b.row}, coluna ${b.col}`}
    >
      F{b.sheet}
      {b.side === "frente" ? "" : "v"} · p{b.page}
      <span className="mini-grid" aria-hidden style={{ gridTemplateColumns: `repeat(${layout.cols}, 3px)` }}>
        {Array.from({ length: layout.rows * layout.cols }, (_, i) => (
          <i key={i} className={i === b.slot ? "on" : ""} />
        ))}
      </span>
    </span>
  );
}

type BinderProps = {
  filtered: Card[];
  collection: Record<number, number>;
  wishSet: Set<number>;
  flashId: number | null;
  onToggle: (c: Card) => void;
  onInfo: (c: Card) => void;
  layout: BinderLayout;
};

/** A pasta: sempre na ordem de número; o que não passa nos filtros fica apagado. */
function BinderView({ filtered, collection, wishSet, flashId, onToggle, onInfo, layout }: BinderProps) {
  const per = layout.rows * layout.cols;
  const allSpreads = useMemo(() => binderSpreads(layout), [layout]);
  const visible = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);
  const filtering = filtered.length < cards.length;
  const pageCards = (page: number) =>
    Array.from({ length: per }, (_, i) => cards.find((c) => c.id === (page - 1) * per + i + 1) ?? null);
  const spreads = filtering
    ? allSpreads.filter((sp) => sp.some((p) => p && pageCards(p).some((c) => c && visible.has(c.id))))
    : allSpreads;

  // Navegação horizontal: uma abertura por vez, como folhear a pasta.
  const trackRef = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  const count = spreads.length;
  /** `smooth` só nas setas (uma abertura); saltos (início, página) são instantâneos. */
  const goSpread = (i: number, smooth = false) => {
    const el = trackRef.current;
    if (!el) return;
    const n = Math.max(0, Math.min(count - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: smooth ? "smooth" : "instant" });
  };
  const onScroll = () => {
    const el = trackRef.current;
    if (el) setIdx(Math.round(el.scrollLeft / el.clientWidth));
  };
  useEffect(() => {
    // filtros ou formato mudaram: volta ao começo
    trackRef.current?.scrollTo({ left: 0 });
    setIdx(0);
  }, [count, layout]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowRight") goSpread(idx + 1, true);
      else if (e.key === "ArrowLeft") goSpread(idx - 1, true);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!count) return <div className="hint">Nenhuma carta com esses filtros.</div>;

  // Largura que faz a abertura inteira caber na altura da janela (cartas ~0,69 de proporção).
  const spreadMax = `min(980px, calc((100vh - 330px) * ${((2 * layout.cols) / (layout.rows * 1.45)).toFixed(3)} + 60px))`;

  const at = Math.min(idx, count - 1);

  const totalPages = Math.ceil(cards.length / per);
  const goPage = (page: number) => {
    const i = spreads.findIndex((sp) => sp.includes(page));
    if (i >= 0) goSpread(i);
    return i >= 0;
  };
  const curPages = spreads[at].filter((p): p is number => p != null);

  return (
    <div className="binder-wrap">
    <div className="binder-view" style={{ maxWidth: `calc(${spreadMax} + 192px)` }}>
      <button
        className={`binder-arrow first ${at === 0 ? "hidden" : ""}`}
        onClick={() => goSpread(0)}
        aria-label="Voltar ao início da pasta"
        title="Voltar ao início"
        tabIndex={at === 0 ? -1 : 0}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 17l-5-5 5-5M11 17l-5-5 5-5" />
        </svg>
      </button>
      <button
        className={`binder-arrow left ${at === 0 ? "hidden" : ""}`}
        onClick={() => goSpread(at - 1, true)}
        aria-label="Abertura anterior"
        tabIndex={at === 0 ? -1 : 0}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <div className="binder-track" ref={trackRef} onScroll={onScroll}>
        {spreads.map((sp) => (
          <div key={sp.join("-")} className="binder-slide">
            <div className="spread" style={{ maxWidth: spreadMax }}>
              {sp.map((page, side) =>
                page == null ? (
                  <div key={`blank-${side}`} className="bpage blank" />
                ) : (
                  <BinderPage
                    key={page}
                    page={page}
                    slots={pageCards(page)}
                    {...{ visible, filtering, collection, wishSet, flashId, onToggle, onInfo, layout }}
                  />
                ),
              )}
            </div>
          </div>
        ))}
      </div>
      <button
        className={`binder-arrow right ${at >= count - 1 ? "hidden" : ""}`}
        onClick={() => goSpread(at + 1, true)}
        aria-label="Próxima abertura"
        tabIndex={at >= count - 1 ? -1 : 0}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
      <span className="binder-arrow first hidden" aria-hidden="true" />
    </div>
      <PageJump
        key={curPages.join("-")}
        current={curPages}
        total={totalPages}
        onGo={goPage}
      />
    </div>
  );
}

/** "Página [n] de N": o número atual é o próprio campo; digita outro e Enter. */
function PageJump({ current, total, onGo }: { current: number[]; total: number; onGo: (page: number) => boolean }) {
  const [text, setText] = useState(String(current[0]));
  const [bad, setBad] = useState(false);
  const submit = () => {
    const n = Number(text);
    const ok = Number.isInteger(n) && n >= 1 && n <= total && onGo(n);
    setBad(!ok);
  };
  return (
    <form
      className="binder-goto"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label>
        {current.length === 2 ? "Páginas" : "Página"}
        <input
          className={bad ? "bad" : ""}
          inputMode="numeric"
          value={text}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => {
            setText(String(current[0]));
            setBad(false);
          }}
          onChange={(e) => {
            setText(e.target.value.replace(/[^0-9]/g, ""));
            setBad(false);
          }}
          title="Digite a página e aperte Enter"
          aria-label={`Ir para a página (1 a ${total})`}
          aria-invalid={bad}
        />
        {current.length === 2 && <span className="goto-to">–{current[1]}</span>}
        <span>de {total}</span>
      </label>
    </form>
  );
}

function BinderPage({
  page, slots, visible, filtering, collection, wishSet, flashId, onToggle, layout,
}: Omit<BinderProps, "filtered"> & { page: number; slots: (Card | null)[]; visible: Set<number>; filtering: boolean }) {
  const real = slots.filter(Boolean) as Card[];
  const owned = real.filter((c) => collection[c.id]).length;
  return (
    <div className="bpage">
      <div className="bpage-head">
        <b>Pág. {page}</b>
        <span>
          Folha {Math.ceil(page / 2)} · {page % 2 ? "frente" : "verso"}
        </span>
        <span className={`bpage-count ${owned === real.length ? "full" : ""}`}>
          {owned}/{real.length}
        </span>
      </div>
      <div className="bpage-grid" style={{ gridTemplateColumns: `repeat(${layout.cols}, 1fr)` }}>
        {slots.map((c, i) => {
          if (!c) return <div key={`empty-${i}`} className="bslot empty" />;
          const qty = collection[c.id] ?? 0;
          const dim = filtering && !visible.has(c.id);
          return (
            <div
              key={c.id}
              id={`tile-${c.id}`}
              className={`bslot ${qty ? "owned" : ""} ${dim ? "dim" : ""} ${flashId === c.id ? "flash" : ""}`}
            >
              <button className="bslot-img" onClick={() => onToggle(c)} title={`#${String(c.id).padStart(3, "0")} ${c.name}`}>
                <img src={imageUrl(c.id)} alt={c.name} loading="lazy" />
              </button>
              <span className="bslot-num">#{String(c.id).padStart(3, "0")}</span>
              {qty > 0 && <span className="owned-badge">✓</span>}
              {qty > 1 && <span className="qty">×{qty}</span>}
              {wishSet.has(c.id) && <span className="bslot-wish">★</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Escolha do formato da página da pasta: um mini-grid por opção. */
function BinderFormatPicker({ value, onChange }: { value: BinderLayout; onChange: (l: BinderLayout) => void }) {
  return (
    <div className="binder-format" role="radiogroup" aria-label="Formato da página da pasta">
      <span>Pasta</span>
      {BINDER_PRESETS.map((l) => {
        const on = sameLayout(l, value);
        return (
          <button
            key={`${l.rows}x${l.cols}`}
            role="radio"
            aria-checked={on}
            className={on ? "on" : ""}
            onClick={() => onChange(l)}
            title={binderLabel(l)}
          >
            <span className="bf-grid" style={{ gridTemplateColumns: `repeat(${l.cols}, 1fr)` }} aria-hidden>
              {Array.from({ length: l.rows * l.cols }, (_, k) => (
                <i key={k} />
              ))}
            </span>
            <span className="bf-count">{l.rows * l.cols}</span>
          </button>
        );
      })}
    </div>
  );
}
