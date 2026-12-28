"""Monta as cartas do FM que não existem no TCG no formato de carta real: 59 x 86 mm a 600 dpi.

Molduras, ícones e fontes: projeto yugioh-card, de kooriookami (licença MIT),
https://github.com/kooriookami/yugioh-card. As posições seguem o layout em inglês dele.
As fontes ficam em ./molduras/fonts; se alguma faltar, é baixada de novo do yugioh-card.
Artes: pacote "Forbidden Memories HD" (Unchiga, X@nder).

Uso (precisa do Pillow: pip install pillow):
  python montar_carta.py [--tcg | --japao] [<id> ...]
Sem ids, monta todas as cartas de ./artes. Grava em ../texto-do-jogo (ou ../texto-tcg com --tcg).
Com --japao, monta as que só saíram no Japão, com as artes de ./artes-japao (baixe antes com
baixar_artes_japao.py), em ../so-no-japao.
"""
import json, re, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
DB = HERE.parents[1] / "apps/web/src/data/fm-db.json"
M = HERE / "molduras"
FONTS = M / "fonts"
FONTS_URL = "https://raw.githubusercontent.com/kooriookami/yugioh-card/HEAD/src/assets/yugioh-card/yugioh/font/"
FONT_NAMES = ["ygo-en-name", "ygo-en-race", "ygo-en", "ygo-en-italic", "ygo-atk-def", "ygo-password"]
CW, CH = 1394, 2031
BLACK, WHITE = (0, 0, 0), (255, 255, 255)
# Alturas medidas na moldura: a caixa do nome vai de y 95 a 224 (centro 160) e o espaço
# entre ela e a arte, de 237 a 322 (centro 280). Cada texto fica centrado no seu espaço.
NAME_Y = 160 - 83   # as maiúsculas do nome ocupam de 44 a 122 a partir do topo do texto
TYPE_MID = 284      # centro da linha [Spell Card]
TYPE_RIGHT = 1236   # borda direita da moldura da arte
ATTR = {"Dark": "dark", "Light": "light", "Earth": "earth", "Water": "water", "Fire": "fire", "Wind": "wind"}


def ensure_fonts():
    """Baixa do yugioh-card as fontes que faltarem em ./molduras/fonts."""
    FONTS.mkdir(exist_ok=True)
    for name in FONT_NAMES:
        dest = FONTS / f"{name}.woff2"
        if not dest.exists():
            print("baixando fonte", name)
            with urllib.request.urlopen(FONTS_URL + f"{name}.woff2", timeout=60) as r:
                dest.write_bytes(r.read())


def f(name, size):
    return ImageFont.truetype(str(FONTS / f"{name}.woff2"), size)


def kind_of(c):
    if c["type"] == "Trap":
        return "trap"
    if c["type"] in ("Ritual", "Magic", "Equip", "Field"):
        return "spell"
    return "monster"


