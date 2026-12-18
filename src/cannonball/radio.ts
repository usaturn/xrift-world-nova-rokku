// Radio chatter for the Cannonball run (design spec 2.19). All lines are written for this game;
// none are taken from the sourcebooks. At most 24 characters per line.
import type { SectionId } from './types'

export type RadioKey =
  | 'countdown'
  | 'tutorial'
  | 'dak'
  | 'midnight'
  | 'tunnel'
  | 'convoy'
  // Entering a section (sectionLines): one key per section, named after it
  | 'trunk'
  | 'temple'
  | 'undersea'
  | 'base'
  | 'airport'
  | 'heat4'
  | 'goal'
  | 'busted'
  | 'wrecked'
  // Added by limits: the street gang LIMITS
  | 'limits'
  | 'limitsHead'
  | 'limitsTaunt'
  | 'limitsHeadUp'
  | 'limitsShaken'
  | 'limitsCrushed'
  | 'limitsToll'
  | 'limitsBored'
  // Added by shinsei: the biker union 新星狂走會
  | 'shinsei'
  | 'shinseiCall'
  | 'shinseiHans'
  | 'shinseiQueen'
  | 'shinseiQueenGone'
  | 'shinseiBreach'
  | 'shinseiSmashed'
  | 'shinseiWrecked'
  | 'shinseiGone'

const period = 'アフター・ピリオド',
  leon = '“バイ=バイ”レオーン',
  tuner = 'マッド・チューナー',
  destruct = 'デストラクト',
  miroir = '“鉄壁の”ミロワール',
  hound = '交通機動隊の無線',
  gang = 'LIMITS の無線',
  head = 'LIMITS ヘッド',
  crew = '狂走會の無線',
  hans = '“狂戦士”ハンス',
  queen = '“スピードクィーン”キャサリン'

export const radio: Record<RadioKey, { who: string; text: string }> = {
  countdown: { who: period, text: '空港で待つ。手ぶらで来るなよ' },
  tutorial: { who: tuner, text: '横をかすめるだけで財布は抜ける' },
  dak: { who: leon, text: '受け取った。足が付かないようにしておく' },
  midnight: { who: leon, text: 'ここから先は交通機動隊の縄張りだ' },
  tunnel: { who: tuner, text: 'トンネルは圏外だ。自分の目で走れ' },
  convoy: { who: destruct, text: '紅蓮の輸送車だ。張り付いて吸い尽くせ' },
  // Entering the sections of the phase 8 route (the branch boards announce the exits, the radio does not)
  trunk: { who: miroir, text: '正門は閉じている。幹線道へ回りなさい' },
  temple: { who: leon, text: '沖の浮島が光ってる。見とれるなよ' },
  undersea: { who: leon, text: '館山港の下へ潜る。海底トンネルだ' },
  base: { who: leon, text: '地上に出た。ここから先は軍の庭だ' },
  heat4: { who: hound, text: '機装対策課に出動を要請する' },
  airport: { who: period, text: '水素プラントは過ぎた。滑走路の灯を追え' },
  goal: { who: period, text: '上出来だ。今夜はこれで XYZ' },
  busted: { who: period, text: '捕まったか。手持ちは諦めろ' },
  wrecked: { who: tuner, text: '車は直してやる。次は壊すな' },
  limits: { who: destruct, text: '後ろに LIMITS だ。煽られても焦るな' },
  limitsHead: { who: head, text: 'いい車だな。この道の主に挨拶しな' },
  limitsTaunt: { who: gang, text: 'おっせえな！ 道を空けろよ、お宝カー' },
  limitsHeadUp: { who: head, text: 'ガキどもは下がってな。俺がやる' },
  limitsShaken: { who: destruct, text: '振り切った。今ごろ連中は大荒れだ' },
  limitsCrushed: { who: destruct, text: 'LIMITS を返り討ちか。今夜の噂になるぞ' },
  limitsToll: { who: gang, text: '通行料はもらった。また遊ぼうぜ' },
  limitsBored: { who: gang, text: 'つまんねえ車だ。行くぞ、野郎ども' },
  shinsei: { who: destruct, text: '前で族が道をふさいでる。新星狂走會だ' },
  shinseiCall: { who: crew, text: 'どけどけ! 狂走會のお通りだ' },
  shinseiHans: { who: hans, text: 'ハッハァ! 潰れろ、潰れちまえ!' },
  shinseiQueen: { who: queen, text: 'のろまね。その車、私が止めてあげる' },
  shinseiQueenGone: { who: queen, text: 'つまらない。房総の道で待ってるわ' },
  shinseiBreach: { who: destruct, text: '抜けた! 狂走會の壁を突破だ' },
  shinseiSmashed: { who: destruct, text: '狂走會を全員転がしたか。今夜は荒れるぞ' },
  shinseiWrecked: { who: tuner, text: '車がボコボコだ。DAK まで持たせろ' },
  shinseiGone: { who: destruct, text: '連中、引き上げていく。命拾いしたな' },
}

/** Radio when a section begins. A new section does not compile until it has an entry here (null = silent) */
export const sectionLines: Record<SectionId, RadioKey | null> = {
  kisara: null,
  midnight: 'midnight',
  trunk: 'trunk',
  temple: 'temple',
  undersea: 'undersea',
  base: 'base',
  airport: 'airport',
}

/**
 * Added by shinsei: the union's head 鬼道“鬼の”真也 — few words, cold. Shown on his own plate (the 新星狂走會 sign),
 * not in the radio bubble. One line is picked from each list.
 */
export type BossKey =
  | 'approach'
  | 'rolling'
  | 'hit'
  | 'down'
  | 'hans'
  | 'hansDown'
  | 'queen'
  | 'queenDown'
  | 'breach'
  | 'smashed'
  | 'wrecked'
  | 'gone'

export const boss = { name: '鬼道“鬼の”真也', title: '新星狂走會 総長' }

export const bossLines: Record<BossKey, string[]> = {
  approach: ['今夜この道は狂走會が貸し切った', '…来たか。道は空けん'],
  rolling: ['囲め。速さはいらん、壊せ', '一台も通すな'],
  hit: ['…脆いな', 'もっと削れ', '止まるまで当てろ'],
  down: ['一台転んだ程度で騒ぐな', '…やるな'],
  hans: ['ハンス、好きに暴れろ'],
  hansDown: ['ハンスを止めたか。…覚えておく'],
  queen: ['キャサリン、遊んでやれ'],
  queenDown: ['女王を転がしたか。借りは返す'],
  breach: ['…抜けたか。顔は覚えた', '通したのは今夜だけだ'],
  smashed: ['…全員か。名前を聞いておこう'],
  wrecked: ['十分だ。引き上げろ'],
  gone: ['飽きた。散れ'],
}
