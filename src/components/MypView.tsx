import { useMemo, useState } from "react";
import { cardById, cards, imageUrl } from "../data";
import { buildScannerScript } from "../myp/scanner";
import { CONDITIONS, compareListings, matchesPrefs, type MypPrefs } from "../myp/prefs";
import type { MypListing, ScanQuery, ScanResult } from "../myp/types";
import type { AppActions } from "../useAppState";

type Scope = "missing" | "wish";

const brl = (n: number | null) =>
  n == null ? "?" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function MypView({ app }: { app: AppActions }) {
  const { collection, wishlist, scans, mypPrefs: prefs } = app.state;
  const [scope, setScope] = useState<Scope>("missing");
  const [copied, setCopied] = useState(false);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState("");
  const [activeStore, setActiveStore] = useState<string>(scans[0]?.store ?? "");

  const queries = useMemo<ScanQuery[]>(() => {
    const wish = new Set(wishlist);
    const target = cards.filter((c) => !collection[c.id] && (scope === "missing" || wish.has(c.id)));
    const byName = new Map<string, number[]>();
    for (const c of target) {
      const q = c.tcgName ?? c.name;
      byName.set(q, [...(byName.get(q) ?? []), c.id]);
    }
    return [...byName].map(([q, fmIds]) => ({ q, fmIds }));
  }, [collection, wishlist, scope]);

  const copyScript = async () => {
    await navigator.clipboard.writeText(buildScannerScript(queries, prefs));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const importScan = () => {
    setError("");
    try {
      const r = JSON.parse(paste) as ScanResult;
      if (r.type !== "fm-myp-scan" || !Array.isArray(r.listings)) throw new Error("não parece um resultado do scanner");
      app.addScan({ store: r.store, scannedAt: r.scannedAt, listings: r.listings });
      setActiveStore(r.store);
      setPaste("");
    } catch (e) {
      setError(`JSON inválido: ${(e as Error).message}`);
    }
  };

  const minutes = Math.ceil((queries.length * 1.1) / 60);
  const scan = scans.find((s) => s.store === activeStore) ?? scans[0];

  return (
    <div className="myp">
      <section className="panel">
        <h2>1. Preferências</h2>
        <PrefsEditor prefs={prefs} onChange={app.setMypPrefs} />

        <h2>2. Gerar o script</h2>
        <div className="seg">
          <button className={scope === "missing" ? "active" : ""} onClick={() => setScope("missing")}>
            Todas que faltam
          </button>
          <button className={scope === "wish" ? "active" : ""} onClick={() => setScope("wish")}>
            Só as ★ Quero
          </button>
        </div>
        <p>
          <b>{queries.length}</b> buscas · ~{minutes} min (uma busca por vez, com intervalo, pra não sobrecarregar a
          loja).
        </p>
        <button className="primary" onClick={copyScript} disabled={!queries.length}>
          {copied ? "Copiado ✓" : "Copiar script"}
        </button>

        <h2>3. Rodar na loja</h2>
        <ol>
          <li>
            Abra a loja na MYP, ex.: <code>https://mypcards.com/NomeDaLoja</code>
          </li>
          <li>
            Abra o console (<kbd>F12</kbd> → Console), cole o script e aperte Enter. Se o Chrome pedir, digite{" "}
            <code>allow pasting</code> antes.
          </li>
          <li>Espere o painel no canto da página terminar e clique em "Copiar resultado".</li>
        </ol>

        <h2>4. Importar o resultado</h2>
        <textarea
          placeholder='Cole aqui o JSON ({"type":"fm-myp-scan", ...})'
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          rows={4}
        />
        {error && <div className="error">{error}</div>}
        <button className="primary" onClick={importScan} disabled={!paste.trim()}>
          Importar
        </button>
      </section>

      <section className="scan-results">
        {scans.length > 0 && (
          <div className="store-tabs">
            {scans.map((s) => (
              <button
                key={s.store}
                className={scan?.store === s.store ? "active" : ""}
                onClick={() => setActiveStore(s.store)}
              >
                {s.store}
                <span
                  className="x"
                  title="Remover"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Remover o resultado de ${s.store}?`)) app.removeScan(s.store);
                  }}
                >
                  ×
                </span>
              </button>
            ))}
          </div>
        )}
        {scan ? (
          <ScanTable
            key={scan.store}
            store={scan.store}
            scannedAt={scan.scannedAt}
            listings={scan.listings}
            prefs={prefs}
            app={app}
          />
        ) : (
          <div className="empty">Nenhuma loja escaneada ainda.</div>
        )}
      </section>
    </div>
  );
}

function PrefsEditor({ prefs, onChange }: { prefs: MypPrefs; onChange: (p: Partial<MypPrefs>) => void }) {
  const toggleCond = (code: string) =>
    onChange({
      conditions: prefs.conditions.includes(code)
        ? prefs.conditions.filter((c) => c !== code)
        : [...prefs.conditions, code],
    });
  return (
    <div className="prefs">
      <div className="pref-label">Estado aceito {prefs.conditions.length === 0 && <i>(qualquer)</i>}</div>
      <div className="chips">
        {CONDITIONS.map((c) => (
          <button
            key={c.code}
            className={`chip ${prefs.conditions.includes(c.code) ? "on" : ""}`}
            title={c.title}
            onClick={() => toggleCond(c.code)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="pref-label">Prioridade</div>
      <div className="seg">
        <button className={prefs.prefer === "price" ? "active" : ""} onClick={() => onChange({ prefer: "price" })}>
          Mais barato
        </button>
        <button className={prefs.prefer === "rarity" ? "active" : ""} onClick={() => onChange({ prefer: "rarity" })}>
          Maior raridade
        </button>
      </div>
      <label className="pref-label">
        Preço máximo por carta (R$)
        <input
          type="number"
          min={0}
          step={5}
          placeholder="sem limite"
          value={prefs.maxPrice ?? ""}
          onChange={(e) => onChange({ maxPrice: e.target.value === "" ? null : Number(e.target.value) })}
        />
      </label>
      <p className="hint">
        O script coleta todos os anúncios; estes filtros só escolhem o que aparece, então dá pra mudar depois sem
        escanear de novo.
      </p>
    </div>
  );
}

function ScanTable({
  store, scannedAt, listings, prefs, app,
}: { store: string; scannedAt: string; listings: MypListing[]; prefs: MypPrefs; app: AppActions }) {
  const { collection } = app.state;
  const [hideOwned, setHideOwned] = useState(true);
  const [bestOnly, setBestOnly] = useState(true);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  /** Agrupa por carta do FM (só anúncios que passam nos filtros), do melhor para o pior. */
  const { groups, filteredOut } = useMemo(() => {
    const cmp = compareListings(prefs);
    const ok = listings.filter((l) => matchesPrefs(l, prefs));
    const byCard = new Map<number, MypListing[]>();
    for (const l of ok) for (const id of l.fmIds) byCard.set(id, [...(byCard.get(id) ?? []), l]);
    const groups = [...byCard]
      .filter(([id]) => !hideOwned || !collection[id])
      .map(([id, ls]) => ({ card: cardById.get(id)!, listings: ls.sort(cmp) }))
      .filter((g) => g.card)
      .sort((a, b) => a.card.id - b.card.id);
    return { groups, filteredOut: listings.length - ok.length };
  }, [listings, collection, hideOwned, prefs]);

  const bestTotal = groups.reduce((s, g) => s + (g.listings[0].price ?? 0), 0);
  const pickedList = listings.filter((l) => picked.has(l.stockId));
  const pickedTotal = pickedList.reduce((s, l) => s + (l.price ?? 0), 0);

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const pickBest = () => setPicked(new Set(groups.map((g) => g.listings[0].stockId)));

  const copyList = async () => {
    const lines = pickedList.map(
      (l) => `${l.nameEn} — ${l.setCode} ${l.rarity} (${l.condition}, ${l.language}) — ${brl(l.price)} — ${l.url}`,
    );
    await navigator.clipboard.writeText(`${store} — ${pickedList.length} cartas — ${brl(pickedTotal)}\n` + lines.join("\n"));
  };

  return (
    <>
      <div className="scan-head">
        <div>
          <b>{store}</b> · escaneada em {new Date(scannedAt).toLocaleString("pt-BR")} ·{" "}
          <a href={`https://mypcards.com/${store}`} target="_blank" rel="noreferrer">
            abrir loja ↗
          </a>
        </div>
        <div>
          <b>{groups.length}</b> cartas disponíveis · {prefs.prefer === "rarity" ? "maior raridade" : "mais barato"} de
          cada: <b>{brl(bestTotal)}</b>
          {filteredOut > 0 && <span className="hint"> · {filteredOut} anúncios fora dos filtros</span>}
        </div>
        <div className="scan-tools">
          <label className="check">
            <input type="checkbox" checked={hideOwned} onChange={(e) => setHideOwned(e.target.checked)} /> esconder as que
            já tenho
          </label>
          <label className="check">
            <input type="checkbox" checked={bestOnly} onChange={(e) => setBestOnly(e.target.checked)} /> só a melhor
            opção
          </label>
          <button className="ghost" onClick={pickBest}>
            Selecionar melhores
          </button>
          <button className="ghost" onClick={() => setPicked(new Set())}>
            Limpar
          </button>
        </div>
      </div>

      {pickedList.length > 0 && (
        <div className="cart-bar">
          <b>{pickedList.length}</b> selecionadas · <b>{brl(pickedTotal)}</b>
          <button className="primary" onClick={copyList}>
            Copiar lista
          </button>
          <span className="hint">Abra cada link e clique "Comprar" na MYP para montar o carrinho.</span>
        </div>
      )}

      <table className="listings">
        <thead>
          <tr>
            <th></th>
            <th>Carta</th>
            <th>Edição</th>
            <th>Raridade</th>
            <th>Estado</th>
            <th className="r">Qtd</th>
            <th className="r">Preço</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {groups.flatMap((g) =>
            (bestOnly ? g.listings.slice(0, 1) : g.listings).map((l, i) => (
              <tr key={`${g.card.id}-${l.stockId}`} className={`${i === 0 ? "first" : ""} ${picked.has(l.stockId) ? "picked" : ""}`}>
                <td>
                  <input type="checkbox" checked={picked.has(l.stockId)} onChange={() => toggle(l.stockId)} />
                </td>
                <td className="card-cell">
                  {i === 0 && <img src={imageUrl(g.card.id)} alt="" />}
                  <div>
                    <div>
                      <span className="num">#{String(g.card.id).padStart(3, "0")}</span> {l.nameEn}
                    </div>
                    <div className="sub">{l.namePt}</div>
                  </div>
                </td>
                <td title={l.setName}>{l.setCode}</td>
                <td>{l.rarity}</td>
                <td title={l.condition}>
                  {l.condition.split(" ")[0]} · {l.language} {l.printing}
                </td>
                <td className="r">{l.quantity ?? "?"}</td>
                <td className="r">{brl(l.price)}</td>
                <td>
                  <a href={l.url} target="_blank" rel="noreferrer">
                    ver ↗
                  </a>
                </td>
              </tr>
            )),
          )}
        </tbody>
      </table>
    </>
  );
}
