import { plate, surface, text, type Pen } from '../stream/art'
import type { Figure, GuideItem, GuideSection } from './guides'
import type { Theme } from './theme'

// How-to pages share the poster's 1600 x 880 canvas. On phones only the middle strip is in view,
// so portrait pages use one narrow column there and simply have more pages.

export type Rect = { x: number; y: number; w: number; h: number }

export const menuTitles = { modes: '走行モード', orders: '特別依頼', garage: '塗装・BGM', collection: '解放一覧', ranking: 'ランキング' }
export type MenuPage = keyof typeof menuTitles
export const menuPages = Object.keys(menuTitles) as MenuPage[]

export const posterSize = { width: 1600, height: 880 }
/** Metres per canvas pixel on the cabinet (the poster plane is 3.86 m wide) */
export const metre = 3.86 / posterSize.width

const ivory = '#fff1ce',
  mint = '#63ffe1',
  red = '#ff402f',
  gold = '#ffd37b',
  ink = '#060e1a'

const face = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", Arial, sans-serif'
const font = (size: number) => `bold ${size}px ${face}`

/**
 * Where the poster's parts sit, in canvas pixels. The painter (poster.ts), the click targets and the shader's
 * START glow (Launcher.tsx) all read these, so a drawn button and its click target cannot drift apart.
 * On phones only the strip x 500..1100 is in view.
 */
export function posterLayout(portrait: boolean, showMenu: boolean) {
  const base = portrait
    ? {
        shop: null,
        logo: { x: 500, y: 122, w: 600, h: 236 },
        band: { x: 500, y: 366, w: 600, h: 50 },
        start: { x: 500, y: 428, w: 398, h: 76 },
        howto: { x: 914, y: 428, w: 186, h: 76 },
        line: { x: 500, y: 516, w: 600, h: 32 },
        strip: { x: 500, y: 556, w: 600, h: 58 },
        history: { x: 500, y: 626, w: 600, h: 178 },
        wallet: { x: 500, y: 812, w: 600, h: 56 },
      }
    : {
        shop: { x: 50, y: 34, w: 420, h: 52 },
        // Below the game selector strip (y 8..138): the logo plane ignores raycasts, so a logo drawn over ◀ or a tab would
        // look like the poster while a press switched games
        logo: { x: 40, y: 140, w: 820, h: 294 },
        band: { x: 60, y: 452, w: 770, h: 84 },
        start: { x: 60, y: 632, w: 536, h: 108 },
        howto: { x: 618, y: 632, w: 212, h: 108 },
        line: { x: 60, y: 772, w: 770, h: 52 },
        strip: { x: 900, y: 150, w: 656, h: 64 },
        history: { x: 1130, y: 560, w: 426, h: 228 },
        wallet: { x: 60, y: 552, w: 770, h: 56 },
      }
  if (!showMenu) return { ...base, menu: undefined }

  // Keep the star band above START, separate from the route and the extra KAZE controls.
  return portrait
    ? {
        ...base,
        logo: { x: 500, y: 118, w: 600, h: 120 },
        strip: { x: 500, y: 240, w: 600, h: 44 },
        band: { x: 500, y: 390, w: 600, h: 50 },
        start: { ...base.start, y: 448 },
        howto: { ...base.howto, y: 448 },
        line: { ...base.line, y: 534 },
        menu: {
          modes: { x: 500, y: 296, w: 292, h: 86 },
          orders: { x: 808, y: 296, w: 292, h: 86 },
          garage: { x: 500, y: 578, w: 192, h: 70 },
          collection: { x: 704, y: 578, w: 192, h: 70 },
          ranking: { x: 908, y: 578, w: 192, h: 70 },
        },
        history: { x: 500, y: 656, w: 600, h: 152 },
        wallet: { x: 500, y: 816, w: 600, h: 54 },
      }
    : {
        ...base,
        menu: {
          modes: { x: 60, y: 448, w: 376, h: 112 },
          orders: { x: 454, y: 448, w: 376, h: 112 },
          collection: { x: 1036, y: 718, w: 520, h: 68 },
          garage: { x: 1036, y: 798, w: 252, h: 66 },
          ranking: { x: 1304, y: 798, w: 252, h: 66 },
        },
        band: { x: 60, y: 570, w: 770, h: 48 },
        history: { x: 1036, y: 506, w: 520, h: 200 },
        wallet: { x: 1036, y: 440, w: 520, h: 52 },
      }
}

