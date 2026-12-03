import { useMemo, useState } from "react";
import { artPrints, binderShort, cardById, cards, imageUrl, normName, type Card } from "../data";
import { artStatus, type ArtStatus } from "../myp/artKey";
import { buildScannerScript } from "../myp/scanner";
import { CONDITIONS, compareListings, conditionCode, matchesPrefs, rarityRank, type MypPrefs } from "../myp/prefs";
import type { MypListing, ScanQuery, ScanResult } from "../myp/types";
import type { AppActions } from "../useAppState";

type Scope = "missing" | "wish";

type SortKey = "card" | "set" | "rarity" | "condition" | "qty" | "price";
type Sort = { key: SortKey; dir: 1 | -1 };
type Row = { card: Card; l: MypListing; first: boolean; art: ArtStatus };

const CONDITION_ORDER = CONDITIONS.map((c) => c.code as string);

/** Valor de cada coluna para ordenar. Raridade e estado usam ranking, não ordem alfabética. */
const sortValue: Record<Exclude<SortKey, "card">, (l: MypListing) => number | string> = {
  set: (l) => l.setCode,
  rarity: (l) => rarityRank(l.rarity),
  condition: (l) => {
    const i = CONDITION_ORDER.indexOf(conditionCode(l.condition));
    return i < 0 ? CONDITION_ORDER.length : i;
  },
  qty: (l) => l.quantity ?? 0,
  price: (l) => l.price ?? Number.MAX_SAFE_INTEGER,
};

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

  // Lista "1 Nome" de tudo que falta, para o "comprar por lista" da MYP (busca em todas as lojas).
  const [listScope, setListScope] = useState<Scope>("missing");
  const [listCopied, setListCopied] = useState(false);
  const buyList = useMemo(() => {
    const wish = new Set(wishlist);
    const target = cards.filter((c) => !collection[c.id] && (listScope === "missing" || wish.has(c.id)));
    const qty = new Map<string, number>();
    for (const c of target) if (c.tcgName) qty.set(c.tcgName, (qty.get(c.tcgName) ?? 0) + 1);
    return {
      text: [...qty].map(([name, n]) => `${n} ${name}`).join("\n"),
      lines: qty.size,
      fmOnly: target.filter((c) => !c.tcgName).length,
    };
  }, [collection, wishlist, listScope]);
  const copyBuyList = async () => {
    try {
      await navigator.clipboard.writeText(buyList.text);
      setListCopied(true);
      setTimeout(() => setListCopied(false), 2500);
    } catch {
      prompt("Copie a lista abaixo:", buyList.text);
    }
  };

  const copyScript = async () => {
    await navigator.clipboard.writeText(buildScannerScript(queries, prefs, artPrints));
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

  // ~1 s de intervalo + tempo da requisição por busca (scanner.ts); pausas por 429 somam mais.
  const minutes = Math.ceil((queries.length * 1.6) / 60);
  const scan = scans.find((s) => s.store === activeStore) ?? scans[0];

  return (
    <div className="myp">
      <div className="myp-side">
      <section className="panel buy-list">
        <h2>Lista para "comprar por lista"</h2>
        <p className="hint">
          Sem crawler: copia o que falta no formato da MYP (<code>1 Dark Magician</code>, uma carta por linha) para
          colar no "comprar por lista", que procura em todas as lojas.
        </p>
        <div className="seg">
          <button className={listScope === "missing" ? "active" : ""} onClick={() => setListScope("missing")}>
            Todas que faltam
          </button>
          <button className={listScope === "wish" ? "active" : ""} onClick={() => setListScope("wish")}>
            Só as ★ Quero
          </button>
        </div>
        <p>
          <b>{buyList.lines}</b> cartas na lista
          {buyList.fmOnly > 0 && <span className="hint"> · {buyList.fmOnly} só existem no FM e ficam de fora</span>}
        </p>
        <button className="primary" onClick={copyBuyList} disabled={!buyList.lines}>
          {listCopied ? `✓ Copiado (${buyList.lines} cartas)` : "Copiar lista do que falta"}
        </button>
        <p className="hint">
          Atenção: essa busca é só pelo nome, então pode trazer arte alternativa. O crawler abaixo filtra pela arte do
          FM.
        </p>
      </section>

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
          loja). Se a MYP pedir para ir mais devagar, o script pausa e repete a busca, então pode levar mais.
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
      </div>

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
      <label className="check">
        <input
          type="checkbox"
          checked={prefs.hideUnverifiedArt}
          onChange={(e) => onChange({ hideUnverifiedArt: e.target.checked })}
        />{" "}
        esconder arte não verificada
      </label>
      <p className="hint">
        Anúncios com arte diferente da do FM são sempre descartados. "Não verificada" é quando a carta tem várias artes
        e não deu para confirmar a impressão.
      </p>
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
  const [sort, setSort] = useState<Sort>({ key: "card", dir: 1 });

  /** Agrupa por carta do FM (só anúncios que passam nos filtros), do melhor para o pior. */
  const { groups, filteredOut, altOut, artOf } = useMemo(() => {
    const cmp = compareListings(prefs);
    // Só a arte original: descarta "(9th artwork)", "(2020)" etc., inclusive de scans antigos.
    const sameArt = (l: MypListing, id: number) => {
      const c = cardById.get(id);
      return !!c && normName(l.nameEn) === normName(c.tcgName ?? c.name);
    };
    // Arte da impressão (set/variante/raridade) comparada com a do FM.
    const artOf = new Map<string, ArtStatus>();
    let altOut = 0;
    const artOk = (l: MypListing, id: number) => {
      const st = artStatus(id, l, artPrints);
      artOf.set(`${id}:${l.stockId}`, st);
      if (st === "alt") altOut++;
      return st !== "alt" && !(st === "unknown" && prefs.hideUnverifiedArt);
    };
    const ok = listings.filter((l) => matchesPrefs(l, prefs));
    const byCard = new Map<number, MypListing[]>();
    for (const l of ok)
      for (const id of l.fmIds)
        if (sameArt(l, id) && artOk(l, id)) byCard.set(id, [...(byCard.get(id) ?? []), l]);
    const groups = [...byCard]
      .filter(([id]) => !hideOwned || !collection[id])
      .map(([id, ls]) => ({ card: cardById.get(id)!, listings: ls.sort(cmp) }))
      .filter((g) => g.card)
      .sort((a, b) => a.card.id - b.card.id);
    return { groups, filteredOut: listings.length - ok.length, altOut, artOf };
  }, [listings, collection, hideOwned, prefs]);

  /**
   * "Carta" mantém os anúncios agrupados por carta (melhor primeiro). As outras colunas
   * viram uma lista corrida ordenada por aquele valor, com o nº da carta como desempate.
   */
  const rows = useMemo<Row[]>(() => {
    const sorted = sort.key === "card" ? [...groups].sort((a, b) => sort.dir * (a.card.id - b.card.id)) : groups;
    const flat = sorted.flatMap((g) =>
      (bestOnly ? g.listings.slice(0, 1) : g.listings).map((l, i) => ({
        card: g.card,
        l,
        first: i === 0,
        art: artOf.get(`${g.card.id}:${l.stockId}`) ?? "single",
      })),
    );
    if (sort.key === "card") return flat;
    const val = sortValue[sort.key];
    return flat
      .map((r) => ({ ...r, first: true }))
      .sort((a, b) => {
        const va = val(a.l);
        const vb = val(b.l);
        const c = typeof va === "string" ? va.localeCompare(vb as string) : va - (vb as number);
        return sort.dir * c || a.card.id - b.card.id;
      });
  }, [groups, bestOnly, sort, artOf]);

  const sortBy = (key: SortKey) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 1 ? -1 : 1 }
        : // raridade e qtd começam do maior; o resto do menor
          { key, dir: key === "rarity" || key === "qty" ? -1 : 1 },
    );

  const Th = ({ k, children, right }: { k: SortKey; children: string; right?: boolean }) => (
    <th className={`sortable ${right ? "r" : ""} ${sort.key === k ? "sorted" : ""}`} onClick={() => sortBy(k)}>
      {children}
      <span className="arrow">{sort.key === k ? (sort.dir === 1 ? "▲" : "▼") : "↕"}</span>
    </th>
  );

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

  const [copied, setCopied] = useState<"myp" | "links" | null>(null);

  const pickBest = () => setPicked(new Set(groups.map((g) => g.listings[0].stockId)));

  const copy = async (which: "myp" | "links", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied((c) => (c === which ? null : c)), 2500);
    } catch {
      prompt("Não consegui copiar automaticamente. Copie o texto abaixo:", text);
    }
  };

  /** Formato de decklist ("1 Nome da carta" por linha), aceito pela importação de listas da MYP. */
  const copyMypList = () => {
    const qty = new Map<string, number>();
    for (const l of pickedList) qty.set(l.nameEn, (qty.get(l.nameEn) ?? 0) + 1);
    copy("myp", [...qty].map(([name, n]) => `${n} ${name}`).join("\n"));
  };

  const copyList = () => {
    const lines = pickedList.map(
      (l) => `${l.nameEn} — ${l.setCode} ${l.rarity} (${l.condition}, ${l.language}) — ${brl(l.price)} — ${l.url}`,
    );
    copy("links", `${store} — ${pickedList.length} cartas — ${brl(pickedTotal)}\n` + lines.join("\n"));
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
          {altOut > 0 && <span className="hint"> · {altOut} com arte diferente da do FM</span>}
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
          <span className="cart-total">
            <b>{pickedList.length}</b> selecionadas · <b>{brl(pickedTotal)}</b>
          </span>
          <button className="primary" onClick={copyMypList} title='Uma carta por linha: "1 Dark Magician"'>
            {copied === "myp" ? `✓ Copiado (${pickedList.length} cartas)` : "Copiar lista (formato MYP)"}
          </button>
          <button className="ghost" onClick={copyList} title="Com edição, raridade, estado, preço e link de cada anúncio">
            {copied === "links" ? "✓ Copiado" : "Copiar com links"}
          </button>
          <span className="hint">Abra cada link e clique "Comprar" na MYP para montar o carrinho.</span>
        </div>
      )}

      <table className="listings">
        <thead>
          <tr>
            <th></th>
            <Th k="card">Carta</Th>
            <Th k="set">Edição</Th>
            <Th k="rarity">Raridade</Th>
            <Th k="condition">Estado</Th>
            <Th k="qty" right>
              Qtd
            </Th>
            <Th k="price" right>
              Preço
            </Th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ card, l, first, art }) => (
              <tr key={`${card.id}-${l.stockId}`} className={`${first ? "first" : ""} ${picked.has(l.stockId) ? "picked" : ""}`}>
                <td>
                  <input type="checkbox" checked={picked.has(l.stockId)} onChange={() => toggle(l.stockId)} />
                </td>
                <td className="card-cell">
                  {first && <img src={imageUrl(card.id)} alt="" />}
                  <div>
                    <div>
                      <span className="num">#{String(card.id).padStart(3, "0")}</span> {l.nameEn}{" "}
                      <span className="hint">· {binderShort(card.id)}</span>
                    </div>
                    <div className="sub">
                      {l.namePt}
                      {art === "match" && (
                        <span className="art-badge ok" title="Impressão confirmada com a mesma arte do FM">
                          ✓ arte do FM
                        </span>
                      )}
                      {art === "unknown" && (
                        <span
                          className="art-badge warn"
                          title="Esta carta tem várias artes no TCG e não deu para confirmar a desta impressão"
                        >
                          ⚠ arte não verificada
                        </span>
                      )}
                    </div>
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
          ))}
        </tbody>
      </table>
    </>
  );
}
