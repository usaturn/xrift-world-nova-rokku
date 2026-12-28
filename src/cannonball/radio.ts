// The comms log of the Cannonball run (design spec 2.19; one log for every voice since the messages change): who
// speaks, for which side, and the lines. All lines are written for this game; none are taken from the sourcebooks.
// At most 24 characters per line. run.ts decides when a key speaks (chatter) and keeps the queue.
import type { CannonballMode } from '../stars'
import { cityCopperMultiplier, darkTumbler, ghostGate, type SectionId, type Side } from './types.ts'

export type Speaker = { name: string; side: Side }

/** What a traffic car is, for who answers when the player robs it (run.ts voiceOf) */
export type Voice = 'car' | 'taxi' | 'limo' | 'truck' | 'tanker' | 'army' | 'bus' | 'gold' | 'armored' | 'escort' | 'bike'

/**
 * How a key speaks. `lines`: one is picked, not the same one twice running. `urgent`: on the air at once, past the
 * queue. `low`: the traffic's chatter, dropped while other lines wait so it never buries them. `once`: once per run.
 * `cool`: seconds before the same key may speak again. `by`: lines for one kind of traffic car (`who` is then that
 * car's driver, see `voices`).
 */
export type Chat = {
  who: Speaker
  lines: readonly string[]
  urgent?: boolean
  low?: boolean
  once?: boolean
  cool?: number
  by?: Partial<Record<Voice, readonly string[]>>
}

const period: Speaker = { name: 'アフター・ピリオド', side: 'crew' },
  leon: Speaker = { name: '“バイ=バイ”レオーン', side: 'crew' },
  tuner: Speaker = { name: 'マッド・チューナー', side: 'crew' },
  destruct: Speaker = { name: 'デストラクト', side: 'crew' },
  miroir: Speaker = { name: '“鉄壁の”ミロワール', side: 'guard' },
  patrol: Speaker = { name: '交通機動隊の無線', side: 'hound' },
  rei: Speaker = { name: '“暴走課長”レイ', side: 'hound' },
  guard: Speaker = { name: 'フェスラー国境警備隊', side: 'guard' },
  pilot: Speaker = { name: darkTumbler, side: 'army' },
  command: Speaker = { name: 'N◎VA軍管制', side: 'army' },
  gang: Speaker = { name: 'LIMITS の無線', side: 'limits' },
  head: Speaker = { name: 'LIMITS ヘッド', side: 'limits' },
  crew: Speaker = { name: '狂走會の無線', side: 'shinsei' },
  hans: Speaker = { name: '“狂戦士”ハンス', side: 'shinsei' },
  queen: Speaker = { name: '“スピードクィーン”キャサリン', side: 'shinsei' },
  oni: Speaker = { name: '鬼道“鬼の”真也', side: 'shinsei' },
  driver: Speaker = { name: '一般車', side: 'civilian' }

export { leon, tuner }

// Each of these roles has a recording for every line. Background radio and traffic stay text-only.
export const voicedSpeakers = new Set([period, leon, tuner, destruct, miroir, rei, pilot, head, hans, queen, oni])

/** The driver's name shown for each kind of traffic car */
export const voices: Record<Voice, string> = {
  car: '一般車',
  taxi: 'ロボタク',
  limo: 'VIP リムジン',
  truck: 'トラック',
  tanker: 'タンクローリー',
  army: '軍のトラック',
  bus: '連絡バス',
  gold: '金色のトラック',
  armored: '紅蓮の輸送車',
  escort: '紅蓮の護衛',
  bike: 'バイク',
}

