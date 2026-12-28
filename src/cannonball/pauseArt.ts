// The pause screen of the Cannonball HUD (added by pause-map): the wide-area route map and the run's progress drawn
// large over the dimmed layout, so a paused player sees at a glance where the run is and how much is left.
// paintHud (hudArt.ts) calls pauseScreen while view.paused. One arrangement per layout:
//   pc         the map on the left; the section and six tiles on the right; the progress strip across the foot
//   landscape  the same in the middle 56% of the width: XRift's buttons take the top right, the stick the bottom left
//   portrait   stacked above the bottom 30% (the stick and the buttons): the map, the strip, the tiles
//   dash       the VR dashboard (1024×512), opaque: the map on the left, the tiles on the right, the strip below
//   banner     the VR board ahead (1024×256): the title, the strip, one line of numbers
// Every layout ends with the two ways on (pauseLines in hudArt.ts: how to resume, how to go back).
// The strip is drawn on the course distance like the route band (the told distance jumps at the cuts and would leave
// the section being driven a sliver); the km figures are the told distance, as everywhere on the HUD.
// This module and hudArt.ts import each other. Nothing here reads hudArt's bindings when the module loads, only inside
// the functions, so the order the two load in does not matter.
import {
  amber,
  blink,
  blue,
  cells,
  clamp01,
  cyan,
  formatTime,
  frame,
  gold,
  green,
  heatReadout,
  ink,
  magenta,
  nitroLook,
  pair,
  rankColors,
  red,
  setFont,
  shine,
  steel,
  white,
  write,
  type Box,
  type Pen,
} from './hudArt'
import { nitroCells } from './run'
import { drawRouteMap } from './routeMap'
import { cutSlide, gameName, ghostGate, type Checkpoint, type Course, type Rank, type RunView, type Section } from './types'

/** The run's star mode as the HUD names it (modeArt's modeLook), or null in a plain run */
export type PauseMode = { name: string; color: string } | null

type Info = {
  accent: string
  sections: Section[]
  section: Section
  index: number
  /** Course distance (m) for the strip; told distances (m) driven and in all for the numbers and the map */
  s: number
  d: number
  total: number
  /** Index of the next Ghost Gate, the gate itself (none after the last) and the told metres to it (or to the goal) */
  next: number
  gates: number
  cp?: Checkpoint
  ahead: number
  mode: PauseMode
}

function infoOf(view: RunView, course: Course, mode: PauseMode): Info {
  // Paused behind a cut's veil: the run already stands after the cut; show the section after it and the car's mark
  // where the cut's card has slid it to, like the card (paintCut).
  const cut = view.cut
  const data = cut ? course.cuts[cut.index] : undefined
  const section = data ? course.sectionAt(data.s) : view.section
  const d = cut && data ? data.from + (data.to - data.from) * cutSlide(cut) : course.mapDistance(view.s)
  const sections = course.sections
  const cps = course.checkpoints ?? []
  const next = Math.min(cps.length, Math.max(0, view.next ?? 0))
  const cp = cps[next]
  const total = course.mapLength
  return {
    accent: section.look?.accent ?? cyan,
    sections,
    section,
    index: Math.max(0, sections.findIndex((s) => s.id === section.id)),
    s: view.s,
    d,
    total,
    next,
    gates: cps.length,
    cp,
    ahead: Math.max(0, (cp ? course.mapDistance(cp.s) : total) - d),
    mode,
  }
}

const rankNames: Record<Rank, string> = { red: 'レッド', yellow: 'イエロー', green: 'グリーン', white: 'ホワイト' }

