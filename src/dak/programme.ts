import articles from './articles.json'

export const pageSeconds = 8
export const fadeSeconds = 1.2
export const storyCount = articles.length

const schedule = articles.map((article, index) => ({ article, issue: index + 1 }))
export type Page = (typeof schedule)[number]

export function heistEdition(take: number): Page {
  return {
    issue: storyCount + 1,
    article: {
      image: 154, section: '事件', headline: '高速強奪の一夜',
      title: 'ハーポの走り屋、六区に帰還！\n一夜で ' + take + ' C を持ち帰る',
      body: '昨夜、木更タタラ街を出た一台のスポーツカーが、夜明けとともにアサクサ六区の話題をさらった。\nカッパー両替所では開店前から計数機が悲鳴を上げたという。「あのエンジンの音がしたら予備の機械を出すよ」と窓口の係員。\nハーポ・ドライブの店頭では、早くも次の記録を狙う挑戦者が順番を待っている。',
      via: '六区通信　臨時増刊',
    },
  }
}

// Work from the world clock so a suspended tab can resume mid-transition.
export function broadcastAt(seconds: number, extra?: Page) {
  const index = Math.floor(seconds / pageSeconds) % storyCount
  const at = (i: number) => extra && i % 4 === 0 ? extra : schedule[i]
  const current = at(index)
  const next = at((index + 1) % storyCount)
  const elapsed = seconds % pageSeconds
  const t = Math.max(0, 1 - (pageSeconds - elapsed) / fadeSeconds)
  const fade = t * t * (3 - 2 * t)
  return { current, next, fade, progress: elapsed / pageSeconds, selected: fade < 0.5 ? current : next }
}

// Avoid stranded punctuation, split Latin words and breaks inside short Japanese compounds.
function canBreak(left: string, right: string) {
  if (/[「『（【“〈《]/.test(left) || /[、。！？!?」』）】”〉》っゃゅょぁぃぅぇぉッャュョァィゥェォー…・]/.test(right))
    return false
  return !/[A-Za-z0-9]{2}|[ァ-ヺー]{2}|[一-龯]{2}/.test(left + right)
}

// Keep line breaks independent of the device's Japanese font.
function wrap(paragraph: string, columns: number) {
  const lines: string[] = []
  const chars = Array.from(paragraph)
  for (let start = 0; start < chars.length;) {
    let end = start
    let width = 0
    while (end < chars.length) {
      width += /[ -~]/.test(chars[end]) ? 0.6 : 1
      if (width > columns) break
      end++
    }
    if (end < chars.length) {
      const limit = end
      while (end > start && !canBreak(chars[end - 1], chars[end])) end--
      // A name longer than a line still has to advance.
      if (end === start) end = limit
    }
    lines.push(chars.slice(start, end).join(''))
    start = end
  }
  return lines
}

// Start with the largest type that could fit the available area. Account for
// paragraph endings and punctuation when fitting the actual lines.
export function typeset(text: string, width: number, height: number) {
  const paragraphs = text.split(/\n+/)
  const leading = 1.38
  const start = Math.ceil(Math.sqrt((width * height) / (text.length * leading))) + 3
  for (let size = start; ; size--) {
    const columns = Math.max(1, Math.floor(width / size))
    const lines = paragraphs.flatMap((p) => wrap(p, columns))
    const step = Math.round(size * leading)
    if (lines.length * step <= height || size === 1) return { lines, size, step }
  }
}
