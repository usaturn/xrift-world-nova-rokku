import articles from './articles.json'

export const pageSeconds = 9
export const storyCount = articles.length

export interface Page {
  article: (typeof articles)[number]
  issue: number
  number: number // 0 is the cover
  pages: number
  lines: string[]
}

// Avoid stranded punctuation, split Latin words and breaks inside short Japanese compounds.
function canBreak(left: string, right: string) {
  if (/[「『（【“〈《]/.test(left) || /[、。！？!?」』）】”〉》っゃゅょぁぃぅぇぉッャュョァィゥェォー…・]/.test(right))
    return false
  return !/[A-Za-z0-9]{2}|[ァ-ヺー]{2}|[一-龯]{2}/.test(left + right)
}

// Keep line and page breaks independent of the device's Japanese font.
function wrap(paragraph: string) {
  const lines: string[] = []
  const chars = Array.from(paragraph)
  for (let start = 0; start < chars.length;) {
    let end = start
    let width = 0
    while (end < chars.length) {
      width += /[ -~]/.test(chars[end]) ? 0.6 : 1
      if (width > 18) break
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

const schedule: Page[] = articles.flatMap((article, i) => {
  const body = article.body.split(/\n+/).flatMap(wrap)
  const pages = Math.ceil(body.length / 4)
  const story = { article, issue: i + 1, pages }
  const parts = [{ ...story, number: 0, lines: article.title.split('\n') }]
  // Balance the body pages so the last screen doesn't hold a lone line.
  let start = 0
  for (let number = 1; number <= pages; number++) {
    const end = Math.ceil((number * body.length) / pages)
    parts.push({ ...story, number, lines: body.slice(start, end) })
    start = end
  }
  return parts
})

export function pageAt(seconds: number) {
  return schedule[Math.floor(seconds / pageSeconds) % schedule.length]
}