const km = (m: number) => (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m')
const two = (n: number) => String(n).padStart(2, '0')
/** Canvas pixels per virtual unit, for shadows and letter spacing (the transform does not scale them) */
const glowOf = (c: Pen) => Math.abs(c.getTransform().a) || 1

function spaced(c: Pen, em: number) {
  c.letterSpacing = (em * glowOf(c)).toFixed(1) + 'px'
}

function textWidth(c: Pen, label: string, size: number, italic = false) {
  setFont(c, size, italic)
  return c.measureText(label).width
}

function glowLine(c: Pen, x0: number, x1: number, y: number, color: string, h = 2) {
  const line = c.createLinearGradient(x0, 0, x1, 0)
  line.addColorStop(0, color + '00')
  line.addColorStop(0.2, color)
  line.addColorStop(0.8, color)
  line.addColorStop(1, color + '00')
  c.fillStyle = line
  c.fillRect(x0, y, x1 - x0, h)
}

// ---------------------------------------------------------------------------
// Marks
// ---------------------------------------------------------------------------

function diamond(c: Pen, x: number, y: number, r: number, fill: string, edge: string) {
  c.beginPath()
  c.moveTo(x, y - r)
  c.lineTo(x + r, y)
  c.lineTo(x, y + r)
  c.lineTo(x - r, y)
  c.closePath()
  c.fillStyle = fill
  c.fill()
  c.strokeStyle = edge
  c.lineWidth = 1.5
  c.stroke()
}

function cross(c: Pen, x: number, y: number, r: number, color: string) {
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(x - r, y - r)
  c.lineTo(x + r, y + r)
  c.moveTo(x + r, y - r)
  c.lineTo(x - r, y + r)
  c.strokeStyle = ink
  c.lineWidth = Math.max(3, r * 0.9)
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = Math.max(2, r * 0.45)
  c.stroke()
  c.lineCap = 'butt'
}

function dot(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, y, r + 1.5, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
}

/** The player's arrow as the route map draws it, pointing right */
function arrow(c: Pen, x: number, y: number, r: number) {
  c.beginPath()
  c.moveTo(x + r, y)
  c.lineTo(x - r * 0.64, y + r * 0.68)
  c.lineTo(x - r * 0.27, y)
  c.lineTo(x - r * 0.64, y - r * 0.68)
  c.closePath()
  c.fillStyle = white
  c.fill()
}

function star(c: Pen, x: number, y: number, r: number, fill: number, color: string) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  c.closePath()
  c.fillStyle = '#ffb34026'
  c.fill()
  if (fill > 0) {
    c.save()
    c.clip()
    c.fillStyle = color
    c.fillRect(x - r, y - r, 2 * r * fill, 2 * r)
    c.restore()
  }
}