export function guideButtons(portrait: boolean) {
  return portrait
    ? {
        close: { x: 900, y: 14, w: 200, h: 70 },
        prev: { x: 500, y: 790, w: 190, h: 76 },
        next: { x: 910, y: 790, w: 190, h: 76 },
      }
    : {
        close: { x: 1290, y: 18, w: 250, h: 74 },
        prev: { x: 60, y: 788, w: 300, h: 76 },
        next: { x: 1240, y: 788, w: 300, h: 76 },
      }
}

type Spec = { left: number; top: number; width: number; height: number; columns: number; gap: number }
type Sizes = { body: number; line: number; heading: number; head: number; item: number; section: number; indent: number }

const spec = (portrait: boolean): Spec =>
  portrait
    ? { left: 492, top: 152, width: 616, height: 628, columns: 1, gap: 0 }
    : { left: 60, top: 124, width: 700, height: 648, columns: 2, gap: 80 }
const sizes = (portrait: boolean): Sizes =>
  portrait
    ? { body: 28, line: 40, heading: 34, head: 52, item: 7, section: 18, indent: 30 }
    : { body: 31, line: 44, heading: 37, head: 58, item: 8, section: 22, indent: 34 }

type Segment = { text: string; color: string; x: number }
/** One placed row of a column; a `figure` fills its column by itself */
type Placed = { y: number; heading?: string; line?: Segment[]; bullet?: boolean; figure?: Figure }
export type GuideLayout = { pages: Placed[][][]; portrait: boolean }
/** Draws a section's figure into the column it was given */
export type FigurePainters = Partial<Record<Figure, (c: Pen, box: Rect) => void>>

// Line breaking for Japanese: never start a line with closing marks or small kana, never end one on
// an opening bracket, and keep Latin words and numbers whole.
const noStart = new Set(Array.from('、。，．,.)）」』】〕〉》！？!?ー…・：:；;%ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ'))
const noEnd = new Set(Array.from('(（「『【〔〈《'))
const latin = /[A-Za-z0-9.%×+\-/]/

function units(value: string) {
  const out: string[] = []
  for (const ch of Array.from(value)) {
    const last = out[out.length - 1]
    const tail = last?.slice(-1)
    if (last !== undefined && last.trim() && ((latin.test(ch) && latin.test(tail!)) || noStart.has(ch) || noEnd.has(tail!)))
      out[out.length - 1] = last + ch
    else out.push(ch)
  }
  return out
}

function wrap(c: Pen, runs: { text: string; color: string }[], size: number, width: number) {
  c.font = font(size)
  const lines: Segment[][] = []
  let line: Segment[] = [],
    x = 0
  for (const run of runs) {
    for (const unit of units(run.text)) {
      const w = c.measureText(unit).width
      if (!unit.trim()) {
        if (line.length) x += w
        continue
      }
      if (x + w > width && line.length) {
        lines.push(line)
        line = []
        x = 0
      }
      line.push({ text: unit, color: run.color, x })
      x += w
    }
  }
  if (line.length) lines.push(line)
  return lines
}

const runsOf = (item: GuideItem) =>
  typeof item === 'string'
    ? [{ text: item, color: ivory }]
    : [
        { text: item[0], color: gold },
        { text: '　' + item[1], color: ivory },
      ]

/**
 * Flow the sections into columns and pages. A heading stays with the start of its first paragraph, and a `whole`
 * section stays in one column
 */