export const chats = {
  // --- the crew: the run, the sections, the gates --------------------------------------------------------
  reverse: { who: rei, lines: ['速い奴を捕まえるには、もっと速い奴が必要でな'], urgent: true },
  countdown: { who: period, lines: ['空港で待つ。手ぶらで来るなよ'], urgent: true, once: true },
  // A run with a hidden mode (not invincible): the boss, then the member the mode suits (modeLines)
  modeStart: { who: period, lines: ['今夜は特別な走りを見せてもらう'], once: true },
  modeBreakthrough: { who: destruct, lines: ['そうだ、まとめてこじ開けろ!'], once: true },
  modeEscape: { who: tuner, lines: ['限界を超えるよ。ハンドル、離さないで！'], once: true },
  modeJudgment: { who: destruct, lines: ['連鎖が切れない。根こそぎ行け'], once: true },
  modeOracle: { who: leon, lines: ['吸い放題だ。輸送車も丸ごと行ける'], once: true },
  tutorial: { who: tuner, lines: ['横をかすめるだけで財布は抜ける'], once: true },
  dak: { who: leon, lines: ['受け取った。足が付かないようにしておく', 'いい額だ。今夜のうちに洗っておく'] },
  dakTime: { who: period, lines: ['時間を買った。無駄にするな'] },
  dakClose: { who: tuner, lines: ['心臓に悪いって。次はもう少し早く来て'] },
  midnight: { who: leon, lines: ['ここから先は交通機動隊の縄張りだ'], once: true },
  tunnel: { who: tuner, lines: ['トンネルは圏外。自分の目で走って！'], urgent: true, once: true },
  tunnelOut: { who: leon, lines: ['電波が戻った。手配も少し薄れたぞ'], once: true },
  convoy: { who: destruct, lines: ['紅蓮の輸送車だ。張り付いて吸い尽くせ'], once: true },
  convoyEscort: { who: { name: voices.escort, side: 'civilian' }, lines: ['輸送車、異常なし。引き続き警戒する'], once: true },
  // Entering the sections of the phase 8 route (the branch boards announce the exits, the log does not)
  gateFork: { who: miroir, lines: ['右は公国の検問だよ。直進は房総幹線道！'], urgent: true, once: true },
  gateClosed: { who: miroir, lines: ['公国への道は通行止め。幹線道を直進だよ！'], once: true },
  gateApproach: { who: tuner, lines: ['連絡路に入ったよ。トンネルを抜けたら正門！'], urgent: true, once: true },
  gateExit: { who: leon, lines: ['出口だ！　右に切って房総幹線道に戻るぞ'], urgent: true, once: true },
  gateOpen: { who: miroir, lines: ['はい、停車！　積み荷を拝見。え、俺？　門だよ！'], urgent: true, once: true },
  guardLaunch: { who: guard, lines: ['正門突破を確認！　女大公の名において停車せよ！'], urgent: true, once: true },
  guardAim: { who: tuner, lines: ['光の帯から横に抜けて！　一発で車体が半壊するよ'], once: true },
  guardLoot: { who: leon, lines: [`公国内はテザーもかすめ取りも${cityCopperMultiplier}倍だぞ！`], once: true },
  guardFire: { who: guard, lines: ['警告射撃を続行。公国臣民を巻き込むな', 'アルドラ様の親衛隊だぞ！　車一台、止めてみせろ！'], cool: 25 },
  guardRecall: { who: guard, lines: ['領境に到達。追跡を終了、正門へ帰投せよ'], urgent: true, once: true },
  gateReturn: { who: miroir, lines: ['本線まで逃げたか！　俺にも車輪が欲しいねえ'], once: true },
  trunk: { who: miroir, lines: ['幹線道へ直進か。お行儀がいいねえ！'], once: true },
  temple: { who: leon, lines: ['沖の浮島が光ってる。見とれるなよ'], once: true },
  undersea: { who: leon, lines: ['館山港の下へ潜る。海底トンネルだ'], once: true },
  base: { who: leon, lines: ['地上に出た。ここから先は軍の庭だ'], once: true },
  airport: { who: period, lines: ['水素プラントは過ぎた。滑走路の灯を追え'], once: true },
  roadblockAhead: { who: leon, lines: ['前に検問だ。開いてる車線を探せ'], cool: 30 },
  roadblockArmy: { who: leon, lines: ['基地の検問は装甲車だ。止まるなよ'], cool: 30 },
  roadblockClear: { who: destruct, lines: ['いい抜け方だ。連中の顔が見たいね'], cool: 30 },
  nitroEmpty: { who: tuner, lines: ['ニトロは空。溜まるまで我慢して'], cool: 25 },
  nitroFull: { who: tuner, lines: ['ニトロ満タン！　ケチらず使いな！'], cool: 40 },
  damage: { who: tuner, lines: ['フレームが鳴いてる。もうぶつけないで', '壊すなって言ったでしょ！　足回りが死ぬよ'], cool: 15 },
  lastSeconds: { who: period, lines: ['時間がない。寄り道は捨てろ'], cool: 30 },
  topCombo: { who: destruct, lines: ['いい流れだ。その調子で剥ぎ取れ'], cool: 20 },
  topMulti: { who: period, lines: ['上等だ。今夜の稼ぎ頭はお前だ'], once: true },
  jackpot: { who: destruct, lines: ['紅蓮の荷は全部頂いた。最高だ'] },
  goldTruck: { who: leon, lines: ['金色のトラックだ。荷は倍の値がつく'], once: true },
  houndDown: { who: destruct, lines: ['ハウンドが一台転がった。いい音だ'], cool: 25 },
  houndGone: { who: leon, lines: ['振り切ったな。今のうちに稼げ'], cool: 25 },
  // Added by kaze: a pursuer still close as a cut ends, so it reads as having chased the car over the road skipped
  cutChase: { who: destruct, lines: ['まだ食らいついてくる。しつこいね'], cool: 20 },
  tumblerHint: { who: leon, lines: ['速さじゃ負ける。紅蓮の輸送車を探せ！'], urgent: true, once: true },
  tumblerLure: { who: leon, lines: ['輸送車の前に出ろ！　奴を突っ込ませるんだ'], urgent: true, once: true },
  tumblerImpact: { who: leon, lines: ['ジェットが止まった！　今だ、ニトロを使え！'], urgent: true },
  tumblerGone: { who: leon, lines: ['軍の試作車をちぎったぞ。もう後ろは気にするな'], once: true },
  tumblerDown: { who: destruct, lines: ['おい、あの分厚い装甲ごと転がしやがった！'], once: true },
  goal: { who: period, lines: ['上出来だ。今夜はこれで XYZ'], urgent: true },
  busted: { who: period, lines: ['捕まったか。手持ちは諦めろ'], urgent: true },
  wrecked: { who: tuner, lines: ['車は直しとく。次は壊さないでよ'], urgent: true },

  // --- BLAKK HOUND -------------------------------------------------------------------------------------------
  heat4: { who: patrol, lines: ['機装対策課に出動を要請する'], once: true },
  reiFirst: { who: rei, lines: ['その走り、キャノンボールだな!', 'やっと尻尾を出したな、キャノンボール'], once: true },
  reiHeat: { who: rei, lines: ['派手に稼ぐじゃねえか。もっと車を回すぞ', '盗った分だけ、こっちの車も増えるぜ'], cool: 15 },
  reiArmored: { who: rei, lines: ['機装を呼んだ。ここからは手加減なしだ'], once: true },
  armyRadio: { who: leon, lines: ['妙だな……軍の回線が騒がしくなってきた'], once: true, urgent: true },
  reiStandBy: { who: rei, lines: ['全車に通達！　これ以上、奴を刺激するな！'], once: true, urgent: true },
  armyRumour: { who: period, lines: ['おいおい、まさかアレを出す気か？'], once: true, urgent: true },
  armyClearance: { who: command, lines: ['目標、最終防衛線を突破。実戦試験を許可する'], once: true, urgent: true },
  duelAlarm: { who: rei, lines: ['おい、待て！　軍の出る幕じゃねえぞ！'], urgent: true },
  duelWarning: { who: tuner, lines: ['嘘でしょ……鳴雷のリミッターが外れてる'], urgent: true },
  duelGo: { who: period, lines: ['いい機会だ。お前が本物のカゼか、見せてもらおう'], urgent: true },
  reiWithdraw: { who: rei, lines: ['ブラックハウンド全車撤退！　巻き込まれるぞ！'], once: true, urgent: true },
  reiPatrol: { who: rei, lines: ['巡回中の車も回せ。挟み込むぞ'], cool: 20 },
  reiDrone: { who: rei, lines: ['SSS のドローンか。手柄は渡さねえ'], cool: 30 },
  reiBoxed: { who: rei, lines: ['囲んだ! そのまま車線ごと押さえろ', '逃げ道はふさいだ。観念して止まれ'], cool: 10 },
  reiJammed: { who: rei, lines: ['くそっ、計器が真っ暗だ! 電子戦か', 'メモリがいりゃ、こんな妨害すぐ破るのに'], cool: 10 },
  reiBreakout: { who: rei, lines: ['体当たりで抜けやがった！　何者だ！'], cool: 10 },
  reiTakedown: { who: rei, lines: ['一台やられた! 隊員は無事か!', 'ウチの車を潰しやがったな…高くつくぞ'], cool: 8 },
  reiEscaped: { who: rei, lines: ['振り切られた? 交機は何してる!', 'ちっ、逃げ足だけは一級品だな'], cool: 10 },
  reiLost: { who: rei, lines: ['見失った…まだ近くにいるはずだ'], cool: 30 },
  reiRoadblock: { who: rei, lines: ['この先は検問だ。止まるなら今だ', '検問だ。抜けられるもんなら抜けてみろ'], cool: 30 },
  reiRoadblockPassed: { who: rei, lines: ['検問を抜けた!? どこを通りやがった'], cool: 30 },
  reiBarricade: { who: rei, lines: ['バリケードごと押し通るかよ、普通!'], cool: 30 },
  reiSearchlight: { who: rei, lines: ['ライトに入ったな。位置は押さえた'], cool: 10 },
  reiTunnel: { who: rei, lines: ['トンネルに逃げ込む気か。出口で待つ'], once: true },
  reiGang: { who: rei, lines: ['LIMITS ごとまとめて引っ張ってやる'], once: true },
  reiBusted: { who: rei, lines: ['確保! 調書はオレが書いてやる', 'ゲームセットだ。続きは取調室でな'], urgent: true },

  // --- N◎VA army -------------------------------------------------------------------------------------------
  tumblerLaunch: { who: pilot, lines: ['了解。ジェット点火。狩りを始める'], once: true, urgent: true },
  tumblerJammed: { who: pilot, lines: ['管制、妨害を受けた。目視で追跡を続ける'], cool: 10, urgent: true },
  tumblerCapture: { who: pilot, lines: ['目標を確保。管制、走行試験の記録を止めろ'], urgent: true },

  // --- the street gang LIMITS ------------------------------------------------------------------------------
  limits: { who: destruct, lines: ['後ろに LIMITS だ。煽られても焦るな'], once: true },
  limitsHead: { who: head, lines: ['いい車だな。この道の主に挨拶しな'], once: true },
  limitsCrew: { who: gang, lines: ['お宝カー発見! 囲んで遊ぼうぜ'], once: true },
  limitsTaunt: { who: gang, lines: ['おっせえな! 道を空けろよ、お宝カー'] },
  limitsPassing: { who: gang, lines: ['まぶしいか? 前が詰まってんだよ'], cool: 14 },
  limitsHorn: { who: gang, lines: ['プップー! 聞こえてんだろ?'], cool: 14 },
  limitsSqueeze: { who: gang, lines: ['ほらほら、壁が近いぜ?'], cool: 12 },
  limitsHeadSqueeze: { who: head, lines: ['端に寄れ。そこがお前の居場所だ'], cool: 14 },
  limitsBrake: { who: gang, lines: ['前、急に止まりまーす!'], cool: 12 },
  limitsGauge: { who: gang, lines: ['財布、もうすぐこっちのもんだ'], cool: 15 },
  limitsHeadUp: { who: head, lines: ['ガキどもは下がってな。俺がやる'] },
  headUp: { who: destruct, lines: ['金の目が前に出た。ヘッドのお出ましだ'] },
  limitsDown: { who: gang, lines: ['ダチがやられた! 許さねえ!'], cool: 8 },
  limitsBarricade: { who: gang, lines: ['なんでここにハウンドがいんだよ!'], cool: 10 },
  limitsEmptied: { who: gang, lines: ['俺らの稼ぎを吸うんじゃねえ!'], cool: 8 },
  limitsHeadDown: { who: head, lines: ['この俺が…ただじゃ済まさねえぞ'] },
  limitsHeadDownGang: { who: gang, lines: ['ヘッドがやられた! ずらかれ!'] },
  limitsShaken: { who: destruct, lines: ['振り切った。今ごろ連中は大荒れだ'] },
  limitsShakenGang: { who: gang, lines: ['はあ!? 速すぎだろ、あの車!'] },
  limitsCrushed: { who: destruct, lines: ['LIMITS を返り討ちか。今夜の噂になるぞ'] },
  limitsCrushedGang: { who: gang, lines: ['覚えてろ! 次は百台で来るからな!'] },
  limitsToll: { who: gang, lines: ['通行料はもらった。また遊ぼうぜ'] },
  limitsTollNitro: { who: head, lines: ['金が無いならニトロで払いな'] },
  limitsBored: { who: gang, lines: ['つまんねえ車だ。行くぞ、野郎ども'] },
  limitsBoredHead: { who: head, lines: ['もういい。もっと美味い獲物を探す'] },

  // --- the biker union 新星狂走會 and its head 鬼道“鬼の”真也 (few words, cold) ------------------------------
  shinsei: { who: destruct, lines: ['前で族が道をふさいでる。新星狂走會だ'] },
  shinseiCall: { who: crew, lines: ['どけどけ! 狂走會のお通りだ'] },
  shinseiHans: { who: hans, lines: ['ハッハァ! 潰れろ、潰れちまえ!'] },
  shinseiQueen: { who: queen, lines: ['のろまね。その車、私が止めてあげる'] },
  shinseiQueenGone: { who: queen, lines: ['つまらない。房総の道で待ってるわ'] },
  shinseiBreach: { who: destruct, lines: ['抜けた! 狂走會の壁を突破だ'] },
  shinseiSmashed: { who: destruct, lines: ['狂走會を全員転がしたか。今夜は荒れるぞ'] },
  shinseiWrecked: { who: tuner, lines: [`車がボコボコ！　${ghostGate}まで持たせて`] },
  shinseiGone: { who: destruct, lines: ['連中、引き上げていく。命拾いしたな'] },
  oniApproach: { who: oni, lines: ['今夜この道は狂走會が貸し切った', '…来たか。道は空けん'] },
  oniRolling: { who: oni, lines: ['囲め。速さはいらん、壊せ', '一台も通すな'] },
  oniHit: { who: oni, lines: ['…脆いな', 'もっと削れ', '止まるまで当てろ'] },
  oniDown: { who: oni, lines: ['一台転んだ程度で騒ぐな', '…やるな'] },
  oniHans: { who: oni, lines: ['ハンス、好きに暴れろ'] },
  oniHansDown: { who: oni, lines: ['ハンスを止めたか。…覚えておく'] },
  oniQueen: { who: oni, lines: ['キャサリン、遊んでやれ'] },
  oniQueenDown: { who: oni, lines: ['女王を転がしたか。借りは返す'] },
  oniBreach: { who: oni, lines: ['…抜けたか。顔は覚えた', '通したのは今夜だけだ'] },
  oniSmashed: { who: oni, lines: ['…全員か。名前を聞いておこう'] },
  oniWrecked: { who: oni, lines: ['十分だ。引き上げろ'] },
  oniGone: { who: oni, lines: ['飽きた。散れ'] },

  // --- the drivers of the traffic: low, at most once per car for each kind of reaction ---------------------
  civSkim: {
    who: driver,
    lines: ['あれ? 今、財布が軽くなったような', '横を抜けた車に何か抜かれた!'],
    low: true,
    cool: 6,
    by: {
      taxi: ['乗客の口座に不正アクセスを検知'],
      limo: ['今の車を追いなさい! 財布が!'],
      truck: ['運賃の入金が消えた!? 冗談だろ'],
      tanker: ['燃料代まで抜く気かよ…'],
      army: ['軍の車両に手を出すとはいい度胸だ'],
      bus: ['こちら連絡バス、不審車両と接触!'],
      gold: ['積み荷に触るな! クビが飛ぶんだ!'],
      bike: ['あぶねっ! バイクなめんなよ!'],
    },
  },
  civNear: {
    who: driver,
    lines: ['うわっ、ミラーを持ってかれる!', '危ねえ! どこ見て走ってんだ!'],
    low: true,
    cool: 6,
    by: { taxi: ['接近警報。車間を保ってください'], bike: ['風圧で倒れるかと思った…'] },
  },
  civNeuro: {
    who: driver,
    lines: ['今の何センチ!? 寿命が縮んだ…'],
    low: true,
    cool: 8,
    by: { taxi: ['警告。車間が近すぎます'] },
  },
  civTether: {
    who: driver,
    lines: ['関わりたくない。車線を変えよう', '口座の残高が減ってく! 何これ!?'],
    low: true,
    cool: 6,
    by: {
      taxi: ['危険を検知しました。減速します'],
      limo: ['運転手、振り切りなさい! 早く!'],
      truck: ['おい、横に張り付くな!'],
      tanker: ['水素を積んでるんだぞ! 近寄るな!'],
      army: ['基地に通報する。ナンバーは控えた'],
      bus: ['お客様、揺れますのでおつかまりください'],
      gold: ['荷台に張り付かれた! 誰か止めろ!'],
      armored: ['横に張り付かれた！　積み荷が狙われてる！'],
      bike: ['離れろ! こっちは二輪だぞ!'],
    },
  },
  civSwerve: { who: driver, lines: ['寄せてやる! 吸えるもんなら吸ってみろ'], low: true, cool: 8 },
  civEscort: { who: driver, lines: ['護衛対象から離れろ。警告はしたぞ'], cool: 10 },
  civEmpty: {
    who: driver,
    lines: ['全部持っていかれた…ローンが…'],
    low: true,
    cool: 6,
    by: {
      taxi: ['乗客の残高がゼロになりました'],
      bus: ['運行費が…営業所に何て言えば'],
      gold: ['荷台が空っぽだ…会社にどう言えば'],
      armored: ['積み荷が全部消えた!? 始末書だ…'],
    },
  },
  civRear: {
    who: driver,
    lines: ['ぶつけといて逃げる気か!', '当て逃げだ! ナンバーは見たぞ'],
    low: true,
    cool: 8,
    by: { taxi: ['衝突を検知。通報しました'] },
  },
  civCop: { who: driver, lines: ['警察が突っ込んできた! 保険きくの!?'], low: true, cool: 8 },
  civGang: { who: driver, lines: ['ギャングに追突された! 最悪だ'], low: true, cool: 8 },
} satisfies Record<string, Chat>