/** Two glowing bars: the pause sign */
function pauseSign(c: Pen, cx: number, cy: number, s: number, t: number) {
  const bw = s * 0.22,
    bh = s * 0.78,
    gap = s * 0.2
  c.save()
  c.globalAlpha *= 0.75 + 0.25 * Math.sin(t * Math.PI * 1.2)
  c.shadowColor = cyan
  c.shadowBlur = 14 * glowOf(c)
  c.fillStyle = cyan
  c.fillRect(cx - gap / 2 - bw, cy - bh / 2, bw, bh)
  c.fillRect(cx + gap / 2, cy - bh / 2, bw, bh)
  c.restore()
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

/** "‖ 一時停止 PAUSED" from x (its middle at cy); returns the width */
function title(c: Pen, x: number, cy: number, size: number, t: number) {
  pauseSign(c, x + size * 0.45, cy, size, t)
  const tx = x + size * 1.05
  shine(c, '一時停止', tx, cy, size, cyan, 'left', undefined, 16)
  const tw = textWidth(c, '一時停止', size)
  spaced(c, 3)
  write(c, 'PAUSED', tx + tw + size * 0.4, cy + size * 0.12, size * 0.42, steel)
  const pw = c.measureText('PAUSED').width
  c.letterSpacing = '0px'
  return tx + tw + size * 0.4 + pw - x
}

/** "MODE 強行突破" in the mode's colour, right-aligned at `right`, its middle at cy */
function modeTag(c: Pen, right: number, cy: number, mode: PauseMode, size: number) {
  if (!mode) return 0
  const small = size * 0.66
  setFont(c, small)
  spaced(c, 1.6)
  const tagW = c.measureText('MODE').width
  c.letterSpacing = '0px'
  const nameW = textWidth(c, mode.name, size)
  const pad = size * 0.7,
    gap = size * 0.5
  const w = pad + tagW + gap + nameW + pad
  const h = size * 1.7
  const left = right - w
  frame(c, left, cy - h / 2, w, h, mode.color, Math.round(h * 0.3), mode.color + '22')
  setFont(c, small)
  spaced(c, 1.6)
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = mode.color
  c.fillText('MODE', left + pad, cy + 1)
  c.letterSpacing = '0px'
  shine(c, mode.name, left + pad + tagW + gap, cy, size, mode.color, 'left', undefined, 10)
  return w
}

function rankChip(c: Pen, right: number, cy: number, rank: Rank, size: number) {
  const color = rankColors[rank]
  const label = rankNames[rank]
  const head = '警備'
  const hw = textWidth(c, head, size * 0.72)
  const lw = textWidth(c, label, size)
  const pad = size * 0.6
  const w = pad + hw + size * 0.4 + lw + pad
  const h = size * 1.6
  frame(c, right - w, cy - h / 2, w, h, color, 7, color + '26')
  write(c, head, right - w + pad, cy, size * 0.72, color + 'c0')
  write(c, label, right - pad, cy, size, color, 'right')
  return w
}

/** The section the run is in: its number, name and caption, the security rank and the run's mode */
function sectionBlock(c: Pen, x: number, y: number, w: number, h: number, I: Info, size: number) {
  frame(c, x, y, w, h, I.accent, 14, '#04101ef0')
  const wash = c.createLinearGradient(x, 0, x + w * 0.7, 0)
  wash.addColorStop(0, I.accent + '30')
  wash.addColorStop(1, I.accent + '00')
  c.fillStyle = wash
  c.fillRect(x + 16, y + 3, w * 0.7 - 16, h - 6)
  const label = size * 0.42
  pair(c, '現在の区間', 'SECTION', x + 16, y + 10 + label * 0.6, I.accent, 'left', label)
  const chip = size * 0.46
  rankChip(c, x + w - 16, y + 10 + chip * 0.8, I.section.rank, chip)
  const ny = y + h * 0.56
  const num = two(I.index + 1) + '/' + two(I.sections.length)
  const numSize = size * 0.9
  shine(c, num, x + 16, ny, numSize, I.accent, 'left', undefined, 12, true)
  const nx = x + 16 + textWidth(c, num, numSize, true) + size * 0.4
  const modeW = I.mode ? modeTag(c, x + w - 16, y + h - 12 - size * 0.38, I.mode, size * 0.44) + 16 : 0
  shine(c, I.section.name, nx, ny, size, white, 'left', Math.max(40, x + w - 16 - modeW - nx), 10)
  spaced(c, 3)
  write(c, I.section.caption, nx, ny + size * 0.68, size * 0.36, I.accent, 'left', Math.max(40, x + w - 16 - modeW - nx))
  c.letterSpacing = '0px'
}

/** What the map's marks mean, right-aligned at `right` */
function legend(c: Pen, right: number, cy: number, size: number, accent: string, t: number) {
  const on = Math.floor(t * 3) % 2 === 0
  const items: [string, (x: number) => void][] = [
    ['現在地', (x) => arrow(c, x, cy, size * 0.6)],
    ['次の目標', (x) => dot(c, x, cy, size * 0.3, accent)],
    ['ゲート', (x) => diamond(c, x, cy, size * 0.42, green, ink)],
    ['検問', (x) => cross(c, x, cy, size * 0.3, red)],
    ['追手', (x) => dot(c, x, cy, size * 0.28, on ? red : blue)],
  ]
  let xx = right
  for (let i = items.length - 1; i >= 0; i--) {
    const [label, icon] = items[i]
    write(c, label, xx, cy, size, '#cfe6f2', 'right')
    xx -= textWidth(c, label, size) + size * 0.75
    icon(xx)
    xx -= size * 1.5
  }
  return right - xx
}

const chasers: number[] = []

/**
 * The route map large: drawRouteMap keeps its lines and marks the same size in canvas units, so it is drawn under a
 * scale of `f` into a box 1/f the size: the road, the marks and the names all come out f times as thick.
 */
function bigMap(c: Pen, x: number, y: number, w: number, h: number, I: Info, view: RunView, course: Course, t: number, f: number, size: number, head: number) {
  frame(c, x, y, w, h, I.accent, 16, '#020a16f4')
  const label = head * 0.5
  const pw = pair(c, '広域図', 'ROUTE MAP', x + 16, y + head / 2 + 2, I.accent, 'left', label)
  // The legend where it fits beside the title
  if (w - pw - 48 > label * 0.86 * 25) legend(c, x + w - 16, y + head / 2 + 2, label * 0.86, I.accent, t)
  chasers.length = 0
  for (const car of view.cars) if (car.active && car.kind === 'police' && car.role === 'pursuit') chasers.push(car.s)
  // The next Ghost Gate pulses in the section's colour; after the last one, the goal
  const target = I.cp ? I.cp.s : course.length
  c.save()
  c.translate(x + 6, y + head)
  c.scale(f, f)
  drawRouteMap(c, 0, 0, (w - 12) / f, (h - head - 6) / f, course, { s: view.s, d: I.d, next: I.next, section: I.section.id, chasers, target }, t, { labels: 'all', size })
  c.restore()
}

type StripLook = {
  /** Height of the bar, the size of the names under it (0: none) and of the mark over it */
  bar: number
  label: number
  marker: number
  /** "現在地" beside the player's mark */
  you: boolean
}

/** Space the strip takes above its bar (the marks) and below it (the names) */
const stripAbove = (L: StripLook) => L.marker + 6
const stripBelow = (L: StripLook) => (L.label ? 8 + L.label * 1.35 : 6)

/**
 * The whole course as a big bar on the course distance (like the route band): each section in its colour, bright
 * where driven, the current one glowing up to the car and outlined, the ones ahead dim; Ghost Gates, roadblocks, the
 * tunnel, the pursuers, the goal flag and the player's mark. `y` is the top of the bar.
 */
function strip(c: Pen, x: number, y: number, w: number, I: Info, view: RunView, course: Course, t: number, L: StripLook) {
  const { bar } = L
  const total = course.length
  const at = (s: number) => x + w * clamp01(s / total)
  const px = at(I.s)
  const g = glowOf(c)
  const gap = Math.max(2, bar * 0.1)
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 1.6)
  c.fillStyle = '#01060ef4'
  c.fillRect(x - 4, y - 4, w + 8, bar + 8)
  c.strokeStyle = '#9fd8ff40'
  c.lineWidth = 1
  c.strokeRect(x - 4.5, y - 4.5, w + 9, bar + 9)
  const spans = I.sections.map((sec) => [at(sec.start) + gap / 2, at(sec.end) - gap / 2] as const)
  I.sections.forEach((sec, i) => {
    const color = sec.look?.accent ?? cyan
    const [x0, x1] = spans[i]
    if (x1 - x0 < 1) return
    if (i < I.index) {
      c.fillStyle = color + 'b0'
      c.fillRect(x0, y, x1 - x0, bar)
      c.fillStyle = '#ffffff30'
      c.fillRect(x0, y, x1 - x0, bar * 0.2)
    } else if (i === I.index) {
      c.fillStyle = color + '2e'
      c.fillRect(x0, y, x1 - x0, bar)
      const lit = Math.max(0, Math.min(x1, px) - x0)
      c.save()
      c.shadowColor = color
      c.shadowBlur = (8 + 12 * pulse) * g
      c.fillStyle = color
      c.fillRect(x0, y, lit, bar)
      c.restore()
      c.fillStyle = '#ffffff48'
      c.fillRect(x0, y, lit, bar * 0.2)
      c.save()
      c.globalAlpha *= 0.6 + 0.4 * pulse
      c.strokeStyle = color
      c.lineWidth = 2.5
      c.strokeRect(x0 - 2, y - 2, x1 - x0 + 4, bar + 4)
      c.restore()
    } else {
      c.fillStyle = color + '1e'
      c.fillRect(x0, y, x1 - x0, bar)
      c.strokeStyle = color + '70'
      c.lineWidth = 1
      c.strokeRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, bar - 1)
    }
  })
  // Section numbers inside the bar where they fit: dark on the driven part, white or the section's colour ahead
  const numSize = bar * 0.52
  I.sections.forEach((sec, i) => {
    const [x0, x1] = spans[i]
    const num = two(i + 1)
    const nw = textWidth(c, num, numSize, true)
    if (nw + 10 > x1 - x0) return
    const lit = i < I.index || (i === I.index && px - x0 > nw + 10)
    write(c, num, x0 + 5, y + bar / 2 + 1, numSize, lit ? ink : i === I.index ? white : (sec.look?.accent ?? cyan) + 'c0', 'left', undefined, true)
  })
  // The tunnel (no AR inside): amber hatching, and a line under the bar for its length
  for (const e of course.events ?? []) {
    if (e.kind !== 'fortress') continue
    const a = at(e.start),
      b = at(e.end)
    c.save()
    c.beginPath()
    c.rect(a, y, b - a, bar)
    c.clip()
    c.strokeStyle = amber + '88'
    c.lineWidth = Math.max(1.5, bar * 0.08)
    c.beginPath()
    for (let k = a - bar; k < b; k += bar * 0.45) {
      c.moveTo(k, y + bar)
      c.lineTo(k + bar, y)
    }
    c.stroke()
    c.restore()
    c.fillStyle = amber
    c.fillRect(a, y + bar + 3, b - a, 2)
  }
  for (const e of course.events ?? []) {
    if (e.kind !== 'roadblock') continue
    cross(c, at(e.end), y + bar / 2, bar * 0.24, I.s > e.end ? red + '80' : red)
  }
  // Ghost Gates: a tick through the bar and a diamond over it; passed ones dark, the next one pulsing
  const cps = course.checkpoints ?? []
  cps.forEach((cp, i) => {
    const qx = at(cp.s)
    const done = i < I.next
    c.fillStyle = done ? '#5cff8a60' : green
    c.fillRect(qx - 1.5, y - 4, 3, bar + 8)
    const r = bar * (i === I.next ? 0.3 : 0.22)
    const qy = y - 6 - r
    if (i === I.next) {
      c.save()
      c.strokeStyle = green
      c.lineWidth = 2
      for (const lag of [0, 0.5]) {
        const p = (t * 0.9 + lag) % 1
        c.globalAlpha = 0.9 * (1 - p)
        c.beginPath()
        c.arc(qx, qy, r + p * r * 2.2, 0, Math.PI * 2)
        c.stroke()
      }
      c.restore()
    }
    diamond(c, qx, qy, r, done ? '#0e3a22' : green, done ? green + '90' : ink)
  })
  // The pursuers on the bar
  const on = blink(t, 3)
  for (const car of view.cars) {
    if (!car.active || car.kind !== 'police' || car.role !== 'pursuit') continue
    dot(c, at(car.s), y + bar / 2, Math.max(3, bar * 0.18), on ? red : blue)
  }
  // Start bar and the goal's checkered flag
  c.fillStyle = white
  c.fillRect(x - 2, y - 6, 3, bar + 12)
  const fw = bar * 0.5
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      c.fillStyle = (i + j) % 2 ? white : ink
      c.fillRect(x + w - fw + (i * fw) / 2, y + (j * bar) / 4, fw / 2, bar / 4)
    }
  // The player: a glowing line through the bar and a big triangle over it
  const m = L.marker
  c.save()
  c.shadowColor = white
  c.shadowBlur = 12 * g
  c.fillStyle = white
  c.fillRect(px - 1.5, y - 3, 3, bar + 6)
  c.beginPath()
  c.moveTo(px, y - 4)
  c.lineTo(px + m * 0.6, y - 4 - m)
  c.lineTo(px - m * 0.6, y - 4 - m)
  c.closePath()
  c.fill()
  c.restore()
  c.strokeStyle = ink
  c.lineWidth = 1.5
  c.stroke()
  if (L.you) {
    // "現在地" beside the mark, on the side clear of the Ghost Gate diamonds (the next one is often just ahead)
    const size = m * 0.62
    const tw = textWidth(c, '現在地', size)
    const inside = (l: number, r: number) => l >= x && r <= x + w
    const free = (l: number, r: number) => cps.every((cp) => at(cp.s) + bar * 0.6 < l || at(cp.s) - bar * 0.6 > r)
    const [r0, r1, l0, l1] = [px + m * 0.7, px + m * 0.8 + tw, px - m * 0.8 - tw, px - m * 0.7]
    const right = inside(r0, r1) && (free(r0, r1) || !inside(l0, l1) || !free(l0, l1))
    shine(c, '現在地', right ? px + m * 0.8 : px - m * 0.8, y - 4 - m * 0.55, size, white, right ? 'left' : 'right', undefined, 6)
  }
  if (!L.label) return
  // Names under the bar: the current section's first (kept inside the strip), then the others that fit their span
  const ny = y + bar + 8 + L.label * 0.62
  const big = L.label * 1.12
  const [c0, c1] = spans[I.index]
  const cw = textWidth(c, I.section.name, big)
  const left = Math.max(x, Math.min(x + w - cw, (c0 + c1) / 2 - cw / 2))
  shine(c, I.section.name, left, ny, big, I.accent, 'left', undefined, 8)
  I.sections.forEach((sec, i) => {
    if (i === I.index) return
    const [x0, x1] = spans[i]
    const tw = textWidth(c, sec.name, L.label)
    if (tw > x1 - x0 - 4) return
    const lx = (x0 + x1) / 2 - tw / 2
    if (lx < left + cw + 10 && lx + tw > left - 10) return
    write(c, sec.name, lx, ny, L.label, i < I.index ? (sec.look?.accent ?? cyan) + 'd0' : '#9fc0d4a0')
  })
}

