import { useEffect } from "react";
import { POOL_LABEL, binderSlot, pt, dropsByCard, duelistById, imageUrl, isMonster, type Card } from "../data";
import type { AppActions } from "../useAppState";
import { useConfirm } from "./ConfirmDialog";

export function CardModal({ card, app, onClose }: { card: Card; app: AppActions; onClose: () => void }) {
  const qty = app.state.collection[card.id] ?? 0;
  const wished = app.state.wishlist.includes(card.id);
  const confirm = useConfirm();
  const decrement = async () => {
    if (qty === 1 && !(await confirm({ title: "Desmarcar carta?", message: `${card.name} vai voltar para "faltam".`, confirmLabel: "Desmarcar", danger: true })))
      return;
    app.setQty(card.id, Math.max(0, qty - 1));
  };
  const drops = (dropsByCard.get(card.id) ?? []).slice().sort((a, b) => b.prob - a.prob);
  const layout = app.state.binder;
  const bs = binderSlot(card.id, layout);
  const mypSearch = `https://mypcards.com/yugioh?ProdutoSearch%5Bquery%5D=${encodeURIComponent(card.tcgName ?? card.name)}`;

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
        <img className="modal-img" src={imageUrl(card.id)} alt={card.name} />
        <div className="modal-body">
          <div className="num">#{String(card.id).padStart(3, "0")}</div>
          <h2>{card.name}</h2>
          {card.tcgName && card.tcgName !== card.name && <div className="tcg">TCG: {card.tcgName}</div>}
          {!card.tcgName && <div className="tcg warn">Sem correspondência no TCG</div>}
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

          {drops.length > 0 && (
            <>
              <h3>Drops ({drops.length})</h3>
              <table className="drops">
                <tbody>
                  {drops.map((d, i) => (
                    <tr key={i}>
                      <td>{duelistById.get(d.duelist)?.name ?? d.duelist}</td>
                      <td>{POOL_LABEL[d.pool] ?? d.pool}</td>
                      <td className="r">{((d.prob / 2048) * 100).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
