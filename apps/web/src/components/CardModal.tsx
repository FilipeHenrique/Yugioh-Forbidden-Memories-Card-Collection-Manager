import { useEffect, useState } from "react";
import { binderSlot, censoredOf, firstPrint, pt, imageUrl, isMonster, normName, shopName, tcgRenamed, type Card, type FirstPrint } from "../data";
import { ArtCompare, ArtFacts } from "./ArtCompare";
import type { AppActions } from "../useAppState";
import { useToast } from "./Toast";

export function CardModal({ card, app, onClose }: { card: Card; app: AppActions; onClose: () => void }) {
  const qty = app.state.collection[card.id] ?? 0;
  const wished = app.state.wishlist.includes(card.id);
  const toast = useToast();
  const decrement = () => {
    app.setQty(card.id, Math.max(0, qty - 1));
    if (qty === 1) toast(`${card.name} removida`, { label: "Desfazer", onClick: () => app.setQty(card.id, 1) });
  };
  const layout = app.state.binder;
  const bs = binderSlot(card.id, layout);
  const censored = censoredOf(card.id);
  const first = firstPrint(card.id);
  const mypSearch = `https://mypcards.com/yugioh?ProdutoSearch%5Bquery%5D=${encodeURIComponent(shopName(card))}`;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          ×
        </button>
        <div className="modal-side">
          <img className="modal-img" src={imageUrl(card.id)} alt={card.name} />
          {censored && (
            <section className="modal-art">
              <h3>Arte censurada no TCG</h3>
              <ArtCompare key={card.id} id={card.id} name={card.name} />
              <ArtFacts c={censored} />
            </section>
          )}
        </div>
        <div className="modal-body">
          <div className="num">#{String(card.id).padStart(3, "0")}</div>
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
            <button onClick={decrement}>−</button>
            <b>{qty}</b>
            <button onClick={() => app.setQty(card.id, qty + 1)}>+</button>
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