export function layoutGuide(sections: readonly GuideSection[], portrait: boolean): GuideLayout {
  const c = surface(8, 8)
  const { width, height, columns: perPage } = spec(portrait)
  const s = sizes(portrait)
  const columns: Placed[][] = []
  let column: Placed[] = [],
    y = 0,
    current = ''
  // A section's figure takes the right-hand column of its page; on phones, a page of its own after the column.
  let pending: Figure | undefined
  const push = () => {
    columns.push(column)
    if (pending && (perPage === 1 || columns.length % perPage === 1)) {
      columns.push([{ y: 0, figure: pending }])
      pending = undefined
    }
  }
  // A section that runs on to the next page repeats its heading there. Within a page it simply flows on into the
  // next column, so a page never shows a heading twice.
  const breakColumn = () => {
    push()
    const fresh = columns.length % perPage === 0
    column = fresh ? [{ y: 0, heading: current + '（続き）' }] : []
    y = fresh ? s.head : 0
  }
  for (const section of sections) {
    current = section.heading
    const items = section.items.map((item) => wrap(c, runsOf(item), s.body, width - s.indent))
    const first = Math.min(items[0]?.length ?? 0, 2) * s.line
    // A whole section needs room for all of it (taller than a column, it starts a fresh one and runs on as usual).
    const need = section.whole
      ? items.reduce((sum, lines, i) => sum + (i > 0 ? s.item : 0) + lines.length * s.line, 0)
      : first
    // A figure's section starts in a page's left column, so the right one is free for the figure.
    const right = perPage > 1 && columns.length % perPage === 1
    if ((y > 0 && y + s.section + s.head + need > height) || (section.figure && right && column.length)) {
      push()
      column = []
      y = 0
    }
    if (section.figure) pending = section.figure
    if (y > 0) y += s.section
    column.push({ y, heading: section.heading })
    y += s.head
    items.forEach((lines, i) => {
      if (i > 0) y += s.item
      // Short paragraphs move whole; long ones may continue in the next column.
      const keep = (lines.length <= 4 ? lines.length : 2) * s.line
      if (i > 0 && y + keep > height) breakColumn()
      lines.forEach((line, k) => {
        if (y + s.line > height && column.length > 1) breakColumn()
        column.push({ y, line, bullet: k === 0 })
        y += s.line
      })
    })
    // On phones the figure follows its section straight away.
    if (pending && perPage === 1) {
      push()
      column = []
      y = 0
    }
  }
  if (column.length) push()
  if (pending) columns.push([{ y: 0, figure: pending }])
  const pages: Placed[][][] = []
  for (let i = 0; i < columns.length; i += perPage) pages.push(columns.slice(i, i + perPage))
  return { pages, portrait }
}

function button(c: Pen, r: Rect, label: string, filled: boolean, enabled = true) {
  c.save()
  c.globalAlpha = enabled ? 1 : 0.35
  plate(c, r.x, r.y, r.w, r.h, filled ? mint : '#071a24f0', 10)
  if (!filled) {
    c.strokeStyle = mint
    c.lineWidth = 4
    c.beginPath()
    c.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 9)
    c.stroke()
  }
  text(c, label, r.x + r.w / 2, r.y + r.h / 2 + 2, r.h * 0.46, filled ? ink : mint, r.w - 24, true)
  c.restore()
}