/** Over the strip: its title on the left, the told distance driven of the whole on the right */
function stripHead(c: Pen, x: number, y: number, w: number, I: Info, size: number, sectionTitle: boolean) {
  if (sectionTitle) {
    const num = two(I.index + 1) + '/' + two(I.sections.length)
    shine(c, num, x, y, size * 1.05, I.accent, 'left', undefined, 8, true)
    const nx = x + textWidth(c, num, size * 1.05, true) + size * 0.5
    shine(c, I.section.name, nx, y, size * 1.05, white, 'left', w * 0.5 - (nx - x), 8)
  } else pair(c, '進捗', 'PROGRESS', x, y, I.accent, 'left', size * 0.8)
  const whole = ' / ' + (I.total / 1000).toFixed(1) + ' km'
  const ww = textWidth(c, whole, size * 0.92)
  write(c, whole, x + w, y + size * 0.06, size * 0.92, steel, 'right')
  const done = (I.d / 1000).toFixed(1)
  const dw = textWidth(c, done, size * 1.3, true)
  shine(c, done, x + w - ww, y, size * 1.3, white, 'right', undefined, 8, true)
  pair(c, '走行距離', 'DISTANCE', x + w - ww - dw - size * 0.6, y, I.accent, 'right', size * 0.8)
}

