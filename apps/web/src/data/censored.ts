/**
 * Cartas do FM cuja arte foi alterada no TCG (auréolas, sangue, armas, roupas...), mantido à mão.
 *
 * Fonte: "List of modified card artworks" e as páginas "Card Artworks:" do Yugipedia. Os campos
 * `fm` e `english` foram conferidos olhando as imagens das impressões em inglês e as do FM,
 * porque o jogo em inglês já saiu com a maior parte das artes alteradas.
 *
 * As duas artes são baixadas por scripts/fetch-tcg-history.ts para public/art/<id>-original.webp
 * e public/art/<id>-edited.webp.
 */
export type Censored = {
  /** O que mudou, em uma frase. */
  note: string;
  /** Qual das duas artes o FM usa. */
  fm: "original" | "edited";
  /**
   * A arte original em inglês:
   * "early":   saiu nas primeiras impressões; só as reimpressões mudaram (`look` diz qual procurar)
   * "lostart": só na promo The Lost Art
   * "never":   nunca saiu, o TCG só tem a alterada
   */
  english: "early" | "lostart" | "never";
  look?: string;
  /** Arquivos no Yugipedia: [original, alterada]. */
  files: [string, string];
};

export const CENSORED: Record<number, Censored> = {
  17: { note: "O pentagrama do fundo virou o Círculo da Profecia.", fm: "edited", english: "lostart", files: ["RightLegoftheForbiddenOne-MADU-JP-VG-artwork.png", "RightLegoftheForbiddenOne-MADU-EN-VG-artwork.png"] }, // Right Leg of the Forbidden One
  18: { note: "O pentagrama do fundo virou o Círculo da Profecia.", fm: "edited", english: "lostart", files: ["LeftLegoftheForbiddenOne-MADU-JP-VG-artwork.png", "LeftLegoftheForbiddenOne-MADU-EN-VG-artwork.png"] }, // Left Leg of the Forbidden One
  19: { note: "O pentagrama do fundo virou o Círculo da Profecia.", fm: "edited", english: "lostart", files: ["RightArmoftheForbiddenOne-MADU-JP-VG-artwork.png", "RightArmoftheForbiddenOne-MADU-EN-VG-artwork.png"] }, // Right Arm of the Forbidden One
  20: { note: "O pentagrama do fundo virou o Círculo da Profecia.", fm: "edited", english: "lostart", files: ["LeftArmoftheForbiddenOne-MADU-JP-VG-artwork.png", "LeftArmoftheForbiddenOne-MADU-EN-VG-artwork.png"] }, // Left Arm of the Forbidden One
  21: { note: "A ponta do pentagrama no peito sumiu e o fundo ganhou o Círculo da Profecia.", fm: "edited", english: "lostart", files: ["ExodiatheForbiddenOne-MADU-JP-VG-artwork.png", "ExodiatheForbiddenOne-MADU-EN-VG-artwork.png"] }, // Exodia the Forbidden One
  62: { note: "O corpo foi coberto por uma roupa fechada.", fm: "original", english: "early", look: "MRD-008 antiga", files: ["HarpieLady-MADU-JP-VG-artwork.png", "HarpieLady-MADU-EN-VG-artwork.png"] }, // Harpie Lady
  63: { note: "Os espinhos do peitoral foram removidos.", fm: "edited", english: "never", files: ["HarpieLadySisters-MADU-JP-VG-artwork.png", "HarpieLadySisters-MADU-EN-VG-artwork.png"] }, // Harpie Lady Sisters
  105: { note: "O sangue da mordida foi removido.", fm: "edited", english: "never", files: ["Tomozaurus-MADU-JP-VG-artwork.png", "Tomozaurus-MADU-EN-VG-artwork.png"] }, // Tomozaurus
  119: { note: "O sangue do caixão foi removido e os olhos ganharam brilho.", fm: "edited", english: "never", files: ["TrialofNightmare-MADU-JP-VG-artwork.png", "TrialofNightmare-MADU-EN-VG-artwork.png"] }, // Trial of Nightmare
  208: { note: "A auréola foi removida.", fm: "original", english: "early", look: "MRL-114 ou LOB-025 antiga", files: ["PetitAngel-MADU-JP-VG-artwork.png", "PetitAngel-MADU-EN-VG-artwork.png"] }, // Petit Angel
  249: { note: "O corpo foi coberto por escamas azuis.", fm: "edited", english: "never", files: ["WaterOmotics-MADU-JP-VG-artwork.png", "WaterOmotics-MADU-EN-VG-artwork.png"] }, // Water Omotics
  251: { note: "Ganhou uma blusa e o busto foi reduzido.", fm: "edited", english: "never", files: ["EnchantingMermaid-MADU-JP-VG-artwork.png", "EnchantingMermaid-MADU-EN-VG-artwork.png"] }, // Enchanting Mermaid
  252: { note: "Ganhou um short.", fm: "edited", english: "never", files: ["Nekogal1-MADU-JP-VG-artwork.png", "Nekogal1-MADU-EN-VG-artwork.png"] }, // Nekogal #1
  268: { note: "O hexagrama da testa foi removido.", fm: "edited", english: "never", files: ["SectarianofSecrets-TF05-JP-VG-artwork.png", "SectarianofSecrets-MADU-EN-VG-artwork.png"] }, // Sectarian of Secrets
  280: { note: "O decote foi fechado até o pescoço.", fm: "edited", english: "never", files: ["ProtectoroftheThrone-MADU-JP-VG-artwork.png", "ProtectoroftheThrone-MADU-EN-VG-artwork.png"] }, // Protector of the Throne
  299: { note: "O decote foi coberto.", fm: "edited", english: "never", files: ["SonicMaid-MADU-JP-VG-artwork.png", "SonicMaid-MADU-EN-VG-artwork.png"] }, // Sonic Maid
  304: { note: "O rosto de caveira do machado foi removido.", fm: "edited", english: "lostart", files: ["AxeofDespair-MADU-JP-VG-artwork.png", "AxeofDespair-MADU-EN-VG-artwork.png"] }, // Axe of Despair
  307: { note: "A elfa ganhou roupa.", fm: "edited", english: "never", files: ["ElfsLight-MADU-JP-VG-artwork.png", "ElfsLight-MADU-EN-VG-artwork.png"] }, // Elf's Light
  317: { note: "Os espinhos do peitoral foram removidos.", fm: "edited", english: "never", files: ["CyberShield-MADU-JP-VG-artwork.png", "CyberShield-MADU-EN-VG-artwork.png"] }, // Cyber Shield
  341: { note: "O anjo que se corta com uma faca foi trocado por uma fada com uma gota de água.", fm: "edited", english: "never", files: ["SoulofthePure-MADU-JP-VG-artwork.png", "SoulofthePure-MADU-EN-VG-artwork.png"] }, // Soul of the Pure
  342: { note: "Ilustração refeita: sem o ankh e com o corpo coberto.", fm: "edited", english: "never", files: ["DianKetotheCureMaster-MADU-JP-VG-artwork.png", "DianKetotheCureMaster-MADU-EN-VG-artwork.png"] }, // Dian Keto the Cure Master
  345: { note: "Ilustração refeita: a figura presa à cruz em chamas foi trocada.", fm: "edited", english: "never", files: ["FinalFlame-TF05-JP-VG-artwork.png", "FinalFlame-MADU-EN-VG-artwork.png"] }, // Final Flame
  347: { note: "Os espíritos ganharam roupa e as chamas do fundo mudaram.", fm: "edited", english: "never", files: ["TremendousFire-MADU-JP-VG-artwork.png", "TremendousFire-MADU-EN-VG-artwork.png"] }, // Tremendous Fire
  349: { note: "O hexagrama foi trocado por outro símbolo.", fm: "edited", english: "never", files: ["SpellbindingCircle-TF05-JP-VG-artwork.png", "SpellbindingCircle-TF04-EN-VG-artwork.png"] }, // Spellbinding Circle
  352: { note: "O peitoral da armadura foi redesenhado.", fm: "edited", english: "never", files: ["KanantheSwordmistress-MADU-JP-VG-artwork.png", "KanantheSwordmistress-MADU-EN-VG-artwork.png"] }, // Kanan the Swordmistress
  363: { note: "A fada ganhou um vestido verde.", fm: "edited", english: "never", files: ["FairysGift-MADU-JP-VG-artwork.png", "FairysGift-MADU-EN-VG-artwork.png"] }, // Fairy's Gift
  406: { note: "O símbolo vermelho, que parecia sangue, ficou preto.", fm: "edited", english: "never", files: ["YaibaRobo-MADU-JP-VG-artwork.png", "YaibaRobo-MADU-EN-VG-artwork.png"] }, // Yaiba Robo
  417: { note: "O pavio e a faísca sumiram e a bomba ficou vermelha.", fm: "original", english: "early", look: "MRD-034 antiga", files: ["BlastJuggler-MADU-JP-VG-artwork.png", "BlastJuggler-MADU-EN-VG-artwork.png"] }, // Blast Juggler
  429: { note: "O vestido foi fechado, cobrindo o decote.", fm: "edited", english: "never", files: ["GoddessofWhim-MADU-JP-VG-artwork.png", "GoddessofWhim-MADU-EN-VG-artwork.png"] }, // Goddess of Whim
  430: { note: "O ankh do peito foi removido.", fm: "edited", english: "never", files: ["WaterMagician-MADU-JP-VG-artwork.png", "WaterMagician-MADU-EN-VG-artwork.png"] }, // Water Magician
  508: { note: "O canhão ficou colorido, para parecer menos real.", fm: "original", english: "early", look: "MRD-105 antiga", files: ["CyberSaurus-MADU-JP-VG-artwork.png", "CyberSaurus-MADU-EN-VG-artwork.png"] }, // Cyber Saurus
  513: { note: "Os mísseis ficaram verdes e o corpo, mais claro.", fm: "original", english: "early", look: "MRL-013 ou SRL-013 antiga", files: ["GuardianoftheThroneRoom-MADU-JP-VG-artwork.png", "GuardianoftheThroneRoom-MADU-EN-VG-artwork.png"] }, // Guardian of the Throne Room
  531: { note: "O decote foi coberto.", fm: "original", english: "never", files: ["MysticalSand-TF05-JP-VG-artwork.png", "MysticalSand-MADU-EN-VG-artwork.png"] }, // Mystical Sand
  532: { note: "As roupas foram fechadas, cobrindo o decote.", fm: "edited", english: "lostart", files: ["GeminiElf-MADU-JP-VG-artwork.png", "GeminiElf-MADU-EN-VG-artwork.png"] }, // Gemini Elf
  539: { note: "O sangue e os órgãos foram removidos.", fm: "edited", english: "never", files: ["CorrodingShark-MADU-JP-VG-artwork.png", "CorrodingShark-MADU-EN-VG-artwork.png"] }, // Corroding Shark
  540: { note: "A auréola virou uma coroa.", fm: "original", english: "never", files: ["Skelengel-MADU-JP-VG-artwork.png", "Skelengel-MADU-EN-VG-artwork.png"] }, // Skelengel
  542: { note: "O lança-mísseis ficou azul, para parecer menos real.", fm: "original", english: "early", look: "LOB-111 antiga", files: ["Misairuzame-MADU-JP-VG-artwork.png", "Misairuzame-MADU-EN-VG-artwork.png"] }, // Misairuzame
  582: { note: "O decote foi coberto, a saia ficou mais longa e os chifres, menores.", fm: "edited", english: "never", files: ["DarkWitch-MADU-JP-VG-artwork.png", "DarkWitch-MADU-EN-VG-artwork.png"] }, // Dark Witch
  586: { note: "Ganhou um short.", fm: "original", english: "never", files: ["Greenkappa-MADU-JP-VG-artwork.png", "Greenkappa-MADU-EN-VG-artwork.png"] }, // Greenkappa
  594: { note: "Ganhou uma peça de roupa e mais pétalas.", fm: "edited", english: "never", files: ["RoseSpectreofDunn-MADU-JP-VG-artwork.png", "RoseSpectreofDunn-MADU-EN-VG-artwork.png"] }, // Rose Spectre of Dunn
  608: { note: "A auréola foi removida.", fm: "edited", english: "never", files: ["ShiningFriendship-MADU-JP-VG-artwork.png", "ShiningFriendship-MADU-EN-VG-artwork.png"] }, // Shining Friendship
  621: { note: "O decote foi coberto e a joia da testa, removida.", fm: "edited", english: "never", files: ["SuccubusKnight-MADU-JP-VG-artwork.png", "SuccubusKnight-MADU-EN-VG-artwork.png"] }, // Succubus Knight
  626: { note: "A roupa ficou mais fechada.", fm: "edited", english: "never", files: ["AmazonoftheSeas-MADU-JP-VG-artwork.png", "AmazonoftheSeas-MADU-EN-VG-artwork.png"] }, // Amazon of the Seas
  627: { note: "Ganhou um short.", fm: "edited", english: "never", files: ["Nekogal2-MADU-JP-VG-artwork.png", "Nekogal2-MADU-EN-VG-artwork.png"] }, // Nekogal #2
  631: { note: "O busto foi reduzido e a roupa, redesenhada.", fm: "edited", english: "never", files: ["MaidenoftheMoonlight-MADU-JP-VG-artwork.png", "MaidenoftheMoonlight-MADU-EN-VG-artwork.png"] }, // Maiden of the Moonlight
  641: { note: "As costas foram cobertas.", fm: "edited", english: "never", files: ["InvaderoftheThrone-MADU-JP-VG-artwork.png", "InvaderoftheThrone-MADU-EN-VG-artwork.png"] }, // Invader of the Throne
  662: { note: "A palavra \"GOD\" foi apagada da mão.", fm: "edited", english: "never", files: ["EradicatingAerosol-MADU-JP-VG-artwork.png", "EradicatingAerosol-MADU-EN-VG-artwork.png"] }, // Eradicating Aerosol
  672: { note: "O nome em japonês foi apagado da carta no chão.", fm: "edited", english: "never", files: ["HarpiesFeatherDuster-TF05-JP-VG-artwork.png", "HarpiesFeatherDuster-EN-CA.png"] }, // Harpie's Feather Duster
  674: { note: "O sangue das mãos foi removido.", fm: "original", english: "never", files: ["BeastlyMirrorRitual-MADU-JP-VG-artwork.png", "BeastlyMirrorRitual-MADU-EN-VG-artwork.png"] }, // Beastly Mirror Ritual
  690: { note: "O texto japonês virou \"FALSE\", o chifre sumiu e a língua encurtou.", fm: "edited", english: "never", files: ["FakeTrap-MADU-JP-VG-artwork.png", "FakeTrap-MADU-EN-VG-artwork.png"] }, // Fake Trap
  694: { note: "A mulher ganhou roupa.", fm: "edited", english: "never", files: ["ResurrectionofChakra-MADU-JP-VG-artwork.png", "ResurrectionofChakra-MADU-EN-VG-artwork.png"] }, // Resurrection of Chakra
  701: { note: "O decote foi coberto.", fm: "original", english: "early", look: "MRL-067 ou SRL-067 antiga", files: ["PerformanceofSword-MADU-JP-VG-artwork.png", "PerformanceofSword-MADU-EN-VG-artwork.png"] }, // Performance of Sword
  718: { note: "Os canhões ficaram verdes, para parecer menos reais.", fm: "original", english: "never", files: ["FortressWhale-MADU-JP-VG-artwork.png", "FortressWhale-MADU-EN-VG-artwork.png"] }, // Fortress Whale
  721: { note: "O hexagrama do altar foi trocado por outro desenho.", fm: "edited", english: "never", files: ["BlackMagicRitual-TF05-JP-VG-artwork.png", "BlackMagicRitual-MADU-EN-VG-artwork.png"] }, // Black Magic Ritual
  722: { note: "O pentagrama da joia do elmo foi apagado.", fm: "edited", english: "never", files: ["MagicianofBlackChaos-MADU-JP-VG-artwork.png", "MagicianofBlackChaos-MADU-EN-VG-artwork.png"] }, // Magician of Black Chaos
};