def name_layer(text, size, max_w, fill, spacing=1):
    """O nome numa linha, apertado na horizontal se não couber (como nas cartas)."""
    fnt = f("ygo-en-name", size)
    probe = ImageDraw.Draw(Image.new("L", (1, 1)))
    w = sum(probe.textlength(ch, font=fnt) + spacing for ch in text) - spacing
    layer = Image.new("RGBA", (int(w) + 10, int(size * 1.4)), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    x = 0
    for ch in text:
        ld.text((x, 0), ch, font=fnt, fill=fill)
        x += ld.textlength(ch, font=fnt) + spacing
    if w > max_w:
        layer = layer.resize((int(layer.width * max_w / w), layer.height), Image.LANCZOS)
    return layer


def wrap(d, text, fnt, max_w):
    lines, cur = [], ""
    for word in text.split():
        t = (cur + " " + word).strip()
        if d.textlength(t, font=fnt) <= max_w:
            cur = t
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def svg_mask(svg_file):
    """Rasteriza um SVG só de paths com M/L/C/Z e preenchimento evenodd (o ATK/ DEF/ do projeto)."""
    s = svg_file.read_text()
    w, h = (float(v) for v in re.search(r'width="([\d.]+)px" height="([\d.]+)px"', s).groups())
    acc = Image.new("1", (int(w) + 1, int(h) + 1), 0)
    for path in re.findall(r' d="([^"]+)"', s):
        toks = re.findall(r"[MLCZ]|-?\d*\.?\d+", path)
        polys, cur, i, cmd = [], [], 0, None
        while i < len(toks):
            t = toks[i]
            if t in ("M", "L", "C", "Z"):
                cmd = t
                i += 1
                if t == "Z" and cur:
                    polys.append(cur)
                    cur = []
                continue
            if cmd == "M":
                if cur:
                    polys.append(cur)
                cur = [(float(toks[i]), float(toks[i + 1]))]
                i += 2
                cmd = "L"
            elif cmd == "L":
                cur.append((float(toks[i]), float(toks[i + 1])))
                i += 2
            elif cmd == "C":
                p0 = cur[-1]
                p1, p2, p3 = [(float(toks[i + k]), float(toks[i + k + 1])) for k in (0, 2, 4)]
                for n in range(1, 9):
                    u = n / 8
                    a, b, c, e = (1 - u) ** 3, 3 * (1 - u) ** 2 * u, 3 * (1 - u) * u ** 2, u ** 3
                    cur.append((a * p0[0] + b * p1[0] + c * p2[0] + e * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + e * p3[1]))
                i += 6
            else:
                i += 1
        if cur:
            polys.append(cur)
        for poly in polys:
            if len(poly) < 3:
                continue
            m = Image.new("1", acc.size, 0)
            ImageDraw.Draw(m).polygon(poly, fill=1)
            acc = ImageChops.logical_xor(acc, m)
    return acc.convert("L")


def render(card, art_path):
    kind = kind_of(card)
    # Os rituais do FM são azuis no jogo, então usam a moldura azul (a de monstro ritual do TCG).
    ritual = card["type"] == "Ritual"
    frame = "card-ritual" if ritual else {"spell": "card-spell", "trap": "card-trap", "monster": "card-normal"}[kind]
    img = Image.open(M / f"{frame}.png").convert("RGBA")
    d = ImageDraw.Draw(img)

    # arte, cortada no meio para ficar quadrada, e a moldura em volta dela
    art = Image.open(art_path).convert("RGB")
    side = min(art.size)
    art = art.crop(((art.width - side) // 2, (art.height - side) // 2, (art.width + side) // 2, (art.height + side) // 2))
    img.paste(art.resize((1054, 1054), Image.LANCZOS), (170, 375))
    img.alpha_composite(Image.open(M / "card-mask.png").convert("RGBA"), (117, 322))

    # nome: branco em magia e armadilha, preto em monstro normal
    img.alpha_composite(name_layer(card["name"], 158, 1033, WHITE if kind != "monster" and not ritual else BLACK), (116, NAME_Y))

    attr = {"spell": "spell", "trap": "trap"}.get(kind) or ATTR.get(card["attribute"], "dark")
    img.alpha_composite(Image.open(M / f"attribute-{attr}-en.png").convert("RGBA"), (1163, 96))

    if kind == "monster":
        star = Image.open(M / "level.png").convert("RGBA")
        for r in range(card["level"] or 0):
            img.alpha_composite(star, (CW - 147 - star.width - r * 92, 247))  # x é a borda direita
    else:
        icon_name = {"Ritual": "ritual", "Equip": "equip", "Field": "field"}.get(card["type"])
        # Como nas cartas: "[SPELL CARD]" menor, com um respiro dentro dos colchetes, terminando
        # na borda direita da moldura da arte e centrado entre a caixa do nome e a arte.
        fnt = f("ygo-en-race", 64)
        x0, y0, x1, y1 = d.textbbox((0, 0), "[", font=fnt, anchor="ls")
        base = TYPE_MID - (y0 + y1) / 2  # linha de base que centra os colchetes
        gap = 10
        x = TYPE_RIGHT - d.textlength("]", font=fnt)
        d.text((x, base), "]", font=fnt, fill=BLACK, anchor="ls")
        x -= gap
        if icon_name:
            icon = Image.open(M / f"icon-{icon_name}.png").convert("RGBA").resize((60, 60), Image.LANCZOS)
            x -= icon.width
            img.alpha_composite(icon, (int(x), int(TYPE_MID - icon.height / 2)))
            x -= gap + 2
        label = "Spell Card" if kind == "spell" else "Trap Card"
        x -= d.textlength(label, font=fnt)
        d.text((x, base), label, font=fnt, fill=BLACK, anchor="ls")
        x -= gap + d.textlength("[", font=fnt)
        d.text((x, base), "[", font=fnt, fill=BLACK, anchor="ls")

    pk = f("ygo-password", 40)
    code = f"FMR-EN{card['id']:03d}"
    d.text((CW - 148 - d.textlength(code, font=pk), 1455), code, font=pk, fill=BLACK)

    # caixa de texto
    top, height = 1527, 385
    italic = kind == "monster"
    if kind == "monster":
        d.text((109, top - 20), f"[{card['type']}]", font=f("ygo-en-race", 56), fill=BLACK)
        top += int(56 * 1.02) - 10  # tipo colado no topo da caixa, como nas cartas
        height -= int(56 * 1.02) + 64
    size = 42
    while True:
        body = f("ygo-en-italic" if italic else "ygo-en", size)
        lines = wrap(d, card["description"], body, 1175)
        if len(lines) * size * 1.05 <= height or size <= 30:
            break
        size -= 2
    y = top
    for line in lines:
        d.text((109, y), line, font=body, fill=BLACK)
        y += size * 1.05

    if kind == "monster":
        label = svg_mask(M / "atk-def.svg")
        img.paste(Image.new("RGBA", label.size, BLACK), (109, 1844), label)
        nf = f("ygo-atk-def", 62)
        for val, xr in ((card["atk"], 999), (card["def"], 1282)):
            t = str(val)
            d.text((xr - d.textlength(t, font=nf) - 2 * (len(t) - 1), 1855), t, font=nf, fill=BLACK)

    if card.get("password"):
        d.text((66, 1932), card["password"], font=pk, fill=BLACK)
    return img.convert("RGB")


def montar(job):
    card, art, dest = job
    render(card, art).save(dest, quality=92, dpi=(600, 600), optimize=True)
    return dest


def main():
    args = sys.argv[1:]
    tcg = "--tcg" in args
    japao = "--japao" in args
    artes = HERE / ("artes-japao" if japao else "artes")
    ids = [int(a) for a in args if not a.startswith("--")]
    if not ids:
        ids = sorted(int(p.name[:3]) for p in artes.glob("[0-9][0-9][0-9] *.*"))
    ensure_fonts()
    textos = json.loads((HERE / "textos-tcg.json").read_text(encoding="utf8")) if tcg else {}
    out = HERE.parent / ("so-no-japao" if japao else "texto-tcg" if tcg else "texto-do-jogo")
    out.mkdir(exist_ok=True)
    cards = {c["id"]: c for c in json.loads(DB.read_text(encoding="utf8"))["cards"]}
    jobs = []
    for cid in ids:
        card = dict(cards[cid])
        card["description"] = textos.get(str(cid), card["description"])
        art = next(artes.glob(f"{cid:03d} *.*"))
        jobs.append((card, art, out / f"{art.stem}.jpg"))
    with ProcessPoolExecutor(min(4, len(jobs) or 1)) as ex:
        for dest in ex.map(montar, jobs):
            print(dest)


if __name__ == "__main__":
    main()