type TileLook = { head: number; value: number; sub: number }

/** The six tiles: time left, distance to the goal, the next Ghost Gate, the cash held, the wanted level, the car */
function tiles(c: Pen, x: number, y: number, w: number, h: number, cols: number, rows: number, gap: number, I: Info, view: RunView, t: number, S: TileLook) {
  const tw = (w - gap * (cols - 1)) / cols
  const th = (h - gap * (rows - 1)) / rows
  const pad = Math.max(10, S.head * 0.8)
  const headY = (ty: number) => ty + 8 + S.head * 0.62
  const subY = (ty: number) => ty + th - 8 - S.sub * 0.62
  const valueY = (ty: number) => (headY(ty) + S.head * 0.6 + subY(ty) - S.sub * 0.6) / 2
  let i = 0
  const place = () => {
    const at = [x + (i % cols) * (tw + gap), y + Math.floor(i / cols) * (th + gap)] as const
    i++
    return at
  }
  const box = (tx: number, ty: number, jp: string, en: string, color: string) => {
    frame(c, tx, ty, tw, th, color, 10, '#03101ee8')
    pair(c, jp, en, tx + pad, headY(ty), color, 'left', S.head)
  }
  const value = (tx: number, ty: number, label: string, color: string, glow = 10) => shine(c, label, tx + pad, valueY(ty), S.value, color, 'left', tw - pad * 2, glow, true)
  const sub = (tx: number, ty: number, label: string, color = '#dff6ffd0') => write(c, label, tx + pad, subY(ty), S.sub, color, 'left', tw - pad * 2)
  {
    const [tx, ty] = place()
    const low = view.clock < 10 && view.phase === 'race'
    box(tx, ty, '残り時間', 'TIME', low ? red : cyan)
    value(tx, ty, formatTime(view.clock), low ? (blink(t, 2) ? red : white) : white, low ? 18 : 10)
    sub(tx, ty, view.phase === 'countdown' ? 'スタート前' : '経過 ' + formatTime(view.elapsed))
  }
  {
    const [tx, ty] = place()
    box(tx, ty, 'ゴールまで', 'TO GOAL', magenta)
    value(tx, ty, km(I.total - I.d), magenta, 14)
    sub(tx, ty, '走行 ' + km(I.d) + ' / ' + km(I.total))
  }
  {
    const [tx, ty] = place()
    if (I.cp) {
      box(tx, ty, ghostGate, (I.next + 1) + '/' + I.gates, green)
      value(tx, ty, km(I.ahead), green)
      sub(tx, ty, `+${I.cp.bonus}秒　左で送金・修理・HEAT↓`)
    } else {
      box(tx, ty, ghostGate, I.gates + '/' + I.gates, green)
      value(tx, ty, 'すべて通過', green)
      sub(tx, ty, 'あとはゴールへ')
    }
  }
  {
    const [tx, ty] = place()
    box(tx, ty, '手持ち', 'HELD', gold)
    value(tx, ty, Math.max(0, view.cash - (view.sent ?? 0)) + ' C', gold)
    sub(tx, ty, '送金済み ' + (view.sent ?? 0) + ' C', green)
  }
  {
    const [tx, ty] = place()
    const heat = heatReadout(view)
    box(tx, ty, '手配度', heat.value, heat.color)
    const available = tw - pad * 2
    const r = Math.min(S.value * 0.36, available / 23)
    for (let k = 0; k < 5; k++) star(c, tx + pad + r + k * r * 2.6, valueY(ty), r, clamp01(view.heat - k), heat.color)
    write(c, heat.timer, tx + tw - pad, valueY(ty), S.sub, heat.timerColor, 'right', available * 0.43)
    sub(tx, ty, heat.stage + '　倍率 ×' + view.multiplier.toFixed(1) + (view.combo ? '　' + view.combo + ' COMBO' : ''), heat.color === red ? '#ffb0bc' : '#ffe2b8')
  }
  {
    const [tx, ty] = place()
    const body = clamp01(1 - view.damage)
    const color = body < 0.25 ? red : body < 0.55 ? amber : green
    box(tx, ty, '車体', 'BODY', color)
    write(c, Math.round(body * 100) + '%', tx + tw - pad, headY(ty), S.head * 1.15, color, 'right')
    const ch = S.value * 0.42
    cells(c, tx + pad, valueY(ty) - ch / 2, tw - pad * 2, ch, body, 10, body < 0.25 && blink(t, 3) ? white : color, '#9fd8ff1c')
    const look = nitroLook(view, t)
    const stateInk = look.state === 'EMPTY' && !blink(t, 3) ? '#ff315644' : look.color
    const compact = tw - pad * 2 < 260
    const labelSize = compact ? S.sub * 0.86 : S.sub
    const tagSize = compact ? S.sub * 0.8 : S.sub * 0.92
    const nw = textWidth(c, 'ニトロ', labelSize)
    const tag = '×' + look.shots + ' ' + look.state
    const rw = textWidth(c, tag, tagSize)
    const gapN = compact ? 6 : 10
    write(c, 'ニトロ', tx + pad, subY(ty), labelSize, look.color)
    cells(
      c,
      tx + pad + nw + gapN,
      subY(ty) - S.sub * 0.36,
      Math.max(40, tw - pad * 2 - nw - rw - gapN * 2),
      S.sub * 0.72,
      clamp01(view.nitro),
      nitroCells,
      look.fill,
      look.state === 'EMPTY' ? '#ff315620' : '#ff3ff024',
    )
    write(c, tag, tx + tw - pad, subY(ty), tagSize, stateInk, 'right')
  }
}

