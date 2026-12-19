import articles from './articles.json'

export const pageSeconds = 30
export const storyCount = articles.length

const schedule = articles.map((article, index) => ({ article, issue: index + 1 }))
export type Page = (typeof schedule)[number]

export function pageAt(seconds: number) {
  return schedule[Math.floor(seconds / pageSeconds) % schedule.length]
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
