import { isPerson, people, type Person } from './people.ts'

// The street only shares stories. Starting a game still checks the pavement alone.
type Line = readonly [speaker: string, speech: string, seat?: number]
export const stories = {
  ...people,
  guitar: [
    ['楽器店の店主', 'おっ、そいつが気になるかい？'],
    ['楽器店の店主', 'クインシー・ジョーンズの音を再現したブースターだ。いい伸びだろ？'],
    ['楽器店の店主', 'そういや、ハーポに入り浸ってる走り屋が妙なことを言ってたな。'],
    ['楽器店の店主', '通りの星をクインシー・ジョーンズだけ、全部光らせてから『KAZEになれ』をやると、'],
    ['楽器店の店主', 'ニトロの効きが三倍になるんだと。'],
    ['楽器店の店主', '……そいつ、うちのブースターを車に積む気じゃねえだろうな。'],
  ],
  baker: [
    ['屋台のドロイド', 'オ客サン、度胸アリマスネ。'],
    ['屋台のドロイド', '度胸トイエバ、昔ノ結城あや親衛隊ハ凄カッタ。'],
    ['屋台のドロイド', 'ライブニ遅刻シソウニナッテ、検問ヲ突ッ切ッタ奴マデイタトカ。'],
    ['屋台のドロイド', '今デモ『KAZEになれ』デ、結城あやノ星ダケ全部光ラセルト、ソノ時ノ走リガ再現デキルソウデスヨ。'],
    ['屋台のドロイド', '検問モ追手モ、マトメテ吹ッ飛バス。'],
    ['屋台のドロイド', '……ワタシモ当時ハ親衛隊デシタ。'],
  ],
  guests: [
    ['客Ａ', 'お前、昨日のハーポの『KAZEになれ』の記録、どうやって出したんだよ。', 0],
    ['客Ｂ', 'アイリーン・タミヤ。', 1],
    ['客Ａ', 'は？', 0],
    ['客Ｂ', '表の星だよ。\nアイリーン・タミヤのだけ\n全部点けて走ってみな。', 1],
    ['客Ｃ', 'あー、あれか。12秒もコンボが切れないってやつ？', 2],
    ['客Ｄ', 'ニトロ吹かせば、ちょっと離れた車からもかっぱげるらしいぜ。', 3],
    ['客Ｂ', '……おい、声でけえよ。', 1],
  ],
  busy: [['カッパー両替 ｜ 自動応答', '現在、両替業務を停止しております。']],
  exchange: [
    ['窓口の奥 ｜ 係員Ａ', '……またあの客かよ。今日は何カッパー持ってきた？'],
    ['窓口の奥 ｜ 係員Ｂ', '数えてられるかよ。計数機が焼けちまう。'],
    ['窓口の奥 ｜ 係員Ａ', 'どうやって稼いでんだ？'],
    ['窓口の奥 ｜ 係員Ｂ', 'ハーポの『KAZEになれ』だとさ。アマデウスの星だけ全部点けてから走るんだと。'],
    ['窓口の奥 ｜ 係員Ａ', 'それだけで？'],
    ['窓口の奥 ｜ 係員Ｂ', '輸送車一台、ひと吸いでスッカラカン。ニューロの稼ぎは九倍だってよ。'],
    ['窓口の奥 ｜ 係員Ａ', '……おい、外のマイク入ってねえか？'],
  ],
  eye: [
    ['検眼記録 ｜ 患者名非公開', '先生、どうもこの眼、おかしいんですよ。'],
    ['検眼記録 ｜ 医師', 'どんな症状だ？'],
    [
      '検眼記録 ｜ 患者',
      'ハーポで DEAD SIGNAL をやってたら、MP21を一発撃っただけで、目の前のゾンビが全部消えちまうんです。',
    ],
    ['検眼記録 ｜ 医師', 'たまにはあるだろう。'],
    ['検眼記録 ｜ 患者', 'いや、撃つたびにですよ。巨鬼まで一発で。'],
    ['検眼記録 ｜ 医師', '……あんた、ここへ来る前にブルーベリーの星を四つ、光らせなかったか？'],
    ['検眼記録 ｜ 患者', 'ええ。他の星は全部消して。'],
    ['検眼記録 ｜ 医師', 'なら正常だ。次の患者さん。'],
  ],
} as const satisfies Record<string, readonly Line[]>

export type Story = keyof typeof stories
export type FixedStory = Exclude<Story, Person>
export type Page = { story: Story; index: number; heist?: number }
export function currentLine({ story, index, heist }: Page): Line {
  if (heist && story === 'busy') return ['カッパー両替 ｜ 係員Ａ', '昨夜の強奪、聞いたか？　' + heist + ' Cだぞ。計数機が止まっちまった！']
  if (heist && story === 'exchange' && !index) return ['窓口の奥 ｜ 係員Ａ', '昨夜の走り屋が来たぞ。今度は' + heist + 'カッパーだって？']
  return stories[story][index]
}

export type Visit = {
  orders: number
  called: boolean
  examined: boolean
  nextRumor: Partial<Record<Person, 0 | 1>>
  page: Page | null
}

export const firstVisit: Visit = { orders: 0, called: false, examined: false, nextRumor: {}, page: null }
export type Action = Exclude<Story, 'busy'> | 'order' | 'examined' | 'close' | 'next'

export function talk(state: Visit, action: Action): Visit {
  const { orders, page } = state
  // Count only direct conversations. A timeout or a walk away must never consume the other rumor.
  if (isPerson(action)) {
    const index = state.nextRumor[action] ?? 0
    return {
      ...state,
      page: { story: action, index },
      nextRumor: { ...state.nextRumor, [action]: index === 0 ? 1 : 0 },
    }
  }
  switch (action) {
    case 'order':
      // Keep serving all three fillings even after the droid starts talking.
      return { ...state, orders: orders + 1, page: orders === 3 ? { story: 'baker', index: 0 } : page }
    case 'examined':
      return { ...state, examined: true }
    case 'close':
      return page ? { ...state, page: null } : state
    case 'next':
      if (!page) return state
      if (isPerson(page.story)) return { ...state, page: null }
      return { ...state, page: page.index + 1 < stories[page.story].length ? { ...page, index: page.index + 1 } : null }
    case 'exchange':
      if (!state.called) return { ...state, called: true, page: { story: 'busy', index: 0 } }
  }
  if ((action === 'baker' && orders < 4) || (action === 'eye' && !state.examined)) return state
  if (page?.story === action) return talk(state, 'next')
  return { ...state, page: { story: action, index: 0 } }
}