/** The two ways on: how to resume (gold) and how to go back. One row from x to x + w, or two rows centred */
function ways(c: Pen, x: number, y: number, w: number, lines: readonly [string, string], size: number, stacked: boolean, t: number) {
  const [resume, back] = lines
  const lit = 0.8 + 0.2 * Math.sin(t * Math.PI * 1.2)
  if (stacked) {
    c.save()
    c.globalAlpha *= lit
    shine(c, '▶  ' + resume, x + w / 2, y, size, gold, 'center', w, 10)
    c.restore()
    write(c, back, x + w / 2, y + size * 1.45, size * 0.8, '#dff6ffd8', 'center', w)
    return
  }
  c.save()
  c.globalAlpha *= lit
  shine(c, '▶  ' + resume, x, y, size, gold, 'left', w * 0.52, 10)
  c.restore()
  write(c, back, x + w, y, size * 0.8, '#dff6ffd8', 'right', w * 0.46)
}

/** The panel over everything: dark, the section's colour along the edge, a faint wash from the top */
function panel(c: Pen, x: number, y: number, w: number, h: number, accent: string) {
  frame(c, x, y, w, h, accent, 22, '#030b18f6')
  const wash = c.createLinearGradient(0, y, 0, y + h * 0.4)
  wash.addColorStop(0, accent + '16')
  wash.addColorStop(1, accent + '00')
  c.fillStyle = wash
  c.fillRect(x + 22, y + 2, w - 44, h * 0.4)
}

