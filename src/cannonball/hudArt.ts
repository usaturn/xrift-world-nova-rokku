// Canvas artwork for the Cannonball AR HUD (IANUS-style AR windows): thin frames with clipped corners,
// paired Japanese / Latin labels, scanlines added by the ArHud shader. Two layers:
//   the AR layer (nav, route band, route map, wallet, chain and heat, radar, banner, warnings) fades with view.signal;
//   the car's instruments (speed, time, nitro, body) stay and turn amber while the AR is down.
// Layouts: 'pc', 'landscape' (phone held sideways), 'portrait', and the two VR boards 'dash' and 'banner'.
// Everything is drawn in virtual units (900 tall on wide screens, 760 wide on tall ones); paintHud scales the pen.
import { coins } from '../harpo/wallet'
import {
  carSize,
  cutFrozen,
  cutSlide,
  cutTiming,
  gameName,
  type Car,
  type CarKind,
  type Course,
  type Phase,
  type Popup,
  type PopupKind,
  type Rank,
  type RoadFrame,
  type RunView,
  type Side,
} from './types'
import { pauseScreen } from './pauseArt'
import { paintRouteCard } from './routeCard'
import { drawRouteMap, followView } from './routeMap'
import { boostTop, goalCaption, grades, nitroCells, tuning } from './run'
import { drawModeFlash, drawModePanel, drawModeRush, markReach, modeFiring, modeHit, modeLook } from './modeArt'

export type Pen = CanvasRenderingContext2D
export type Layout = 'pc' | 'landscape' | 'portrait' | 'dash' | 'banner'

export const cyan = '#3ef4ff',
  magenta = '#ff3ff0',
  white = '#f3fbff',
  red = '#ff3156',
  gold = '#ffd04f',
  amber = '#ffb340',
  green = '#5cff8a',
  blue = '#3d7bff',
  steel = '#8cb3cc',
  ink = '#020914'
const glass = '#020f1fc8'
export const sans = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'
/** Copper, silver, gold, platinum */
export const metals = ['#b87333', '#c0c8d0', '#ffcc33', '#e5f4ff']
const marks = 'CSGP'
const metalNames = ['COPPER', 'SILVER', 'GOLD', 'PLATINUM']

export const rankColors: Record<Rank, string> = { red: '#ff4060', yellow: '#ffd23a', green: '#5cff8a', white: '#f0f6ff' }
const rankNames: Record<Rank, string> = { red: 'レッド', yellow: 'イエロー', green: 'グリーン', white: 'ホワイト' }
export const heatNames = ['クリア', 'マーク', '追跡', '包囲網', '機装', '鳴雷']
export const tierNames = ['BH 交通機動隊', '機装対策課', '鳴雷']

export const kindNames: Record<CarKind, [string, string]> = {
  compact: ['ロボタク', 'ROBO TAXI'],
  sedan: ['ランジュ', 'SEDAN'],
  limo: ['VIP リムジン', 'LIMO'],
  truck: ['漂商行', 'TRUCK'],
  armored: ['紅蓮', 'TRANSPORT'],
  bike: ['夢島エンペラー', 'BIKE'],
  police: ['BH 交通機動隊', 'POLICE'],
  limits: ['LIMITS', 'LIMITS'],
}

export const popupColors: Record<PopupKind, string> = {
  snatch: gold,
  perfect: magenta,
  near: cyan,
  combo: white,
  checkpoint: green,
  section: cyan,
  warning: red,
  crash: red,
  nitro: cyan,
  bonus: gold,
  takedown: amber,
  jackpot: gold,
  miss: steel,
  steal: red,
  // Drawn by modeArt in the run's mode colour; this is only the fallback
  mode: gold,
}

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/** Canvas pixels per virtual unit. Shadows and letter spacing are not scaled by the transform. */
let unit = 1

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
export const ease = (v: number) => 1 - (1 - clamp01(v)) ** 3
export const blink = (t: number, rate: number) => Math.floor(t * rate) % 2 === 0
export function hash(a: number, b = 0) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

export function setFont(c: Pen, size: number, italic = false) {
  c.font = (italic ? 'italic ' : '') + 'bold ' + size + 'px ' + sans
}

function spaced(c: Pen, em: number) {
  c.letterSpacing = (em * unit).toFixed(1) + 'px'
}

export function write(
  c: Pen,
  label: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  max?: number,
  italic = false,
) {
  setFont(c, size, italic)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  if (max) c.fillText(label, x, y, max)
  else c.fillText(label, x, y)
}

/** Text with a dark rim for contrast on bright roads and a light bloom in its own color */
export function shine(
  c: Pen,
  label: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
  max?: number,
  glow = 12,
  italic = false,
) {
  setFont(c, size, italic)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#01060ed8'
  c.lineWidth = Math.max(3, size * 0.14)
  if (max) c.strokeText(label, x, y, max)
  else c.strokeText(label, x, y)
  c.save()
  if (glow > 0) {
    c.shadowColor = color
    c.shadowBlur = glow * unit
  }
  c.fillStyle = color
  if (max) c.fillText(label, x, y, max)
  else c.fillText(label, x, y)
  c.restore()
}

/** Widths of a pair: the Japanese label, the gap, the Latin caption */
function pairParts(c: Pen, jp: string, en: string, size: number) {
  setFont(c, size)
  const jw = jp ? c.measureText(jp).width : 0
  setFont(c, size * 0.72)
  spaced(c, 1.6)
  const ew = c.measureText(en).width
  c.letterSpacing = '0px'
  return [jw, jp && en ? size * 0.5 : 0, ew] as const
}

function measurePair(c: Pen, jp: string, en: string, size = 15) {
  const [jw, gap, ew] = pairParts(c, jp, en, size)
  return jw + gap + ew
}

/** A Japanese label followed by its Latin caption in a smaller, spaced face */
export function pair(
  c: Pen,
  jp: string,
  en: string,
  x: number,
  y: number,
  color: string,
  align: 'left' | 'right' | 'center' = 'left',
  size = 15,
  ink = '#dff6ff',
) {
  const [jw, gap, ew] = pairParts(c, jp, en, size)
  const total = jw + gap + ew
  const left = align === 'left' ? x : align === 'right' ? x - total : x - total / 2
  if (jp) write(c, jp, left, y, size, ink)
  setFont(c, size * 0.72)
  spaced(c, 1.6)
  c.textAlign = 'left'
  c.fillStyle = color
  c.fillText(en, left + jw + gap, y + 1)
  c.letterSpacing = '0px'
  return total
}

function chamfer(c: Pen, x: number, y: number, w: number, h: number, cut: number) {
  c.beginPath()
  c.moveTo(x + cut, y)
  c.lineTo(x + w, y)
  c.lineTo(x + w, y + h - cut)
  c.lineTo(x + w - cut, y + h)
  c.lineTo(x, y + h)
  c.lineTo(x, y + cut)
  c.closePath()
}

/** Translucent panel with clipped corners, a glowing edge and corner brackets */
export function frame(c: Pen, x: number, y: number, w: number, h: number, accent: string, cut = 12, fill = glass) {
  chamfer(c, x, y, w, h, cut)
  c.fillStyle = fill
  c.fill()
  c.lineJoin = 'miter'
  c.strokeStyle = accent + '38'
  c.lineWidth = 5
  c.stroke()
  c.strokeStyle = accent + 'd8'
  c.lineWidth = 1.4
  c.stroke()
  c.fillStyle = accent
  c.fillRect(x + w - 28, y - 2, 28, 3)
  c.fillRect(x, y + h - 1, 28, 3)
  c.fillRect(x - 2, y + cut + 4, 3, 12)
  c.fillRect(x + w - 1, y + h - cut - 16, 3, 12)
}

/** Segmented gauge of slanted cells */
export function cells(c: Pen, x: number, y: number, w: number, h: number, value: number, count: number, color: string, back = '#9fd8ff1f') {
  const gap = Math.max(2, w * 0.012)
  const cw = (w - gap * (count - 1)) / count
  const slant = Math.min(h * 0.45, cw * 0.4)
  for (let i = 0; i < count; i++) {
    const fill = clamp01(value * count - i)
    const left = x + i * (cw + gap)
    c.beginPath()
    c.moveTo(left + slant, y)
    c.lineTo(left + cw, y)
    c.lineTo(left + cw - slant, y + h)
    c.lineTo(left, y + h)
    c.closePath()
    c.fillStyle = back
    c.fill()
    if (fill <= 0) continue
    c.save()
    c.clip()
    c.fillStyle = color
    c.fillRect(left, y, cw * fill, h)
    c.restore()
  }
}

export function coin(c: Pen, x: number, y: number, r: number, i: number) {
  c.save()
  if (i === 3) {
    c.shadowColor = '#bfefff'
    c.shadowBlur = r * 0.9 * unit
  }
  c.fillStyle = metals[i]
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fill()
  c.restore()
  c.strokeStyle = '#ffffffa0'
  c.lineWidth = 1
  c.beginPath()
  c.arc(x, y, r * 0.72, 0, Math.PI * 2)
  c.stroke()
  write(c, marks[i], x, y + 0.5, r * 1.15, ink, 'center')
}

/** Coin index that best describes an amount (1-2 copper, 3-5 silver, 6-9 gold, 10+ platinum) */
export function coinFor(amount: number) {
  return amount >= 10 ? 3 : amount >= 6 ? 2 : amount >= 3 ? 1 : 0
}

export function warnSign(c: Pen, x: number, y: number, s: number, color: string) {
  c.fillStyle = color
  c.beginPath()
  c.moveTo(x, y - s)
  c.lineTo(x + s * 1.1, y + s * 0.85)
  c.lineTo(x - s * 1.1, y + s * 0.85)
  c.closePath()
  c.fill()
  write(c, '!', x, y + s * 0.22, s * 1.25, ink, 'center')
}

/** 01:12.4 */
export function formatTime(s: number) {
  const v = Math.max(0, s)
  const m = Math.floor(v / 60)
  return String(m).padStart(2, '0') + ':' + (v - m * 60).toFixed(1).padStart(4, '0')
}

export function distance(m: number) {
  return m >= 1000 ? (m / 1000).toFixed(1) + 'km' : Math.round(m) + 'm'
}

const accentOf = (view: RunView) => view.section.look?.accent ?? cyan

function lineGlow(c: Pen, x0: number, x1: number, y: number, color: string, h = 2) {
  const line = c.createLinearGradient(x0, 0, x1, 0)
  line.addColorStop(0, color + '00')
  line.addColorStop(0.5, color)
  line.addColorStop(1, color + '00')
  c.fillStyle = line
  c.fillRect(x0, y, x1 - x0, h)
}

// ---------------------------------------------------------------------------
// Memory between paints (rolling counters, flashes)
// ---------------------------------------------------------------------------

type Roll = { value: number; prev: number; at: number }

export type Memo = {
  t: number
  held: number
  gainAt: number
  wallet: Roll[]
  net: Roll[]
  carry: number
  carryAt: number
  heat: number
  heatAt: number
  section: string
  sectionAt: number
  damage: number
  damageAt: number
  nitro: number
  nitroAt: number
  nitroGain: number
  comboTop: number
  phase: Phase
  phaseAt: number
  signal: number
  restoredAt: number
  frame: RoadFrame
  point: { x: number; y: number; z: number }
}

const rolls = () => Array.from({ length: 4 }, () => ({ value: 0, prev: 0, at: -9 }))

export function createMemo(): Memo {
  return {
    t: 0,
    held: 0,
    gainAt: -9,
    wallet: rolls(),
    net: rolls(),
    carry: -1,
    carryAt: -9,
    heat: 0,
    heatAt: -9,
    section: '',
    sectionAt: -9,
    damage: 0,
    damageAt: -9,
    nitro: -1,
    nitroAt: -9,
    nitroGain: 0,
    comboTop: 1,
    phase: 'boarding',
    phaseAt: 0,
    signal: 1,
    restoredAt: -9,
    frame: { x: 0, y: 0, z: 0, yaw: 0 },
    point: { x: 0, y: 0, z: 0 },
  }
}

export const ended = (phase: Phase) => phase !== 'boarding' && phase !== 'countdown' && phase !== 'race'
const heldOf = (view: RunView) => Math.max(0, view.cash - (view.sent ?? 0))

function remember(view: RunView, memo: Memo, t: number) {
  const dt = Math.min(0.25, Math.max(0, t - memo.t))
  memo.t = t
  if (view.phase !== memo.phase) {
    memo.phase = view.phase
    memo.phaseAt = t
    // Announce the first section just after GO.
    if (view.phase === 'race') memo.sectionAt = t + goTime
    if (view.phase === 'boarding' || view.phase === 'countdown') memo.held = heldOf(view)
  }
  const held = heldOf(view)
  const diff = held - memo.held
  if (diff > 0) {
    memo.held = Math.min(held, memo.held + Math.max(1, Math.ceil(diff * Math.min(1, dt * 7))))
    memo.gainAt = t
  } else if (diff < 0) memo.held = held
  const level = Math.floor(view.heat + 1e-6)
  if (level > memo.heat) memo.heatAt = t
  memo.heat = level
  if (view.section.id !== memo.section) {
    if (memo.section && view.phase === 'race') memo.sectionAt = t
    memo.section = view.section.id
  }
  if (view.damage > memo.damage + 0.004) memo.damageAt = t
  memo.damage = view.damage
  const nitro = clamp01(view.nitro)
  if (memo.nitro < 0 || view.phase === 'boarding' || view.phase === 'countdown') {
    memo.nitro = nitro
    memo.nitroGain = 0
  } else {
    const gained = nitro - memo.nitro
    if (gained > 0.004) {
      const cellsGained = gained / tuning.nitro.tap
      memo.nitroGain = t - memo.nitroAt < 0.8 ? memo.nitroGain + cellsGained : cellsGained
      memo.nitroAt = t
    }
    memo.nitro = nitro
  }
  if (view.comboTime > memo.comboTop || view.combo === 0) memo.comboTop = Math.max(1, view.comboTime)
  const signal = view.signal ?? 1
  if (signal >= 0.99 && memo.signal < 0.5) memo.restoredAt = t
  if (signal < 0.5 || signal >= 0.99) memo.signal = signal
}

/** Glitch strength 0..1 for the HUD shader: hits, crashes, the AR dropping and heavy damage */
export function glitchLevel(view: RunView, memo: Memo, t: number) {
  // Paused, the popups stop ageing: a crash or the tunnel's drop would shake the pause screen the whole time.
  if (view.paused) return 0
  // The result settles after its first seconds: it stays up until the player leaves, so it must stay legible.
  if (ended(view.phase) && t - memo.phaseAt > 3) return 0
  const hit = 1 - clamp01((t - memo.damageAt) / 0.3)
  const crash = view.popups.some((p) => p.kind === 'crash' && p.age < 0.3) ? 0.8 : 0
  const signal = view.signal ?? 1
  const drop = signal > 0.02 && signal < 0.98 ? 0.9 : 0
  const restored = 1 - clamp01((t - memo.restoredAt) / 0.5)
  const spike = hash(Math.floor(t * 4), 7) > 0.96 - view.heat * 0.01 ? 0.16 : 0
  return Math.max(hit, crash, drop, restored * 0.7, spike, view.damage >= 0.75 ? 0.14 : 0)
}

// ---------------------------------------------------------------------------
// Pieces shared by the layouts
// ---------------------------------------------------------------------------

export type Box = { kind: Layout; w: number; h: number; top: number }

function rollRow(c: Pen, rolls: Roll[], total: number, x: number, y: number, cell: number, size: number, t: number, color: string, glowAt = -9, glowIndex = -1) {
  const values = Object.values(coins(total))
  values.forEach((value, i) => {
    const r = rolls[i]
    if (r.value !== value) {
      r.prev = r.value
      r.value = value
      r.at = t
    }
    const left = x + i * cell
    if (i === glowIndex && t - glowAt < 1.2) {
      c.save()
      c.globalAlpha *= 1 - clamp01((t - glowAt) / 1.2)
      frame(c, left - 4, y - size * 0.72, cell - 6, size * 1.44, metals[i], 6, metals[i] + '33')
      c.restore()
    }
    coin(c, left + size * 0.42, y, size * 0.4, i)
    const p = ease((t - r.at) / 0.24)
    const tx = left + size * 0.98
    const base = c.globalAlpha
    c.save()
    c.beginPath()
    c.rect(tx - 2, y - size * 0.62, cell - size, size * 1.24)
    c.clip()
    if (p < 1) {
      c.globalAlpha = base * (1 - p)
      write(c, String(r.prev), tx, y - p * size * 0.9, size, color)
      c.globalAlpha = base * p
      write(c, String(value), tx, y + (1 - p) * size * 0.9, size, p < 0.6 ? white : color)
    } else write(c, String(value), tx, y, size, color)
    c.restore()
  })
}

