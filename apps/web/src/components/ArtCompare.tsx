import { useState } from "react";
import { artUrl, type Censored } from "../data";

/** As duas artes de uma carta censurada, sobrepostas: arrastar a barra revela uma ou outra. */
export function ArtCompare({ id, name }: { id: number; name: string }) {
  const [pos, setPos] = useState(50);
  const [failed, setFailed] = useState(false);
  if (failed)
    return <p className="art-missing">Imagens não baixadas. Rode npm run fetch-data.</p>;
  return (
    <div className="art-compare">
      <img src={artUrl(id, "edited")} alt={`${name}, arte alterada do TCG`} loading="lazy" draggable={false} onError={() => setFailed(true)} />
      <img
        src={artUrl(id, "original")}
        alt={`${name}, arte original`}
        loading="lazy"
        draggable={false}
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        onError={() => setFailed(true)}
      />
      <span className="ac-label left" style={{ opacity: pos < 25 ? 0 : 1 }}>Original</span>
      <span className="ac-label right" style={{ opacity: pos > 75 ? 0 : 1 }}>Alterada</span>
      <span className="ac-bar" style={{ left: `${pos}%` }} aria-hidden="true" />
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-label={`Comparar a arte original e a alterada de ${name}`}
        aria-valuetext={`${pos}% da arte original`}
      />
    </div>
  );
}

/** Qual das artes o FM usa e se dá para achar a original em inglês. */
export function ArtFacts({ c }: { c: Censored }) {
  return (
    <ul className="art-facts">
      <li>{c.note}</li>
      <li>{c.fm === "original" ? "O FM usa a original." : "O FM já usa a alterada."}</li>
      <li>
        {c.english === "early" ? (
          <>
            Original em inglês: <b>{c.look}</b>. As reimpressões são alteradas.
          </>
        ) : c.english === "lostart" ? (
          <>
            A original em inglês só saiu na promo <b>The Lost Art</b>.
          </>
        ) : (
          "A original nunca saiu em inglês."
        )}
      </li>
    </ul>
  );
}