function dim(c: Pen, w: number, h: number) {
  c.fillStyle = '#020812f0'
  c.fillRect(0, 0, w, h)
}

// ---------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------

/** PC and phones held sideways */
function wide(c: Pen, B: Box, I: Info, view: RunView, course: Course, t: number, lines: readonly [string, string]) {
  const { w, h } = B
  const phone = B.kind === 'landscape'
  dim(c, w, h)
  // PC: under XRift's buttons in the top-right corner. Phones: the middle 56% like the result (the buttons top right,
  // the stick bottom left)
  const pw = phone ? Math.min(w - 32, w * 0.56 - 16) : Math.min(w - 64, 1640)
  const px = (w - pw) / 2
  const py = phone ? 14 : 84
  const ph = h - py - (phone ? 14 : 18)
  panel(c, px, py, pw, ph, I.accent)
  const pad = phone ? 16 : 26
  const headH = phone ? 58 : 70
  const titleSize = phone ? 34 : 42
  title(c, px + pad, py + headH / 2 + 2, titleSize, t)
  spaced(c, 3)
  write(c, gameName.title + '  ' + gameName.subtitle, px + pw - pad, py + headH / 2 + 2, phone ? 14 : 16, steel, 'right', pw * 0.4)
  c.letterSpacing = '0px'
  glowLine(c, px + pad, px + pw - pad, py + headH, I.accent)
  // The foot: the ways on
  const footH = phone ? 46 : 52
  c.fillStyle = '#9fd8ff1c'
  c.fillRect(px + pad, py + ph - footH, pw - pad * 2, 1)
  ways(c, px + pad, py + ph - footH / 2, pw - pad * 2, lines, phone ? 24 : 26, false, t)
  // The progress strip over the foot
  const L: StripLook = phone ? { bar: 30, label: 17, marker: 22, you: true } : { bar: 36, label: 19, marker: 26, you: true }
  const headSize = phone ? 20 : 22
  const barY = py + ph - footH - 10 - stripBelow(L) - L.bar
  const headY = barY - stripAbove(L) - headSize * 0.75
  stripHead(c, px + pad + 4, headY, pw - pad * 2 - 8, I, headSize, false)
  strip(c, px + pad + 4, barY, pw - pad * 2 - 8, I, view, course, t, L)
  // The map on the left and the section and the tiles on the right, between the title and the strip
  const top = py + headH + 12
  const bottom = headY - headSize * 0.9 - 6
  const mh = bottom - top
  const mapHead = phone ? 32 : 36
  const mw = phone ? Math.round(pw * 0.48) : Math.min(Math.round(pw * 0.46), Math.round((mh - mapHead - 6) * 1.28 + 12))
  bigMap(c, px + pad, top, mw, mh, I, view, course, t, phone ? 1.35 : 1.5, 13, mapHead)
  const rx = px + pad + mw + (phone ? 14 : 18)
  const rw = px + pw - pad - rx
  const secH = phone ? 96 : 112
  sectionBlock(c, rx, top, rw, secH, I, phone ? 32 : 38)
  const gap = phone ? 10 : 12
  tiles(c, rx, top + secH + gap, rw, bottom - top - secH - gap, 2, 3, gap, I, view, t, phone ? { head: 15, value: 38, sub: 15 } : { head: 17, value: 46, sub: 17 })
}

