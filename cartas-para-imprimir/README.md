# Cartas para imprimir

As 15 cartas que só existem no Forbidden Memories, mais a Dark Magic Ritual, montadas no formato de carta real para quem quiser imprimir e completar a pasta. Não fazem parte do app.

Elas vêm em duas versões, com a mesma arte e a mesma moldura:

- `texto-do-jogo/`: com a descrição do FM, em inglês.
- `texto-tcg/`: com texto no estilo do TCG (o que o ritual pede, o efeito da armadilha).

Cada carta tem 1394 × 2031 px, ou seja, 59 × 86 mm a 600 dpi, com o número do FM no nome do arquivo.

Para imprimir direto, a pasta [`folhas/`](folhas/) tem as duas versões em PDF A4 (`texto-do-jogo.pdf` e `texto-tcg.pdf`), com 9 cartas por folha, 2 mm entre elas e marcas de corte.

## Cartas

- **Rituais** (moldura azul, como no jogo): Curse of Millennium Shield, Yamadron Ritual, Gate Guardian Ritual, Ultimate Dragon, Revival of Sennen Genjin, Curse of Tri-Horned Dragon, Revived of Serpent Night Dragon, Contruct of Mask, Puppet Ritual, Cosmo Queen's Prayer e Dark Magic Ritual.
  - A Dark Magic Ritual existe no TCG como Black Magic Ritual, com a mesma arte do FM, então também dá para comprar a de verdade.
  - A Puppet Ritual do TCG tem o mesmo nome, mas é outra carta (um suporte de "Gimmick Puppet").
- **Equipamento:** Winged Trumpeter.
- **Armadilhas:** Bear Trap e Invisible Wire.
- **Monstros:** Psycho-Puppet (vem da Puppet Ritual) e Mask of Shine & Dark (vem da Contruct of Mask). São monstros normais, então o texto é o mesmo nas duas versões.

No texto do TCG, os sacrifícios de cada ritual são os do próprio jogo, com o nome que a carta tem no TCG. As regras das magias e armadilhas foram escritas a partir da descrição do FM: não são cartas oficiais.

A Psycho-Puppet, a Mask of Shine & Dark e a Dark Magic Ritual saem sem password, porque não têm password no jogo.

A Invisible Wire vem em duas versões. A `684 Invisible Wire` usa a arte da versão japonesa do jogo. A `684 Invisible Wire (inglesa)` usa a arte da versão em inglês (o monstro preso nos fios), recriada em alta por [Mr-Artista](https://www.deviantart.com/mr-artista/art/Invisible-Wire-1268906502).

## Cartas que só saíram no Japão

Outras 151 cartas do FM existem de verdade, mas nunca saíram em inglês. Elas estão prontas em [`so-no-japao/`](so-no-japao/), no mesmo tamanho das outras, com o texto e os dados do jogo e a arte da carta japonesa. Em algumas (Ice Water, Water Girl, Cyber Commander, Arlownay, Fairy of the Fountain, Ill Witch, Water Element), o jogo em inglês usa uma arte censurada, e aqui vai a original.

O PDF para imprimir (`folhas/so-no-japao.pdf`, 17 folhas) não fica no repositório, por causa do tamanho. Para gerar:

```bash
cd cartas-para-imprimir/montar
python montar_folha.py ../so-no-japao
```

Para montar as cartas de novo, antes da folha:

```bash
cd cartas-para-imprimir/montar
python baixar_artes_japao.py             # baixa as artes do YGOPRODeck
python montar_carta.py --japao           # todas; ou só algumas: --japao 25 29
```

## Como imprimir

1. Abra o PDF da versão que quiser, em `folhas/`, e imprima em **tamanho real (100%)**, nunca em "ajustar à página".
2. Confira com uma régua: a carta tem que ter 5,9 cm de largura.
3. Use papel de 180 a 300 g/m² ou fotográfico, e corte seguindo as marcas.
4. Para ficar com a grossura de uma carta, ponha a impressa no sleeve por cima de uma carta comum.

As imagens não têm sangria. Uma gráfica pode pedir 2 a 3 mm a mais de imagem em volta da carta.

São réplicas para coleção pessoal: não servem para torneio nem para vender.

## Montar de novo

A pasta [`montar/`](montar/) tem o que gera as cartas: as artes, as molduras e os scripts. Precisa de Python com o Pillow (`pip install pillow`).

```bash
cd cartas-para-imprimir/montar
python montar_carta.py            # todas, com o texto do jogo, em ../texto-do-jogo
python montar_carta.py --tcg 667  # só a Gate Guardian Ritual, com texto do TCG, em ../texto-tcg
python montar_folha.py ../texto-do-jogo   # PDF A4 com 9 por folha e marcas de corte, em ../folhas
```

- Os textos do TCG ficam em `montar/textos-tcg.json`; os dados das cartas vêm do `apps/web/src/data/fm-db.json` do app.
- As fontes das cartas ficam em `montar/molduras/fonts/`. Se alguma faltar, o script baixa de novo do [yugioh-card](https://github.com/kooriookami/yugioh-card).
- Depois de mudar as cartas, refaça os PDFs com o `montar_folha.py` para as duas pastas.

## Créditos

- Artes: pacote "Forbidden Memories HD" (Unchiga, X@nder), do projeto [Yu-Gi-Oh! Forbidden Memories Recompiled](https://github.com/krystalgamer/Yu-Gi-Oh-Forbidden-Memories-Recompiled).
- Artes das cartas que só saíram no Japão: [YGOPRODeck](https://ygoprodeck.com).
- Molduras, ícones e fontes: [yugioh-card](https://github.com/kooriookami/yugioh-card), de kooriookami, sob licença MIT (`LICENSE-molduras.txt`).
- Sacrifícios dos rituais: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Yu-Gi-Oh! e as cartas são da Konami. Material de fã, sem fins comerciais.