/** Held cash (lost when busted) in four coins, banked cash below. Higher coins glow when they carry over */
function wallet(c: Pen, x: number, y: number, w: number, view: RunView, memo: Memo, t: number, size = 30) {
  const held = memo.held
  const before = Object.values(coins(Math.max(0, held - 1)))
  const now = Object.values(coins(held))
  for (let i = 3; i >= 1; i--)
    if (now[i] > before[i] && t - memo.gainAt < 0.1 && memo.carryAt < t - 0.3) {
      memo.carry = i
      memo.carryAt = t
      break
    }
  const flash = 1 - clamp01((t - memo.gainAt) / 0.5)
  const h = size * 2.4 + 46
  frame(c, x, y, w, h, flash > 0 ? gold : cyan)
  pair(c, '手持ち', 'HELD', x + 16, y + 17, cyan)
  write(c, '確保で没収', x + w - 16, y + 17, 13, '#ff8fa3', 'right')
  if (flash > 0) {
    c.fillStyle = `rgba(255, 204, 51, ${0.14 * flash})`
    c.fillRect(x + 6, y + 34, w - 12, size * 1.5)
  }
  rollRow(c, memo.wallet, held, x + 16, y + 34 + size * 0.75, (w - 32) / 4, size, t, white, memo.carryAt, memo.carry)
  const sy = y + h - 20
  c.fillStyle = '#9fd8ff1a'
  c.fillRect(x + 12, sy - 15, w - 24, 1)
  pair(c, '送金済み', 'SENT', x + 16, sy, green, 'left', 14)
  write(c, (view.sent ?? 0) + ' C', x + w - 16, sy, 18, green, 'right')
  if (t - memo.carryAt < 1.3 && memo.carry > 0) {
    const a = t - memo.carryAt
    c.save()
    c.globalAlpha *= 1 - clamp01((a - 0.9) / 0.4)
    shine(c, memo.carry === 3 ? 'PLATINUM!' : metalNames[memo.carry] + ' UP', x + w / 2, y + h + 22 - ease(a / 0.3) * 6, 24, metals[memo.carry], 'center', w, 14, true)
    c.restore()
  }
  return h
}

/** Multiplier, combo with its draining bar, wanted stars and the stage name */
function chain(c: Pen, x: number, y: number, w: number, view: RunView, memo: Memo, t: number) {
  const live = view.combo > 0
  const level = Math.min(5, Math.max(0, Math.floor(view.heat + 1e-6)))
  const rising = t - memo.heatAt < 2.4
  const hot = level >= 3
  frame(c, x, y, w, 122, rising || hot ? red : live ? magenta : steel)
  pair(c, '倍率', 'MULTI', x + 16, y + 17, gold)
  shine(c, '×' + view.multiplier.toFixed(1), x + 16, y + 50, 38, view.multiplier > 1.01 ? gold : steel, 'left', w * 0.42, 10, true)
  if (live) {
    const pulse = view.comboTime < 1.2 ? 1 + 0.1 * (1 - clamp01((t % 0.5) / 0.5)) : 1
    shine(c, String(view.combo), x + w - 92, y + 48, 34 * pulse, magenta, 'right', 90, 12, true)
    write(c, 'COMBO', x + w - 16, y + 52, 15, magenta, 'right')
  } else write(c, 'COMBO —', x + w - 16, y + 50, 15, '#8cb3cc88', 'right')
  const left = clamp01(view.comboTime / memo.comboTop)
  c.fillStyle = '#ff3ff022'
  c.fillRect(x + 12, y + 72, w - 24, 4)
  c.fillStyle = left < 0.3 && blink(t, 6) ? white : magenta
  c.fillRect(x + 12, y + 72, (w - 24) * (live ? left : 0), 4)
  // Wanted level: five stars, the current stage name in red from 3 up.
  const flash = rising && blink(t, 3)
  for (let i = 0; i < 5; i++) {
    const fill = clamp01(view.heat - i)
    star(c, x + 26 + i * 30, y + 99, 11, fill, flash ? white : hot ? red : amber)
  }
  pair(c, heatNames[level], 'HEAT ' + level, x + w - 16, y + 99, hot ? red : amber, 'right', 16, hot ? red : '#ffe2b8')
}

function star(c: Pen, x: number, y: number, r: number, fill: number, color: string) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr)
  }
  c.closePath()
  c.fillStyle = '#ffb34022'
  c.fill()
  if (fill > 0) {
    c.save()
    c.clip()
    c.fillStyle = color
    c.fillRect(x - r, y - r, 2 * r * fill, 2 * r)
    c.restore()
  }
}

/** Section number and name, the security rank chip, and the distance to the next DAK */
function nav(c: Pen, x: number, y: number, w: number, view: RunView, course: Course) {
  const accent = accentOf(view)
  const sections = course.sections
  const index = sections.findIndex((s) => s.id === view.section.id)
  frame(c, x, y, w, 104, accent)
  write(c, String(index + 1).padStart(2, '0') + '/' + String(sections.length).padStart(2, '0'), x + 16, y + 22, 15, accent)
  shine(c, view.section.name, x + 70, y + 22, 24, white, 'left', w - 90, 8)
  spaced(c, 3)
  write(c, view.section.caption, x + 70, y + 46, 12, accent, 'left', w - 90)
  c.letterSpacing = '0px'
  const rank = view.section.rank
  if (rank) {
    const color = rankColors[rank]
    frame(c, x + 16, y + 62, 112, 28, color, 7, color + '30')
    write(c, rankNames[rank], x + 72, y + 76, 15, color, 'center', 100)
  }
  const cps = course.checkpoints ?? []
  const next = view.next ?? 0
  const cp = cps[next]
  const label = cp ? 'DAK ' + distance(Math.max(0, course.mapDistance(cp.s) - course.mapDistance(view.s))) + '  +' + cp.bonus + 's' : 'GOAL ' + distance(Math.max(0, course.mapLength - course.mapDistance(view.s)))
  shine(c, label, x + w - 16, y + 77, 20, cp ? green : magenta, 'right', w - 150, 6)
}

function clock(c: Pen, cx: number, y: number, view: RunView, t: number, tone: string, size = 52) {
  const low = view.clock < 10 && view.phase === 'race'
  pair(c, '残り時間', 'TIME', cx, y, low ? red : tone, 'center', 14)
  shine(c, formatTime(view.clock), cx, y + size * 0.72, size, low ? (blink(t, 2) ? red : white) : tone === amber ? amber : white, 'center', undefined, low ? 18 : 10, true)
  let extend: Popup | undefined
  for (const p of view.popups) if (p.kind === 'checkpoint' && p.age < 2.5) extend = p
  if (extend) {
    c.save()
    c.globalAlpha *= 1 - clamp01((extend.age - 2) / 0.5)
    shine(c, extend.text.replace(/\s*s$/, '').replace(/\s*EXTEND$/, '') + ' EXTEND', cx, y + size * 1.5, 22 * (1 + 0.4 * (1 - ease(extend.age / 0.2))), green, 'center', undefined, 14, true)
    c.restore()
  }
}

/** The whole course as a bar: sections in their accent colors, DAK ticks, roadblocks, the player and pursuers */
function routeBand(c: Pen, x: number, y: number, w: number, view: RunView, course: Course, t: number) {
  const total = course.length
  const at = (s: number) => x + (w * clamp01(s / total)) / 1
  const h = 12
  for (const s of course.sections) {
    const color = s.look?.accent ?? cyan
    const current = s.id === view.section.id
    c.fillStyle = color + (current ? 'e0' : '55')
    c.fillRect(at(s.start) + 1, y, at(s.end) - at(s.start) - 2, h)
  }
  c.fillStyle = '#02091488'
  c.fillRect(at(view.s), y, x + w - at(view.s), h)
  for (const e of course.events ?? []) {
    if (e.kind === 'fortress') {
      c.fillStyle = '#ffb34070'
      for (let k = at(e.start); k < at(e.end); k += 4) c.fillRect(k, y - 3, 2, h + 6)
    }
    if (e.kind === 'roadblock') {
      const bx = at(e.end)
      c.strokeStyle = red
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(bx - 5, y - 6)
      c.lineTo(bx + 5, y + h + 6)
      c.moveTo(bx + 5, y - 6)
      c.lineTo(bx - 5, y + h + 6)
      c.stroke()
    }
  }
  ;(course.checkpoints ?? []).forEach((cp, i) => {
    c.fillStyle = i < (view.next ?? 0) ? '#5cff8a66' : green
    c.fillRect(at(cp.s) - 1.5, y - 7, 3, h + 14)
  })
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? white : ink
    c.fillRect(x + w - 4, y + (i * h) / 4, 4, h / 4)
  }
  for (const car of view.cars) {
    if (!car.active || car.kind !== 'police' || car.role === 'down') continue
    c.fillStyle = blink(t, 3) ? red : blue
    c.beginPath()
    c.arc(at(car.s), y + h / 2, 4, 0, Math.PI * 2)
    c.fill()
  }
  const px = at(view.s)
  c.save()
  c.shadowColor = white
  c.shadowBlur = 8 * unit
  c.fillStyle = white
  c.beginPath()
  c.moveTo(px, y - 2)
  c.lineTo(px + 7, y - 13)
  c.lineTo(px - 7, y - 13)
  c.closePath()
  c.fill()
  c.restore()
}

const chasers: number[] = []

/**
 * The wide-area route map (routeMap.ts) in a panel: where the run is between Kisara Tatara and Boso-Minami
 * International Airport. `follow` (map units wide, 0 = the whole road) zooms in on the player for the small
 * portrait and VR panels. During the countdown the panel shows tonight's route card instead (routeCard.ts).
 */
function mapPanel(c: Pen, x: number, y: number, w: number, h: number, view: RunView, course: Course, t: number, labels: 'all' | 'current' = 'all', size?: number, follow = 0) {
  if (view.phase === 'countdown') {
    paintRouteCard(c, { x, y, w, h }, course, clamp01(1 - view.countdown / tuning.countdown), t, size ?? 'small', w < 300 ? 'current' : labels)
    return
  }
  const accent = accentOf(view)
  frame(c, x, y, w, h, accent)
  pair(c, '広域図', 'ROUTE MAP', x + 14, y + 15, accent, 'left', 13)
  chasers.length = 0
  for (const car of view.cars) if (car.active && car.kind === 'police' && car.role !== 'down') chasers.push(car.s)
  const crop = follow ? followView(course, view.s, w - 10, h - 33, follow) : undefined
  drawRouteMap(c, x + 5, y + 28, w - 10, h - 33, course, { s: view.s, next: view.next, chasers }, t, { labels, size, view: crop })
}

