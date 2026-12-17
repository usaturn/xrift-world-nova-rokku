// Radio chatter for the Cannonball run (design spec 2.19). All lines are written for this game;
// none are taken from the sourcebooks. At most 24 characters per line.

export type RadioKey =
  | 'countdown'
  | 'tutorial'
  | 'dak'
  | 'midnight'
  | 'tunnel'
  | 'convoy'
  | 'gate'
  | 'temple'
  | 'base'
  | 'heat4'
  | 'port'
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

const period = 'アフター・ピリオド',
  leon = '“バイ=バイ”レオーン',
  tuner = 'マッド・チューナー',
  destruct = 'デストラクト',
  miroir = '“鉄壁の”ミロワール',
  hound = '交通機動隊の無線',
  gang = 'LIMITS の無線',
  head = 'LIMITS ヘッド'

export const radio: Record<RadioKey, { who: string; text: string }> = {
  countdown: { who: period, text: '館山港で待つ。手ぶらで来るなよ' },
  tutorial: { who: tuner, text: '横をかすめるだけで財布は抜ける' },
  dak: { who: leon, text: '受け取った。足が付かないようにしておく' },
  midnight: { who: leon, text: 'ここから先は交通機動隊の縄張りだ' },
  tunnel: { who: tuner, text: 'トンネルは圏外だ。自分の目で走れ' },
  convoy: { who: destruct, text: '紅蓮の輸送車だ。張り付いて吸い尽くせ' },
  gate: { who: miroir, text: '通行の許可がない。減速しなさい' },
  temple: { who: leon, text: '沖の浮島が光ってる。見とれるなよ' },
  base: { who: leon, text: '軍の検問だ。開いた車線を探せ' },
  heat4: { who: hound, text: '機装対策課に出動を要請する' },
  port: { who: period, text: 'クレーンの下を抜けろ。そこで XYZ だ' },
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
}
