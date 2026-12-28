"""Junta as cartas numa folha A4 para imprimir: 9 por página (3 x 3), em tamanho real (59 x 86 mm),
com marcas de corte por fora. Gera um PDF, a 600 dpi.

Uso: python montar_folha.py <pasta das cartas>   (ex.: ../texto-do-jogo)
Grava em ../folhas/<nome da pasta>.pdf. Imprima em tamanho real (100%),
sem "ajustar à página".
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

DPI = 600
MM = DPI / 25.4
A4 = (round(210 * MM), round(297 * MM))
CARD = (1394, 2031)  # 59 x 86 mm
GAP = round(2 * MM)  # espaço entre as cartas, para a tesoura ou o estilete
MARK = round(5 * MM)  # comprimento das marcas de corte
MARK_GAP = round(1.5 * MM)


def page(cards):
    img = Image.new("RGB", A4, "white")
    d = ImageDraw.Draw(img)
    cols, rows = 3, 3
    gw = cols * CARD[0] + (cols - 1) * GAP
    gh = rows * CARD[1] + (rows - 1) * GAP
    x0, y0 = (A4[0] - gw) // 2, (A4[1] - gh) // 2
    xs = [x0 + c * (CARD[0] + GAP) for c in range(cols)]
    ys = [y0 + r * (CARD[1] + GAP) for r in range(rows)]
    for i, path in enumerate(cards):
        im = Image.open(path).convert("RGB")
        if im.size != CARD:
            im = im.resize(CARD, Image.LANCZOS)
        img.paste(im, (xs[i % cols], ys[i // cols]))
    # marcas de corte nas bordas de cada coluna e linha, por fora da grade
    w = 3
    for x in sorted({v for x in xs for v in (x, x + CARD[0])}):
        d.line([(x, y0 - MARK_GAP - MARK), (x, y0 - MARK_GAP)], fill="black", width=w)
        d.line([(x, y0 + gh + MARK_GAP), (x, y0 + gh + MARK_GAP + MARK)], fill="black", width=w)
    for y in sorted({v for y in ys for v in (y, y + CARD[1])}):
        d.line([(x0 - MARK_GAP - MARK, y), (x0 - MARK_GAP, y)], fill="black", width=w)
        d.line([(x0 + gw + MARK_GAP, y), (x0 + gw + MARK_GAP + MARK, y)], fill="black", width=w)
    return img


def main():
    src = Path(sys.argv[1]).resolve()
    out = Path(__file__).resolve().parents[1] / "folhas"
    out.mkdir(exist_ok=True)
    cards = sorted([*src.glob("*.jpg"), *src.glob("*.png")])
    dest = out / f"{src.name}.pdf"
    # uma folha por vez: cada uma ocupa mais de 100 MB aberta
    starts = range(0, len(cards), 9)
    for i in starts:
        page(cards[i : i + 9]).save(dest, "PDF", append=i > 0, resolution=DPI, quality=90)
    print(dest, len(cards), "cartas,", len(starts), "folhas")


if __name__ == "__main__":
    main()
