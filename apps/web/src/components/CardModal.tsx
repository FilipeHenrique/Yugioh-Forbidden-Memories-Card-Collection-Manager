import { useEffect, useRef, useState } from "react";
import { binderSlot, firstPrint, pt, imageUrl, isMonster, normName, shopName, tcgRenamed, type Card, type FirstPrint } from "../data";
import type { AppActions } from "../useAppState";
import { useToast } from "./Toast";

/** Detalhes de uma carta. `list` é a ordem da tela que abriu o modal: setas, teclado ou deslizar passam por ela. */
export function CardModal({ list, index, onIndex, app, readOnly, onClose }: {
  list: Card[];
  index: number;
  onIndex: (i: number) => void;
  app: AppActions;
  /** Só consulta: mostra a quantidade sem deixar mudar (tela Censuradas). */
  readOnly?: boolean;
  onClose: () => void;
}) {
  const card = list[index];
  const qty = app.state.collection[card.id] ?? 0;
  const wished = app.state.wishlist.includes(card.id);
  const toast = useToast();
  const decrement = () => {
    app.setQty(card.id, Math.max(0, qty - 1));
    if (qty === 1) toast(`${card.name} removida`, { label: "Desfazer", onClick: () => app.setQty(card.id, 1) });
  };
  const go = (step: 1 | -1) => list[index + step] && onIndex(index + step);
  const layout = app.state.binder;
  const bs = binderSlot(card.id, layout);
  const first = firstPrint(card.id);
  const mypSearch = `https://mypcards.com/yugioh?ProdutoSearch%5Bquery%5D=${encodeURIComponent(shopName(card))}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      go(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const modalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    modalRef.current?.scrollTo(0, 0);
    // as vizinhas já ficam carregadas, para a troca não piscar
    for (const c of [list[index - 1], list[index + 1]]) if (c) new Image().src = imageUrl(c.id);
  }, [list, index]);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const arrow = (step: 1 | -1) => (
    <button
      className={`modal-nav ${step === 1 ? "next" : "prev"}`}
      disabled={!list[index + step]}
      onClick={(e) => {
        e.stopPropagation();
        go(step);
      }}
      aria-label={step === 1 ? "Próxima carta" : "Carta anterior"}
      title={step === 1 ? "Próxima (→)" : "Anterior (←)"}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={step === 1 ? "M9 18l6-6-6-6" : "M15 18l-6-6 6-6"} />
      </svg>
    </button>
  );

  return (
    <div
      className="modal-backdrop card-backdrop"
      onClick={onClose}
      onTouchStart={(e) => (touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null)}
      onTouchEnd={(e) => {
        const from = touch.current;
        touch.current = null;
        if (!from) return;
        const dx = e.changedTouches[0].clientX - from.x;
        const dy = e.changedTouches[0].clientY - from.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }}
    >
      {arrow(-1)}
      {arrow(1)}
      <div className="modal" ref={modalRef} role="dialog" aria-label={card.name} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Fechar">
          ×
        </button>
        <img className="modal-img" src={imageUrl(card.id)} alt={card.name} />
        <div className="modal-body">
          <div className="num">
            #{String(card.id).padStart(3, "0")}
            {list.length > 1 && <span className="modal-pos"> · {index + 1} de {list.length}</span>}
          </div>
          <h2>{card.name}</h2>
          {tcgRenamed(card) ? (
            <div className="tcg renamed">
              No TCG se chama <b>{card.tcgName}</b>. A busca na MYP usa esse nome.
            </div>
          ) : (
            card.tcgName && card.tcgName !== card.name && <div className="tcg">TCG: {card.tcgName}</div>
          )}
          {!card.tcgName && (
            <div className="tcg warn">
              {!card.ocgName
                ? "Só existe no FM"
                : `Nunca saiu no TCG, só no Japão${normName(card.ocgName) !== normName(card.name) ? ` (${card.ocgName})` : ""}`}
            </div>
          )}
          {card.namePt && <div className="tcg">PT: {card.namePt}</div>}

          <div className="binder">
            <div className="binder-grid" aria-hidden style={{ gridTemplateColumns: `repeat(${layout.cols}, 12px)` }}>
              {Array.from({ length: layout.rows * layout.cols }, (_, i) => (
                <span key={i} className={i === bs.slot ? "here" : ""} />
              ))}
            </div>
            <div>
              <b>Página {bs.page}</b> · folha {bs.sheet}, {bs.side}
              <div className="sub">
                linha {bs.row}, coluna {bs.col}
              </div>
            </div>
          </div>

          {first && <FirstPrintBox key={card.id} p={first} />}

          <dl className="stats">
            <dt>Tipo</dt>
            <dd>{pt(card.type)}</dd>
            {isMonster(card) && (
              <>
                <dt>Atributo</dt>
                <dd>{pt(card.attribute)}</dd>
                <dt>Nível</dt>
                <dd>{card.level}</dd>
                <dt>ATK / DEF</dt>
                <dd>
                  {card.atk} / {card.def}
                </dd>
                <dt>Guardian Stars</dt>
                <dd>
                  {pt(card.gs1)} / {pt(card.gs2)}
                </dd>
              </>
            )}
            {card.password && (
              <>
                <dt>Password</dt>
                <dd>{card.password}</dd>
              </>
            )}
            {card.starchips != null && card.starchips < 999999 && (
              <>
                <dt>Starchips</dt>
                <dd>{card.starchips.toLocaleString("pt-BR")}</dd>
              </>
            )}
          </dl>
          <p className="desc">{card.description}</p>

          <div className="qty-row">
            <span>Quantidade</span>
            {!readOnly && <button onClick={decrement}>−</button>}
            <b>{qty}</b>
            {!readOnly && <button onClick={() => app.setQty(card.id, qty + 1)}>+</button>}
            <button className={`star ${wished ? "on" : ""}`} onClick={() => app.toggleWish(card.id)}>
              ★ {wished ? "Quero" : "Marcar quero"}
            </button>
          </div>
          <a className="ext" href={mypSearch} target="_blank" rel="noreferrer">
            Buscar na MYP Cards ↗
          </a>

        </div>
      </div>
    </div>
  );
}

const RARITY_PT: Record<string, string> = {
  Common: "Comum", Rare: "Rara", "Super Rare": "Super Rara", "Ultra Rare": "Ultra Rara", "Secret Rare": "Rara Secreta",
  "Prismatic Secret Rare": "Rara Secreta Prismática",
};

/** Onde a carta saiu pela primeira vez no TCG, com a imagem do booster, deck ou promo. */
function FirstPrintBox({ p }: { p: FirstPrint }) {
  const [noImage, setNoImage] = useState(false);
  const date = new Date(`${p.set.date}T00:00:00`).toLocaleDateString("pt-BR");
  return (
    <section className="first-print">
      {p.set.imageUrl && !noImage && <img src={p.set.imageUrl} alt={p.set.name} onError={() => setNoImage(true)} />}
      <div>
        <span className="fp-label">Primeira impressão no TCG</span>
        <b>{p.set.name}</b>
        <span className="sub">
          {[p.code, p.rarity === "New" ? "" : (RARITY_PT[p.rarity] ?? p.rarity), date].filter(Boolean).join(" · ")}
        </span>
        {p.also && <span className="sub">No mesmo dia: {p.also.join(", ")}</span>}
      </div>
    </section>
  );
}