/** Phones held upright: above the bottom 30% (the stick and the buttons) */
function portrait(c: Pen, B: Box, I: Info, view: RunView, course: Course, t: number, lines: readonly [string, string]) {
  const { w, h } = B
  dim(c, w, h)
  const px = 12,
    pw = w - 24
  const py = B.top + 4
  const ph = Math.max(560, h * 0.7 - py)
  panel(c, px, py, pw, ph, I.accent)
  const pad = 14
  const headH = 56
  title(c, px + pad, py + headH / 2 + 2, 32, t)
  if (I.mode) modeTag(c, px + pw - pad, py + headH / 2 + 2, I.mode, 18)
  else {
    const chip = 16
    rankChip(c, px + pw - pad, py + headH / 2 + 2, I.section.rank, chip)
  }
  glowLine(c, px + pad, px + pw - pad, py + headH, I.accent)
  const inner = pw - pad * 2
  // From the foot up: the ways on (two rows), the tiles (three across), the strip; the map takes the rest
  const footH = 76
  ways(c, px + pad, py + ph - footH + 24, inner, lines, 26, true, t)
  const tilesH = 2 * 106 + 8
  const tilesY = py + ph - footH - 6 - tilesH
  tiles(c, px + pad, tilesY, inner, tilesH, 3, 2, 8, I, view, t, { head: 15, value: 36, sub: 15 })
  const L: StripLook = { bar: 30, label: 0, marker: 22, you: true }
  const headSize = 22
  const barY = tilesY - 12 - stripBelow(L) - L.bar
  const headY = barY - stripAbove(L) - headSize * 0.8
  stripHead(c, px + pad + 4, headY, inner - 8, I, headSize, true)
  strip(c, px + pad + 4, barY, inner - 8, I, view, course, t, L)
  const top = py + headH + 10
  bigMap(c, px + pad, top, inner, headY - headSize - 8 - top, I, view, course, t, 1.3, 13, 32)
}

/** VR dashboard (1024×512): opaque, so the instruments behind do not show through */
function dash(c: Pen, B: Box, I: Info, view: RunView, course: Course, t: number, lines: readonly [string, string]) {
  const { w, h } = B
  c.clearRect(0, 0, w, h)
  frame(c, 4, 4, w - 8, h - 8, I.accent, 18, '#020a14fc')
  title(c, 22, 34, 30, t)
  const num = two(I.index + 1) + '/' + two(I.sections.length)
  const right = w - 22 - (I.mode ? modeTag(c, w - 22, 34, I.mode, 17) + 14 : 0)
  const nameW = textWidth(c, I.section.name, 24)
  shine(c, I.section.name, right, 34, 24, white, 'right', 360, 8)
  shine(c, num, right - Math.min(360, nameW) - 12, 34, 24, I.accent, 'right', undefined, 8, true)
  glowLine(c, 18, w - 18, 58, I.accent)
  bigMap(c, 14, 66, 468, 318, I, view, course, t, 1.25, 12, 30)
  tiles(c, 494, 66, w - 14 - 494, 318, 2, 3, 8, I, view, t, { head: 16, value: 32, sub: 16 })
  const L: StripLook = { bar: 24, label: 15, marker: 18, you: false }
  strip(c, 30, 66 + 318 + 8 + stripAbove(L), w - 60, I, view, course, t, L)
  ways(c, 24, h - 24, w - 48, lines, 21, false, t)
}

/** VR board ahead (1024×256, nine metres away): big and short */
function banner(c: Pen, B: Box, I: Info, view: RunView, course: Course, t: number, lines: readonly [string, string]) {
  const { w, h } = B
  frame(c, 6, 6, w - 12, h - 12, I.accent, 18, '#020a16e8')
  title(c, 26, 46, 46, t)
  const num = two(I.index + 1) + '/' + two(I.sections.length)
  const nameW = Math.min(420, textWidth(c, I.section.name, 30))
  shine(c, I.section.name, w - 26, 46, 30, white, 'right', 420, 8)
  shine(c, num, w - 26 - nameW - 14, 46, 30, I.accent, 'right', undefined, 8, true)
  const L: StripLook = { bar: 30, label: 0, marker: 20, you: false }
  strip(c, 28, 84 + stripAbove(L), w - 56, I, view, course, t, L)
  const low = view.clock < 10 && view.phase === 'race'
  const line = '走行 ' + km(I.d) + ' / ' + km(I.total) + '　　ゴールまで ' + km(I.total - I.d) + '　　残り ' + formatTime(view.clock)
  shine(c, line, w / 2, 174, 28, low && blink(t, 2) ? red : white, 'center', w - 52, 6)
  ways(c, 28, 222, w - 56, lines, 25, false, t)
}

/**
 * The pause screen over the board `B`: the route map and the run's progress, large, and the two ways on (`lines`,
 * hudArt's pauseLines for this layout). `mode` is the run's star mode as the HUD names it (modeArt's modeLook), or null.
 */
export function pauseScreen(c: Pen, B: Box, view: RunView, course: Course, t: number, lines: readonly [string, string], mode: PauseMode) {
  const I = infoOf(view, course, mode)
  c.save()
  c.globalAlpha = 1
  c.letterSpacing = '0px'
  if (B.kind === 'banner') banner(c, B, I, view, course, t, lines)
  else if (B.kind === 'dash') dash(c, B, I, view, course, t, lines)
  else if (B.kind === 'portrait') portrait(c, B, I, view, course, t, lines)
  else wide(c, B, I, view, course, t, lines)
  c.restore()
}
