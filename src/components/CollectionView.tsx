import { useEffect, useMemo, useState } from "react";
import {
  ATTRIBUTES, GUARDIAN_STARS, KINDS, MONSTER_TYPES, cards, dropsByCard, duelists, imageUrl, isMonster, kindOf,
  type Card,
} from "../data";
import type { AppActions } from "../useAppState";
import { CardModal } from "./CardModal";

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
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try {
      localStorage.setItem(FILTERS_KEY, JSON.stringify(f));
    } catch {}
  }, [f]);

  const wishSet = useMemo(() => new Set(wishlist), [wishlist]);

  const filtered = useMemo(() => {
    const q = f.q.trim().toLowerCase();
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
            : c.name.toLowerCase().includes(q) || (c.tcgName ?? "").toLowerCase().includes(q);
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
  }, [f, collection, wishSet]);

  const ownedInView = filtered.filter((c) => collection[c.id]).length;
  const activeFilters = (Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]).filter(
    (k) => k !== "sort" && k !== "desc" && f[k] !== DEFAULT_FILTERS[k],
  ).length;

  const markAll = (owned: boolean) => {
    const verb = owned ? "marcar como TENHO" : "desmarcar";
    if (!confirm(`${verb} as ${filtered.length} cartas filtradas?`)) return;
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
          placeholder="Nome ou nº da carta…"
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
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Tipo de monstro
          <select value={f.type} onChange={(e) => set("type", e.target.value)}>
            <option value="">Todos</option>
            {MONSTER_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div className="row2">
          <label>
            Atributo
            <select value={f.attribute} onChange={(e) => set("attribute", e.target.value)}>
              <option value="">Todos</option>
              {ATTRIBUTES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Guardian Star
            <select value={f.star} onChange={(e) => set("star", e.target.value)}>
              <option value="">Todas</option>
              {GUARDIAN_STARS.map((t) => (
                <option key={t}>{t}</option>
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
          {filtered.length} cartas · {ownedInView} tenho · {filtered.length - ownedInView} faltam
          <span className="hint">Clique para marcar · ⓘ para detalhes</span>
        </div>
        <div className="grid">
          {filtered.map((c) => {
            const qty = collection[c.id] ?? 0;
            return (
              <div key={c.id} className={`tile ${qty ? "owned" : ""}`}>
                <button className="tile-img" onClick={() => app.toggleOwned(c.id)} title={c.tcgName ?? c.name}>
                  <img src={imageUrl(c.id)} alt={c.name} loading="lazy" />
                  {qty > 1 && <span className="qty">×{qty}</span>}
                  {qty > 0 && <span className="owned-badge">✓</span>}
                </button>
                <div className="tile-foot">
                  <span className="num">#{String(c.id).padStart(3, "0")}</span>
                  <span className="tile-name">{c.name}</span>
                  <button
                    className={`star ${wishSet.has(c.id) ? "on" : ""}`}
                    onClick={() => app.toggleWish(c.id)}
                    title="Quero"
                  >
                    ★
                  </button>
                  <button className="info" onClick={() => setSelected(c)} title="Detalhes">
                    ⓘ
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {selected && <CardModal card={selected} app={app} onClose={() => setSelected(null)} />}
    </div>
  );
}
