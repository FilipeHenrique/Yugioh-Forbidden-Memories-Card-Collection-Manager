"""Baixa do YGOPRODeck as artes das cartas do FM que só saíram no Japão (as que têm ocgName no fm-db.json).

Grava em ./artes-japao, que fica fora do git. Só baixa as que faltam.

Uso (precisa do Pillow): python baixar_artes_japao.py
"""
import io, json, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
DB = HERE.parents[1] / "apps/web/src/data/fm-db.json"
OUT = HERE / "artes-japao"
UA = {"User-Agent": "fm-collection-script/0.1 (personal collection tool)"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def main():
    OUT.mkdir(exist_ok=True)
    cards = [c for c in json.loads(DB.read_text(encoding="utf8"))["cards"] if c.get("ocgName")]
    todo = [c for c in cards if not list(OUT.glob(f"{c['id']:03d} *"))]
    if todo:
        api = {c["name"]: c for c in json.loads(get("https://db.ygoprodeck.com/api/v7/cardinfo.php"))["data"]}

    def baixar(c):
        try:
            data = get(api[c["ocgName"]]["card_images"][0]["image_url_cropped"])
            Image.open(io.BytesIO(data)).verify()
            nome = re.sub(r'[\\/:*?"<>|]', "", c["name"])
            (OUT / f"{c['id']:03d} {nome}.jpg").write_bytes(data)
            time.sleep(0.4)  # o YGOPRODeck aceita até 20 pedidos por segundo
            return True
        except Exception as e:
            print(f"#{c['id']} {c['name']}: {e}")
            return False

    with ThreadPoolExecutor(4) as ex:
        ok = sum(ex.map(baixar, todo))
    print(f"{ok} baixadas agora, {len(list(OUT.glob('*.jpg')))} de {len(cards)} na pasta")


if __name__ == "__main__":
    main()
