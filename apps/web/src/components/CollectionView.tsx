import { useEffect, useMemo, useRef, useState } from "react";
import {
  ATTRIBUTES, GUARDIAN_STARS, KINDS, MONSTER_TYPES, byPt, matchesName, pt, BINDER_PRESETS, binderLabel, binderShort, binderSlot, binderSpreads, sameLayout, type BinderLayout, cards, imageUrl, isMonster, kindOf, tcgRenamed, artDiffers, censoredOf, FIRST_SETS, inFirstSet,
  type Card,
} from "../data";
import type { AppActions } from "../useAppState";
import { ArtCompare, ArtFacts } from "./ArtCompare";
import { CardModal } from "./CardModal";
import { useDebounced } from "../useDebounced";
import { useConfirm } from "./ConfirmDialog";
import { useToast } from "./Toast";

type Status = "all" | "owned" | "missing" | "wish";
type SortKey = "id" | "name" | "atk" | "def" | "level";

type Filters = {
  q: string;
  status: Status;
  /** Vários valores = qualquer um deles (OU); filtros diferentes combinam (E). */
  kind: string[];
  type: string[];
  attribute: string[];
  star: string[];
  /** Coleção do TCG em que a carta saiu pela primeira vez. */
  set: string[];
  tcg: "" | "yes" | "renamed" | "ocg" | "no";
  /** Na tela Censuradas: todas, ou só as que diferem da arte do FM. */
  art: "" | "differs";
  minLevel: string;
  maxLevel: string;
  minAtk: string;
  sort: SortKey;
  desc: boolean;
};

const DEFAULT_FILTERS: Filters = {
  q: "", status: "all", kind: [], type: [], attribute: [], star: [], set: [], tcg: "", art: "",
  minLevel: "", maxLevel: "", minAtk: "", sort: "id", desc: false,
};

const FILTERS_KEY = "fm-collection:filters";
const VIEW_KEY = "fm-collection:view";
const FILTERS_OPEN_KEY = "fm-collection:filters-open";
/** Coleções à vista no filtro; as outras têm poucas cartas e ficam em "ver todas". */
const TOP_SETS = 10;
type View = "grid" | "binder" | "art";