/** Straight radar in road coordinates: ±12 m across, 240 m ahead (square-root scale), 60 m behind */
function radar(c: Pen, x: number, y: number, w: number, h: number, view: RunView, course: Course, t: number) {
  const accent = accentOf(view)
  frame(c, x, y, w, h, accent)
  pair(c, '交通観測', 'RADAR', x + 14, y + 15, accent, 'left', 13)
  const top = y + 30,
    bottom = y + h - 10
  const zero = top + (bottom - top) * 0.78
  const cx = x + w / 2
  const k = (w - 24) / 24
  const sx = (lat: number) => cx + (lat - view.x) * k
  const sy = (ds: number) => (ds >= 0 ? zero - Math.sqrt(Math.min(ds, 240) / 240) * (zero - top) : zero + (Math.min(-ds, 60) / 60) * (bottom - zero))
  c.save()
  c.beginPath()
  c.rect(x + 6, top, w - 12, bottom - top)
  c.clip()
  c.strokeStyle = '#9fd8ff22'
  c.lineWidth = 1
  for (let i = 0; i <= course.lanes; i++) {
    const lx = sx(course.laneX(0) - course.laneWidth / 2 + i * course.laneWidth)
    c.setLineDash(i === 0 || i === course.lanes ? [] : [6, 6])
    c.beginPath()
    c.moveTo(lx, top)
    c.lineTo(lx, bottom)
    c.stroke()
  }
  c.setLineDash([])
  for (const d of [60, 120, 240]) {
    c.fillStyle = '#9fd8ff18'
    c.fillRect(x + 8, sy(d), w - 16, 1)
  }
  for (const car of view.cars) {
    if (!car.active) continue
    const ds = car.s - view.s
    if (ds > 240 || ds < -60) continue
    const px = sx(car.x),
      py = sy(ds)
    const police = car.kind === 'police' && car.role !== 'down'
    if (police) {
      if (!blink(t, 4)) continue
      c.fillStyle = red
      c.fillRect(px - 4, py - 5, 8, 10)
    } else if (car.locked) {
      c.fillStyle = magenta
      c.beginPath()
      c.moveTo(px, py - 7)
      c.lineTo(px + 6, py)
      c.lineTo(px, py + 7)
      c.lineTo(px - 6, py)
      c.closePath()
      c.fill()
    } else {
      const rich = car.role === 'jackpot' || car.role === 'gold' || (car.scan >= 1 && car.cash >= 10)
      c.fillStyle = rich ? gold : car.role === 'down' ? '#8cb3cc66' : '#e8f4ffcc'
      const half = Math.max(1.5, (carSize[car.kind].width * k) / 2)
      c.fillRect(px - half, py - 3, half * 2, 6)
    }
  }
  if (view.drone) {
    // Interference while the SSS drone is overhead.
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(255, 60, 80, ${0.25 * hash(i, Math.floor(t * 12))})`
      c.fillRect(x + 8 + hash(i, Math.floor(t * 9)) * (w - 16), top + hash(i + 40, Math.floor(t * 9)) * (bottom - top), 10 + 20 * hash(i, 3), 1.5)
    }
  }
  c.restore()
  c.fillStyle = white
  c.beginPath()
  c.moveTo(cx, zero - 8)
  c.lineTo(cx + 6, zero + 7)
  c.lineTo(cx - 6, zero + 7)
  c.closePath()
  c.fill()
}

/**
 * Speaker colors of the comms log. The crew speaks in the section's accent; Black Hound in blue, LIMITS in their acid
 * (limitsArt), 新星狂走會 in crimson (shinseiArt), the traffic's drivers in pale grey
 */
const sideColors: Record<Exclude<Side, 'crew'>, string> = {
  hound: '#6aa8ff',
  limits: '#b6ff1f',
  shinsei: '#ff2e55',
  civilian: '#c9d3dc',
  other: '#9fe0d0',
}

/** Faction tag shown beside the speaker chip so similar accent and side colors stay distinct */
const sideTags: Record<Side, string> = {
  crew: 'CANNONBALL',
  hound: 'BLACK HOUND',
  limits: 'LIMITS',
  shinsei: 'SHINSEI',
  civilian: 'TRAFFIC',
  other: 'OPEN CH',
}

export type CommsSpec = {
  text: number
  chip: number
  history: number
  rows: number
  stacked: boolean
}

const commsSpecs: Record<'pc' | 'landscape' | 'portrait' | 'dash', CommsSpec> = {
  pc: { text: 24, chip: 15, history: 15, rows: 2, stacked: true },
  landscape: { text: 21, chip: 14, history: 14, rows: 1, stacked: true },
  portrait: { text: 18, chip: 13, history: 13, rows: 1, stacked: false },
  dash: { text: 20, chip: 15, history: 15, rows: 1, stacked: false },
}

const heroHeight = (s: CommsSpec) =>
  s.stacked ? 8 + s.chip * 1.7 + 6 + 2 * s.text * 1.22 + 10 : Math.max(s.chip * 1.7, s.text * 1.5) + 10

/** Total height reserved for the comms log (hero card + history rows) in a given layout */
export const commsHeight = (s: CommsSpec) => heroHeight(s) + s.rows * s.history * 1.5 + 4

const pcRightY = 76
const pcWalletH = 34 * 2.4 + 46

/** Top edge (virtual HUD units) of the LIMITS / 新星狂走會 card in the PC right column */
export function pcCardTop() {
  return pcRightY + commsHeight(commsSpecs.pc) + 12 + pcWalletH + 12 + 122 + 16
}

/** Two hex digits of alpha to append to a '#rrggbb' colour */
const alphaHex = (a: number) =>
  Math.round(clamp01(a) * 255)
    .toString(16)
    .padStart(2, '0')

/** Slanted panel with a forward-leaning left edge and a clipped top-right corner */
function slab(c: Pen, x: number, y: number, w: number, h: number, slant = 14, cut = 12) {
  c.beginPath()
  c.moveTo(x + slant, y)
  c.lineTo(x + w - cut, y)
  c.lineTo(x + w, y + cut)
  c.lineTo(x + w, y + h)
  c.lineTo(x, y + h)
  c.closePath()
}

/** White (or tinted) text with a heavy dark rim and a faction-colored neon bloom */
function neon(
  c: Pen,
  label: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  glowColor: string,
  align: CanvasTextAlign = 'left',
  max?: number,
  glow = 14,
) {
  setFont(c, size)
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#01060ee6'
  c.lineWidth = Math.max(3, size * 0.18)
  if (max) c.strokeText(label, x, y, max)
  else c.strokeText(label, x, y)
  c.save()
  if (glow > 0) {
    c.shadowColor = glowColor
    c.shadowBlur = glow * unit
  }
  c.fillStyle = fill
  if (max) c.fillText(label, x, y, max)
  else c.fillText(label, x, y)
  c.restore()
}

/** Compact diagonal hazard stripes for LIMITS comms header (duplicated here to avoid importing limitsArt) */
function commsHazard(c: Pen, x0: number, y0: number, w: number, h: number, color: string, step = 10) {
  c.save()
  c.beginPath()
  c.rect(x0, y0, w, h)
  c.clip()
  c.fillStyle = '#07080a99'
  c.fillRect(x0, y0, w, h)
  c.fillStyle = color
  for (let px = x0 - h; px < x0 + w + h; px += step * 2) {
    c.beginPath()
    c.moveTo(px, y0 + h)
    c.lineTo(px + step, y0 + h)
    c.lineTo(px + step + h, y0)
    c.lineTo(px + h, y0)
    c.closePath()
    c.fill()
  }
  c.restore()
}

const commsNoHead = new Set(['、', '。', '！', '？', '!', '?', '」', '』', '）', ')', '…', '・', 'ー'])
const commsBreakAfter = new Set(['。', '、', '！', '？', '!', '?', ' ', '　', '…'])

/**
 * Splits a full dialogue line into at most `maxLines` lines BEFORE typewriter slicing, so characters never jump lines
 * mid-typing. `maxLines === 1` (inline layouts) always returns a single line and relies on `fillText` maxWidth.
 */
function wrapComms(c: Pen, text: string, maxW: number, size: number, maxLines: number): string[] {
  if (maxLines <= 1) return [text]
  setFont(c, size)
  if (c.measureText(text).width <= maxW) return [text]
  const chars = Array.from(text)
  if (chars.length <= 1) return [text]
  const half = chars.length / 2
  // Prefer a punctuation or space break closest to the middle where both halves fit.
  let bestPunc = -1
  let bestPuncDist = Infinity
  for (let k = 1; k < chars.length; k++) {
    if (!commsBreakAfter.has(chars[k - 1]) || commsNoHead.has(chars[k])) continue
    const a = chars.slice(0, k).join('').trimEnd()
    const b = chars.slice(k).join('').trimStart()
    if (!a || !b) continue
    if (c.measureText(a).width <= maxW && c.measureText(b).width <= maxW) {
      const dist = Math.abs(k - half)
      if (dist < bestPuncDist) {
        bestPuncDist = dist
        bestPunc = k
      }
    }
  }
  if (bestPunc > 0) return [chars.slice(0, bestPunc).join('').trimEnd(), chars.slice(bestPunc).join('').trimStart()]
  // Otherwise split by character, avoiding prohibited line-start punctuation and minimizing the wider line.
  let bestK = Math.ceil(half)
  let bestScore = Infinity
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 1; k < chars.length; k++) {
      if (pass === 0 && commsNoHead.has(chars[k])) continue
      const a = chars.slice(0, k).join('').trimEnd()
      const b = chars.slice(k).join('').trimStart()
      if (!a || !b) continue
      const wa = c.measureText(a).width
      const wb = c.measureText(b).width
      const overflow = Math.max(0, wa - maxW) + Math.max(0, wb - maxW)
      const score = overflow * 100 + Math.max(wa, wb) + Math.abs(k - half) * 0.5
      if (score < bestScore) {
        bestScore = score
        bestK = k
      }
    }
    if (bestScore < Infinity) break
  }
  return [chars.slice(0, bestK).join('').trimEnd(), chars.slice(bestK).join('').trimStart()]
}

/** Faint standby strip shown when no comms lines are on the air, anchoring the reserved top-right slot */
function drawCommsStandby(c: Pen, x: number, y: number, w: number, spec: CommsSpec, accent: string, t: number, alpha: number) {
  if (alpha <= 0.01) return
  const bandH = spec.stacked ? 32 : Math.min(30, heroHeight(spec))
  const slant = spec.stacked ? 10 : 8
  const cut = spec.stacked ? 9 : 7
  const cy = y + bandH / 2
  const pulse = 0.55 + 0.45 * Math.sin(t * 2)
  c.save()
  c.globalAlpha *= alpha * 0.6
  slab(c, x, y, w, bandH, slant, cut)
  c.fillStyle = '#020f1f88'
  c.fill()
  c.strokeStyle = accent + '55'
  c.lineWidth = 1.2
  c.stroke()
  // Quiet left accent tick
  c.fillStyle = accent + '88'
  c.beginPath()
  c.moveTo(x + slant, y)
  c.lineTo(x + slant + 4, y)
  c.lineTo(x + 4, y + bandH)
  c.lineTo(x, y + bandH)
  c.closePath()
  c.fill()
  // Soft pulsing dot + standby label
  const dotX = x + slant + 14
  c.fillStyle = accent + alphaHex(0.35 + 0.45 * pulse)
  c.beginPath()
  c.arc(dotX, cy, 3.2, 0, Math.PI * 2)
  c.fill()
  const fontSize = Math.max(11, spec.chip - 2)
  setFont(c, fontSize)
  spaced(c, 1.4)
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = '#bfe4ffbb'
  c.fillText('COMMS ── 待機中', dotX + 10, cy + 0.5, w - slant - cut - 64)
  c.letterSpacing = '0px'
  // Flat idle signal bars on the right
  const barBaseX = x + w - cut - 24
  for (let i = 0; i < 4; i++) {
    const bh = 3 + i * 1.4
    c.fillStyle = accent + (i < 2 ? '66' : '33')
    c.fillRect(barBaseX + i * 5, cy + 5 - bh, 3, bh)
  }
  c.restore()
}

/**
 * The comms log (view.feed): the newest line rendered large and vivid in a slanted neon hero card, with older lines
 * stacked underneath as compact history strips (PC: 2, others: 1). While empty, a faint standby strip keeps the
 * column anchored without shifting the wallet below.
 */
function comms(c: Pen, x: number, y: number, w: number, view: RunView, spec: CommsSpec, t: number) {
  const life = tuning.feed.life
  const fade = (age: number) => (age >= life ? 0 : (0.18 + 0.82 * clamp01(age / 0.12)) * (1 - clamp01((age - (life - 0.6)) / 0.6)))
  const accent = accentOf(view)
  const shown = (view.feed ?? []).filter((l) => fade(l.age) > 0.01)
  if (!shown.length) {
    drawCommsStandby(c, x, y, w, spec, accent, t, 1)
    return
  }
  const hero = shown[shown.length - 1]
  const heroFade = fade(hero.age)
  const panelFade = Math.max(...shown.map((l) => fade(l.age)))
  if (panelFade < 1) drawCommsStandby(c, x, y, w, spec, accent, t, 1 - panelFade)

  const heroH = heroHeight(spec)
  const color = hero.side === 'crew' ? accent : sideColors[hero.side]
  const urgent = !!hero.urgent
  const loud = hero.side === 'civilian' ? 0.48 : 1
  const a = hero.age
  const hitSpan = urgent ? 0.8 : 0.45
  const hit = clamp01((1 - clamp01(a / hitSpan)) * (urgent ? 1.15 : loud))
  const breath = 0.5 + 0.5 * Math.sin(t * 3)
  const slant = spec.stacked ? 14 : 9
  const cut = spec.stacked ? 12 : 8
  const stripeW = hero.side === 'shinsei' ? (spec.stacked ? 9 : 6) : spec.stacked ? 6 : 4
  const slideX = (1 - ease(a / 0.22)) * w * 0.28

  const drawHero = () => {
    // 1. Panel body with faction gradient and breathing outer glow
    c.save()
    slab(c, x, y, w, heroH, slant, cut)
    const back = c.createLinearGradient(x, 0, x + w, 0)
    back.addColorStop(0, color + alphaHex((0.34 + 0.08 * breath) * loud + 0.36 * hit))
    back.addColorStop(0.48, '#071428eb')
    back.addColorStop(1, '#020f1fe2')
    c.fillStyle = back
    c.shadowColor = urgent && blink(t, 6) ? gold : color
    c.shadowBlur = ((14 + 8 * breath) * loud + 32 * hit) * unit
    c.fill()
    c.restore()

    // 2. Interior decorations clipped to the slab: faction header, left stripe, sheen, flash wash
    c.save()
    slab(c, x, y, w, heroH, slant, cut)
    c.clip()

    if (spec.stacked) {
      const headerBandH = 6 + spec.chip * 1.7 + 4
      if (hero.side === 'limits') {
        commsHazard(c, x, y, w, headerBandH, '#b6ff1f38', 10)
      } else if (hero.side === 'shinsei') {
        c.fillStyle = '#ff2e5528'
        c.fillRect(x, y, w, headerBandH)
        c.fillStyle = '#ff2e55cc'
        c.fillRect(x, y, w, 3)
      } else {
        const hg = c.createLinearGradient(x, 0, x + w, 0)
        hg.addColorStop(0, color + alphaHex(0.2 * loud))
        hg.addColorStop(0.7, '#04132644')
        hg.addColorStop(1, '#020f1f00')
        c.fillStyle = hg
        c.fillRect(x, y, w, headerBandH)
      }
      // Subtle divider under the header
      c.fillStyle = color + alphaHex(0.32 * loud)
      c.fillRect(x, y + headerBandH - 1, w, 1)
    }

    // Left slanted faction stripe
    if (hero.side === 'hound') {
      const swap = blink(t, 3)
      const topC = swap ? red : blue
      const botC = swap ? blue : red
      const midY = y + heroH / 2
      const midSlant = slant / 2
      c.fillStyle = topC
      c.beginPath()
      c.moveTo(x + slant, y)
      c.lineTo(x + slant + stripeW, y)
      c.lineTo(x + midSlant + stripeW, midY)
      c.lineTo(x + midSlant, midY)
      c.closePath()
      c.fill()
      c.fillStyle = botC
      c.beginPath()
      c.moveTo(x + midSlant, midY)
      c.lineTo(x + midSlant + stripeW, midY)
      c.lineTo(x + stripeW, y + heroH)
      c.lineTo(x, y + heroH)
      c.closePath()
      c.fill()
      // Subtle patrol wash across left edge
      const wash = c.createLinearGradient(x, y, x + w * 0.35, y)
      wash.addColorStop(0, (swap ? red : blue) + '2e')
      wash.addColorStop(1, '#00000000')
      c.fillStyle = wash
      c.fillRect(x, y, w * 0.35, heroH)
    } else {
      c.fillStyle = urgent && blink(t, 6) ? gold : color + alphaHex(0.65 + 0.35 * loud)
      c.beginPath()
      c.moveTo(x + slant, y)
      c.lineTo(x + slant + stripeW, y)
      c.lineTo(x + stripeW, y + heroH)
      c.lineTo(x, y + heroH)
      c.closePath()
      c.fill()
      if (hero.side === 'shinsei') {
        c.fillStyle = '#ffffffbb'
        c.beginPath()
        c.moveTo(x + slant + stripeW - 2.5, y)
        c.lineTo(x + slant + stripeW - 1, y)
        c.lineTo(x + stripeW - 1, y + heroH)
        c.lineTo(x + stripeW - 2.5, y + heroH)
        c.closePath()
        c.fill()
      }
    }

    // Diagonal light sheen on entry and every 2.6 s thereafter
    const entrySweep = a < 0.72 ? a / 0.72 : -1
    const loopSweep = loud >= 0.8 && a >= 0.72 ? ((a - 0.72) % 2.6) / 0.95 : -1
    const sweep = entrySweep >= 0 ? entrySweep : loopSweep < 1 ? loopSweep : -1
    if (sweep >= 0 && sweep < 1) {
      c.save()
      c.globalCompositeOperation = 'lighter'
      const sx = x - heroH + (w + 2 * heroH) * sweep
      c.translate(sx, y)
      c.transform(1, 0, -0.6, 1, 0, 0)
      const sheen = c.createLinearGradient(-heroH * 0.4, 0, heroH * 0.4, 0)
      const peak = entrySweep >= 0 ? alphaHex(0.38 * loud) : alphaHex(0.22 * loud)
      sheen.addColorStop(0, '#ffffff00')
      sheen.addColorStop(0.5, '#ffffff' + peak)
      sheen.addColorStop(1, '#ffffff00')
      c.fillStyle = sheen
      c.fillRect(-heroH * 0.4, 0, heroH * 0.8, heroH)
      c.restore()
    }

    // White arrival flash wash
    if (hit > 0.01) {
      c.fillStyle = '#ffffff' + alphaHex(0.42 * hit * hit)
      c.fillRect(x, y, w, heroH)
    }
    c.restore()

    // 3. Double neon border + corner highlights
    slab(c, x, y, w, heroH, slant, cut)
    c.lineJoin = 'miter'
    c.strokeStyle = color + alphaHex(0.32 * loud + 0.28 * hit)
    c.lineWidth = 6
    c.stroke()
    c.save()
    c.shadowColor = color
    c.shadowBlur = (8 + 8 * breath) * loud * unit
    c.strokeStyle = hit > 0.45 ? white : color
    c.lineWidth = (2.4 + 1.8 * hit) * (0.72 + 0.28 * loud)
    c.stroke()
    c.restore()
    // Inner crisp hairline
    slab(c, x + 4, y + 3.5, w - 8, heroH - 7, Math.max(4, slant - 1), Math.max(4, cut - 2))
    c.strokeStyle = '#ffffff48'
    c.lineWidth = 1
    c.stroke()
    // Top-right and bottom-right corner accent bars
    c.fillStyle = color
    c.fillRect(x + w - cut - 26, y - 1.5, 24, 3)
    c.fillRect(x + w - 26, y + heroH - 1.5, 26, 3)

    // 4. Header / speaker chip + body text
    const padL = x + slant + stripeW + (spec.stacked ? 8 : 6)
    const padR = x + w - 12

    let bodyX = padL
    let bodyMaxW = padR - padL
    let bodyTop = y + 6
    let bodyH = heroH - 12

    if (spec.stacked) {
      const chipH = spec.chip * 1.7
      const hy = y + 6
      const hcy = hy + chipH / 2
      // Right cluster: blinking ● COMMS + 4 animated signal bars
      const barsW = 20
      const barsX = x + w - cut - 4 - barsW
      const maxBarH = spec.chip * 0.85
      for (let i = 0; i < 4; i++) {
        const amp = loud < 0.8 ? 0.35 + 0.25 * hash(i + 3, Math.floor(t * 4)) : 0.28 + 0.72 * hash(i + 1, Math.floor(t * 8))
        const bh = Math.max(3, maxBarH * amp)
        c.fillStyle = i === 3 && urgent ? gold : color + alphaHex(0.55 + 0.45 * loud)
        c.fillRect(barsX + i * 5, hcy + maxBarH / 2 - bh, 3, bh)
      }
      const commsSize = spec.chip * 0.68
      setFont(c, commsSize)
      spaced(c, 1.2)
      const commsW = c.measureText('COMMS').width
      const commsRight = barsX - 5
      c.textAlign = 'right'
      c.textBaseline = 'middle'
      c.fillStyle = '#dff6ffcc'
      c.fillText('COMMS', commsRight, hcy + 0.5)
      c.letterSpacing = '0px'
      const dotX = commsRight - commsW - 7
      const dotOn = blink(t, urgent ? 6 : 2.5)
      c.save()
      if (dotOn) {
        c.shadowColor = red
        c.shadowBlur = 7 * unit
      }
      c.fillStyle = dotOn ? red : '#ff315644'
      c.beginPath()
      c.arc(dotX, hcy, 3.4, 0, Math.PI * 2)
      c.fill()
      c.restore()

      const rightClusterLeft = dotX - 10
      let curX = padL

      // Optional urgent '!!' badge
      if (urgent) {
        const uw = 24
        const sk = 5
        c.save()
        c.fillStyle = blink(t, 6) ? gold : red
        c.beginPath()
        c.moveTo(curX + sk, hy)
        c.lineTo(curX + uw + sk, hy)
        c.lineTo(curX + uw, hy + chipH)
        c.lineTo(curX, hy + chipH)
        c.closePath()
        c.fill()
        write(c, '!!', curX + uw / 2 + sk / 2, hcy + 0.5, spec.chip * 0.92, ink, 'center')
        c.restore()
        curX += uw + 6
      }

      // Parallelogram speaker chip with arrival pop
      setFont(c, spec.chip)
      const maxWhoW = Math.max(40, Math.min(w * (w < 380 ? 0.46 : 0.53), rightClusterLeft - curX - 24))
      const whoW = Math.min(c.measureText(hero.who).width, maxWhoW)
      const chipW = whoW + 16
      const sk = 6
      const pop = 1 + 0.24 * (1 - ease(a / 0.18)) * loud
      c.save()
      c.translate(curX + chipW / 2, hcy)
      c.scale(pop, pop)
      c.translate(-(curX + chipW / 2), -hcy)
      c.save()
      c.shadowColor = color
      c.shadowBlur = 10 * loud * unit
      c.fillStyle = color
      c.beginPath()
      c.moveTo(curX + sk, hy)
      c.lineTo(curX + chipW + sk, hy)
      c.lineTo(curX + chipW, hy + chipH)
      c.lineTo(curX, hy + chipH)
      c.closePath()
      c.fill()
      c.restore()
      write(c, hero.who, curX + sk / 2 + 8, hcy + 0.5, spec.chip, ink, 'left', whoW)
      c.restore()

      // Faction tag right of the chip
      const tagX = curX + chipW + sk + 6
      const tagAvail = rightClusterLeft - tagX
      if (tagAvail >= 32) {
        setFont(c, spec.chip * 0.72)
        spaced(c, w < 380 ? 0.9 : 1.3)
        c.textAlign = 'left'
        c.textBaseline = 'middle'
        c.fillStyle = color
        c.fillText(sideTags[hero.side], tagX, hcy + 1, tagAvail)
        c.letterSpacing = '0px'
      }

      bodyTop = hy + chipH + 6
      bodyH = heroH - (bodyTop - y) - 8
    } else {
      // Inline layout (portrait & VR dash): speaker chip on the left, single-line body on the right
      const cy = y + heroH / 2
      const chipH = spec.chip * 1.65
      const hy = cy - chipH / 2
      let curX = padL
      if (urgent) {
        const uw = 20
        const sk = 4
        c.fillStyle = blink(t, 6) ? gold : red
        c.beginPath()
        c.moveTo(curX + sk, hy)
        c.lineTo(curX + uw + sk, hy)
        c.lineTo(curX + uw, hy + chipH)
        c.lineTo(curX, hy + chipH)
        c.closePath()
        c.fill()
        write(c, '!!', curX + uw / 2 + sk / 2, cy + 0.5, spec.chip * 0.9, ink, 'center')
        curX += uw + 5
      }
      setFont(c, spec.chip)
      const maxWhoW = Math.max(40, w * 0.32)
      const whoW = Math.min(c.measureText(hero.who).width, maxWhoW)
      const chipW = whoW + 14
      const sk = 5
      const pop = 1 + 0.2 * (1 - ease(a / 0.18)) * loud
      c.save()
      c.translate(curX + chipW / 2, cy)
      c.scale(pop, pop)
      c.translate(-(curX + chipW / 2), -cy)
      c.save()
      c.shadowColor = color
      c.shadowBlur = 8 * loud * unit
      c.fillStyle = color
      c.beginPath()
      c.moveTo(curX + sk, hy)
      c.lineTo(curX + chipW + sk, hy)
      c.lineTo(curX + chipW, hy + chipH)
      c.lineTo(curX, hy + chipH)
      c.closePath()
      c.fill()
      c.restore()
      write(c, hero.who, curX + sk / 2 + 7, cy + 0.5, spec.chip, ink, 'left', whoW)
      c.restore()

      bodyX = curX + chipW + sk + 8
      bodyMaxW = Math.max(40, padR - bodyX)
      bodyTop = y + 4
      bodyH = heroH - 8
    }

    // 5. Pre-wrapped body text with 30 chars/sec typewriter, blinking cursor, and finish underline
    const lines = wrapComms(c, hero.text, bodyMaxW, spec.text, spec.stacked ? 2 : 1)
    const totalChars = lines.reduce((sum, l) => sum + Array.from(l).length, 0)
    const typed = Math.max(1, Math.ceil(a * 30))
    const typing = typed < totalChars
    let rem = typed
    let cursorLine = -1
    const vis: string[] = []
    for (let i = 0; i < lines.length; i++) {
      const chs = Array.from(lines[i])
      if (rem <= 0) {
        vis.push('')
      } else if (rem < chs.length) {
        vis.push(chs.slice(0, rem).join(''))
        cursorLine = i
        rem = 0
      } else {
        vis.push(lines[i])
        rem -= chs.length
      }
    }
    const lineH = spec.text * 1.22
    const midY = bodyTop + bodyH / 2
    const lineYs = lines.length === 1 ? [midY] : [midY - lineH / 2, midY + lineH / 2]
    const glowAmt = (14 + 6 * hit) * loud

    for (let i = 0; i < vis.length; i++) {
      if (!vis[i]) continue
      neon(c, vis[i], bodyX, lineYs[i], spec.text, white, color, 'left', bodyMaxW, glowAmt)
    }

    if (typing && cursorLine >= 0 && blink(t, 8)) {
      setFont(c, spec.text)
      const measured = Math.min(bodyMaxW - spec.text * 0.5, c.measureText(vis[cursorLine]).width)
      neon(c, '▌', bodyX + measured + 2, lineYs[cursorLine], spec.text, color, color, 'left', undefined, 10)
    } else if (!typing) {
      const doneAge = a - totalChars / 30
      if (doneAge >= 0 && doneAge < 0.55) {
        const lastIdx = lines.length - 1
        setFont(c, spec.text)
        const lastW = Math.min(bodyMaxW, c.measureText(lines[lastIdx]).width)
        const sweepK = ease(doneAge / 0.32)
        const fadeOut = 1 - clamp01((doneAge - 0.32) / 0.23)
        c.save()
        c.globalAlpha *= fadeOut * loud
        lineGlow(c, bodyX, bodyX + lastW * sweepK, lineYs[lastIdx] + spec.text * 0.58, color, 2.5)
        c.restore()
      }
    }
  }

  // Draw the hero card with slide-in and brief horizontal strip glitch on arrival
  c.save()
  c.globalAlpha *= heroFade
  c.translate(slideX, 0)
  if (a < 0.12 && loud >= 0.8) {
    const strips = 4
    const sh = (heroH + 24) / strips
    for (let i = 0; i < strips; i++) {
      c.save()
      c.beginPath()
      c.rect(x - 40, y - 12 + i * sh, w + 80, sh + 1)
      c.clip()
      c.translate((hash(i, Math.floor(a * 40)) - 0.5) * 20 * (1 - a / 0.12), 0)
      drawHero()
      c.restore()
    }
  } else drawHero()
  c.restore()

  // History rows below the hero (newest-first, unaffected by hero slide-in)
  const older = shown.slice(0, -1).reverse().slice(0, spec.rows)
  const rowH = spec.history * 1.5
  const histY0 = y + heroH + 4
  older.forEach((line, i) => {
    const lf = fade(line.age)
    if (lf <= 0.01) return
    const ry = histY0 + i * rowH
    const rcy = ry + rowH / 2
    const lColor = line.side === 'crew' ? accent : sideColors[line.side]
    c.save()
    c.globalAlpha *= lf * 0.72
    c.fillStyle = '#020f1fa8'
    c.fillRect(x, ry, w, rowH - 2)
    c.strokeStyle = lColor + '40'
    c.lineWidth = 1
    c.strokeRect(x + 0.5, ry + 0.5, w - 1, rowH - 3)
    c.fillStyle = lColor
    c.fillRect(x, ry, 3, rowH - 2)
    const whoSize = spec.history * 0.88
    setFont(c, whoSize)
    const ww = Math.min(c.measureText(line.who).width, w * 0.34)
    write(c, line.who, x + 10, rcy - 0.5, whoSize, lColor, 'left', ww)
    write(c, line.text, x + 18 + ww, rcy - 0.5, spec.history, '#dff6ffdd', 'left', w - ww - 26)
    c.restore()
  })
}

/** Speed and tachometer arc; nitro (10 cells with count & state badge) and body arcs on either side */
function speedCluster(c: Pen, cx: number, cy: number, R: number, view: RunView, t: number, tone: string, side = true, memo?: Memo) {
  const kmh = Math.max(0, view.speed * 3.6)
  // The dial ends at the nitro's top speed (《脱出》 goes further).
  const top = Math.max(view.maxSpeed, boostTop(view.mode)) * 3.6
  const a0 = Math.PI * 1.13,
    a1 = Math.PI * 1.87
  const back = c.createRadialGradient(cx, cy, R * 0.2, cx, cy, R + 34)
  back.addColorStop(0, '#020f1fc0')
  back.addColorStop(0.8, '#020f1f70')
  back.addColorStop(1, '#020f1f00')
  c.fillStyle = back
  c.beginPath()
  c.arc(cx, cy, R + 34, Math.PI, Math.PI * 2)
  c.lineTo(cx + R + 34, cy + 30)
  c.lineTo(cx - R - 34, cy + 30)
  c.fill()
  c.lineCap = 'butt'
  c.strokeStyle = '#9fd8ff22'
  c.lineWidth = 9
  c.beginPath()
  c.arc(cx, cy, R, a0, a1)
  c.stroke()
  const value = a0 + (a1 - a0) * clamp01(kmh / top)
  const color = view.boosting ? cyan : tone
  c.save()
  c.shadowColor = color
  c.shadowBlur = 12 * unit
  c.strokeStyle = color
  c.beginPath()
  c.arc(cx, cy, R, a0, value)
  c.stroke()
  c.restore()
  c.strokeStyle = '#8cb3cc'
  for (let v = 0; v <= top; v += 25) {
    const a = a0 + ((a1 - a0) * v) / top
    const major = v % 100 === 0
    c.lineWidth = major ? 2 : 1
    c.beginPath()
    c.moveTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7))
    c.lineTo(cx + Math.cos(a) * (R - (major ? 17 : 12)), cy + Math.sin(a) * (R - (major ? 17 : 12)))
    c.stroke()
  }
  shine(c, String(Math.round(kmh)), cx, cy - R * 0.36, R * 0.5, tone === amber ? amber : white, 'center', undefined, 10, true)
  write(c, 'km/h', cx, cy - R * 0.02, Math.max(12, R * 0.12), tone, 'center')
  if (!side) return
  // Nitro: ten cells on the left arc (1 cell = 1 tap). Body: ten cells on the right.
  const r2 = R + 18
  const nitroArc = (from: number, to: number, fill: number, color: string, width = 8, backStyle = '#9fd8ff22', glow = 0, glowColor = color) => {
    c.strokeStyle = backStyle
    c.lineWidth = width
    c.beginPath()
    c.arc(cx, cy, r2, from, to)
    c.stroke()
    if (fill <= 0) return
    c.save()
    if (glow > 0) {
      c.shadowColor = glowColor
      c.shadowBlur = glow * unit
    }
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(cx, cy, r2, from, from + (to - from) * clamp01(fill))
    c.stroke()
    c.restore()
  }
  const span = (a1 - a0) * 0.44
  const look = nitroLook(view, t)
  const n = clamp01(view.nitro)
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 4)
  const cellGlow = look.state === 'BOOST' ? 14 : look.state === 'MAX' ? 10 + 8 * pulse : look.state === 'EMPTY' ? 0 : 10
  const cellBack = look.state === 'EMPTY' ? '#ff315628' : '#9fd8ff22'
  for (let i = 0; i < nitroCells; i++) {
    const from = a0 + (span / nitroCells) * i + 0.009,
      to = a0 + (span / nitroCells) * (i + 1) - 0.009
    nitroArc(from, to, n * nitroCells - i, look.fill, 13, cellBack, cellGlow, look.color)
  }
  // Halfway tick (5 cells) on the outer rim of the nitro arc
  const midA = a0 + span / 2
  c.strokeStyle = look.color + 'aa'
  c.lineWidth = 2
  c.beginPath()
  c.moveTo(cx + Math.cos(midA) * (r2 + 8), cy + Math.sin(midA) * (r2 + 8))
  c.lineTo(cx + Math.cos(midA) * (r2 + 13), cy + Math.sin(midA) * (r2 + 13))
  c.stroke()
  const body = clamp01(1 - view.damage)
  const bodyColor = body < 0.25 ? red : body < 0.55 ? amber : green
  for (let i = 0; i < 10; i++) {
    const from = a1 - span + (span / 10) * i + 0.008,
      to = a1 - span + (span / 10) * (i + 1) - 0.008
    nitroArc(from, to, body * 10 - i, body < 0.25 && blink(t, 3) ? white : bodyColor)
  }
  const lx = cx + Math.cos(a0) * r2,
    ly = cy + Math.sin(a0) * r2
  const stateInk = look.state === 'EMPTY' && !blink(t, 3) ? '#ff315644' : look.color
  const bx = lx - 16
  const bw = Math.max(108, R * 0.78)
  const bh = R * 0.5
  const by = ly - bh * 0.56
  chamfer(c, bx - bw, by, bw, bh, 8)
  c.fillStyle = '#020f1fc0'
  c.fill()
  c.strokeStyle = look.color + (look.state === 'MAX' ? (pulse > 0.5 ? 'e0' : '90') : '70')
  c.lineWidth = look.state === 'MAX' ? 1.8 : 1.2
  c.stroke()
  c.fillStyle = stateInk
  c.fillRect(bx - 3, by + 4, 3, bh - 8)
  const tx = bx - 9
  shine(c, '×' + look.shots, tx, by + bh * 0.37, R * 0.29, look.color, 'right', bw - 14, look.state === 'MAX' ? 12 + 8 * pulse : 10, true)
  pair(c, 'ニトロ', look.state, tx, by + bh * 0.78, stateInk, 'right', Math.max(11.5, R * 0.095))
  if (memo && t - memo.nitroAt < 0.8 && memo.nitroGain >= 0.45) {
    const p = clamp01((t - memo.nitroAt) / 0.8)
    const steps = Math.round(memo.nitroGain * 2) / 2
    const label = '+' + (Number.isInteger(steps) ? String(steps) : steps.toFixed(1))
    c.save()
    c.globalAlpha *= p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35
    shine(c, label, tx, by - 8 - ease(p) * 24, Math.max(18, R * 0.17), green, 'right', undefined, 10, true)
    c.restore()
  }
  const rx = cx + Math.cos(a1) * r2
  pair(c, '車体', 'BODY ' + Math.round(body * 100) + '%', rx + 6, ly + 20, bodyColor, 'center', 13)
}

/** Horizontal nitro and body bars for the phone layouts */
function bars(c: Pen, x: number, y: number, w: number, view: RunView, t: number, stacked: boolean) {
  const look = nitroLook(view, t)
  const stateInk = look.state === 'EMPTY' && !blink(t, 3) ? '#ff315644' : look.color
  const body = clamp01(1 - view.damage)
  const bodyColor = body < 0.25 ? red : body < 0.55 ? amber : green
  const bw = stacked ? w : (w - 12) / 2
  const by = stacked ? y + 52 : y
  frame(c, x, y, bw, 46, look.color, 8)
  pair(c, 'ニトロ', look.state, x + 10, y + 13, stateInk, 'left', 12)
  shine(c, '×' + look.shots, x + bw - 10, y + 13, 18, look.color, 'right', 56, look.state === 'MAX' ? 10 : 6, true)
  cells(c, x + 10, y + 25, bw - 20, 13, clamp01(view.nitro), nitroCells, look.fill, look.state === 'EMPTY' ? '#ff315620' : '#ff3ff024')
  const bx = stacked ? x : x + bw + 12
  frame(c, bx, by, bw, 46, bodyColor, 8)
  pair(c, '車体', 'BODY', bx + 12, by + 14, bodyColor, 'left', 13)
  write(c, Math.round(body * 100) + '%', bx + bw - 12, by + 14, 14, bodyColor, 'right')
  cells(c, bx + 12, by + 26, bw - 24, 12, body, 10, body < 0.25 && blink(t, 3) ? white : bodyColor, '#9fd8ff1c')
}

export type NitroState = 'BOOST' | 'MAX' | 'READY' | 'LOW' | 'EMPTY'

/** Shared nitro count, state word and colours across PC, phone, VR dash and pause screens */
export function nitroLook(view: RunView, t: number): { shots: number; state: NitroState; color: string; fill: string } {
  const n = clamp01(view.nitro)
  const shots = Math.min(nitroCells, Math.floor((n + 1e-6) / tuning.nitro.tap))
  if (view.boosting) {
    return { shots, state: 'BOOST', color: cyan, fill: blink(t, 8) ? white : cyan }
  }
  if (shots >= nitroCells) {
    const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 4)
    return { shots: nitroCells, state: 'MAX', color: gold, fill: pulse > 0.55 ? '#fff2b0' : gold }
  }
  if (shots >= 1) {
    return { shots, state: 'READY', color: magenta, fill: magenta }
  }
  if (n >= 1e-6) {
    return { shots: 0, state: 'LOW', color: amber, fill: amber }
  }
  return { shots: 0, state: 'EMPTY', color: red, fill: '#ff315655' }
}

const actionText = { tether: 'テザー', jam: 'ジャミング', nitro: 'ニトロ', skip: '店頭に戻る', none: '' } as const

function actionHint(c: Pen, cx: number, y: number, view: RunView, kind: Layout, t: number, size = 22) {
  const action = view.action ?? 'none'
  if (action === 'none') return
  // The verb follows the input, not the layout: a mouse in a narrow, tall window gets the portrait layout, yet its
  // click never fires nitro (Cannonball.tsx's pcClick), so it must still read SHIFT / CLICK.
  const mouse = kind !== 'dash' && kind !== 'banner' && !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)
  const verb = mouse ? (action === 'nitro' ? 'SHIFT' : 'CLICK') : kind === 'dash' ? 'TRIGGER' : 'TAP'
  const suffix = action === 'nitro' ? ' ×' + nitroLook(view, t).shots : ''
  const label = verb + ': ' + actionText[action] + suffix
  const color = action === 'tether' ? green : action === 'jam' ? amber : action === 'skip' ? white : view.nitro >= tuning.nitro.min - 1e-6 ? cyan : steel
  setFont(c, size)
  const width = c.measureText(label).width + 34
  const pulse = action === 'tether' && blink(t, 4)
  // See-through: the hint sits on the road ahead on wide screens.
  frame(c, cx - width / 2, y - size * 0.8, width, size * 1.6, color, 8, pulse ? color + '48' : '#020f1f4c')
  shine(c, label, cx, y, size, color, 'center', undefined, 6)
}

/**
 * The run's star mode (modeArt): its panel with the top-left at (x, y), flashing and swelling as the mode fires.
 * Nothing in a plain run. The layouts draw it outside ar(): it stays in the tunnel.
 */
function modePanel(c: Pen, x: number, y: number, w: number, h: number, view: RunView, t: number, size: number) {
  const look = modeLook(view)
  if (look) drawModePanel(c, x, y, w, h, look, t, modeHit(view), size)
}

/**
 * A hidden mode firing (modeArt): its mark (《神の御言葉》 and the rest) slamming up in front, centred on (cx, cy), with
 * the reason under it. Drawn outside ar(), so it shows in the tunnel too. True while one is up.
 */
function modeMark(c: Pen, cx: number, cy: number, view: RunView, maxW: number, size: number) {
  const mark = modeFiring(view)
  const look = mark && modeLook(view)
  if (!mark || !look) return false
  drawModeFlash(c, look, mark, cx, cy, maxW, size)
  return true
}

function popupStack(c: Pen, cx: number, y: number, view: RunView, max: number, size = 26) {
  // A hidden mode's mark has a place of its own above the road (modeMark; the banner board in VR), not in this list.
  const list: Popup[] = []
  for (let i = view.popups.length - 1; i >= 0 && list.length < max; i--) {
    const p = view.popups[i]
    if (p.kind === 'section' || p.kind === 'warning' || p.kind === 'checkpoint' || p.kind === 'mode' || p.age > 2.6) continue
    list.push(p)
  }
  let yy = y
  for (const p of list) {
    const big = p.kind === 'jackpot' || p.kind === 'takedown' || p.kind === 'crash' || p.kind === 'perfect'
    const s = (big ? size * 1.35 : size) * (1 + 0.45 * (1 - ease(p.age / 0.18)))
    c.save()
    c.globalAlpha *= 1 - clamp01((p.age - 2) / 0.6)
    shine(c, p.text, cx, yy, s, popupColors[p.kind], 'center', undefined, big ? 18 : 10, true)
    if (p.sub) write(c, p.sub, cx, yy + s * 0.72, size * 0.55, '#dff6ffcc', 'center')
    c.restore()
    yy += s * (p.sub ? 1.5 : 1.15)
  }
}

/** Red ring that fills as the police box the player in */
function bustRing(c: Pen, cx: number, cy: number, r: number, view: RunView, t: number) {
  const bust = clamp01(view.bust ?? 0)
  if (bust < 0.04) return
  c.save()
  c.lineWidth = 6
  c.strokeStyle = '#ff315640'
  c.beginPath()
  c.arc(cx, cy, r, 0, Math.PI * 2)
  c.stroke()
  c.strokeStyle = bust > 0.7 && blink(t, 3) ? white : red
  c.shadowColor = red
  c.shadowBlur = 14 * unit
  c.beginPath()
  c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * bust)
  c.stroke()
  c.restore()
  shine(c, '確保 ' + Math.round(bust * 100) + '%', cx, cy - r - 16, 18, red, 'center', undefined, 8)
}

function crosshair(c: Pen, cx: number, cy: number, view: RunView) {
  const color = view.action === 'tether' ? green : white
  c.fillStyle = '#020914aa'
  c.fillRect(cx - 3, cy - 3, 6, 6)
  c.fillStyle = color
  c.fillRect(cx - 2, cy - 2, 4, 4)
}

type Warning = [string, string, number]

/** The roadblock first, then warning popups newest first, then heavy damage */
function collectWarnings(view: RunView) {
  const rows: Warning[] = []
  const rb = view.roadblock
  if (rb && rb.s > view.s) rows.push(['検問 ' + distance(rb.s - view.s) + ' ▶ 開いている車線 ' + (rb.lane + 1), 'ROADBLOCK', 2])
  for (let i = view.popups.length - 1; i >= 0; i--) {
    const p = view.popups[i]
    if (p.kind !== 'warning' || p.age >= 2.6 || (rb && p.text.startsWith('検問'))) continue
    // LIMITS warnings belong to the LIMITS board on the right (ArTags / limitsArt), not to this row.
    if (p.text.startsWith('LIMITS')) continue
    rows.push([p.text, p.sub ?? '', 2.5])
  }
  if (view.damage >= 0.75 && !rows.some((r) => r[0] === 'DAMAGE' || r[1] === 'DAMAGE')) rows.push(['車体損傷 危険', 'DAMAGE', 2.5])
  return rows
}

/** Dark halo under small text drawn without a panel behind it */
function halo(c: Pen, draw: () => void, blur = 5) {
  c.save()
  c.shadowColor = '#01060e'
  c.shadowBlur = blur * unit
  draw()
  c.restore()
}

/**
 * Red warning chips on see-through panels: side by side while they fit in `maxW`, wrapping onto at most
 * `maxRows` lines (the rest wait their turn), so the list never grows down into the road. Returns the height used.
 */
function warnings(c: Pen, cx: number, y: number, view: RunView, t: number, size: number, maxW: number, maxRows = 2) {
  const rows = collectWarnings(view)
  if (!rows.length) return 0
  const gap = size * 0.7
  const chipH = size * 1.8
  const step = chipH + size * 0.35
  const widths = rows.map(([jp, en]) => Math.min(maxW, measurePair(c, jp, en, size) + size * 2.9))
  const lines: number[][] = []
  let line: number[] = []
  let lineW = 0
  for (let i = 0; i < rows.length && lines.length < maxRows; i++) {
    if (line.length && lineW + gap + widths[i] > maxW) {
      lines.push(line)
      line = []
      lineW = 0
      if (lines.length >= maxRows) break
    }
    lineW += (line.length ? gap : 0) + widths[i]
    line.push(i)
  }
  if (line.length && lines.length < maxRows) lines.push(line)
  lines.forEach((items, k) => {
    const top = y + k * step
    let left = cx - (items.reduce((sum, i) => sum + widths[i], 0) + gap * (items.length - 1)) / 2
    for (const i of items) {
      const [jp, en, rate] = rows[i]
      const on = blink(t, rate)
      frame(c, left, top, widths[i], chipH, red, 7, on ? '#5a061670' : '#22030a48')
      warnSign(c, left + size * 1.1, top + chipH / 2, size * 0.5, on ? red : '#ff315699')
      halo(c, () => pair(c, jp, en, left + size * 2.1, top + chipH / 2, on ? white : red, 'left', size, on ? white : '#ffd0d8'))
      left += widths[i] + gap
    }
  })
  return lines.length * step
}

const noise = 'アイウエオカキクケコサシスセソタチツテト01#%&@ナニヌネノ'

/** Seconds a section banner stays up */
const bannerTime = 2

/** Age of the section banner in seconds, or -1 while none is up */
function bannerAge(view: RunView, memo: Memo, t: number) {
  if (view.phase !== 'race') return -1
  let a = t - memo.sectionAt
  // Joined late (or a frozen preview): take the age of the section popup instead.
  if (a < 0 || a > bannerTime) for (const p of view.popups) if (p.kind === 'section' && p.age < bannerTime && t - memo.sectionAt > 0) a = p.age
  return a < 0 || a > bannerTime ? -1 : a
}

/**
 * Section banner, one compact line: the section number, the name with its caption under it, the rank chip and the
 * DAK bonus beside it, on a see-through band. Glitches in, an accent underline grows, then it wipes away.
 * `size` is the name's height; the whole line shrinks to fit `width`.
 */
function banner(c: Pen, cx: number, cy: number, width: number, view: RunView, course: Course, memo: Memo, t: number, size: number) {
  const a = bannerAge(view, memo, t)
  if (a < 0) return false
  const accent = accentOf(view)
  const index = course.sections.findIndex((s) => s.id === view.section.id)
  const number = String(index + 1).padStart(2, '0') + '/' + String(course.sections.length).padStart(2, '0')
  const rank = view.section.rank
  const cp = (course.checkpoints ?? [])[view.next ?? 0]
  const dak = cp ? 'DAK +' + cp.bonus + 's' : ''
  // Measure at `size`, then scale the line down to the width.
  const small = (s: number) => Math.max(12, s * 0.44)
  setFont(c, size)
  const nameW0 = c.measureText(view.section.name).width
  setFont(c, small(size))
  const sideW0 = Math.max(c.measureText(number).width, rank ? size * 2.3 : 0, c.measureText(dak).width)
  const total0 = nameW0 + 2 * (sideW0 + size * 0.7) + size
  const s = size * Math.min(1, width / total0)
  const k = s / size
  const nameW = nameW0 * k
  const sideW = sideW0 * k
  const half = nameW / 2 + s * 0.7 + sideW + s * 0.5
  const wipe = clamp01((a - (bannerTime - 0.35)) / 0.35)
  const sub = small(s)
  const draw = () => {
    const back = c.createLinearGradient(cx - half, 0, cx + half, 0)
    back.addColorStop(0, '#02101f00')
    back.addColorStop(0.18, '#02101f70')
    back.addColorStop(0.82, '#02101f70')
    back.addColorStop(1, '#02101f00')
    c.fillStyle = back
    c.fillRect(cx - half, cy - s * 0.95, half * 2, s * 1.9)
    const settle = clamp01(a / 0.4)
    const name = Array.from(view.section.name)
      .map((ch, i) => (hash(i, Math.floor(a * 30)) > settle ? noise[Math.floor(hash(i + 9, Math.floor(a * 30)) * noise.length)] : ch))
      .join('')
    shine(c, name, cx, cy - s * 0.16, s, white, 'center', nameW * 1.05, 12)
    halo(c, () => {
      spaced(c, s * 0.08)
      write(c, view.section.caption, cx, cy + s * 0.58, Math.max(10, s * 0.3), accent, 'center', half * 2 - s)
      c.letterSpacing = '0px'
      write(c, number, cx - nameW / 2 - s * 0.7, cy - s * 0.12, sub, accent, 'right')
    })
    const rx = cx + nameW / 2 + s * 0.7
    if (rank) {
      const color = rankColors[rank]
      frame(c, rx, cy - s * 0.62, s * 2.3, sub * 1.45, color, 5, color + '38')
      write(c, rankNames[rank], rx + s * 1.15, cy - s * 0.62 + sub * 0.72, sub * 0.95, color, 'center', s * 2.1)
    }
    if (dak) halo(c, () => write(c, dak, rx, cy + s * (rank ? 0.42 : -0.12), sub, green, 'left'))
  }
  c.save()
  c.beginPath()
  c.rect(cx - half + half * 2 * wipe, cy - s * 1.2, half * 2 * (1 - wipe), s * 2.4)
  c.clip()
  if (a < 0.25) {
    // Glitch in: horizontal strips jump sideways.
    const strips = 4
    const sh = (s * 1.9) / strips
    for (let i = 0; i < strips; i++) {
      c.save()
      c.beginPath()
      c.rect(cx - half - 60, cy - s * 0.95 + i * sh, half * 2 + 120, sh)
      c.clip()
      c.translate((hash(i, Math.floor(a * 40)) - 0.5) * s * 1.2, 0)
      draw()
      c.restore()
    }
  } else draw()
  lineGlow(c, cx - half * ease(a / 1.6), cx + half * ease(a / 1.6), cy + s * 0.95, accent, 2)
  c.restore()
  return true
}

/** Seconds GO! stays up after the countdown */
const goTime = 0.8

/** Countdown ring with the number inside and GET READY / スタンバイ on either side, then a short GO! */
function countdown(c: Pen, cx: number, cy: number, view: RunView, memo: Memo, t: number, size: number) {
  const r = size * 0.72
  if (view.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(view.countdown))
    const f = clamp01(n - view.countdown)
    const color = n === 1 ? green : red
    const scale = 1 + 0.4 * (1 - ease(f / 0.25))
    c.save()
    c.globalAlpha *= 1 - clamp01((f - 0.8) / 0.2)
    c.lineWidth = Math.max(3, size * 0.045)
    c.strokeStyle = color + '38'
    c.beginPath()
    c.arc(cx, cy, r, 0, Math.PI * 2)
    c.stroke()
    c.strokeStyle = color
    c.beginPath()
    c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - f))
    c.stroke()
    shine(c, String(n), cx, cy + size * 0.04, size * scale, color, 'center', undefined, 14, true)
    c.restore()
    const label = Math.max(13, size * 0.17)
    spaced(c, 3)
    shine(c, 'GET READY', cx - r - size * 0.25, cy, label, white, 'right', undefined, 0)
    shine(c, 'スタンバイ', cx + r + size * 0.25, cy, label, white, 'left', undefined, 0)
    c.letterSpacing = '0px'
    return true
  }
  const a = t - memo.phaseAt
  if (view.phase === 'race' && a < goTime) {
    c.save()
    c.globalAlpha *= 1 - clamp01((a - goTime * 0.55) / (goTime * 0.45))
    shine(c, 'GO!', cx, cy, size * (1 + a * 0.35), green, 'center', undefined, 18, true)
    c.restore()
    return true
  }
  return false
}

function boarding(c: Pen, cx: number, cy: number, view: RunView, width: number, size = 26) {
  frame(c, cx - width / 2, cy - size * 2.1, width, size * 4.2, cyan, 14, '#020f1fe0')
  shine(c, '座席を照準してクリック／タップで乗車', cx, cy - size * 0.9, size, white, 'center', width - 40, 10)
  write(c, 'BOARD THE CAR', cx, cy - size * 0.05, size * 0.5, cyan, 'center')
  const left = view.boardLeft
  write(c, '店頭に戻る: 端末' + (left !== undefined ? '    残り ' + Math.max(0, Math.ceil(left)) + ' 秒' : ''), cx, cy + size * 0.9, size * 0.62, '#dff6ffcc', 'center', width - 40)
}

/**
 * Chevrons at the bottom edge for pursuers and bikes behind, since the driver cannot look back.
 * Left of the player goes left of `cx`, right goes right, keeping `clear` units free around the center.
 */
function rearWarnings(c: Pen, cx: number, y: number, spread: number, view: RunView, course: Course, t: number, clear = 0) {
  // LIMITS (added by limits): only the nearest member on each side, so a pack does not stack its labels.
  const nearest = [-Infinity, -Infinity]
  for (const car of view.cars) {
    const ds = car.s - view.s
    const k = car.x < view.x - 0.3 ? 0 : 1
    // 新星狂走會 (added by shinsei) groups the same way.
    if (car.active && ((car.gang && car.role === 'limits') || (car.crew && car.role === 'shinsei')) && ds <= -4) nearest[k] = Math.max(nearest[k], ds)
  }
  for (const car of view.cars) {
    if (!car.active || car.role === 'down') continue
    const ds = car.s - view.s
    if (ds > -4 || ds < -90) continue
    // LIMITS (added by limits): the gang's toxic yellow-green, gold for the head, blinking like police.
    const crew = !!car.crew && car.role === 'shinsei'
    const gang = (car.gang && car.role === 'limits') || crew
    if (car.kind !== 'police' && car.kind !== 'bike' && !gang) continue
    if (gang && ds !== nearest[car.x < view.x - 0.3 ? 0 : 1]) continue
    const side = clamp01(Math.abs(car.x - view.x) / (course.lanes * course.laneWidth))
    const x = cx + (car.x < view.x - 0.3 ? -1 : 1) * Math.max(gang ? 64 : 0, clear + side * (spread / 2 - clear))
    const near = 1 - (-ds - 4) / 86
    const color = crew ? (car.crew === 'queen' ? '#ff6ad5' : '#b45cff') : gang ? (car.gang === 'head' ? '#ffc83a' : '#b6ff1f') : car.kind === 'police' ? red : amber
    c.save()
    c.globalAlpha *= 0.4 + 0.6 * near * ((car.kind === 'police' || gang) && blink(t, 3) ? 1 : 0.8)
    c.fillStyle = color
    for (let k = 0; k < 2; k++) {
      const yy = y - 18 - k * 9
      c.beginPath()
      c.moveTo(x, yy - 8)
      c.lineTo(x + 16, yy + 2)
      c.lineTo(x + 10, yy + 2)
      c.lineTo(x, yy - 4)
      c.lineTo(x - 10, yy + 2)
      c.lineTo(x - 16, yy + 2)
      c.closePath()
      c.fill()
    }
    write(c, (crew ? '狂走會 ' : gang ? 'LIMITS ' : car.kind === 'police' ? 'POLICE ' : 'BIKE ') + Math.round(-ds) + 'm', x, y, 13, color, 'center')
    c.restore()
  }
}

/** The way out of a run, per device (PC: Backspace; Space pauses instead of standing up) */
function quitNote(c: Pen, x: number, y: number, kind: Layout, align: CanvasTextAlign = 'left') {
  const note = kind === 'pc' ? 'SPACE 一時停止 ／ BACKSPACE で降車＝中断（手持ち半分）' : 'ジャンプで降車＝中断（手持ち半分）'
  write(c, note, x, y, 13, '#dff6ff99', align)
}

/** Speed lines, the heat strobe (red/blue at 1 Hz), the last-5-seconds red edge and the hit flash */
function edges(c: Pen, B: Box, view: RunView, memo: Memo, t: number, lines: boolean) {
  const { w, h } = B
  const cx = w / 2,
    cy = h / 2
  const far = Math.hypot(cx, cy)
  const glows: [number, string][] = []
  if (view.heat >= 4) glows.push([0.32, Math.floor(t) % 2 ? '255, 40, 70' : '50, 110, 255'])
  if (view.clock < 5 && view.phase === 'race') glows.push([0.55, '255, 30, 60'])
  const hit = 1 - clamp01((t - memo.damageAt) / 0.2)
  if (hit > 0) glows.push([0.6 * hit, '255, 20, 50'])
  if (view.boosting) glows.push([0.35, '80, 240, 255'])
  for (const [amount, color] of glows) {
    const g = c.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.7, cx, cy, far)
    g.addColorStop(0, `rgba(${color}, 0)`)
    g.addColorStop(1, `rgba(${color}, ${amount})`)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  // A hidden mode firing: the edge in its colour and streaks rushing in from the sides (modeArt)
  drawModeRush(c, w, h, view)
  const kmh = view.speed * 3.6
  if (!lines || kmh < 200) return
  const amount = clamp01((kmh - 200) / 110)
  c.lineCap = 'round'
  for (let i = 0; i < 30; i++) {
    const a = i * 2.39996 + hash(i) * 0.3
    const phase = (t * (1.6 + hash(i, 3) + amount) + hash(i, 5)) % 1
    const r0 = far * (0.6 + phase * 0.45)
    const len = 30 + 150 * phase * amount
    c.strokeStyle = view.boosting ? `rgba(120, 250, 255, ${0.45 * (1 - phase) * amount})` : `rgba(230, 245, 255, ${0.3 * (1 - phase) * amount})`
    c.lineWidth = 1 + 2 * phase
    c.beginPath()
    c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7)
    c.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 0.7)
    c.stroke()
  }
}

/** NO SIGNAL inside the fortress tunnel, SIGNAL RESTORED on the way out. True while either is up */
function signalNotice(c: Pen, cx: number, y: number, view: RunView, memo: Memo, t: number, size = 22) {
  const signal = view.signal ?? 1
  if (signal < 0.5) {
    if (blink(t, 1.6)) shine(c, 'NO SIGNAL — FORTRESS', cx, y, size, amber, 'center', undefined, 12)
    write(c, '圏外  AR 停止中', cx, y + size * 1.2, size * 0.62, '#ffd59a', 'center')
    return true
  }
  const a = t - memo.restoredAt
  if (a >= 0 && a < 1.6) {
    c.save()
    c.globalAlpha *= 1 - clamp01((a - 1.2) / 0.4)
    shine(c, 'SIGNAL RESTORED', cx, y, size, cyan, 'center', undefined, 12)
    c.restore()
    return true
  }
  return false
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

type Ending = Exclude<Phase, 'boarding' | 'countdown' | 'race'>
const endings: Record<Ending, [string, string, string]> = {
  // The goal's caption is the last section's (ending())
  goal: ['XYZ', '', cyan],
  wrecked: ['FLATLINE', '車両大破', red],
  busted: ['BUSTED 確保', 'ブラックハウンド交通機動隊', red],
  timeup: ['TIME UP', '時間切れ', gold],
  quit: ['降車', '走行中止', steel],
}
const keepRate: Record<Ending, number> = { goal: 1, timeup: 1, wrecked: 0.5, quit: 0.5, busted: 0 }

/** Title, caption and colour of an ending; the goal's caption names the course's last section */
function ending(reason: Ending, course: Course): [string, string, string] {
  const e = endings[reason] ?? endings.quit
  return reason === 'goal' ? [e[0], goalCaption(course), e[2]] : e
}

/** Rank for copper earned (run.ts grades, highest first) */
function gradeOf(earned: number) {
  return grades.find(([, min]) => earned >= min)?.[0] ?? grades[grades.length - 1][0]
}

/** Flat heart-monitor line for FLATLINE */
function flatline(c: Pen, x: number, y: number, w: number, a: number) {
  c.strokeStyle = red
  c.lineWidth = 3
  c.beginPath()
  const flat = clamp01(a / 1.2)
  for (let i = 0; i <= 120; i++) {
    const u = i / 120
    const px = x + u * w
    const f = (u * 6) % 1
    const live = u < 1 - flat
    const beat = live && hash(Math.floor(u * 6)) > 0.2 ? Math.exp(-((f - 0.5) ** 2) * 140) : 0
    const py = y - beat * 34 + (live && f > 0.56 ? 8 * Math.exp(-((f - 0.6) ** 2) * 300) : 0)
    if (i === 0) c.moveTo(px, py)
    else c.lineTo(px, py)
  }
  c.stroke()
}

/** Leaving the result, per device: Backspace (PC) and the seat's stand-up work at once; the click / interact
 *  button / trigger once run.ts takes it (view.action 'skip', 2 s after the ending), so that part is dimmed until
 *  then. On phones the platform's interact button is the click (tapping the screen only looks around) */
const backKeys: Record<Layout, [key: string, alt: string]> = {
  pc: ['BACKSPACE', 'クリック'],
  landscape: ['ジャンプ', 'インタラクト'],
  portrait: ['ジャンプ', 'インタラクト'],
  dash: ['A ボタン', 'トリガー'],
  banner: ['A ボタン', 'トリガー'],
}

/** "[BACKSPACE] で店頭に戻る ／クリックでも可" in a blinking frame, centered on (cx, cy), at most maxW wide */
function backPrompt(c: Pen, cx: number, cy: number, kind: Layout, view: RunView, t: number, size = 26, maxW = Infinity) {
  const [key, alt] = backKeys[kind]
  const rest = 'で店頭に戻る'
  const note = '／' + alt + 'でも可'
  setFont(c, size * 0.78)
  const kw = c.measureText(key).width + size * 0.9
  setFont(c, size)
  const rw = c.measureText(rest).width
  setFont(c, size * 0.66)
  const nw = c.measureText(note).width
  const gap = size * 0.4
  const pad = size * 0.75
  // Sized for the whole line from the start, so nothing moves when the click part appears
  const bw = pad + kw + gap + rw + gap + nw + pad
  const bh = size * 1.9
  const on = blink(t, 1.6)
  c.save()
  c.translate(cx, cy)
  if (bw > maxW) c.scale(maxW / bw, maxW / bw)
  frame(c, -bw / 2, -bh / 2, bw, bh, on ? white : cyan, 10, on ? '#3ef4ff3c' : '#020f1fe8')
  let x = -bw / 2 + pad
  const kh = size * 1.2
  chamfer(c, x, -kh / 2, kw, kh, size * 0.2)
  c.fillStyle = on ? white : '#f3fbff1a'
  c.fill()
  c.strokeStyle = white
  c.lineWidth = 2
  c.stroke()
  write(c, key, x + kw / 2, 1, size * 0.78, on ? ink : white, 'center')
  x += kw + gap
  shine(c, rest, x, 0, size, white, 'left', undefined, 8)
  x += rw + gap
  write(c, note, x, 1, size * 0.66, view.action === 'skip' ? '#dff6ffd8' : '#dff6ff40', 'left')
  c.restore()
}

/** Added by unlock: the hidden STREAM track the first goal opened, in two lines under the ending's caption */
function unlockNotice(c: Pen, x: number, y: number, w: number, track: string, a: number, t: number) {
  c.save()
  c.globalAlpha *= ease((a - 0.5) / 0.4)
  frame(c, x, y, w, 64, magenta, 10, '#1c0424ec')
  const lit = a > 3.5 || blink(t, 3)
  shine(c, 'NEW TRACK UNLOCKED', x + 16, y + 20, 19, lit ? magenta : white, 'left', w * 0.6, 10)
  write(c, 'STREAM で聴ける', x + w - 16, y + 20, 16, cyan, 'right', w * 0.34)
  write(c, '♪  ' + track, x + 16, y + 46, 22, white, 'left', w - 32)
  c.restore()
}

function results(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const a = t - memo.phaseAt
  const r = view.result
  const reason = (r?.reason ?? view.phase) as Ending
  const [title, sub, color] = ending(reason, course)
  const { w, h } = B
  if (reason === 'busted') {
    // The arrest's red / blue strobe, fading out after a few seconds: the result stays up until the player leaves.
    c.save()
    c.globalAlpha *= 1 - clamp01((a - 4) / 2)
    c.fillStyle = Math.floor(t * 2) % 2 ? 'rgba(255, 30, 60, 0.16)' : 'rgba(40, 90, 255, 0.16)'
    c.fillRect(0, 0, w, h)
    c.restore()
  }
  c.fillStyle = `rgba(1, 6, 14, ${0.6 * ease(a / 0.5)})`
  c.fillRect(0, 0, w, h)
  const portrait = B.kind === 'portrait'
  // On phones held sideways XRift's VR and menu buttons take the top-right corner (from about 78% of the width).
  const pw = Math.min(w - 32, portrait ? 728 : 1060, B.kind === 'landscape' ? w * 0.56 - 16 : Infinity)
  // Portrait: keep the bottom 30% (joystick and buttons) clear.
  const ph = portrait ? Math.min(h * 0.7 - B.top - 10, 1120) : Math.min(h - 60, 680)
  const x = (w - pw) / 2
  const y = portrait ? B.top + 10 : (h - ph) / 2
  c.save()
  c.globalAlpha *= ease(a / 0.4)
  frame(c, x, y, pw, ph, color, 22, '#020c18f0')
  spaced(c, 4)
  write(c, `${gameName.title}  //  RUN REPORT`, w / 2, y + 26, 13, steel, 'center')
  c.letterSpacing = '0px'
  const titleSize = title.length > 6 ? 58 : 76
  shine(c, title, w / 2, y + 80, titleSize * (1 + 0.3 * (1 - ease(a / 0.3))), color, 'center', pw - 60, 24, true)
  spaced(c, 5)
  write(c, sub, w / 2, y + 128, 17, white, 'center', pw - 60)
  c.letterSpacing = '0px'
  if (reason === 'wrecked') flatline(c, x + 40, y + 160, pw - 80, a)

  const earned = r?.earned ?? 0
  const sent = r?.sent ?? view.sent ?? 0
  const kept = r?.held ?? 0
  const bonus = r?.bonus ?? 0
  const penalty = r?.penalty ?? 0
  const rate = keepRate[reason] ?? 1
  const count = ease((a - 0.6) / 1.4)
  const col = portrait ? x + 28 : x + 40
  const colW = portrait ? pw - 56 : pw * 0.52
  // The left column (clear of the route map on wide screens) makes room for the unlock notice.
  if (r?.unlocked) unlockNotice(c, col, y + 144, colW, r.unlocked, a, t)
  const rows: [string, string, string, string][] = [
    ['送金済み', 'SENT', Math.round(sent * count) + ' C', green],
    ['手持ち', 'HELD ×' + Math.round(rate * 100) + '%', (kept + penalty) + ' → ' + Math.round(kept * count) + ' C', rate < 1 ? amber : white],
    ['ボーナス', 'GOAL 20 / TIME / CLEAN 10', '+' + Math.round(bonus * count) + ' C', gold],
  ]
  let ry = y + (r?.unlocked ? 236 : 200)
  rows.forEach(([jp, en, value, tint], i) => {
    c.save()
    c.globalAlpha *= ease((a - 0.4 - i * 0.12) / 0.3)
    c.fillStyle = '#9fd8ff14'
    c.fillRect(col, ry + 18, colW, 1)
    pair(c, jp, en, col + 6, ry, steel, 'left', 17)
    shine(c, value, col + colW - 6, ry, 24, tint, 'right', undefined, 6, true)
    c.restore()
    ry += 42
  })
  c.save()
  c.globalAlpha *= ease((a - 0.9) / 0.4)
  frame(c, col, ry - 8, colW, 96, gold, 12, '#140d02d0')
  pair(c, '合計', 'TOTAL', col + 18, ry + 12, gold, 'left', 16)
  write(c, Math.round(earned * count) + ' C', col + colW - 18, ry + 12, 18, gold, 'right')
  rollRow(c, memo.net, Math.round(earned * count), col + 18, ry + 56, (colW - 36) / 4, 30, t, gold)
  c.restore()
  ry += 108

  const stats = view.stats
  const counts: [string, string][] = [
    ['距離', (course.mapDistance(r?.distance ?? view.s) / 1000).toFixed(2) + ' km'],
    ['かすめ取り', String(stats?.skims ?? r?.snatches ?? 0)],
    ['テザー', String(stats?.tethers ?? 0)],
    ['ニューロ', String(stats?.neuro ?? 0)],
    ['ニアミス', String(stats?.near ?? 0)],
    ['テイクダウン', String(stats?.takedowns ?? 0)],
    ['最大コンボ', String(r?.best ?? 0)],
    ['最高速', Math.round((stats?.topSpeed ?? 0) * 3.6) + ' km/h'],
  ]
  // Stats: two columns under the total. Landscape: the route map fills the right column with the rank under it.
  // Portrait: the map and the rank side by side under the stats.
  const sx = col
  const sw = colW
  const sy = ry
  const rowH = portrait ? 30 : 28
  counts.forEach(([label, value], i) => {
    const cx = sx + (i % 2) * (sw / 2 + 10)
    const cy = sy + Math.floor(i / 2) * rowH
    const cw = sw / 2 - 10
    c.save()
    c.globalAlpha *= ease((a - 0.7 - i * 0.05) / 0.3)
    write(c, label, cx, cy, 15, steel)
    write(c, value, cx + cw, cy, 17, white, 'right')
    c.restore()
  })
  const statsEnd = sy + 4 * rowH
  const mx = portrait ? col : x + pw * 0.58
  const mw = portrait ? colW * 0.6 : pw * 0.38
  const my = portrait ? statsEnd + 10 : y + 172
  // The bottom strip of the panel is kept for the way back (backPrompt).
  const mh = portrait ? Math.max(150, Math.min(340, y + ph - 86 - my)) : ph - 172 - 244
  const grade = r?.grade ?? gradeOf(earned)
  const gx = portrait ? col + colW * 0.8 : mx + mw / 2
  const gw = portrait ? colW * 0.38 : mw
  const gy = portrait ? my + mh / 2 - 60 : my + mh + 12
  c.save()
  c.globalAlpha *= ease((a - 1.1) / 0.4)
  frame(c, mx, my, mw, mh, color, 12, '#020c18c0')
  pair(c, '到達点', 'REACHED ' + (course.mapDistance(r?.distance ?? view.s) / 1000).toFixed(2) + ' km', mx + 14, my + 15, color, 'left', 13)
  const reached = Math.min(course.length, r?.distance ?? view.s)
  const passed = (course.checkpoints ?? []).filter((cp) => cp.s <= reached).length
  drawRouteMap(c, mx + 5, my + 28, mw - 10, mh - 33, course, { s: reached, next: passed }, t, { labels: 'all', size: portrait ? 13 : 14 })
  c.restore()
  c.save()
  c.globalAlpha *= ease((a - 1.4) / 0.3)
  shine(c, grade, gx, gy + 40, grade.length > 2 ? 40 : 60, grade === 'NEURO' || grade === 'S' ? magenta : color, 'center', gw, 22, true)
  write(c, 'RANK', gx, gy + 84, 13, steel, 'center')
  if (r?.title) write(c, r.title, gx, gy + 106, 15, gold, 'center', gw)
  // run.ts works out the next rank; the HUD preview has no result and asks the same table
  const above = grades.filter(([, min]) => min > earned).pop()
  const next = r?.next ?? (above ? { grade: above[0], need: above[1] - earned } : undefined)
  if (next) write(c, 'あと ' + next.need + ' C で ' + next.grade, gx, gy + (r?.title ? 128 : 106), 16, white, 'center', gw)
  c.restore()
  // No countdown: the result stays until the player leaves it. Quitting mid-run hands back at once.
  if (reason !== 'quit') {
    c.save()
    c.globalAlpha *= ease((a - 0.8) / 0.3)
    backPrompt(c, w / 2, portrait ? y + ph - 44 : y + ph - 36, B.kind, view, t, portrait ? 34 : 30, pw - 40)
    c.restore()
  }
  c.restore()
}

// ---------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------

function paintScreen(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const { w, h, kind } = B
  if (ended(view.phase)) {
    results(c, B, view, course, memo, t)
    return
  }
  const signal = clamp01(view.signal ?? 1)
  const tone = signal < 0.5 ? amber : cyan
  edges(c, B, view, memo, t, true)
  const ar = (draw: () => void) => {
    if (signal < 0.02) return
    c.save()
    c.globalAlpha = signal
    draw()
    c.restore()
  }
  if (view.phase === 'boarding') {
    // Keep the center clear: the player aims at the seat with the crosshair.
    boarding(c, w / 2, kind === 'portrait' ? B.top + 90 : h * 0.2, view, Math.min(w - 40, 760), kind === 'portrait' ? 24 : 28)
    crosshair(c, w / 2, h / 2, view)
    return
  }
  if (kind === 'portrait') {
    let y = B.top
    ar(() => {
      wallet(c, 16, y, w - 32, view, memo, t, 30)
    })
    y += 30 * 2.4 + 46 + 14
    // Time, speed and wanted level side by side
    const third = (w - 32) / 3
    frame(c, 16, y, w - 32, 96, tone)
    clock(c, 16 + third / 2, y + 18, view, t, tone, 34)
    shine(c, String(Math.round(view.speed * 3.6)), 16 + third * 1.5, y + 48, 40, signal < 0.5 ? amber : white, 'center', undefined, 8, true)
    write(c, 'km/h', 16 + third * 1.5, y + 80, 13, tone, 'center')
    // The run's mode: a tab over the speed, across the frame's top edge
    modePanel(c, 16 + third - 10, y - 12, third + 20, 40, view, t, 22)
    ar(() => {
      const level = Math.min(5, Math.floor(view.heat + 1e-6))
      for (let i = 0; i < 5; i++) star(c, 16 + third * 2 + 26 + i * 34, y + 36, 12, clamp01(view.heat - i), level >= 3 ? red : amber)
      pair(c, heatNames[level], '×' + view.multiplier.toFixed(1) + (view.combo ? '  ' + view.combo + ' COMBO' : ''), 16 + third * 2.5, y + 72, view.combo ? magenta : gold, 'center', 15)
    })
    y += 108
    // The section strip. The signal notice (the strip is AR, so it is gone in the fortress) or a new section's
    // banner takes its place for a while, clear of the road. A hidden mode's mark takes it for its moment (drawn last).
    const stripY = y
    const marking = !!modeFiring(view)
    const notice = !marking && signalNotice(c, w / 2, y + 22, view, memo, t, 22)
    if (!marking && !notice) ar(() => {
      if (banner(c, w / 2, y + 31, w - 32, view, course, memo, t, 34)) return
      frame(c, 16, y, w - 32, 62, accentOf(view))
      const index = course.sections.findIndex((s) => s.id === view.section.id)
      write(c, String(index + 1).padStart(2, '0') + '/' + String(course.sections.length).padStart(2, '0') + '  ' + view.section.name, 30, y + 17, 16, white, 'left', (w - 60) * 0.6)
      const cp = (course.checkpoints ?? [])[view.next ?? 0]
      write(c, cp ? 'DAK ' + distance(Math.max(0, course.mapDistance(cp.s) - course.mapDistance(view.s))) + ' +' + cp.bonus + 's' : 'GOAL ' + distance(Math.max(0, course.mapLength - course.mapDistance(view.s))), w - 30, y + 17, 16, cp ? green : magenta, 'right')
      routeBand(c, 34, y + 40, w - 68, view, course, t)
    })
    y += 74
    bars(c, 16, y, w - 32, view, t, false)
    y += 58
    quitNote(c, 20, y + 4, kind)
    // A small map on the left, clear of the crosshair; the comms log goes beside it
    // On a squat portrait screen (a tablet) there is no room above the crosshair: drop the map, keep the log
    const mapH = Math.min(200, h / 2 - 40 - (y + 22))
    const mapW = mapH >= 90 ? 196 : 0
    if (mapW) ar(() => mapPanel(c, 16, y + 22, mapW, mapH, view, course, t, 'current', 14, 420))
    // Right of the map and above the road: the comms log (two lines, always in the same place), then the warnings
    // (two lines at most) and the countdown. Without the map (a tablet) the slot spans the width and keeps to one line.
    const slotX = 16 + (mapW ? mapW + 10 : 0)
    const slotW = w - 16 - slotX
    const slotCx = slotX + slotW / 2
    ar(() => comms(c, slotX, y + 16, slotW, view, commsSpecs.portrait, t))
    y += 16 + commsHeight(commsSpecs.portrait) + 6
    ar(() => warnings(c, slotCx, y, view, t, 16, slotW, mapW ? 2 : 1))
    crosshair(c, w / 2, h / 2, view)
    bustRing(c, w / 2, h / 2, 58, view, t)
    actionHint(c, w * 0.72, h * 0.69, view, kind, t, 22)
    if (view.hint) shine(c, view.hint, w / 2, h / 2 + 52, 16, gold, 'center', w - 40, 6)
    // The popups keep their place whether or not a hint is up.
    ar(() => popupStack(c, w / 2, h / 2 + 94, view, 3, 24))
    rearWarnings(c, w / 2, h * 0.7 - 70, w * 0.6, view, course, t)
    modeMark(c, w / 2, stripY + 36, view, w - 32, 68)
    countdown(c, slotCx, y + 48, view, memo, t, 62)
    return
  }

  const phone = kind === 'landscape'
  // XRift puts its VR and menu buttons in the top-right corner (taller on phones): the right column starts below them.
  const topY = phone ? 40 : pcRightY
  const rightY = phone ? 124 : pcRightY
  const colW = phone ? 360 : 400
  const coinSize = phone ? 28 : 34
  const walletH = phone ? coinSize * 2.4 + 46 : pcWalletH
  const commsSpec = phone ? commsSpecs.landscape : commsSpecs.pc
  const commsH = commsHeight(commsSpec)
  const walletY = rightY + commsH + (phone ? 8 : 12)
  const chainY = walletY + walletH + 12
  const right = w - 24 - colW
  const mid = w / 2
  const bandW = Math.min(720, w - 900)
  // Phones: the multiplier sits under the nav (left of the route band), and the radar and route map below it end where they did.
  const phoneChainY = topY + 104 + 8
  const phoneRadarY = phoneChainY + 122 + 8
  const phoneRadarH = topY + 104 + 62 + 220 - phoneRadarY
  // PC: the route map under the nav, ending at least 56 above the radar; in a run with a star mode, its panel
  // (100 tall) goes between them and the map gives up the room
  const modeH = modeLook(view) ? 100 : 0
  const mapH = Math.min(420, h - 24 - 250 - (modeH ? modeH + 24 : 56) - (topY + 116))
  ar(() => {
    nav(c, 24, topY, 400, view, course)
    comms(c, right, rightY, colW, view, commsSpec, t)
    wallet(c, right, walletY, colW, view, memo, t, coinSize)
    if (phone) chain(c, 24, phoneChainY, 400, view, memo, t)
    else chain(c, right, chainY, colW, view, memo, t)
    // PC: the route map under the nav. Phone: beside the radar, under the multiplier.
    if (phone) mapPanel(c, 24 + 200 + 12, phoneRadarY, 236, phoneRadarH, view, course, t, 'all', 12)
    else mapPanel(c, 24, topY + 116, 330, mapH, view, course, t, 'all', 14)
  })
  clock(c, mid, topY + 4, view, t, tone, 52)
  ar(() => routeBand(c, mid - bandW / 2, topY + 118, bandW, view, course, t))
  // The upper band: under the route band and above the road ahead (the middle 35%-65% of the height stays clear
  // for the cars in front and their tags), between the route map on the left and the right column.
  // Warnings, then the section banner, the signal notice and the countdown all fit in here.
  const upperTop = topY + 138
  const upperBottom = h * 0.35
  const mapRight = phone ? 24 + 200 + 12 + 236 : 24 + 330
  const upperW = Math.min(w * 0.7, 2 * (right - 16 - mid), 2 * (mid - mapRight - 16))
  const bannerUp = bannerAge(view, memo, t) >= 0
  // A hidden mode's mark takes the band under the warnings for its moment, in place of the banner and the signal
  // notice (modeMark, drawn last)
  const marking = !!modeFiring(view)
  let used = 0
  ar(() => {
    // One line while a banner or a mark shares the band.
    used = warnings(c, mid, upperTop, view, t, phone ? 15 : 16, upperW, bannerUp || marking ? 1 : 2)
  })
  if (!marking) signalNotice(c, mid, upperTop + used + 20, view, memo, t, 22)
  if (bannerUp && !marking) {
    const top = upperTop + (used ? used + 4 : 0)
    const size = Math.max(18, Math.min(phone ? 28 : 34, (upperBottom - top) / 2))
    ar(() => banner(c, mid, top + size * 0.95, upperW, view, course, memo, t, size))
  }
  crosshair(c, mid, h / 2, view)
  bustRing(c, mid, h / 2, 64, view, t)
  // Below the crosshair: action hint, tutorial hint, then popups, all above the speedometer. Each keeps its row, so
  // the popups do not move when a hint comes or goes.
  const hintY = phone ? h / 2 + 82 : h / 2 + 120
  if (phone) {
    // Nitro and body bars in the right middle (under comms + wallet), the action hint right above the interact button.
    const barsY = walletY + walletH + 10
    bars(c, right, barsY, colW, view, t, false)
    actionHint(c, w - 24 - 110, barsY + 46 + 36, view, kind, t, 24)
  } else actionHint(c, mid, h / 2 + 90, view, kind, t, 20)
  if (view.hint) shine(c, view.hint, mid, hintY, 18, gold, 'center', w * 0.5, 6)
  ar(() => popupStack(c, mid, hintY + (phone ? 38 : 32), view, phone ? 3 : 2, 28))
  if (phone) {
    ar(() => radar(c, 24, phoneRadarY, 200, phoneRadarH, view, course, t))
    speedCluster(c, mid, h - 34, 84, view, t, tone, false)
    quitNote(c, mid, h - 12, kind, 'center')
    // The run's mode at the foot of the left column, under the radar, above the joystick
    modePanel(c, 24, phoneRadarY + phoneRadarH + 10, 340, 72, view, t, 26)
  } else {
    ar(() => radar(c, 24, h - 24 - 250, 220, 250, view, course, t))
    speedCluster(c, mid, h - 56, 124, view, t, tone, true, memo)
    quitNote(c, 24, h - 12, kind)
    // The run's mode in the nav's column, between the route map and the radar
    modePanel(c, 24, topY + 116 + mapH + 10, 330, modeH, view, t, 30)
  }
  rearWarnings(c, mid, h - (phone ? 130 : 14), Math.min(w * 0.6, 1000), view, course, t, phone ? 0 : 230)
  if (marking) {
    // The mark from the route band's lower edge (or under the warning's row) down to 35% of the height, as large as fits
    const markTop = used ? upperTop + used + 4 : topY + 126
    let size = phone ? 68 : 80
    while (size > (phone ? 34 : 40) && markReach(size)[0] + markReach(size)[1] > upperBottom - markTop) size -= 2
    modeMark(c, mid, markTop + markReach(size)[0], view, upperW, size)
  }
  // In the upper band too, so the cars waiting ahead stay in sight.
  const ring = phone ? 60 : 68
  countdown(c, mid, upperTop + ring * 0.72 + 2, view, memo, t, ring)
}

/** VR dashboard board (1024×512): everything the driver needs in one glance below the windshield */
function paintDash(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const { w, h } = B
  frame(c, 4, 4, w - 8, h - 8, accentOf(view), 18, '#020c18e6')
  if (view.phase === 'boarding') {
    boarding(c, w / 2, h / 2, view, w - 60, 30)
    return
  }
  if (ended(view.phase)) {
    const r = view.result
    const [title, , color] = ending((r?.reason ?? view.phase) as Ending, course)
    // Tally on the left, the reached point on the route map on the right
    const lx = (w - 320) / 2
    shine(c, title, lx, 90, 64, color, 'center', w - 380, 18, true)
    write(c, (r?.earned ?? 0) + ' C', lx, 190, 56, gold, 'center')
    write(c, 'RANK ' + (r?.grade ?? gradeOf(r?.earned ?? 0)), lx, 270, 34, magenta, 'center')
    if (r?.unlocked) {
      shine(c, 'NEW TRACK UNLOCKED', lx, 318, 24, magenta, 'center', w - 380, 10)
      write(c, '♪ ' + r.unlocked + '  /  STREAM で聴ける', lx, 352, 20, white, 'center', w - 380)
    }
    if (r?.reason !== 'quit' && t - memo.phaseAt > 0.8) backPrompt(c, lx, 400, 'dash', view, t, 30, w - 380)
    const reached = Math.min(course.length, r?.distance ?? view.s)
    const passed = (course.checkpoints ?? []).filter((cp) => cp.s <= reached).length
    frame(c, w - 20 - 300, 28, 300, 456, color)
    pair(c, '到達点', 'REACHED ' + (course.mapDistance(reached) / 1000).toFixed(2) + ' km', w - 20 - 300 + 14, 43, color, 'left', 14)
    drawRouteMap(c, w - 20 - 300 + 5, 60, 290, 418, course, { s: reached, next: passed }, t, { labels: 'all', size: 15 })
    return
  }
  const signal = clamp01(view.signal ?? 1)
  const tone = signal < 0.5 ? amber : cyan
  const ar = (draw: () => void) => {
    if (signal < 0.02) return
    c.save()
    c.globalAlpha = signal
    draw()
    c.restore()
  }
  ar(() => radar(c, 20, 20, 200, 300, view, course, t))
  clock(c, w / 2, 30, view, t, tone, 44)
  speedCluster(c, w / 2, 330, 150, view, t, tone, true, memo)
  // The run's mode under the speed (the row under the clock carries the time extensions and the popups), above the
  // action hint; its firing's mark goes on the banner board ahead
  modePanel(c, w / 2 - 170, 338, 340, 46, view, t, 21)
  ar(() => {
    wallet(c, w - 20 - 300, 20, 300, view, memo, t, 26)
    chain(c, w - 20 - 300, 20 + 26 * 2.4 + 46 + 10, 300, view, memo, t)
    // Under the wallet and the chain, above the comms log
    mapPanel(c, w - 20 - 300, 268, 300, 162, view, course, t, 'current', 18, 420)
  })
  bustRing(c, w / 2, 250, 60, view, t)
  ar(() => popupStack(c, w / 2, 128, view, 2, 28))
  actionHint(c, w / 2, 412, view, 'dash', t, 30)
  // The bottom row: the comms log (hero + 1 history row)
  ar(() => comms(c, 20, h - 8 - commsHeight(commsSpecs.dash), w - 40, view, commsSpecs.dash, t))
  signalNotice(c, 120, 360, view, memo, t, 20)
}

/** VR banner board (1024×256) nine meters ahead: section banner, countdown, warnings, result */
function paintBoard(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const { w, h } = B
  if (view.phase === 'boarding') return
  if (ended(view.phase)) {
    const r = view.result
    const reason = (r?.reason ?? view.phase) as Ending
    const [title, sub, color] = ending(reason, course)
    if (reason === 'quit') {
      shine(c, title, w / 2, h * 0.42, 110, color, 'center', w - 40, 24, true)
      write(c, sub, w / 2, h * 0.82, 30, white, 'center')
      return
    }
    // Title, its caption, and the way back under them
    shine(c, title, w / 2, h * 0.3, 96, color, 'center', w - 40, 24, true)
    if (r?.unlocked) write(c, 'NEW TRACK UNLOCKED  ♪ ' + r.unlocked, w / 2, h * 0.59, 26, magenta, 'center', w - 40)
    else write(c, sub, w / 2, h * 0.59, 26, white, 'center')
    if (t - memo.phaseAt > 0.8) backPrompt(c, w / 2, h * 0.83, 'banner', view, t, 28, w - 40)
    return
  }
  if (countdown(c, w / 2, h / 2, view, memo, t, 150)) return
  // A hidden mode firing: its mark takes the board for its moment
  if (modeMark(c, w / 2, h / 2, view, w - 40, 112)) return
  // The board hangs above the cars ahead; the banner and the warnings are see-through so the sky shows.
  if (banner(c, w / 2, h / 2 - 10, w - 40, view, course, memo, t, 72)) return
  if (signalNotice(c, w / 2, h / 2, view, memo, t, 44)) return
  warnings(c, w / 2, 24, view, t, 32, w - 40, 3)
}

/**
 * Distance on a cut's caption (added by kaze): whole km from 10 km, one decimal from 1 km, hundreds of metres below.
 * Rounded first, so 9.97 km reads 10 km and 960 m reads 1.0 km
 */
export function captionDistance(m: number): string {
  const hundreds = Math.round(Math.max(0, m) / 100)
  if (hundreds >= 100) return Math.round(hundreds / 10) + ' km'
  if (hundreds >= 10) return (hundreds / 10).toFixed(1) + ' km'
  return hundreds * 100 + ' m'
}

/**
 * A cut (added by kaze), in place of the layout while the run stands still behind the veil: the caption counting
 * down to the place ahead, its English name, and the route map with the car's mark sliding over the road skipped
 * (the told distance from the cut's `from` to its `to`), the section after the cut lit and the place pulsing.
 * Layouts (spec 4.5): PC the caption at about 20% of the height and the map in the middle; phones held sideways
 * keep to 0.56w − 16 like the result (XRift's buttons top right); portrait keeps above 68% of the height (the
 * joystick below); the VR dashboard a small caption and the map; the VR banner the caption alone, large.
 */
export function paintCut(c: Pen, B: Box, view: RunView, course: Course, t: number) {
  const cut = view.cut
  const data = cut ? course.cuts[cut.index] : undefined
  if (!cut || !data) return
  const { w, h, kind } = B
  const d = data.from + (data.to - data.from) * cutSlide(cut)
  const caption = '── ' + data.place + 'まで ' + captionDistance(course.mapDistance(data.at) - d) + ' ──'
  const after = course.sectionAt(data.s)
  const accent = after.look?.accent ?? cyan
  const en = (x: number, y: number, size: number, max: number) => {
    spaced(c, size * 0.25)
    write(c, '▶▶ ' + data.en, x, y, size, accent, 'center', max)
    c.letterSpacing = '0px'
  }
  const map = (x: number, y: number, mw: number, mh: number, size?: number) => {
    frame(c, x, y, mw, mh, accent)
    pair(c, '広域図', 'ROUTE MAP', x + 14, y + 15, accent, 'left', 13)
    const state = { s: data.s, d, next: view.next, section: after.id, target: data.at }
    drawRouteMap(c, x + 5, y + 28, mw - 10, mh - 33, course, state, t, { view: 'route', labels: mw < 420 || mh < 300 ? 'current' : 'all', size })
  }
  c.save()
  // The card comes up as the veil falls
  c.globalAlpha *= ease(cut.age / cutTiming.out)
  if (kind === 'banner') {
    shine(c, caption, w / 2, h * 0.4, 64, white, 'center', w - 40, 16)
    en(w / 2, h * 0.76, 26, w - 40)
  } else if (kind === 'dash') {
    frame(c, 4, 4, w - 8, h - 8, accent, 18, '#020c18e6')
    shine(c, caption, w / 2, 46, 34, white, 'center', w - 60, 12)
    en(w / 2, 84, 16, w - 60)
    map((w - 600) / 2, 108, 600, h - 108 - 20, 15)
  } else if (kind === 'portrait') {
    const mw = w - 32
    const top = B.top + 10
    shine(c, caption, w / 2, top + 24, 36, white, 'center', mw, 12)
    en(w / 2, top + 66, 17, mw)
    const my = top + 96
    map(16, my, mw, Math.max(120, h * 0.68 - my), 14)
  } else {
    const phone = kind === 'landscape'
    // Phones held sideways: clear of XRift's buttons in the top-right corner (from about 78% of the width)
    const pw = phone ? Math.min(w - 32, w * 0.56 - 16) : Math.min(w - 32, 1060)
    const mw = phone ? pw : Math.min(760, w * 0.62)
    const cy = h * (phone ? 0.16 : 0.17)
    shine(c, caption, w / 2, cy, phone ? 40 : 44, white, 'center', pw, 14)
    en(w / 2, cy + (phone ? 42 : 46), phone ? 17 : 18, pw)
    const mh = h * (phone ? 0.58 : 0.5)
    const my = phone ? h * 0.25 : (h - mh) / 2
    map((w - mw) / 2, my, mw, mh, phone ? 13 : 15)
  }
  c.restore()
}

/** Pause (added by pause), per device: how to resume and how to go back. Only the PC has the Space key; elsewhere
 *  the pause comes from leaving the tab, and the action resumes (run.ts) */
const pauseLines: Record<Layout, [resume: string, back: string]> = {
  pc: ['SPACE で再開（クリックでも可）', 'BACKSPACE で店頭に戻る（手持ちは半分）'],
  landscape: ['インタラクトで再開', 'ジャンプで店頭に戻る（手持ちは半分）'],
  portrait: ['インタラクトで再開', 'ジャンプで店頭に戻る（手持ちは半分）'],
  dash: ['トリガーで再開', 'A ボタンで店頭に戻る（手持ちは半分）'],
  banner: ['トリガーで再開', 'A ボタンで店頭に戻る（手持ちは半分）'],
}
// The pause screen itself (the route map and the progress, large) is pauseArt.ts.

/** Same budget as NightHud: sharp on desktops without huge uploads on phones */
export function canvasSize(width: number, height: number) {
  const scale = Math.min(1600 / width, 1320 / height, Math.max(720 / height, 680 / width))
  return [Math.max(2, Math.round(width * scale)), Math.max(2, Math.round(height * scale))] as const
}

export function screenLayout(canvasWidth: number, canvasHeight: number): Layout {
  // Stacked layout only on a tall screen: a near-square PC window keeps the side columns clear of the road
  if (canvasWidth < 920 && canvasHeight >= canvasWidth * 1.3) return 'portrait'
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  return coarse ? 'landscape' : 'pc'
}

/** Seconds between repaints: faster while something on the HUD is animating */
export function repaintGap(view: RunView, memo: Memo, t: number) {
  // A cut's card moves all along (added by kaze)
  if (view.cut) return 1 / 30
  if (ended(view.phase)) return t - memo.phaseAt < 2.6 ? 1 / 30 : 1 / 8
  const moving =
    view.phase === 'countdown' ||
    (t - memo.sectionAt > -0.1 && t - memo.sectionAt < 3) ||
    t - memo.phaseAt < 1.2 ||
    t - memo.gainAt < 0.6 ||
    t - memo.damageAt < 0.4 ||
    view.boosting || t - memo.nitroAt < 0.8 || view.nitro >= 1 - 1e-6 ||
    view.popups.some((p) => p.age < 0.4) ||
    // A hidden mode's mark (and the panel flashing with it), also on the VR banner board
    !!modeFiring(view) ||
    // A fresh comms line sliding in, flashing and typing out
    (view.feed ?? []).some((l) => l.age < 1.5)
  return moving ? 1 / 30 : 1 / 15
}

const fallback = createMemo()

/** Virtual size of each layout for a canvas */
export function boxFor(kind: Layout, cw: number, ch: number): Box {
  if (kind === 'dash' || kind === 'banner') return { kind, w: cw, h: ch, top: 0 }
  if (kind === 'portrait') {
    const w = 760
    const scale = cw / w
    return { kind, w, h: ch / scale, top: Math.max(164, ch * 0.077 + 75) / scale }
  }
  // At least 900 units tall (760 on phones held sideways, so everything reads larger on the small screen),
  // and at least 1300 wide so the three top blocks never meet.
  const h = Math.max(kind === 'landscape' ? 760 : 900, (1300 * ch) / cw)
  return { kind, w: (h * cw) / ch, h, top: 0 }
}

/** Paint one HUD layout into `c` (the whole canvas). `memo` keeps the counters and flashes between paints */
export function paintHud(c: Pen, view: RunView, course: Course, layout: Layout, t: number, memo: Memo = fallback) {
  const { width: cw, height: ch } = c.canvas
  const B = boxFor(layout, cw, ch)
  const scale = cw / B.w
  unit = scale
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, cw, ch)
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.globalAlpha = 1
  remember(view, memo, t)
  const paused = !!view.paused && !ended(view.phase)
  // Behind a cut's veil (added by kaze) its card takes the place of every layout; the pause goes on top of it.
  const cutting = !ended(view.phase) && cutFrozen(view.cut)
  if (cutting) {
    if (layout !== 'banner' || !paused) paintCut(c, B, view, course, t)
  } else if (layout === 'dash') paintDash(c, B, view, course, memo, t)
  // The banner board hangs over the road: while paused it carries the pause alone.
  else if (layout === 'banner') {
    if (!paused) paintBoard(c, B, view, course, memo, t)
  } else paintScreen(c, B, view, course, memo, t)
  if (paused) pauseScreen(c, B, view, course, t, pauseLines[B.kind], modeLook(view))
}