export function paintGuide(
  title: string,
  art: CanvasImageSource,
  layout: GuideLayout,
  page: number,
  theme?: Theme,
  figures: FigurePainters = {},
) {
  const heading2 = theme?.accent2 ?? mint,
    mark = theme?.accent ?? red
  const { portrait, pages } = layout
  const c = surface(posterSize.width, posterSize.height)
  c.drawImage(art, 0, 0, posterSize.width, posterSize.height)
  plate(c, 0, 0, posterSize.width, posterSize.height, '#030914ec')
  const { left, top, width, gap } = spec(portrait)
  const s = sizes(portrait)
  const buttons = guideButtons(portrait)
  const full = portrait ? { x: 500, w: 600 } : { x: 60, w: 1480 }
  // Header: tag, game title, page count and the way back.
  const tagW = portrait ? 150 : 170
  const tagY = portrait ? 18 : 22
  const tagH = portrait ? 62 : 66
  c.save()
  c.translate(full.x, tagY)
  c.transform(1, 0, -0.12, 1, 0, 0)
  plate(c, 0, 0, tagW, tagH, theme?.band ?? '#c81e20')
  text(c, '遊び方', tagW / 2 + 4, tagH / 2 + 2, tagH * 0.6, '#ffffff', tagW - 20, true)
  c.restore()
  if (portrait) text(c, title, full.x, 116, 38, ivory, full.w)
  else text(c, title, full.x + tagW + 30, tagY + tagH / 2 + 2, 48, ivory, 820)
  const count = `${page + 1} / ${pages.length}`
  if (portrait) text(c, count, full.x + full.w / 2, buttons.next.y + buttons.next.h / 2, 34, mint, 180, true)
  else text(c, count, buttons.close.x - 70, buttons.close.y + buttons.close.h / 2 + 2, 36, mint, 110, true)
  plate(c, full.x, portrait ? 142 : 106, full.w, 3, '#2a6f73')
  button(c, buttons.close, '✕ 戻る', false)
  // Body.
  for (const [k, column] of (pages[page] ?? []).entries()) {
    const x0 = left + k * (width + gap)
    for (const { y, heading, line, bullet, figure } of column) {
      const top0 = top + y
      if (figure) {
        figures[figure]?.(c, { x: x0, y: top, w: width, h: spec(portrait).height })
        continue
      }
      if (heading) {
        plate(c, x0, top0 + 8, 8, s.heading, mark)
        text(c, heading, x0 + 22, top0 + 8 + s.heading / 2 + 1, s.heading, heading2, width - 22)
        continue
      }
      const mid = top0 + s.line / 2
      if (bullet) plate(c, x0 + 6, mid - 5, 11, 11, heading2, 2)
      c.font = font(s.body)
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      for (const segment of line ?? []) {
        c.fillStyle = segment.color
        c.fillText(segment.text, x0 + s.indent + segment.x, mid)
      }
    }
  }
  // Footer: page turning. Tapping anywhere else on the page also turns it.
  const last = page >= pages.length - 1
  button(c, buttons.prev, portrait ? '◀ 前' : '◀ 前のページ', false, page > 0)
  button(c, buttons.next, last ? '閉じる' : portrait ? '次 ▶' : '次のページ ▶', true)
  if (!portrait) {
    const dots = pages.length
    const mid = posterSize.width / 2
    for (let i = 0; i < dots; i++) {
      const x = mid + (i - (dots - 1) / 2) * 40
      plate(c, x - 9, buttons.next.y + buttons.next.h / 2 - 9, 18, 18, i === page ? mint : '#2c4b58', 9)
    }
  }
  return c.canvas
}

// The game selector across the top of the poster: arrows at both ends, a counter and a window of tabs.
// With more games than fit, the window scrolls to keep the selected one in view.
export function selectorLayout(count: number, selected: number, portrait: boolean) {
  const strip = portrait ? { x: 504, y: 6, w: 592, h: 108 } : { x: 676, y: 8, w: 880, h: 130 }
  const arrow = portrait ? 66 : 84
  const label = portrait ? 26 : 30
  const pad = 8
  const most = portrait ? 2 : 3
  const shown = Math.max(1, Math.min(count, most))
  const first = Math.min(Math.max(0, selected - shown + 1), Math.max(0, count - shown))
  const inner = { x: strip.x + arrow + pad, w: strip.w - 2 * (arrow + pad) }
  const tabW = (inner.w - (shown - 1) * pad) / shown
  const tabs = Array.from({ length: shown }, (_, k) => ({
    index: first + k,
    rect: { x: inner.x + k * (tabW + pad), y: strip.y + label, w: tabW, h: strip.h - label - pad / 2 },
  }))
  return {
    strip,
    inner,
    labelY: strip.y + label / 2 + 1,
    prev: { x: strip.x, y: strip.y, w: arrow, h: strip.h },
    next: { x: strip.x + strip.w - arrow, y: strip.y, w: arrow, h: strip.h },
    tabs,
  }
}

const amber = '#ffb347'

