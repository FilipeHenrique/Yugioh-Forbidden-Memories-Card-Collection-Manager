/**
 * Identificação de uma impressão (set + número + variante + raridade) para saber se ela
 * traz a mesma arte do FM. Usado pelo scripts/fetch-art-prints.ts (lado Yugipedia), pelo
 * app e pelo script que roda na loja da MYP.
 *
 * Exemplos:
 *   MYP  "yugioh_ra04-en106aa4" + "Quarter Century Secret Rare" → RA04-106|AA4|quartercenturysecretrare
 *   Yugipedia "RA04-EN106; Quarter Century Stampede; QCScR; 1E; AA4" → mesma chave
 *
 * A raridade entra na chave porque numa mesma impressão a arte pode mudar com ela
 * (no RA04-EN106 do Dark Magician, o Platinum "AA" e o Quarter Century "AA" diferem).
 */

export type ArtPrints = {
  cards: Record<
    string,
    {
      tcgName: string;
      /** id (YGOPRODeck) da arte do FM */
      fmArt: number;
      /** fullKey → true (arte do FM) | false (outra arte) | null (inconclusivo) */
      prints: Record<string, boolean | null>;
      /** baseKey (sem raridade) → idem, quando todas as raridades concordam */
      base: Record<string, boolean | null>;
      /** O que valem as impressões que não estão mapeadas (padrão: "unknown"). */
      fallback?: "single";
    }
  >;
};

/**
 * "single":  a carta só tem uma arte no TCG (qualquer impressão serve)
 * "match":   impressão confirmada com a arte do FM
 * "alt":     impressão com outra arte
 * "unknown": carta com várias artes e impressão não mapeada/inconclusiva
 */
export type ArtStatus = "single" | "match" | "alt" | "unknown";

type ArtListing = { printId?: string; image?: string; rarity: string };

/**
 * Tudo dentro de uma função AUTOCONTIDA (sem referências externas) para poder ser
 * embutida no script da loja via Function.toString().
 */
export function createArtMatcher() {
  const RARITY_ABBR: Record<string, string> = {
    C: "Common", R: "Rare", SR: "Super Rare", UR: "Ultra Rare", UtR: "Ultimate Rare", ScR: "Secret Rare",
    GR: "Ghost Rare", GUR: "Gold Rare", GScR: "Gold Secret Rare", PGR: "Premium Gold Rare", GGR: "Ghost/Gold Rare",
    PScR: "Prismatic Secret Rare", PlScR: "Platinum Secret Rare", PlR: "Platinum Rare", StR: "Starlight Rare",
    QCScR: "Quarter Century Secret Rare", CR: "Collector's Rare", PCR: "Prismatic Collector's Rare",
    PUR: "Prismatic Ultimate Rare", EScR: "Extra Secret Rare", "10000ScR": "10000 Secret Rare", SFR: "Starfoil Rare",
    MSR: "Mosaic Rare", SHR: "Shatterfoil Rare", SP: "Short Print", SSP: "Super Short Print",
    NPR: "Normal Parallel Rare", SPR: "Super Parallel Rare", UPR: "Ultra Parallel Rare",
    DNPR: "Duel Terminal Normal Parallel Rare", DRPR: "Duel Terminal Rare Parallel Rare",
    DSPR: "Duel Terminal Super Parallel Rare", DUPR: "Duel Terminal Ultra Parallel Rare",
  };
  const REGIONS = "EN|PT|NA|EU|SP|FR|DE|IT|E|A|P|S|F|G|I";

  /** "Platinum Secret Rares" (MYP) e "PlScR" (Yugipedia) → "platinumsecretrare". */
  const normRarity = (r: string) =>
    (RARITY_ABBR[r.trim()] ?? r)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .replace(/rares$/, "rare");

  /** "EN106" → "106", "ENA12" → "A12", "E005" → "5", "006" → "6". O resto vira `tail`. */
  const normNumber = (rest: string) => {
    const m = rest.toUpperCase().match(new RegExp(`^(?:${REGIONS})?([A-Z]?)(\\d+)(.*)$`));
    return m ? { num: `${m[1]}${String(Number(m[2]))}`, tail: m[3] } : null;
  };

  const baseKey = (set: string, num: string, variant: string) => `${set.toUpperCase()}-${num}|${variant.toUpperCase()}`;
  const fullKey = (set: string, num: string, variant: string, rarity: string) =>
    `${baseKey(set, num, variant)}|${normRarity(rarity)}`;

  /**
   * Set/número/variante a partir do id do produto da MYP ("yugioh_ra04-en106aa4", de
   * data-ga-item-id) ou, em scans antigos, da miniatura ("…/yugioh_mp24_en001_en_thumb.jpg").
   * As reimpressões de 25 anos vêm com "-25" depois do set ("yugioh_lob-25-en005") e viram a
   * mesma variante do Yugipedia, senão se confundiriam com a edição antiga.
   */
  const parseMypPrint = (id: string) => {
    const file = id.split("/").pop() ?? id;
    const m = file.match(/^yugioh_([a-z0-9]+?)(-25)?[-_]([a-z0-9]+)/i);
    const n = m ? normNumber(m[3]) : null;
    if (!m || !n) return null;
    return { set: m[1].toUpperCase(), num: n.num, variant: m[2] ? "25THANNIVERSARYEDITION" : n.tail.toUpperCase() };
  };

  const artStatus = (fmId: number, l: ArtListing, art: ArtPrints): ArtStatus => {
    const card = art.cards[fmId];
    if (!card) return "single";
    const p = parseMypPrint(l.printId || l.image || "");
    if (!p) return "unknown";
    const full = card.prints[fullKey(p.set, p.num, p.variant, l.rarity)];
    if (full != null) return full ? "match" : "alt";
    const base = card.base[baseKey(p.set, p.num, p.variant)];
    if (base != null) return base ? "match" : "alt";
    // null = mapeada, mas inconclusiva; ausente = não mapeada
    return base === undefined && full === undefined ? (card.fallback ?? "unknown") : "unknown";
  };

  return { normRarity, normNumber, baseKey, fullKey, parseMypPrint, artStatus };
}

export const { normRarity, normNumber, baseKey, fullKey, parseMypPrint, artStatus } = createArtMatcher();