function loadFilters(): Filters {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTERS_KEY) ?? "{}");
    // versões antigas guardavam um valor só ("Dragon"); agora são listas
    const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === "string" && v ? [v] : []);
    return {
      ...DEFAULT_FILTERS,
      ...saved,
      kind: list(saved.kind),
      type: list(saved.type),
      attribute: list(saved.attribute),
      star: list(saved.star),
      set: list(saved.set).filter((id) => FIRST_SETS.some((s) => s.id === id)),
      art: saved.art === "differs" ? "differs" : "",
      q: "",
    };
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function CollectionView({ app }: { app: AppActions }) {
  const { collection, wishlist } = app.state;
  const [f, setF] = useState<Filters>(loadFilters);
  /** Carta aberta e a ordem em que as setas passam. A lista é a de quando abriu: marcar uma carta não a tira do lugar. */
  const [selected, setSelected] = useState<{ list: Card[]; start: number; index: number } | null>(null);
  const confirm = useConfirm();
  // menu de formato no botão "Pasta"
  const [formatOpen, setFormatOpen] = useState(false);
  const [allSets, setAllSets] = useState(false);
  const formatRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!formatOpen) return;
    const onDown = (e: MouseEvent) => {
      if (formatRef.current && !formatRef.current.contains(e.target as Node)) setFormatOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFormatOpen(false);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [formatOpen]);
  // gaveta de filtros à direita (a grade encolhe para dar espaço)
  const [drawerOpen, setDrawerOpenState] = useState(() => {
    try {
      return localStorage.getItem(FILTERS_OPEN_KEY) !== "closed";
    } catch {
      return true;
    }
  });
  const setDrawerOpen = (v: boolean | ((o: boolean) => boolean)) =>
    setDrawerOpenState((o) => {
      const n = typeof v === "function" ? v(o) : v;
      try {
        localStorage.setItem(FILTERS_OPEN_KEY, n ? "open" : "closed");
      } catch {}
      return n;
    });

  const [view, setViewState] = useState<View>(() => {
    try {
      const v = localStorage.getItem(VIEW_KEY);
      return v === "binder" || v === "art" ? v : "grid";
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

  /**
   * Clique adiciona/remove na hora e mostra um aviso com Desfazer (Ctrl+Z também).
   * Cliques seguidos enquanto o aviso está na tela entram no mesmo lote e são desfeitos juntos.
   */
  const toast = useToast();
  const batch = useRef<{ prev: Map<number, number>; next: Map<number, number>; at: number } | null>(null);
  const undoBatch = () => {
    const b = batch.current;
    if (!b) return;
    batch.current = null;
    app.setState((s) => {
      const collection = { ...s.collection };
      for (const [id, q] of b.prev) {
        if (q > 0) collection[id] = q;
        else delete collection[id];
      }
      return { ...s, collection };
    });
    toast(b.prev.size === 1 ? "Desfeito" : `${b.prev.size} alterações desfeitas`);
  };
  const clickTile = (c: Card) => {
    const qty = app.state.collection[c.id] ?? 0;
    const now = Date.now();
    if (!batch.current || now - batch.current.at > 5000) batch.current = { prev: new Map(), next: new Map(), at: now };
    const b = batch.current;
    b.at = now;
    if (!b.prev.has(c.id)) b.prev.set(c.id, qty);
    b.next.set(c.id, qty > 0 ? 0 : 1);
    app.toggleOwned(c.id);
    // o que mudou de verdade no lote (marcar e desmarcar a mesma carta se anula)
    let added = 0, removed = 0;
    for (const [id, before] of b.prev) {
      const after = b.next.get(id) ?? before;
      if ((before > 0) === (after > 0)) continue;
      if (after > 0) added++;
      else removed++;
    }
    const changed = added + removed;
    if (!changed) return toast("Nada alterado");
    const label = `#${String(c.id).padStart(3, "0")} ${c.name}`;
    const msg =
      changed === 1
        ? `${b.prev.size === 1 ? label : "1 carta"} ${added ? "adicionada" : "removida"}`
        : [added && `${added} adicionada${added > 1 ? "s" : ""}`, removed && `${removed} removida${removed > 1 ? "s" : ""}`]
            .filter(Boolean)
            .join(" · ");
    toast(msg, { label: "Desfazer", onClick: undoBatch });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || e.shiftKey) return;
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if (!batch.current || Date.now() - batch.current.at > 5000) return;
      e.preventDefault();
      undoBatch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(f));
    } catch {}
  }, [f]);

  const wishSet = useMemo(() => new Set(wishlist), [wishlist]);

  const searchQ = useDebounced(f.q, 200);
  /** Cartas que passam em todos os filtros menos o status (para contar Tenho/Faltam/Quero). */
  /**
   * Um teste por filtro, para dar para ignorar um deles e saber quantas cartas cada opção
   * deixaria (as que zerariam o resultado ficam desativadas no painel). Os de monstro
   * (tipo, atributo, guardian star, nível, ATK) excluem magias e armadilhas.
   */
  const tests = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const qNum = /^\d+$/.test(q) ? Number(q) : null;
    return {
      q: (c: Card) => !q || (qNum !== null ? c.id === qNum : matchesName(c, q)),
      kind: (c: Card, v: string[] = f.kind) => !v.length || v.includes(kindOf(c)),
      type: (c: Card, v: string[] = f.type) => !v.length || v.includes(c.type),
      attribute: (c: Card, v: string[] = f.attribute) => !v.length || (isMonster(c) && v.includes(c.attribute ?? "")),
      star: (c: Card, v: string[] = f.star) =>
        !v.length || (isMonster(c) && (v.includes(c.gs1 ?? "") || v.includes(c.gs2 ?? ""))),
      set: (c: Card, v: string[] = f.set) => !v.length || v.some((s) => inFirstSet(c.id, s)),
      tcg: (c: Card, v = f.tcg) => !v || (v === "yes" ? !!c.tcgName : v === "renamed" ? tcgRenamed(c) : v === "ocg" ? !!c.ocgName : !c.tcgName && !c.ocgName),
      // só na tela Censuradas
      art: (c: Card) => view !== "art" || (f.art === "differs" ? artDiffers(c.id) : !!censoredOf(c.id)),
      level: (c: Card) =>
        (!f.minLevel && !f.maxLevel) ||
        (isMonster(c) && (c.level ?? 0) >= Number(f.minLevel || 0) && (c.level ?? 0) <= Number(f.maxLevel || 99)),
      atk: (c: Card) => !f.minAtk || (isMonster(c) && (c.atk ?? 0) >= Number(f.minAtk)),
    };
  }, [f.kind, f.type, f.attribute, f.star, f.set, f.tcg, f.art, f.minLevel, f.maxLevel, f.minAtk, searchQ, view]);
  type TestKey = keyof typeof tests;
  const passes = (c: Card, skip?: TestKey) =>
    (Object.keys(tests) as TestKey[]).every((k) => k === skip || (tests[k] as (c: Card) => boolean)(c));

  /** Cartas que passam em todos os filtros menos o status (para contar Tenho/Faltam/Quero). */
  const base = useMemo(() => cards.filter((c) => passes(c)), [tests]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusOk = (c: Card) =>
    f.status === "owned" ? !!collection[c.id] : f.status === "missing" ? !collection[c.id] : f.status === "wish" ? wishSet.has(c.id) : true;

  /** Quantas cartas cada opção de cada select deixaria, com os outros filtros (e o status) aplicados. */
  const facets = useMemo(() => {
    const count = (key: "kind" | "type" | "attribute" | "star" | "set" | "tcg", values: string[]) => {
      const pool = cards.filter((c) => statusOk(c) && passes(c, key));
      const multi = key === "kind" || key === "type" || key === "attribute" || key === "star" || key === "set";
      const test = tests[key] as (c: Card, v: string | string[]) => boolean;
      return Object.fromEntries(values.map((v) => [v, pool.filter((c) => test(c, multi ? [v] : v)).length]));
    };
    return {
      kind: count("kind", [...KINDS]),
      type: count("type", MONSTER_TYPES),
      attribute: count("attribute", ATTRIBUTES),
      star: count("star", GUARDIAN_STARS),
      set: count("set", FIRST_SETS.map((s) => s.id)),
      tcg: count("tcg", ["yes", "renamed", "ocg", "no"]),
      art: (() => {
        const pool = cards.filter((c) => censoredOf(c.id) && statusOk(c) && passes(c, "art"));
        return { all: pool.length, differs: pool.filter((c) => artDiffers(c.id)).length };
      })(),
    };
  }, [tests, f.status, collection, wishSet]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Os filtros de monstro não fazem sentido com categoria de magia/armadilha. */
  const nonMonsterKind = f.kind.length > 0 && !f.kind.includes("Monstro");
  const clearMore = () => setF((p) => ({ ...DEFAULT_FILTERS, q: p.q, status: p.status, art: p.art, sort: p.sort, desc: p.desc }));
  /** Categoria de magia/armadilha limpa os filtros que só valem para monstros. */
  const toggleKind = (k: string) =>
    setF((p) => {
      const kind = p.kind.includes(k) ? p.kind.filter((x) => x !== k) : [...p.kind, k];
      return kind.length && !kind.includes("Monstro")
        ? { ...p, kind, type: [], attribute: [], star: [], minLevel: "", maxLevel: "", minAtk: "" }
        : { ...p, kind };
    });
  /** Liga/desliga um valor num filtro de vários valores. */
  const toggleIn = (k: "type" | "attribute" | "star" | "set", v: string) =>
    setF((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
  /** Nível mín e máx não podem se cruzar: o outro acompanha. */
  const setLevel = (k: "minLevel" | "maxLevel", v: string) =>
    setF((p) => {
      const n = { ...p, [k]: v };
      const lo = Number(n.minLevel), hi = Number(n.maxLevel);
      if (n.minLevel && n.maxLevel && lo > hi) {
        if (k === "minLevel") n.maxLevel = v;
        else n.minLevel = v;
      }
      return n;
    });

  const statusCount = useMemo(() => {
    const owned = base.filter((c) => collection[c.id]).length;
    return { all: base.length, owned, missing: base.length - owned, wish: base.filter((c) => wishSet.has(c.id)).length };
  }, [base, collection, wishSet]);

  const filtered = useMemo(() => {
    const list = base.filter((c) => {
      const owned = !!collection[c.id];
      if (f.status === "owned") return owned;
      if (f.status === "missing") return !owned;
      if (f.status === "wish") return wishSet.has(c.id);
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
  }, [base, f.status, f.sort, f.desc, collection, wishSet]);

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
  const openCard = (c: Card) => {
    const list = view === "binder" ? [...filtered].sort((a, b) => a.id - b.id) : filtered;
    const index = list.indexOf(c);
    setSelected({ list, start: index, index });
  };
  /** Fechou noutra carta: a tela vai até ela, para continuar dali. */
  const closeCard = () => {
    if (selected && selected.index !== selected.start) {
      const { id } = selected.list[selected.index];
      document.getElementById(`tile-${id}`)?.scrollIntoView({ behavior: "instant", block: "center", inline: "center" });
      setFlashId(id);
    }
    setSelected(null);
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

  // filtros do painel (busca, status, ordenação e o das censuradas ficam à vista fora dele)
  const moreActive = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter(
    (k) => {
      if (["q", "status", "art", "sort", "desc"].includes(k)) return false;
      const v = f[k];
      return Array.isArray(v) ? v.length > 0 : v !== DEFAULT_FILTERS[k];
    },
  ).length;

  const markAll = async (owned: boolean) => {
    const ok = await confirm({
      title: owned ? `Adicionar ${filtered.length} cartas à coleção?` : `Remover ${filtered.length} cartas da coleção?`,
      message: owned
        ? "Todas as cartas que aparecem com os filtros atuais entram na coleção."
        : "Todas as cartas que aparecem com os filtros atuais voltam para \"faltam\", incluindo a quantidade de cópias.",
      confirmLabel: owned ? "Adicionar" : "Remover",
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
      <section className="results">
        <div className="results-head toolbar">
          <div className="tb-row">
            <div className="jump tb-jump">
              <input
                ref={jumpRef}
                type="search"
                placeholder="Ir para carta…  /"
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
            <div className="seg view-toggle" role="group" aria-label="Visualização">
              <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} title="Grade, com filtros e ordenação">
                ▦ Grade
              </button>
              <span className="view-pasta" ref={formatRef}>
                <button
                  className={view === "binder" ? "active" : ""}
                  onClick={() => (view === "binder" ? setFormatOpen((o) => !o) : setView("binder"))}
                  title={view === "binder" ? "Trocar o formato da página" : "Como na pasta: frente e verso"}
                  aria-haspopup={view === "binder" ? "menu" : undefined}
                  aria-expanded={view === "binder" ? formatOpen : undefined}
                >
                  ▤ Pasta
                  {view === "binder" && (
                    <>
                      <span className="pasta-fmt">· {app.state.binder.rows * app.state.binder.cols}</span>
                      <span className="pasta-caret" aria-hidden="true">▾</span>
                    </>
                  )}
                </button>
                {formatOpen && view === "binder" && (
                  <div className="format-menu" role="menu" aria-label="Formato da página">
                    {BINDER_PRESETS.map((l) => {
                      const on = sameLayout(l, app.state.binder);
                      return (
                        <button
                          key={`${l.rows}x${l.cols}`}
                          role="menuitemradio"
                          aria-checked={on}
                          className={on ? "on" : ""}
                          onClick={() => {
                            app.setBinder(l);
                            setFormatOpen(false);
                          }}
                        >
                          <span className="bf-grid" style={{ gridTemplateColumns: `repeat(${l.cols}, 1fr)` }} aria-hidden>
                            {Array.from({ length: l.rows * l.cols }, (_, k) => (
                              <i key={k} />
                            ))}
                          </span>
                          {binderLabel(l)}
                          {on && <span className="fm-check" aria-hidden="true">✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </span>
              <button className={view === "art" ? "active" : ""} onClick={() => setView("art")} title="Cartas que o TCG censurou: a arte original e a alterada">
                ◐ Censuradas
              </button>
            </div>
            <div className="seg tb-status">
              {(
                [
                  ["all", "Todas"],
                  ["owned", "Tenho"],
                  ["missing", "Faltam"],
                  ["wish", "★"],
                ] as [Status, string][]
              ).map(([v, label]) => (
                <button key={v} className={f.status === v ? "active" : ""} onClick={() => set("status", v)}>
                  {label} <span className="seg-count">{statusCount[v]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        {view === "binder" ? (
          <BinderView
            filtered={filtered}
            collection={collection}
            wishSet={wishSet}
            flashId={flashId}
            onToggle={clickTile}
            onInfo={openCard}
            paused={selected != null}
            layout={app.state.binder}
          />
        ) : view === "art" ? (
          <>
          <div className="art-tools">
            <div className="seg small" role="group" aria-label="Quais censuradas mostrar">
              <button className={f.art ? "" : "active"} onClick={() => set("art", "")}>
                Todas <span className="seg-count">{facets.art.all}</span>
              </button>
              <button className={f.art ? "active" : ""} onClick={() => set("art", "differs")} title="O FM usa a original e o TCG tem versão alterada: cuidado ao comprar">
                Diferente da do FM <span className="seg-count">{facets.art.differs}</span>
              </button>
            </div>
            <span className="hint">Arraste a barra de cada carta para comparar a arte original com a alterada no TCG.</span>
          </div>
          {!filtered.length && <div className="waiting">Nenhuma carta censurada com esses filtros.</div>}
          <div className="art-grid">
            {filtered.map((c) => {
              const owned = !!collection[c.id];
              return (
                <article key={c.id} id={`tile-${c.id}`} className={`art-card ${owned ? "owned" : ""} ${flashId === c.id ? "flash" : ""}`}>
                  <ArtCompare id={c.id} name={c.name} />
                  <header>
                    <span className="num">#{String(c.id).padStart(3, "0")}</span>
                    <button className="tile-name" onClick={() => openCard(c)} title="Ver detalhes">
                      {c.name}
                    </button>
                  </header>
                  <ArtFacts c={censoredOf(c.id)!} />
                </article>
              );
            })}
          </div>
          </>
        ) : (
        <div className="grid">
          {filtered.map((c) => {
            const qty = collection[c.id] ?? 0;
            return (
              <div key={c.id} id={`tile-${c.id}`} className={`tile ${qty ? "owned" : ""} ${flashId === c.id ? "flash" : ""}`}>
                <ExpandButton onClick={() => openCard(c)} name={c.name} />
                <button className="tile-img" onClick={() => clickTile(c)} title={c.tcgName ?? c.name}>
                  <img src={imageUrl(c.id)} alt={c.name} loading="lazy" />
                  {qty > 1 && <span className="qty">×{qty}</span>}
                  {censoredOf(c.id) && (
                    <span className="art-badge" title="Arte censurada no TCG: compare em Censuradas">
                      ◐
                    </span>
                  )}
                  <BinderTag id={c.id} layout={app.state.binder} />
                </button>
                <div className="tile-foot">
                  <span className="num">#{String(c.id).padStart(3, "0")}</span>
                  <button className="tile-name" onClick={() => openCard(c)} title="Ver detalhes">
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

      {!drawerOpen && (
        <aside className="filters-rail" aria-label="Filtros (recolhidos)">
          <button className="rail-btn" onClick={() => setDrawerOpen(true)} aria-label="Mostrar filtros" title="Mostrar filtros">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16l-6 8v5l-4 2v-7z" />
            </svg>
            {moreActive > 0 && <span className="tb-badge">{moreActive}</span>}
          </button>
          {moreActive > 0 && (
            <button className="rail-clear" onClick={clearMore} aria-label="Limpar filtros" title="Limpar filtros">
              ×
            </button>
          )}
        </aside>
      )}
      {drawerOpen && (
        <aside id="filters-drawer" className="filters-drawer" aria-label="Filtros e ordenação">
          <header>
            <b>
              Filtros {moreActive > 0 && <span className="tb-badge">{moreActive}</span>}
            </b>
            <button className="sb-toggle" onClick={() => setDrawerOpen(false)} aria-label="Recolher filtros" title="Recolher filtros">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </button>
          </header>
          <div className="fd-body">
            {view !== "binder" && (
              <section>
                <h3>Ordenar</h3>
                <div className="fd-sort">
                  <select value={f.sort} onChange={(e) => set("sort", e.target.value as SortKey)} aria-label="Ordenar por">
                    <option value="id">Nº</option>
                    <option value="name">Nome</option>
                    <option value="atk">ATK</option>
                    <option value="def">DEF</option>
                    <option value="level">Nível</option>
                  </select>
                  <button className="tb-btn icon" onClick={() => set("desc", !f.desc)} aria-label={f.desc ? "Decrescente" : "Crescente"} title={f.desc ? "Decrescente" : "Crescente"}>
                    {f.desc ? "↓" : "↑"}
                  </button>
                </div>
              </section>
            )}
            <section>
              <h3>Categoria</h3>
              <div className="fd-chips">
                {KINDS.map((k) => (
                  <FacetChip key={k} label={pt(k)} icon={kindIcon(k)} count={facets.kind[k]} on={f.kind.includes(k)} onClick={() => toggleKind(k)} />
                ))}
              </div>
            </section>
            <section className={nonMonsterKind ? "off" : ""}>
              <h3>Tipo de monstro</h3>
              <div className="fd-chips">
                {[...MONSTER_TYPES].sort(byPt).map((t) => (
                  <FacetChip key={t} label={pt(t)} icon={`/icons/types/${encodeURIComponent(t)}.png`} count={facets.type[t]} on={f.type.includes(t)} disabled={nonMonsterKind} onClick={() => toggleIn("type", t)} />
                ))}
              </div>
            </section>
            <section className={nonMonsterKind ? "off" : ""}>
              <h3>Atributo</h3>
              <div className="fd-chips">
                {[...ATTRIBUTES].sort(byPt).map((a) => (
                  <FacetChip key={a} label={pt(a)} icon={`/icons/attributes/${a}.jpg`} round count={facets.attribute[a]} on={f.attribute.includes(a)} disabled={nonMonsterKind} onClick={() => toggleIn("attribute", a)} />
                ))}
              </div>
            </section>
            <section className={nonMonsterKind ? "off" : ""}>
              <h3>Guardian Star</h3>
              <div className="fd-chips">
                {[...GUARDIAN_STARS].sort(byPt).map((g) => (
                  <FacetChip key={g} label={pt(g)} symbol={STAR_SYMBOL[g]} count={facets.star[g]} on={f.star.includes(g)} disabled={nonMonsterKind} onClick={() => toggleIn("star", g)} />
                ))}
              </div>
            </section>
            <section className={nonMonsterKind ? "off" : ""}>
              <h3>Nível e ATK</h3>
              <div className="fd-nums">
                <label>
                  Nível mín
                  <input type="number" min={1} max={f.maxLevel || 12} disabled={nonMonsterKind} value={f.minLevel} onChange={(e) => setLevel("minLevel", e.target.value)} />
                </label>
                <label>
                  Nível máx
                  <input type="number" min={f.minLevel || 1} max={12} disabled={nonMonsterKind} value={f.maxLevel} onChange={(e) => setLevel("maxLevel", e.target.value)} />
                </label>
                <label>
                  ATK mín
                  <input type="number" min={0} step={100} disabled={nonMonsterKind} value={f.minAtk} onChange={(e) => set("minAtk", e.target.value)} />
                </label>
              </div>
            </section>
            <section>
              <h3>Existe no TCG</h3>
              <div className="fd-chips">
                <FacetChip label="Sim" count={facets.tcg.yes} on={f.tcg === "yes"} onClick={() => set("tcg", f.tcg === "yes" ? "" : "yes")} />
                <FacetChip
                  label="Com outro nome"
                  count={facets.tcg.renamed}
                  on={f.tcg === "renamed"}
                  onClick={() => set("tcg", f.tcg === "renamed" ? "" : "renamed")}
                />
                <FacetChip label="Só no Japão" count={facets.tcg.ocg} on={f.tcg === "ocg"} onClick={() => set("tcg", f.tcg === "ocg" ? "" : "ocg")} />
                <FacetChip label="Só no FM" count={facets.tcg.no} on={f.tcg === "no"} onClick={() => set("tcg", f.tcg === "no" ? "" : "no")} />
              </div>
            </section>
            <section>
              <h3 title="A coleção em que a carta saiu pela primeira vez em inglês">Coleção (primeira impressão)</h3>
              <div className="fd-chips">
                {FIRST_SETS.filter((s, i) => allSets || i < TOP_SETS || f.set.includes(s.id)).map((s) => (
                  <FacetChip key={s.id} label={s.name} icon={s.imageUrl ?? undefined} count={facets.set[s.id]} on={f.set.includes(s.id)} onClick={() => toggleIn("set", s.id)} />
                ))}
              </div>
              <button className="link-btn fd-more" onClick={() => setAllSets((o) => !o)} aria-expanded={allSets}>
                {allSets ? "ver só as maiores" : `ver todas as ${FIRST_SETS.length}`}
              </button>
            </section>
            {nonMonsterKind && <p className="hint">Tipo, atributo, guardian star, nível e ATK só valem para monstros.</p>}
            {view !== "art" && (
              <section className="fd-bulk">
                <button className="link-btn" onClick={() => markAll(true)}>
                  Adicionar filtradas
                </button>
                <button className="link-btn" onClick={() => markAll(false)}>
                  Remover filtradas
                </button>
              </section>
            )}
          </div>
          <footer>
            <button className="ghost" onClick={clearMore} disabled={!moreActive}>
              Limpar
            </button>
            <span className="fd-total">
              {filtered.length} {filtered.length === 1 ? "carta" : "cartas"}
            </span>
          </footer>
        </aside>
      )}

      {selected && (
        <CardModal list={selected.list} index={selected.index} onIndex={(index) => setSelected({ ...selected, index })} app={app} readOnly={view === "art"} onClose={closeCard} />
      )}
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
  /** Modal da carta aberto: as setas do teclado são dele. */
  paused: boolean;
};

/** A pasta: sempre na ordem de número; o que não passa nos filtros fica apagado. */
function BinderView({ filtered, collection, wishSet, flashId, onToggle, onInfo, layout, paused }: BinderProps) {
  const per = layout.rows * layout.cols;
  const visible = useMemo(() => new Set(filtered.map((c) => c.id)), [filtered]);
  const filtering = filtered.length < cards.length;
  // Com filtro, a pasta é montada só com as cartas filtradas, em ordem de número.
  const list = useMemo(() => (filtering ? [...filtered].sort((a, b) => a.id - b.id) : cards), [filtered, filtering]);
  const pageCards = (page: number) =>
    Array.from({ length: per }, (_, i) => list[(page - 1) * per + i] ?? null);
  const spreads = useMemo(() => binderSpreads(layout, list.length), [layout, list.length]);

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
  }, [count, layout, list]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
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
  const spreadMax = `min(980px, calc((100vh - 260px) * ${((2 * layout.cols) / (layout.rows * 1.45)).toFixed(3)} + 60px))`;
  // A área da pasta tem a largura do formato mais largo: trocar de formato não mexe nas setas nem no seletor.
  const viewMax = `min(980px, calc((100vh - 260px) * ${Math.max(...BINDER_PRESETS.map((l) => (2 * l.cols) / (l.rows * 1.45))).toFixed(3)} + 60px))`;

  const at = Math.min(idx, count - 1);

  const totalPages = Math.ceil(list.length / per);
  const goPage = (page: number) => {
    const i = spreads.findIndex((sp) => sp.includes(page));
    if (i >= 0) goSpread(i);
    return i >= 0;
  };
  const curPages = spreads[at].filter((p): p is number => p != null);

  return (
    <div className="binder-wrap">
      {filtering && (
        <p className="binder-note">
          Pasta montada só com as {list.length} cartas filtradas. As páginas aqui não são as da sua pasta; passe o mouse
          numa carta para ver onde ela fica de verdade.
        </p>
      )}
    <div className="binder-view" style={{ maxWidth: `calc(${viewMax} + 240px)` }}>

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
  page, slots, visible, filtering, collection, wishSet, flashId, onToggle, onInfo, layout,
}: Omit<BinderProps, "filtered" | "paused"> & { page: number; slots: (Card | null)[]; visible: Set<number>; filtering: boolean }) {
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
              <button
                className="bslot-img"
                onClick={() => onToggle(c)}
                title={`#${String(c.id).padStart(3, "0")} ${c.name}${filtering ? ` · na sua pasta: ${binderShort(c.id, layout)}` : ""}`}
              >
                <img src={imageUrl(c.id)} alt={c.name} loading="lazy" />
              </button>
              <span className="bslot-num">#{String(c.id).padStart(3, "0")}</span>
              {qty > 1 && <span className="qty">×{qty}</span>}
              {wishSet.has(c.id) && <span className="bslot-wish">★</span>}
              <ExpandButton onClick={() => onInfo(c)} name={c.name} />
            </div>
          );
        })}
      </div>
    </div>
  );
}



const STAR_SYMBOL: Record<string, string> = {
  Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇",
};
const kindIcon = (k: string) => (k === "Monstro" ? undefined : `/icons/types/${k}.png`);

/** Chip de filtro com ícone (ou símbolo) e contagem; desativado se zeraria o resultado. */
function FacetChip({
  label, count, on, onClick, icon, symbol, round, disabled,
}: { label: string; count: number; on: boolean; onClick: () => void; icon?: string; symbol?: string; round?: boolean; disabled?: boolean }) {
  const off = disabled || (count === 0 && !on);
  return (
    <button className={`fchip ${on ? "on" : ""}`} onClick={onClick} disabled={off} aria-pressed={on}>
      {icon && (
        <img
          src={icon}
          alt=""
          className={round ? "round" : ""}
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
      {symbol && <span className="fchip-sym" aria-hidden="true">{symbol}</span>}
      {label}
      <small>{count}</small>
    </button>
  );
}

/** Abre os detalhes da carta. Aparece ao passar o mouse (sempre visível no toque). */
function ExpandButton({ onClick, name }: { onClick: () => void; name: string }) {
  return (
    <button
      className="expand-btn"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={`Ver detalhes de ${name}`}
      title="Ver detalhes"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
      </svg>
    </button>
  );
}
