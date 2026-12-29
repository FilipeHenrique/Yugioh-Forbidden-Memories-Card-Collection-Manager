/** "Montar carrinho perfeito": a compra em várias lojas que leva mais cartas dentro dos limites. */
import { useState } from "react";
import { cardById, imageUrl } from "../data";
import { buildCartScript } from "../myp/cartScript";
import { perfectCart, type CartStore, type PerfectCart as Cart } from "../myp/perfectCart";
import { conditionCode, type MypPrefs } from "../myp/prefs";
import type { MypListing } from "../myp/types";
import { LanguageFlag } from "./Flag";
import { brl, LimitField } from "./MypView";
import { useToast } from "./Toast";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Carrinho montado e com o que ele foi calculado. Fica em BestStores: abrir uma loja e voltar não perde. */
export type MadeCart = { cart: Cart<MypListing> | null; key: string; stores: CartStore<MypListing>[] } | null;

/** `stores` muda quando a busca, a coleção ou os filtros mudam: aí o carrinho montado deixa de valer. */
export function PerfectCart({ made, setMade, stores, wanted, prefs, onChange, onOpen }: {
  made: MadeCart;
  setMade: (m: MadeCart) => void;
  stores: CartStore<MypListing>[];
  wanted: number;
  prefs: MypPrefs;
  onChange: (p: Partial<MypPrefs>) => void;
  onOpen: (store: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { perfectBudget: budget, perfectMaxCard: maxCard, perfectMaxStores: maxStores } = prefs;
  const shipping = prefs.shipping ?? 0;
  const key = JSON.stringify([budget, maxCard, maxStores, shipping]);
  const stale = made != null && (made.key !== key || made.stores !== stores);
  const cart = made?.cart;

  const build = () => {
    setBusy(true);
    // deixa o botão mostrar "Montando…" antes do cálculo, que pode levar uns segundos
    setTimeout(() => {
      setMade({ cart: perfectCart(stores, { budget, maxCard, maxStores, shipping }), key, stores });
      setBusy(false);
    }, 30);
  };
  const copy = async (text: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast(msg);
    } catch {
      prompt("Copie o texto abaixo:", text);
    }
  };
  const copyScript = (c: Cart<MypListing>) =>
    copy(
      buildCartScript(c.stores.flatMap((s) => s.items.map(({ l }) => ({ stockId: l.stockId, name: `${l.nameEn} (${l.setCode})`, price: l.price })))),
      "Script copiado: cole no console (F12) de uma página da MYP, logado",
    );

  return (
    <section className="card combo perfect">
      <h2>Montar carrinho perfeito</h2>
      <p className="hint">Combina as lojas para levar o máximo de cartas dentro dos seus limites, já contando o frete de cada uma.</p>
      <form
        className="perfect-form"
        onSubmit={(e) => {
          e.preventDefault();
          build();
        }}
      >
        <LimitField label="Gastar até R$" title="Total da compra, com o frete de todas as lojas. Vazio = sem limite" value={budget} onChange={(v) => onChange({ perfectBudget: v })} />
        <LimitField label="Cartas até R$" title="Não leva cartas mais caras que isto. Vazio = sem limite" value={maxCard} onChange={(v) => onChange({ perfectMaxCard: v })} />
        <LimitField label="Até quantas lojas" title="Vazio = quantas compensarem" value={maxStores} onChange={(v) => onChange({ perfectMaxStores: v == null ? null : Math.max(1, Math.floor(v)) })} />
        <LimitField label="Frete por loja R$" title="Estimativa, igual para todas as lojas. Também entra no custo-benefício do ranking" value={prefs.shipping} onChange={(v) => onChange({ shipping: v })} />
        <button className="primary" disabled={busy}>
          {busy ? "Montando…" : "Montar carrinho"}
        </button>
      </form>

      {stale && <p className="hint">Os limites, os filtros ou a coleção mudaram: clique em Montar carrinho para refazer.</p>}
      {made && !stale && !cart && <p className="hint">Nenhuma carta cabe nesses limites. Aumente o valor total ou o preço por carta.</p>}
      {cart && !stale && (
        <>
          <p>
            <b className="gold">{plural(cart.cards, "carta", "cartas")}</b> de {wanted} encontradas, em {plural(cart.stores.length, "loja", "lojas")}, por{" "}
            <b className="gold">{brl(cart.total)}</b>{" "}
            <small className="muted">
              ({brl(cart.cost)} em cartas + {brl(cart.shipping)} de frete{budget != null ? ` · sobram ${brl(budget - cart.total)}` : ""})
            </small>
          </p>
          <div className="perfect-stores">
            {cart.stores.map((s) => (
              <details key={s.store}>
                <summary>
                  <b>{s.store}</b>
                  <span>{plural(s.items.length, "carta", "cartas")}</span>
                  <span className="price">{brl(s.cost)}</span>
                </summary>
                <ul>
                  {s.items.map(({ card, l }) => (
                    <li key={card}>
                      <img src={imageUrl(card)} alt="" loading="lazy" />
                      <a href={l.url} target="_blank" rel="noreferrer">
                        {cardById.get(card)?.name ?? l.nameEn}
                      </a>
                      <small className="muted">
                        {l.setCode} · {conditionCode(l.condition)} <LanguageFlag name={l.language} />
                      </small>
                      <span className="price">{brl(l.price)}</span>
                    </li>
                  ))}
                </ul>
                <button className="link-btn" onClick={() => onOpen(s.store)}>
                  ver tudo desta loja →
                </button>
              </details>
            ))}
          </div>
          <div className="perfect-actions">
            <button className="primary" onClick={() => copyScript(cart)} title="Gera um script para colar no console da MYP (logado) que põe as cartas de todas as lojas no carrinho">
              Adicionar ao carrinho da MYP
            </button>
          </div>
        </>
      )}
    </section>
  );
}
