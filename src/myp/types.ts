/** Um anúncio (item de estoque) encontrado numa loja da MYP Cards. */
export type MypListing = {
  /** id do estoque na MYP (usado pelo botão "Comprar" da loja). */
  stockId: string;
  /** id do produto na MYP (data-ga-item-id), ex.: "yugioh_ra04-en106aa4" — identifica set/variante. */
  printId?: string;
  /** Cartas do FM que este anúncio atende. */
  fmIds: number[];
  nameEn: string;
  namePt: string;
  setCode: string;
  setName: string;
  rarity: string;
  condition: string;
  language: string;
  printing: string;
  price: number | null;
  quantity: number | null;
  url: string;
  image: string;
};

export type ScanQuery = { q: string; fmIds: number[] };

export type ScanResult = {
  type: "fm-myp-scan";
  store: string;
  scannedAt: string;
  listings: MypListing[];
  /** Buscas que falharam mesmo após as tentativas. */
  failed?: string[];
};