const V25 = "25THANNIVERSARYEDITION";
/**
 * Em que impressões está a arte do FM, para a tela Comprar (mesmo formato do art-prints.json):
 * true = a do FM, false = a outra, null = o mesmo código saiu com as duas (olhe a foto).
 * A chave é "SET-número|variante". Quem não está aqui cai em `fallback`.
 */
export const CENSORED_PRINTS: Record<number, { base: Record<string, boolean | null>; fallback?: "single" }> = {
  513: { base: { "MRL-13|": true, "SRL-13|": null, [`SRL-13|${V25}`]: false } }, // Guardian of the Throne Room
  208: { base: { "MRL-114|": true, "LOB-25|": null, [`LOB-25|${V25}`]: false } }, // Petit Angel
  542: { base: { "LOB-111|": null, [`LOB-111|${V25}`]: false } }, // Misairuzame
  701: { base: { "MRL-67|": true, "SRL-67|": true, "SBCB-183|": false, [`SRL-67|${V25}`]: false } }, // Performance of Sword
  417: { base: { "MRD-34|": true, "DB1-161|": false, [`MRD-34|${V25}`]: false } }, // Blast Juggler
  62: { base: { "MRD-8|": null, "DB1-145|": false, "RP01-25|": false, "DLG1-26|": false, "LCJW-82|": false, "DPBC-37|": false, [`MRD-8|${V25}`]: false } }, // Harpie Lady
  508: { base: { "MRD-105|": true, "OP16-14|": false, [`MRD-105|${V25}`]: false } }, // Cyber Saurus
  // o FM tem a arte alterada, e a The Lost Art é a única com a original
  17: { base: { "LART-2|": false }, fallback: "single" }, // Right Leg of the Forbidden One
  18: { base: { "LART-3|": false }, fallback: "single" }, // Left Leg of the Forbidden One
  19: { base: { "LART-6|": false }, fallback: "single" }, // Right Arm of the Forbidden One
  20: { base: { "LART-5|": false }, fallback: "single" }, // Left Arm of the Forbidden One
  21: { base: { "LART-4|": false }, fallback: "single" }, // Exodia the Forbidden One
  304: { base: { "LART-51|": false }, fallback: "single" }, // Axe of Despair
  532: { base: { "LART-39|": false } }, // Gemini Elf (o resto vem do art-prints.json)
};