export type ChatKey = keyof typeof chats

/** The log's line when a section begins. A new section does not compile until it has an entry here (null = silent) */
export const sectionLines: Record<SectionId, ChatKey | null> = {
  kisara: null,
  midnight: 'midnight',
  trunk: 'trunk',
  temple: 'temple',
  undersea: 'undersea',
  base: 'base',
  airport: 'airport',
}

/** The crew's line on a run with a hidden mode, after modeStart (a run that is invincible or has no mode hears none) */
export const modeLines: Record<CannonballMode, ChatKey> = {
  breakthrough: 'modeBreakthrough',
  escape: 'modeEscape',
  judgment: 'modeJudgment',
  oracle: 'modeOracle',
}

/** Added by shinsei: what the union's head 鬼道“鬼の”真也 speaks about. run.ts spaces his lines out (crew.queue) */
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

export const bossLines: Record<BossKey, ChatKey> = {
  approach: 'oniApproach',
  rolling: 'oniRolling',
  hit: 'oniHit',
  down: 'oniDown',
  hans: 'oniHans',
  hansDown: 'oniHansDown',
  queen: 'oniQueen',
  queenDown: 'oniQueenDown',
  breach: 'oniBreach',
  smashed: 'oniSmashed',
  wrecked: 'oniWrecked',
  gone: 'oniGone',
}