function arrow(c: Pen, r: Rect, direction: -1 | 1) {
  plate(c, r.x + 3, r.y + 3, r.w - 6, r.h - 6, amber, 10)
  const cx = r.x + r.w / 2,
    cy = r.y + r.h / 2
  const s = Math.min(r.w * 0.3, r.h * 0.26)
  c.fillStyle = '#120610'
  c.beginPath()
  c.moveTo(cx + direction * s, cy)
  c.lineTo(cx - direction * s * 0.7, cy - s)
  c.lineTo(cx - direction * s * 0.7, cy + s)
  c.closePath()
  c.fill()
}

function fitLines(c: Pen, title: string, width: number, size: number) {
  c.font = font(size)
  if (c.measureText(title).width <= width * 1.08) return [title]
  const words = title.split(' ')
  if (words.length < 2) return [title]
  const half = Math.ceil(words.length / 2)
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')]
}

/** Poster art, drawn into the tabs */
export type Picture = CanvasImageSource & { width: number; height: number }

function caption(c: Pen, value: string, x: number, y: number, size: number, color: string, width: number) {
  c.font = font(size)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = size * 0.22
  c.strokeStyle = '#02060de0'
  c.strokeText(value, x, y, width)
  c.fillStyle = color
  c.fillText(value, x, y, width)
}

export function paintSelector(
  c: Pen,
  games: readonly { title: string; subtitle: string }[],
  arts: readonly (Picture | undefined)[],
  selected: number,
  portrait: boolean,
  accent2 = mint,
) {
  // The selector is the shop's, in amber; only the selected tab's frame takes the game's colour.
  const layout = selectorLayout(games.length, selected, portrait)
  const { strip, inner } = layout
  plate(c, strip.x, strip.y, strip.w, strip.h, '#120610eb', 12)
  text(c, portrait ? 'HARPO / DRIVE  GAME SELECT' : 'GAME SELECT  ゲームを選ぶ', inner.x + 2, layout.labelY, portrait ? 19 : 24, amber, inner.w * 0.7)
  c.font = font(portrait ? 21 : 27)
  c.fillStyle = gold
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  c.fillText(`GAME ${selected + 1} / ${games.length}`, inner.x + inner.w - 2, layout.labelY, inner.w * 0.3)
  for (const { index, rect: r } of layout.tabs) {
    const game = games[index]
    const art = arts[index]
    const on = index === selected
    // Each tab shows a crop of its game's poster art, dimmed unless selected.
    c.save()
    c.beginPath()
    c.roundRect(r.x, r.y, r.w, r.h, 8)
    c.clip()
    plate(c, r.x, r.y, r.w, r.h, '#0f2138')
    if (art) {
      const sw = Math.min(art.width, (art.height * 0.62 * r.w) / r.h)
      const sh = (sw * r.h) / r.w
      c.drawImage(art, art.width * 0.62 - sw / 2, art.height * 0.36 - sh / 2, sw, sh, r.x, r.y, r.w, r.h)
    }
    plate(c, r.x, r.y, r.w, r.h, on ? '#03101c55' : '#040b16c8')
    c.restore()
    c.strokeStyle = on ? accent2 : '#6a4a3c'
    c.lineWidth = on ? 6 : 3
    c.beginPath()
    c.roundRect(r.x + c.lineWidth / 2, r.y + c.lineWidth / 2, r.w - c.lineWidth, r.h - c.lineWidth, 8)
    c.stroke()
    const room = r.w - 22
    const big = portrait ? 27 : 36
    const lines = fitLines(c, game.title, room, big)
    const size = lines.length > 1 ? big * 0.86 : big
    const sub = portrait ? 18 : 23
    // The subtitle only fits under a one-line title.
    const withSub = lines.length === 1
    const block = lines.length * size * 1.02 + (withSub ? sub * 1.25 : 0)
    let y = r.y + (r.h - block) / 2 + size * 0.52
    for (const line of lines) {
      caption(c, line, r.x + r.w / 2, y, size, on ? '#ffffff' : '#c9d6e0', room)
      y += size * 1.02
    }
    if (withSub) caption(c, game.subtitle, r.x + r.w / 2, y + sub * 0.12, sub, on ? accent2 : '#c0a890', room)
  }
  if (games.length > 1) {
    arrow(c, layout.prev, -1)
    arrow(c, layout.next, 1)
  }
}