// ---------------------------------------------------------------------------
// World-space tags (one small canvas per board)
// ---------------------------------------------------------------------------

export const tagW = 256,
  tagH = 128

/**
 * One tag board (256×128): scanning, the cash on board, police names and threat, the armored transport.
 * The upper strip carries a popup raised at this car, or else the lock note ('LOCK 48m' / 'TAP').
 */
export function paintTag(c: Pen, car: Car, popup: Popup | undefined, t: number, note = '', ready = false) {
  unit = 1
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, tagW, tagH)
  const police = car.kind === 'police'
  const scanned = car.scan >= 1
  const practice = car.role === 'tutorial'
  const transport = car.kind === 'armored' || car.role === 'jackpot'
  const gold2 = car.role === 'gold'
  const rival = car.role === 'rival'
  const accent = police ? red : car.locked ? (ready ? green : magenta) : practice || gold2 ? gold : transport ? amber : rival ? red : cyan
  const top = 52
  frame(c, 10, top, tagW - 20, 66, accent, 8, '#020f1fd8')
  if (police) {
    const on = blink(t, 2 + car.threat * 3)
    write(c, tierNames[car.tier] ?? tierNames[0], 20, top + 18, 17, on ? white : red, 'left', tagW - 40)
    write(c, 'THREAT', 20, top + 46, 13, red)
    cells(c, 80, top + 38, tagW - 110, 14, car.threat, 8, on ? red : '#ff3156aa', '#ff315622')
  } else if (transport) {
    write(c, '紅蓮 TRANSPORT', 20, top + 18, 16, amber, 'left', tagW - 40)
    write(c, car.cash + ' C', tagW - 22, top + 46, 22, gold, 'right')
    cells(c, 20, top + 40, tagW - 110, 12, car.full ? car.cash / car.full : 1, 10, amber, '#ffb34022')
  } else if (!scanned) {
    write(c, 'SCAN', 20, top + 22, 20, cyan)
    cells(c, 84, top + 14, tagW - 114, 16, car.scan, 8, cyan, '#3ef4ff22')
    write(c, kindNames[car.kind][0], 20, top + 48, 14, steel, 'left', tagW - 40)
  } else if (car.cash > 0) {
    const i = coinFor(car.cash)
    coin(c, 32, top + 24, 14, i)
    shine(c, '+' + car.cash + ' C', 54, top + 24, 28, metals[i], 'left', tagW - 80, 8, true)
    write(c, practice ? 'PRACTICE' : gold2 ? 'GOLD' : rival ? 'RIVAL' : kindNames[car.kind][0], tagW - 22, top + 18, 13, practice || gold2 ? gold : rival ? red : steel, 'right', 90)
    cells(c, 20, top + 46, tagW - 40, 8, car.full ? car.cash / car.full : 1, 10, metals[i], '#9fd8ff1a')
  } else {
    write(c, 'EMPTY', tagW / 2, top + 33, 26, '#8cb3cc', 'center')
  }
  if (car.blink && !police) {
    c.fillStyle = blink(t, 3) ? amber : '#ffb34044'
    const ax = car.blink < 0 ? 12 : tagW - 12
    const d = car.blink < 0 ? -1 : 1
    c.beginPath()
    c.moveTo(ax + d * 8, top - 14)
    c.lineTo(ax - d * 6, top - 24)
    c.lineTo(ax - d * 6, top - 4)
    c.closePath()
    c.fill()
  }
  if (popup) {
    const a = popup.age
    c.globalAlpha = 1 - clamp01((a - 1.1) / 0.5)
    shine(c, popup.text, tagW / 2, 26 - ease(a / 0.4) * 8, 32 * (1 + 0.4 * (1 - ease(a / 0.18))), popupColors[popup.kind], 'center', tagW - 10, 10, true)
    c.globalAlpha = 1
  } else if (note) shine(c, note, tagW / 2, 28, ready ? 34 : 24, ready ? green : magenta, 'center', tagW - 30, 10, !ready)
}

/** Label for the SSS drone */
export function paintDrone(c: Pen, t: number) {
  unit = 1
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, tagW, tagH)
  frame(c, 10, 52, tagW - 20, 66, red, 8, '#200308d8')
  write(c, 'SSS DRONE', tagW / 2, 74, 24, blink(t, 2) ? white : red, 'center')
  write(c, 'スキャン妨害', tagW / 2, 102, 15, '#ffd0d8', 'center')
}
