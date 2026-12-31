import { allowsNitroBoost, heatLimit, jobs } from './jobs'
import { voices } from './radio'
import { enabled as snatchEnabled, fullTake, scanned, speedBand, targetBand, tiers } from './snatch'
import { enter, entryCue, exitCue, gateS, inCity, mergeS, turnS } from './fessler'
import { forkS } from './fesslerLinks'
import { checkpoints } from './course'
import { canPulse, pulseRange } from './reverse'
import { escapeGap, narukami } from './tumbler'
import { rewards, delta, formatTime as raceTime, styles, type Attempt } from './records'
// Canvas artwork for the Cannonball AR HUD (IANUS-style AR windows): thin frames with clipped corners,
// paired Japanese / Latin labels, scanlines added by the ArHud shader. Two layers:
//   the AR layer (nav, comms, route map, wallet, chain and heat, radar, banner, warnings) fades with view.signal;
//   the car's instruments (speed, time, nitro, body) stay and turn amber while the AR is down.
// Layouts: 'pc', 'landscape' (phone held sideways), 'portrait', and the two VR boards 'dash' and 'banner'.
// Everything is drawn in virtual units (900 tall on wide screens, 760 wide on tall ones); paintHud scales the pen.
import { coins } from '../harpo/wallet'
import {
  carSize,
  cutFrozen,
  cutSlide,
  cutTiming,
  darkTumbler,
  gameName,
  guardOffset,
  guardRadius,
  keepRate,
  sideGap,
  type Car,
  type CarKind,
  type Course,
  type Ending,
  type Phase,
  type Popup,
  type PopupKind,
  type Rank,
  type Result,
  type RoadFrame,
  type RunView,
  type Side,
} from './types'
import { pauseScreen } from './pauseArt'
import { paintRouteCard } from './routeCard'
import { drawRouteMap, followView } from './routeMap'
import { boostTop, goalCaption, grades, heatName, nitroCells, pursuingHound, tuning } from './run'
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
export const tierNames = ['BH 交通機動隊', '機装対策課', darkTumbler]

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
  guardHit: red,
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

function pursuerName(car: Car) {
  if (car.paint === 'escort') return '紅蓮の護衛'
  return car.jet?.narukami ? '鳴雷' : tierNames[car.tier] ?? tierNames[0]
}

type EncounterGap = {
  name: string
  offset: number
  /** Metres to escape, or the pack size when tracking defeats. */
  target: number
  defeated?: number
  objective: string
  jetLock?: number
  hold?: { elapsed: number; seconds: number }
}

/** Skip Hounds before selecting the lead car so they never hide a convoy escort. */
export function pursuitGap(view: RunView): EncounterGap | null {
  if (view.phase !== 'race') return null
  let front: Car | undefined
  for (const car of view.cars) {
    if (!car.active || car.role !== 'pursuit' || pursuingHound(car)) continue
    if (!front || car.s > front.s) front = car
  }
  if (!front) return null
  const offset = front.s - view.s
  const target = escapeGap(front)
  const name = pursuerName(front)
  if (front.jet?.narukami) {
    return {
      name: name + (front.jet.armor ? '　装甲あり' : '　装甲破壊'),
      offset, target,
      objective: `${target} m 以上を ${narukami.seconds} 秒維持`,
      hold: { elapsed: front.jet.separated, seconds: narukami.seconds },
    }
  }
  return { name, offset, target, objective: `${target} m 引き離す`, jetLock: front.jet?.impactLock }
}

/** A pursuit and a gang can share the HUD. Victory signs outlive the chase. */
export function encounterGaps(view: RunView): EncounterGap[] {
  const gaps: EncounterGap[] = []
  if (view.phase !== 'race') return gaps
  const car = pursuitGap(view)
  if (car) gaps.push(car)
  const { limits, shinsei } = view
  if (limits && (limits.phase === 'approach' || limits.phase === 'harass') && limits.frontOffset != null) {
    const lead = { name: 'LIMITS 先頭', offset: limits.frontOffset }
    gaps.push(limits.jobDefeats != null ? {
      ...lead, target: limits.count, defeated: limits.jobDefeats,
      objective: limits.jobDefeats + limits.left < limits.count ? '離脱あり・未達成' : '撃破数',
    } : {
      ...lead, target: limits.frontTarget,
      objective: `${limits.frontTarget} m 超を ${tuning.limits.lose} 秒維持`,
      hold: { elapsed: limits.frontHeld, seconds: tuning.limits.lose },
    })
  }
  if (shinsei && (shinsei.phase === 'approach' || shinsei.phase === 'rolling') && shinsei.ahead > 0) {
    const target = tuning.shinsei.breach
    gaps.push({ name: '新星狂走會', offset: shinsei.distance, target, objective: `壁より ${target} m 前へ` })
  }
  return gaps
}

// Never count down to zero while the race still requires another tick.
const remainingSeconds = (seconds: number) => Math.max(1, Math.ceil(seconds * 10 - 1e-8)) / 10

/** Show job defeats or follow the escape timer, including resets and changes of the front rider. */
export function gapProgress({ offset, target, hold, defeated }: EncounterGap) {
  if (defeated != null) return { fill: defeated / target, defeated }
  if (hold && hold.elapsed > 0) {
    return { fill: clamp01(hold.elapsed / hold.seconds), seconds: remainingSeconds(hold.seconds - hold.elapsed) }
  }
  // An opponent still ahead must first be caught, then overtaken by the full target.
  return { fill: clamp01(-offset / target), metres: Math.max(1, Math.ceil(target + offset)) }
}

const gapHeight = 112

/** Keep the direction, right edge of the digits and unit still even when the gap crosses zero or changes digits. */
function gapStrip(c: Pen, cx: number, y: number, width: number, gaps: EncounterGap[]) {
  if (!gaps.length) return
  const gutter = 12
  const w = Math.min(540, (width - gutter * (gaps.length - 1)) / gaps.length)
  const left = cx - (w * gaps.length + gutter * (gaps.length - 1)) / 2
  const cy = y + 33
  const compact = w < 400
  for (const [i, gap] of gaps.entries()) {
    const x = left + i * (w + gutter)
    // Round the player's lead down, including when the opponent is ahead.
    const metres = Math.abs(gap.offset) < 1 ? 0 : Math.abs(Math.ceil(gap.offset))
    const [arrow, direction, color] = !metres ? ['＝', '並走', white] : gap.offset > 0 ? ['▲', '前方', amber] : ['▼', '後方', cyan]
    frame(c, x, y, w, gapHeight, color, 14, '#020b19f5')
    lineGlow(c, x, x + w, y, color, 3)
    // In a narrow panel stack the name over the direction so the metres still have room for three digits.
    const divider = x + w * (compact ? 0.48 : 0.43)
    c.fillStyle = color + '80'
    c.fillRect(divider, y + 10, 2, 46)
    const labelX = (x + divider) / 2
    // The solo pursuit has room for a second line under the name. Narrow group cards use it for direction.
    const stacked = compact || !!gap.jetLock
    write(c, gap.name, labelX, stacked ? y + 20 : cy, stacked ? 21 : 27, white, 'center', divider - x - 24)
    if (gap.jetLock && !compact) {
      const seconds = remainingSeconds(gap.jetLock)
      shine(c, `JET停止 ${seconds.toFixed(1)} 秒`, labelX, y + 47, 22, green, 'center', divider - x - 24, 6)
    }
    const dx = compact ? labelX : divider + w * 0.12
    const dy = compact ? y + 49 : cy
    write(c, arrow, dx - 30, dy, 22, color, 'center')
    write(c, direction, dx + 13, dy, compact ? 26 : 30, color, 'center')
    const right = x + w - 14
    const size = compact ? Math.min(54, w * 0.19) : 58
    const numberLeft = compact ? divider + 6 : dx + 48
    shine(c, String(metres), right - 32, cy, size, color, 'right', right - 32 - numberLeft, 16)
    write(c, 'm', right, cy + 8, 28, color, 'right')
    const progress = gapProgress(gap)
    const timing = progress.seconds != null
    const accent = timing ? green : color
    const progressText = progress.defeated != null ? `${progress.defeated} / ${gap.target} 台`
      : timing ? `あと ${progress.seconds.toFixed(1)} 秒` : `あと ${progress.metres} m`
    const inner = w - 28
    const sizeGoal = Math.min(24, w * 0.062)
    write(c, gap.objective, x + 14, y + 79, sizeGoal, white, 'left', inner * 0.57)
    shine(c, progressText, right, y + 79, sizeGoal + 4, accent, 'right', inner * 0.41, 6)
    c.fillStyle = '#39536b'
    c.fillRect(x + 14, y + 97, inner, 7)
    c.fillStyle = accent
    c.fillRect(x + 14, y + 97, inner * progress.fill, 7)
  }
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
  comboTop: number
  phase: Phase
  phaseAt: number
  reportAt: number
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
    comboTop: 1,
    phase: 'boarding',
    phaseAt: 0,
    reportAt: 0,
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
    // Leave the windshield clear for sunrise. Even a stalled download must not hold back the tally.
    memo.reportAt = view.phase === 'goal' ? t + 6 : t
    // Announce the first section just after GO.
    if (view.phase === 'race') memo.sectionAt = t + goTime
    if (view.phase === 'boarding' || view.phase === 'countdown') memo.held = heldOf(view)
  }
  // Once playback starts, keep the sunrise in view until the beat near 6.73 s.
  if (view.dawn && t < memo.reportAt) memo.reportAt = view.dawn < 0.56 ? Infinity : t
  const held = heldOf(view)
  const diff = held - memo.held
  if (diff > 0) {
    memo.held = Math.min(held, memo.held + Math.max(1, Math.ceil(diff * Math.min(1, dt * 7))))
    memo.gainAt = t
  } else if (diff < 0) memo.held = held
  const level = Math.floor(view.heat)
  if (level > memo.heat) memo.heatAt = t
  memo.heat = level
  if (view.section.id !== memo.section) {
    if (memo.section && view.phase === 'race') memo.sectionAt = t
    memo.section = view.section.id
  }
  // The red flash signals a hit without scrambling the instruments.
  const warningHit = view.guard?.pulse && view.guard.hit
  if (!warningHit && view.damage > memo.damage + 0.004) memo.damageAt = t
  memo.damage = view.damage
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
  const spike = !view.guard && hash(Math.floor(t * 4), 7) > 0.96 - view.heat * 0.01 ? 0.16 : 0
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
  write(c, (view.risk ?? 1) > 1 ? '保留 ×' + view.risk + '　確保で没収' : '確保で没収', x + w - 16, y + 17, 13, '#ff8fa3', 'right')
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

/** Keep the displayed tenths on the same side of the threshold as the actual HEAT. */
export function heatReadout(view: RunView) {
  const { heat, cooldown } = view
  const warning = heat >= heatLimit - 0.5 && heat < heatLimit
  return {
    value: 'HEAT ' + (Math.floor(heat * 10) / 10).toFixed(1),
    stage: warning ? `HEAT ${heatLimit}目前` : heatName(view, Math.floor(heat)),
    color: warning || heat >= heatLimit ? red : amber,
    timer: cooldown === undefined ? '' : cooldown === 0 ? '▼ 冷却中' : `冷却まで ${Math.ceil(cooldown)}秒`,
    timerColor: cooldown === 0 ? green : steel,
  }
}

function stealthStatus(view: RunView) {
  const state = view.stealth
  if (!state || view.next >= checkpoints.length) return null
  if (!state.eligible) return { text: '隠密強奪　この区間は失敗', color: steel }
  const streak = state.streak ? ` ${state.streak}連続` : ''
  const status = state.stolen ? `維持でニトロ+${tuning.nitro.stealth * nitroCells}` : 'テザーで1 C以上'
  return {
    text: `隠密強奪${streak}　${status}`,
    color: state.stolen ? green : cyan,
  }
}

/** One line for the gauge, a second for the stage and this gate's progress. */
function wanted(c: Pen, x: number, y: number, w: number, view: RunView, flash: boolean, portrait = false) {
  const heat = heatReadout(view)
  const step = Math.min(28, w * 0.073)
  for (let i = 0; i < 5; i++) {
    star(c, x + step * (i + 0.5), y, step * 0.44, clamp01(view.heat - i), flash ? white : heat.color)
  }
  write(c, heat.value, x + step * 5 + 6, y, 19, heat.color, 'left', w * 0.32)
  write(c, heat.timer, x + w, y, 16, heat.timerColor, 'right', w * 0.28)
  const status = stealthStatus(view)
  const stageW = w * 0.32
  const bottom = y + (portrait ? 25 : 32)
  write(c, heat.stage, x, bottom, 16, heat.color, 'left', stageW)
  if (status) write(c, status.text, x + w, bottom, 16, status.color, 'right', w - stageW - 6)
}

/** Multiplier, combo with its draining bar and the HEAT gauge. */
function chain(c: Pen, x: number, y: number, w: number, view: RunView, memo: Memo, t: number) {
  const live = view.combo > 0
  const rising = t - memo.heatAt < 2.4
  const hot = view.heat >= heatLimit
  frame(c, x, y, w, 122, rising || hot ? red : live ? magenta : steel)
  write(c, '倍率', x + 16, y + 24, 15, gold)
  shine(c, '×' + view.multiplier.toFixed(1), x + 56, y + 22, 32, view.multiplier > 1.01 ? gold : steel, 'left', w * 0.28, 10, true)
  if (live) {
    const pulse = view.comboTime < 1.2 ? 1 + 0.1 * (1 - clamp01((t % 0.5) / 0.5)) : 1
    shine(c, String(view.combo), x + w - 86, y + 22, 30 * pulse, magenta, 'right', w * 0.22, 12, true)
    write(c, 'COMBO', x + w - 16, y + 24, 15, magenta, 'right')
  } else write(c, 'COMBO —', x + w - 16, y + 24, 15, '#8cb3cc88', 'right')
  const left = clamp01(view.comboTime / memo.comboTop)
  c.fillStyle = '#ff3ff022'
  c.fillRect(x + 12, y + 44, w - 24, 4)
  c.fillStyle = left < 0.3 && blink(t, 6) ? white : magenta
  c.fillRect(x + 12, y + 44, (w - 24) * (live ? left : 0), 4)
  wanted(c, x + 14, y + 68, w - 28, view, rising && blink(t, 3))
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

function nextGate(view: RunView, course: Course) {
  if (course.fessler && view.s >= forkS && view.s < mergeS) {
    if (view.s < gateS) return { label: '正門まで ' + distance(gateS - view.s), color: gold }
    return { label: '本線まで ' + distance(mergeS - view.s), color: green }
  }
  const cp = course.checkpoints?.[view.next ?? 0]
  const to = cp ? course.mapDistance(cp.s) : course.mapLength
  const left = distance(Math.max(0, to - course.mapDistance(view.s)))
  return cp
    ? { label: 'GATE ' + left + ' +' + cp.bonus + 's', color: green }
    : { label: 'GOAL ' + left, color: magenta }
}

/** Section number and name, the security rank chip, and the distance to the next Ghost Gate */
function nav(c: Pen, x: number, y: number, w: number, view: RunView, course: Course) {
  const accent = accentOf(view)
  const sections = course.sections
  const index = sections.findIndex((s) => s.id === view.section.id)
  frame(c, x, y, w, 104, accent)
  const district = course.fessler && inCity(view.s)
  write(c, district ? '公国内' : String(index + 1).padStart(2, '0') + '/' + String(sections.length).padStart(2, '0'), x + 16, y + 22, 15, accent)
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
  const gate = nextGate(view, course)
  shine(c, gate.label, x + w - 16, y + 77, 20, gate.color, 'right', w - 150, 6)
}

function clock(c: Pen, cx: number, y: number, view: RunView, t: number, tone: string, size: number, layout: Layout) {
  const low = view.clock < 10 && view.phase === 'race'
  const job = view.setup?.job
  // The clock stays on in the tunnel. Its heading has 256 units even in portrait.
  const labelY = job ? y - 5 : y
  pair(c, '残り時間', 'TIME', job ? cx - 128 : cx, labelY, low ? red : tone, job ? 'left' : 'center', 14)
  if (job) {
    const missed = job === 'quiet' && (view.stealth?.peak ?? view.heat) >= heatLimit
    const color = missed ? red : gold
    chamfer(c, cx - 28, labelY - 11, 40, 22, 5)
    c.fillStyle = color
    c.fill()
    write(c, missed ? '未達' : '依頼', cx - 8, labelY, 15, ink, 'center')
    shine(c, jobs[job][0], cx + 18, labelY, 22, color, 'left', 110, 5)
  }
  shine(c, formatTime(view.clock), cx, y + size * 0.72, size, low ? (blink(t, 2) ? red : white) : tone === amber ? amber : white, 'center', undefined, low ? 18 : 10, true)
  let extend: Popup | undefined
  for (const p of view.popups) if (p.kind === 'checkpoint' && p.age < 2.5) extend = p
  if (extend) {
    c.save()
    c.globalAlpha *= 1 - clamp01((extend.age - 2) / 0.5)
    const row = y + size * 1.5
    if (extend.sub && (layout === 'landscape' || layout === 'dash')) {
      // Keep the split and time bonus on one line above the wallet.
      shine(c, extend.text, cx - 140, row, 18, green, 'left', 106, 6)
      shine(c, extend.sub, cx + 140, row, 17, white, 'right', 166, 6)
    } else {
      if (extend.sub) shine(c, extend.sub, cx, row + 23, 19, white, 'center', 236, 6)
      shine(c, extend.text.replace(/\s*s$/, '').replace(/\s*EXTEND$/, '') + ' EXTEND', cx, row, 22 * (1 + 0.4 * (1 - ease(extend.age / 0.2))), green, 'center', 236, 14, true)
    }
    c.restore()
  }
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
  if (course.fessler && inCity(view.s)) pair(c, '公国図', 'FESSLER', x + 14, y + 15, accent, 'left', 13)
  else pair(c, '広域図', 'ROUTE MAP', x + 14, y + 15, accent, 'left', 13)
  chasers.length = 0
  for (const car of view.cars) if (car.active && car.kind === 'police' && car.role === 'pursuit') chasers.push(car.s)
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
      if (car.role !== 'patrol' && !blink(t, 4)) continue
      c.fillStyle = policeColor(car)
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
  const guard = view.guard
  if (guard) {
    for (const side of [-1, 1]) {
      const px = sx(side * guardOffset)
      const py = sy((side < 0 ? guard.left : guard.right) - view.s)
      c.fillStyle = guard.side === side && guard.charge ? white : gold
      c.beginPath()
      c.moveTo(px - 7, py - 4)
      c.lineTo(px, py + 5)
      c.lineTo(px + 7, py - 4)
      c.closePath()
      c.fill()
    }
    if (guard.charge) {
      c.fillStyle = '#ff208e77'
      c.fillRect(sx(guard.target - guardRadius), sy(26), 2 * guardRadius * k, zero - sy(26))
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
 * Speaker colors of the comms log. The crew speaks in the section's accent; BLAKK HOUND in blue, LIMITS in their acid
 * (limitsArt), 新星狂走會 in crimson (shinseiArt), the traffic's drivers in pale grey
 */
const sideColors: Record<Exclude<Side, 'crew'>, string> = {
  hound: '#6aa8ff',
  guard: '#ff81bd',
  army: amber,
  limits: '#b6ff1f',
  shinsei: '#ff2e55',
  civilian: '#c9d3dc',
}

const pcRightY = 108
const pcWalletH = 34 * 2.4 + 46
const pcClockH = 104

/** Shared with the signs that ArTags places below the instruments. */
export const pcColumnWidth = (w: number) => Math.min(400, Math.max(330, (w - 860) / 2))
export const landscapeTrackWidth = 448
export const portraitFooterY = (h: number) => h * 0.67

/** Top edge of the LIMITS / 新星狂走會 card, under time, wallet and multiplier. */
export function pcCardTop() {
  return pcRightY + pcClockH + 12 + pcWalletH + 12 + 122 + 16
}

const atGate = (view: RunView) => view.setup?.style === 'fessler' && view.s >= enter && view.s < gateS

/** The radio drum, viewed along its side. Rows travel up the front of the cylinder.
 * Projecting the row angles compresses the older lines near the rim. The last row
 * has a wider pitch to keep the incoming call large and clear of the lower rim. */
export function comms(c: Pen, x: number, y: number, w: number, h: number, view: RunView, t: number) {
  const accent = accentOf(view)
  const latest = view.feed[view.feed.length - 1]
  // Use the latest call alone near the gate or when only one line fits above the road.
  if (atGate(view) || h <= 42) {
    if (latest) {
      frame(c, x, y, w, 42, accent, 9, '#081526de')
      shine(c, latest.who + '　' + latest.text, x + w / 2, y + 21, 20, white, 'center', w - 32, 6)
    }
    return
  }
  const r = h / 2
  const cap = r * 0.19
  const left = x + cap + 2
  const right = x + w - cap - 2
  const cy = y + r
  const rise = latest ? 1 - ease(latest.age / 0.28) : 0
  const surface = c.createLinearGradient(0, y, 0, y + h)
  surface.addColorStop(0, '#07182efa')
  surface.addColorStop(0.07, '#183c55f2')
  surface.addColorStop(0.25, '#0a2239e8')
  surface.addColorStop(0.56, '#02101edb')
  surface.addColorStop(0.94, '#031329f5')
  surface.addColorStop(1, '#183e51dc')
  c.save()
  c.beginPath()
  c.ellipse(left, cy, cap, r, 0, Math.PI / 2, 1.5 * Math.PI)
  c.ellipse(right, cy, cap, r, 0, -Math.PI / 2, Math.PI / 2)
  c.closePath()
  c.fillStyle = surface
  c.fill()
  c.strokeStyle = accent + 'a0'
  c.lineWidth = 1.5
  c.stroke()

  // Machined end rings and a live pickup on each side of the channel.
  for (const edge of [left, right]) {
    c.beginPath()
    c.ellipse(edge, cy, cap, r, 0, 0, Math.PI * 2)
    c.fillStyle = '#020d1dcc'
    c.fill()
    c.strokeStyle = '#92cbe086'
    c.stroke()
    c.beginPath()
    c.ellipse(edge, cy, cap * 0.6, r * 0.85, 0, 0, Math.PI * 2)
    c.strokeStyle = accent + 'af'
    c.stroke()
    c.fillStyle = latest?.urgent && latest.age < 1 ? gold : accent
    c.fillRect(edge - 1.5, cy - r * (0.22 + rise * 0.35), 3, r * (0.44 + rise * 0.7))
  }
  const x0 = left + cap + 5
  const width = right - cap - 5 - x0
  if (!latest) {
    pair(c, '通信待機', 'COMMS', x + w / 2, cy, steel, 'center', h * 0.12)
    c.restore()
    return
  }
  c.beginPath()
  c.rect(x0, y + 2, width, h - 4)
  c.clip()
  const chip = width * 0.26
  const pitch = 0.35
  const project = (row: number) => cy + r * Math.sin(0.68 - pitch * row)
  for (let i = 0; i < view.feed.length; i++) {
    const line = view.feed[i]
    const depth = view.feed.length - 1 - i
    const live = depth === 0
    const color = line.side === 'crew' ? accent : sideColors[line.side]
    const row = depth - rise
    const center = project(row) + (live ? h * 0.021 : 0)
    const upper = project(row + 0.5)
    const size = (live ? 0.147 : 0.124 - depth * 0.004) * h
    c.save()
    if (live) {
      if (line.age > tuning.feed.life) c.globalAlpha *= 0.83
      const highlight = c.createLinearGradient(x0, 0, x0 + width, 0)
      highlight.addColorStop(0, color + '55')
      highlight.addColorStop(1, color + '12')
      c.fillStyle = highlight
      c.fillRect(x0, upper, width, y + h - upper)
      c.fillStyle = color
      c.fillRect(x0, upper, width, 1.5)
      c.fillRect(x0 + 2, center - size * 0.55, chip, size * 1.1)
    } else {
      c.globalAlpha *= 1 - 0.065 * depth
      c.fillStyle = '#a8dcff30'
      c.fillRect(x0, upper, width, 1)
      c.fillStyle = color
      c.fillRect(x0 + 2, center - size * 0.45, 3, size * 0.9)
    }
    // Fit even the longest callsign and transmission on one row, without truncating either.
    write(c, line.who, x0 + 2 + chip / 2, center, size * 0.84, live ? ink : color, 'center', chip - 16)
    const bodyX = x0 + chip + 14
    const bodyW = width - chip - 42
    write(c, line.text, bodyX, center, size, live ? white : '#e3f3ff', 'left', bodyW)
    if (live) {
      for (let bar = 0; bar < 4; bar++) {
        const height = size * (0.24 + 0.6 * Math.abs(Math.sin(15 * t + bar * 0.85))) * (line.age < 2 ? 1 : 0.45)
        c.fillStyle = line.urgent ? gold : color
        c.fillRect(x0 + width - 23 + 5 * bar, center - height / 2, 3, height)
      }
    }
    c.restore()
  }
  c.restore()
}

/** Speed and tachometer arc with the body gauge on the right */
function speedCluster(c: Pen, cx: number, cy: number, R: number, view: RunView, t: number, tone: string, side = true) {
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
  const band = speedBand(view)
  const color = band?.color ?? (snatchEnabled(view) ? white : view.boosting ? cyan : tone)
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
  const digits = fullTake(band) ? white : band?.color ?? (tone === amber ? amber : white)
  shine(c, String(Math.round(kmh)), cx, cy - R * 0.36, R * 0.5, digits, 'center', undefined, 10, true)
  write(c, 'km/h', cx, cy - R * 0.02, Math.max(12, R * 0.12), tone, 'center')
  if (!side) return
  const r2 = R + 18
  const span = (a1 - a0) * 0.44
  const body = clamp01(1 - view.damage)
  const bodyColor = body < 0.25 ? red : body < 0.55 ? amber : green
  c.lineWidth = 8
  for (let i = 0; i < 10; i++) {
    const from = a1 - span + (span / 10) * i + 0.008,
      to = a1 - span + (span / 10) * (i + 1) - 0.008
    c.strokeStyle = '#9fd8ff22'
    c.beginPath()
    c.arc(cx, cy, r2, from, to)
    c.stroke()
    const fill = clamp01(body * 10 - i)
    if (fill <= 0) continue
    c.strokeStyle = body < 0.25 && blink(t, 3) ? white : bodyColor
    c.beginPath()
    c.arc(cx, cy, r2, from, from + (to - from) * fill)
    c.stroke()
  }
  const rx = cx + Math.cos(a1) * r2,
    ry = cy + Math.sin(a1) * r2
  pair(c, '車体', 'BODY ' + Math.round(body * 100) + '%', rx - 18, ry + 20, bodyColor, 'center', 13)
}

/** Show the actual refill in gauge cells, including partial cells and gains while burning. */
function nitroGains(c: Pen, right: number, y: number, view: RunView, size: number) {
  const gains = view.nitroGains
  for (let i = gains.length - 1; i >= 0; i--) {
    const gain = gains[i]
    const cells = gain.amount / tuning.nitro.tap
    const amount = cells < 0.01 ? cells.toFixed(3) : String(Math.round(cells * 100) / 100)
    const rowY = y - (gains.length - 1 - i) * size * 1.6
    const width = size * 13
    const label = gain.source + '  NITRO'
    c.save()
    c.globalAlpha *= 1 - clamp01((gain.age - tuning.nitro.gainLife + 0.35) / 0.35)
    frame(c, right - width, rowY - size * 0.72, width, size * 1.44, green, 7, '#031c20e8')
    write(c, label, right - width + 10, rowY, size * 0.77, white, 'left', width - size * 4.3)
    shine(c, '+' + amount, right - 9, rowY, size, green, 'right', size * 3.4, 8, true)
    c.restore()
  }
}

/** Whole taps in large type, with the partial cell still visible while burning or refilling. */
function nitroMeter(c: Pen, x: number, y: number, w: number, h: number, view: RunView, t: number) {
  const look = nitroLook(view, t)
  const pad = h * 0.18
  const top = y + h * 0.31
  const right = x + w - pad
  frame(c, x, y, w, h, look.color, 8, '#020f1ff0')
  if (view.chase) {
    write(c, 'ブースト ' + Math.round(view.nitro * 100) + '%', x + pad, top, h * 0.31, look.color)
  } else {
    pair(c, 'ニトロ', look.state, x + pad, top, look.color, 'left', h * 0.3)
  }
  shine(c, String(look.shots), right - h * 0.62, top, h * 0.57, white, 'right', undefined, 5, true)
  write(c, '/ ' + nitroCells, right, top + h * 0.035, h * 0.29, look.color, 'right', h * 0.53, true)
  cells(c, x + pad, y + h * 0.59, w - pad * 2, h * 0.29, clamp01(view.nitro), nitroCells, look.fill, '#435067')
}

/** Horizontal body gauge for the phone layouts. */
function bodyBar(c: Pen, x: number, y: number, w: number, view: RunView, t: number) {
  const body = clamp01(1 - view.damage)
  const bodyColor = body < 0.25 ? red : body < 0.55 ? amber : green
  frame(c, x, y, w, 52, bodyColor, 8)
  pair(c, '車体', 'BODY', x + 10, y + 16, bodyColor, 'left', 15)
  write(c, Math.round(body * 100) + '%', x + w - 10, y + 16, 18, bodyColor, 'right')
  cells(c, x + 10, y + 31, w - 20, 15, body, 10, body < 0.25 && blink(t, 3) ? white : bodyColor, '#9fd8ff1c')
}

export type NitroState = 'BOOST' | 'MAX' | 'READY' | 'LOW' | 'EMPTY' | '加速不可'

/** Shared nitro count, state word and colours across PC, phone, VR dash and pause screens */
export function nitroLook(view: RunView, t: number): { shots: number; state: NitroState; color: string; fill: string } {
  const n = clamp01(view.nitro)
  const shots = Math.min(nitroCells, Math.floor((n + 1e-6) / tuning.nitro.tap))
  if (!allowsNitroBoost(view.setup?.job)) {
    return { shots, state: '加速不可', color: amber, fill: magenta }
  }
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

const actionText = { tether: 'テザー', jam: 'ジャミング', nitro: 'オーバーブースト', skip: '店頭に戻る' } as const

const touchControls = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches

/** The input follows the device even in a tall desktop window. */
export function actionButton(vr: boolean, nitro = false, keyLock?: RunView['keyLock']) {
  if (vr) return nitro ? 'B ボタン' : 'トリガー'
  if (touchControls()) return 'インタラクト'
  return nitro ? (keyLock === 'locked' ? 'Shift/Ctrl' : 'Shift') : '左クリック'
}

export function limitsTetherReady(view: RunView) {
  const target = view.cars[view.target]
  return view.action === 'tether' && view.limits?.jobDefeats != null && target?.role === 'limits' && (target.job ?? -1) >= 0
}

function actionHint(c: Pen, cx: number, y: number, view: RunView, kind: Layout, t: number, size = 22) {
  const action = view.action
  // The meter owns the action slot even when empty. Pursuit has its own boost gauge.
  if (!view.chase && (action === 'nitro' || action === 'none')) {
    nitroMeter(c, cx - 150, y - 33, 300, 66, view, t)
    return
  }
  if (action === 'none') return
  const nitro = action === 'nitro'
  const vr = kind === 'dash'
  const button = actionButton(vr, nitro, view.keyLock)
  const ready = action === 'tether' || action === 'jam'
  const target = action === 'tether' ? view.cars[view.target] : undefined
  const band = target && scanned(view, target) && target.s > view.s ? targetBand(view, sideGap(view, target)) : undefined
  const color = action === 'tether' ? band?.color ?? green : action === 'jam' ? amber : action === 'skip' ? white : cyan
  // A tap requires a whole cell. A held key or button can still use a partial cell.
  if (nitro && (view.nitro <= 0 || (!vr && touchControls() && !nitroLook(view, t).shots))) return
  const label = limitsTetherReady(view) ? 'LIMITSにテザー'
    : fullTake(band) ? 'ALL CASH' : view.chase && action === 'jam' ? 'EMP' : actionText[action]
  const font = ready ? size * 1.18 : size * 0.9
  setFont(c, font * 0.86)
  const keyW = c.measureText(button).width + 22
  setFont(c, font)
  const w = keyW + c.measureText(label).width + 34
  const x = cx - w / 2
  const h = font * 1.72
  c.save()
  if (ready) {
    c.shadowBlur = (9 + 4 * Math.sin(t * 11)) * unit
    c.shadowColor = color
  }
  frame(c, x, y - h / 2, w, h, color, 8, ready ? '#021423f2' : '#020f1f8c')
  c.restore()
  frame(c, x + 4, y - h / 2 + 4, keyW, h - 8, color, 5, ready ? color : '#0c2537df')
  write(c, button, x + 4 + keyW / 2, y, font * 0.86, ready ? ink : color, 'center')
  shine(c, label, x + keyW + 16, y, font, ready ? white : color, 'left', undefined, ready ? 6 : 0)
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

function popups(c: Pen, cx: number, y: number, view: RunView, size: number, slot?: { width: number; row?: boolean }) {
  const record = view.snatch
  const last = record?.last
  if (record && last && last.age >= 1.4 && !view.popups.some(p => p.age < 1)) {
    const left = Math.max(0, record.window - last.age)
    const w = Math.min(slot?.width ?? 340, size * 11)
    shine(c, 'RUSH ×' + last.rush + '     ' + left.toFixed(1) + ' s', cx, y, size * 0.85, white, 'center', w, 6, true)
    lineGlow(c, cx - w / 2, cx - w / 2 + w * left / record.window, y + size * 0.75, tiers[last.tier].color, 4)
    return
  }
  if (last && last.age < 1.4) {
    const { name, color } = tiers[last.tier]
    const seal = last.tier === 'lightning' ? '雷' : last.tier === 'kaze' ? '風' : ''
    const w = Math.min(slot?.width ?? 370, size * 17)
    const mark = seal ? size * 2 : 0
    const x = cx + mark / 2
    c.save()
    c.globalAlpha *= clamp01((1.4 - last.age) / 0.25)
    frame(c, cx - w / 2, y - size * 0.7, w, size * 2.45, color, 8, '#041326ec')
    if (seal) shine(c, seal, cx - w / 2 + mark * 0.62, y + size / 2, size * (1.45 + 0.35 * (1 - ease(last.age / 0.2))), white, 'center', mark, 14)
    shine(c, name + ' SNATCH', x, y, size, color, 'center', w - mark - 16, 9, true)
    const reward = '+' + last.paid + ' C  /  ' + (seal ? 'ALL CASH  /  ' : '') + 'RUSH ×' + last.rush
    write(c, reward, x, y + size * 1.03, size * 0.76, white, 'center', w - mark - 14)
    c.restore()
    return
  }
  // A hidden mode's mark has a place of its own above the road (modeMark; the banner board in VR), not in this list.
  const list: Popup[] = []
  for (let i = view.popups.length - 1; i >= 0 && list.length < 2; i--) {
    const p = view.popups[i]
    if (p.kind === 'section' || p.kind === 'warning' || p.kind === 'guardHit' || p.kind === 'checkpoint' || p.kind === 'mode' || p.age > 2.6) continue
    list.push(p)
  }
  // On phones held sideways the speedometer leaves room for only one row.
  const step = slot?.row ? slot.width + 20 : 0
  let x = cx - step * (list.length - 1) / 2
  for (const p of list) {
    const big = p.kind === 'jackpot' || p.kind === 'takedown' || p.kind === 'crash' || p.kind === 'perfect'
    const s = (big ? size * 1.35 : size) * (1 + 0.45 * (1 - ease(p.age / 0.18)))
    c.save()
    c.globalAlpha *= 1 - clamp01((p.age - 2) / 0.6)
    shine(c, p.text, x, y, s, popupColors[p.kind], 'center', slot?.width, big ? 18 : 10, true)
    if (p.sub) write(c, p.sub, x, y + s * 0.72, size * 0.55, '#dff6ffcc', 'center', slot?.width)
    c.restore()
    if (step) x += step
    else y += s * (p.sub ? 1.5 : 1.15)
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

type Warning = [string, string, number, directionColor?: string]

/** Live jet and roadblock warnings first, then popups newest first, then heavy damage */
function collectWarnings(view: RunView) {
  const rows: Warning[] = []
  if (view.s >= entryCue && view.s < forkS) {
    if (!view.gateUnlocked) rows.push(['公国正門　進入禁止', '↑ 本線直進', 1])
    else rows.push([view.turnRight ? '正門へ右折　◀ 左で取消' : '↑ 本線　右操作で公国', distance(forkS - view.s), 1, view.turnRight ? green : gold])
  }
  if (view.setup?.style === 'fessler' && view.s >= exitCue && view.s < turnS) {
    rows.push([view.turnRight ? '本線へ右折' : '右操作で本線へ', distance(turnS - view.s), 1, view.turnRight ? green : gold])
  }
  if (view.guard?.charge) rows.push(['光の帯から離れろ', 'LOCK ' + Math.floor(view.guard.charge * 100) + '%', 2])
  const jet = view.cars.find((car) => car.active && car.role === 'pursuit' && car.jet)?.jet
  if (jet?.narukami && jet.phase !== 'idle') {
    const labels = { warning: '突進予告　スキャン妨害', firing: '突進中', cooling: '排熱中　今だ！' }
    rows.push([labels[jet.phase], '鳴雷', 3])
  } else if (jet && jet.phase !== 'idle') rows.push([jet.phase === 'warning' ? 'ジェット点火予告' : 'ジェット加速中', darkTumbler, 3])
  const gate = view.checkpoint - view.s
  // Up close the arch itself shows both choices. Leave its name and time bonus unobstructed.
  if (gate > 22 && gate < 260 && view.next < checkpoints.length) {
    const left = view.cash > view.sent ? '送金・修理・HEAT↓' : '手持ちなし'
    rows.push([`◀ ${left}｜保留 ▶`, 'GATE ' + distance(gate), 2])
  }
  const rb = view.roadblock
  if (rb && rb.s > view.s) rows.push(['検問 ' + distance(rb.s - view.s) + ' ▶ 開いている車線 ' + (rb.lane + 1), 'ROADBLOCK', 2])
  for (let i = view.popups.length - 1; i >= 0; i--) {
    const p = view.popups[i]
    if ((p.kind !== 'warning' && p.kind !== 'guardHit') || p.age >= 2.6 || (rb && p.text.startsWith('検問'))) continue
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
      const [jp, en, rate, direction] = rows[i]
      const on = blink(t, rate)
      const cy = top + chipH / 2
      if (direction) {
        frame(c, left, top, widths[i], chipH, direction, 7, '#041422e0')
        write(c, '▶', left + size * 1.1, cy, size, direction, 'center')
        halo(c, () => pair(c, jp, en, left + size * 2.1, cy, white, 'left', size, direction))
      } else {
        frame(c, left, top, widths[i], chipH, red, 7, on ? '#5a061670' : '#22030a48')
        warnSign(c, left + size * 1.1, cy, size * 0.5, on ? red : '#ff315699')
        halo(c, () => pair(c, jp, en, left + size * 2.1, cy, on ? white : red, 'left', size, on ? white : '#ffd0d8'))
      }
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
 * Ghost Gate bonus beside it, on a see-through band. Glitches in, an accent underline grows, then it wipes away.
 * `size` is the name's height; the whole line shrinks to fit `width`.
 */
function banner(c: Pen, cx: number, cy: number, width: number, view: RunView, course: Course, memo: Memo, t: number, size: number) {
  // The gatehouse already carries this district's name directly behind the banner.
  if (course.fessler && view.section.start === enter) return false
  const a = bannerAge(view, memo, t)
  if (a < 0) return false
  const accent = accentOf(view)
  const index = course.sections.findIndex((s) => s.id === view.section.id)
  const number = course.fessler && inCity(view.s) ? '公国内' : String(index + 1).padStart(2, '0') + '/' + String(course.sections.length).padStart(2, '0')
  const rank = view.section.rank
  const cp = (course.checkpoints ?? [])[view.next ?? 0]
  const gateBonus = cp && !(course.fessler && inCity(view.s)) ? 'GATE +' + cp.bonus + 's' : ''
  // Measure at `size`, then scale the line down to the width.
  const small = (s: number) => Math.max(12, s * 0.44)
  setFont(c, size)
  const nameW0 = c.measureText(view.section.name).width
  setFont(c, small(size))
  const sideW0 = Math.max(c.measureText(number).width, rank ? size * 2.3 : 0, c.measureText(gateBonus).width)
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
    if (gateBonus) halo(c, () => write(c, gateBonus, rx, cy + s * (rank ? 0.42 : -0.12), sub, green, 'left'))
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
    if ((car.job ?? 0) < 0) continue
    const ds = car.s - view.s
    const k = car.x < view.x - 0.3 ? 0 : 1
    // 新星狂走會 (added by shinsei) groups the same way.
    if (car.active && ((car.gang && car.role === 'limits') || (car.crew && car.role === 'shinsei')) && ds <= -4) nearest[k] = Math.max(nearest[k], ds)
  }
  for (const car of view.cars) {
    if (!car.active || car.role === 'down' || car.role === 'patrol' || (car.job ?? 0) < 0) continue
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
    const label = crew ? '狂走會' : gang ? 'LIMITS' : car.jet?.narukami ? '鳴雷' : car.tier === 2 ? darkTumbler : car.kind === 'police' ? 'POLICE' : 'BIKE'
    write(c, pursuingHound(car) ? label : `${label} ${Math.floor(-ds)}m`, x, y, 13, color, 'center')
    c.restore()
  }
}

const pcExitKeys = 'SPACE / BACKSPACE'

function quitNote(c: Pen, x: number, y: number, kind: Layout, align: CanvasTextAlign = 'left') {
  const note = kind === 'pc' ? `P 一時停止 ／ ${pcExitKeys} で中断（手持ち半分）` : 'ジャンプで降車＝中断（手持ち半分）'
  write(c, note, x, y, 13, '#dff6ff99', align)
}

function keyLockNote(c: Pen, { kind, w, h }: Box, view: RunView) {
  if (kind !== 'pc' && !(kind === 'portrait' && !touchControls())) return
  const locked = view.keyLock === 'locked'
  const boost = allowsNitroBoost(view.setup?.job)
  const note = locked ? 'Ctrl+W 保護中　Esc で全画面解除'
    : view.keyLock === 'available' ? (boost ? 'ニトロは Shift 推奨　' : '') + 'F で全画面にして Ctrl+W を保護'
    : 'Ctrl+W は保護されていません' + (boost ? '　ニトロは Shift 推奨' : '')
  const width = kind === 'portrait' ? w - 48 : w / 2 - 260
  shine(c, note, w - 24, h - 18, 18, locked ? green : amber, 'right', width, 0)
}

/** The car stereo stays visible in the tunnel, independently of the AR signal. */
function nowPlaying(c: Pen, B: Box, title: string, driving: boolean) {
  const { w, h, kind } = B
  if (kind === 'banner') return // In VR the title belongs on the dashboard only.
  const size = kind === 'pc' || (kind === 'landscape' && !driving) ? 19 : 22
  let cx = w / 2
  let cy = h - 22
  let max = 424
  if (kind === 'portrait') {
    // Beside the mode panel and above the touch controls.
    cx = driving ? w - 224 : w / 2
    cy = driving ? portraitFooterY(h) + 22 : h * 0.7 + 24
    max = 408
  } else if (kind === 'dash') {
    // The map occupies the right side of the dash.
    cx = (w - 320) / 2
    cy = h - 25
    max = 620
  } else if (kind === 'landscape') {
    cy = h - (driving ? 39 : 20)
    max = landscapeTrackWidth
  }
  c.save()
  setFont(c, size, true)
  const width = Math.min(max, c.measureText(title).width + 54)
  const left = cx - width / 2
  frame(c, left, cy - size * 0.78, width, size * 1.56, cyan, 7, '#020f1f')
  write(c, '♪', left + 21, cy, size * 1.4, '#ff64b4', 'center')
  c.strokeStyle = c.fillStyle
  c.lineWidth = 1.2
  c.lineJoin = 'round'
  c.strokeText('♪', left + 21, cy)
  write(c, title, left + 39, cy, size, white, 'left', width - 54, true)
  c.restore()
}

// Use the popup's age so the flash survives a fatal hit, when the patrol disappears.
// Tint the road and instruments more lightly than the edges on both pulses.
const guardFlashTime = 0.9
function guardFlash(c: Pen, { w, h }: Box, age: number) {
  const impact = 1 - clamp01(age / 0.38)
  const echo = 0.65 * clamp01((age - 0.28) / 0.16) * clamp01((guardFlashTime - age) / 0.46)
  c.save()
  c.globalAlpha = impact + echo
  c.fillStyle = 'rgba(255, 0, 38, 0.42)'
  c.fillRect(0, 0, w, h)
  for (const gradient of [c.createLinearGradient(0, 0, w, 0), c.createLinearGradient(0, 0, 0, h)]) {
    gradient.addColorStop(0, '#ff0026')
    gradient.addColorStop(0.18, '#ff002600')
    gradient.addColorStop(0.82, '#ff002600')
    gradient.addColorStop(1, '#ff0026')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
  }
  c.restore()
}

/** Speed lines, the heat strobe (red/blue at 1 Hz), the last-5-seconds red edge and the hit flash */
function edges(c: Pen, B: Box, view: RunView, memo: Memo, t: number, lines: boolean) {
  const { w, h } = B
  const cx = w / 2,
    cy = h / 2
  const far = Math.hypot(cx, cy)
  const glows: [number, string][] = []
  const flash = view.snatch?.last
  if (flash && fullTake(tiers[flash.tier]) && flash.age < 0.6) {
    const tint = flash.tier === 'lightning' ? '127, 244, 255' : '255, 25, 64'
    glows.push([0.65 * (1 - flash.age / 0.6), flash.age < 0.1 ? '255, 255, 255' : tint])
  }
  if (!view.guard && view.heat >= 4) glows.push([0.32, Math.floor(t) % 2 ? '255, 40, 70' : '50, 110, 255'])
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

const endings: Record<Ending, [string, string, string]> = {
  // The goal's caption is the last section's (ending())
  goal: ['XYZ', '', cyan],
  job: ['特別依頼達成', '手持ちを全額精算', gold],
  wrecked: ['FLATLINE', '車両大破', red],
  busted: ['BUSTED 確保', 'ブラックハウンド', red],
  timeup: ['TIME UP', '時間切れ', gold],
  quit: ['降車', '走行中止', steel],
}

/** A finish job shares the result with the goal or ending, which keeps its own title. */
function jobCaption(result?: Result) {
  if (!result?.completed) return ''
  const name = '「' + jobs[result.completed][0] + '」'
  return result.reason === 'job' ? name : endings.job[0] + '　' + name
}

function failedJobNotice(c: Pen, failed: NonNullable<Result['failedJob']>, cx: number, y: number, w: number, size: number) {
  shine(c, '特別依頼未達成　「' + jobs[failed.job][0] + '」', cx, y, size, amber, 'center', w, 8)
  shine(c, failed.reason, cx, y + size * 1.15, size * 0.82, white, 'center', w, 0)
}

/** Title, caption and colour of an ending; the goal's caption names the course's last section */
function ending(view: RunView, course: Course): [string, string, string] {
  const reason = (view.result?.reason ?? view.phase) as Ending
  if (view.result?.ending === 'true') return ['TRUE END', 'もうひとつの夜　／　公国正門ルート制覇', gold]
  if (view.result?.ending === 'escape') return ['KAZE', '雷より速い奴がいるとはな。今夜からお前が、カゼだ', gold]
  if (view.chase && reason === 'goal') return ['AX5 確保', '任務完了', green]
  if (view.chase && reason === 'timeup') return ['逃走を許した', '滑走路に到達', red]
  const e = endings[reason] ?? endings.quit
  if (reason === 'busted' && view.result?.capturedBy === 'escort') return [e[0], '紅蓮の護衛', e[2]]
  if (reason === 'busted' && view.result?.capturedBy === 'army') return [e[0], `N◎VA軍 試作高速装甲車「${view.setup?.style === 'duel' ? '鳴雷' : darkTumbler}」`, e[2]]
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

/** Exit keys and standing up work immediately. Dim the action until run.ts allows skipping after 2 s.
 *  On phones the platform's interact button is the click (tapping the screen only looks around). */
const backKeys: Record<Layout, [key: string, alt: string]> = {
  pc: [pcExitKeys, 'クリック'],
  landscape: ['ジャンプ', 'インタラクト'],
  portrait: ['ジャンプ', 'インタラクト'],
  dash: ['A ボタン', 'トリガー'],
  banner: ['A ボタン', 'トリガー'],
}

/** Show the return controls in a blinking frame, centered on (cx, cy), at most maxW wide. */
function backPrompt(c: Pen, cx: number, cy: number, kind: Layout, view: RunView, t: number, size = 26, maxW = Infinity) {
  const [key, alt] = backKeys[kind]
  const rest = 'で店頭に戻る'
  const note = '／ 前進＋' + alt + ' で再挑戦'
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
  frame(c, -bw / 2, -bh / 2, bw, bh, on ? white : cyan, 10, on && view.phase !== 'goal' ? '#3ef4ff3c' : '#020f1fe8')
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

/** Share the map area with the awards, keeping the tally, rank and exit controls
 * visible. Cycle through every page and the original map until the player leaves. */
function rewardPanel(c: Pen, view: RunView, x: number, y: number, w: number, h: number, age: number) {
  const gains = view.result?.discoveries
  if (!gains?.notices.length) return false
  const capacity = h < 235 ? 3 : 4
  const pages = Math.ceil(gains.notices.length / capacity)
  const page = Math.floor(age / 6) % (pages + 1)
  if (page === pages) return false
  const rows = gains.notices.slice(page * capacity, (page + 1) * capacity)
  const gate = gains.gate && page === 0
  const accent = gate ? gold : cyan
  const mid = x + w / 2
  const head = Math.min(h * 0.22, 60)
  const row = (h - head * 1.8) / rows.length
  c.save()
  frame(c, x, y, w, h, accent, 14, gate ? '#261603f5' : '#031629f5')
  const glow = c.createLinearGradient(x, y, x + w, y)
  glow.addColorStop(0, accent + '08')
  glow.addColorStop(0.5, accent + '44')
  glow.addColorStop(1, accent + '08')
  c.fillStyle = glow
  c.fillRect(x + 8, y + 8, w - 16, head - 8)
  shine(c, gate ? '新ルート解放' : 'NEW UNLOCK', mid, y + head * 0.57, Math.min(27, head * 0.62), accent, 'center', w * 0.75, 12, true)
  if (gate) {
    // The two halves of the gate slide apart as the new route lights up.
    const offset = w * (0.28 + 0.14 * ease((age - 1.1) / 1.25))
    for (const side of [-1, 1]) {
      shine(c, side < 0 ? '◀' : '▶', mid + offset * side, y + head * 0.56, head * 0.44, gold)
    }
  }
  rows.forEach(({ kind, name }, i) => {
    const top = y + head + i * row
    const hero = gate && i === 0
    const color = hero ? gold : white
    const height = Math.min(row, 102)
    const cy = top + row / 2
    c.fillStyle = accent + '38'
    c.fillRect(x + 14, top + row - 1, w - 28, 1)
    if (hero && row < 70) {
      shine(c, name, mid, cy, Math.min(30, row * 0.68), gold, 'center', w - 24, 14)
    } else if (row < 60) {
      write(c, kind, x + 14, cy, Math.min(18, row * 0.46), accent, 'left', w * 0.26)
      write(c, name, x + w - 14, cy, Math.min(22, row * 0.58), white, 'right', w * 0.62)
    } else {
      write(c, kind, mid, cy - height * 0.19, Math.min(18, height * 0.27), accent, 'center', w - 24)
      shine(c, name, mid, cy + height * 0.16, Math.min(hero ? 36 : 29, height * 0.42), color, 'center', w - 24, hero ? 14 : 4)
    }
  })
  const footer = gate ? '店頭の「走行モード」で選択可能' : '新たな要素を解放'
  write(c, footer + (pages > 1 ? '  ' + (page + 1) + ' / ' + pages : ''), mid, y + h - head * 0.39, Math.min(18, head * 0.45), accent, 'center', w - 20)
  c.restore()
  return true
}

function snatchRows(view: RunView): [string, string][] {
  const s = view.snatch
  if (!s || !s.best) return []
  const rows: [string, string][] = [
    ['FLASH', String(s.counts.flash)], ['NEURO', String(s.counts.neuro)],
    ['OVERDRIVE', String(s.counts.overdrive)], ['KAZE', String(s.counts.kaze)],
  ]
  if (view.mode === 'escape') rows.push(['LIGHTNING', String(s.counts.lightning)])
  rows.push(['MAX RUSH', String(s.best)], ['最高単発', s.largest + ' C'], ['高速奪取合計', s.total + ' C'])
  return rows
}

function splits(c: Pen, B: Box, race: Attempt, view: RunView, t: number) {
  const { times, previous } = race
  const w = Math.min(B.w * (B.kind === 'landscape' ? 0.55 : 0.94), 900)
  const h = Math.min(B.kind === 'portrait' ? B.h * 0.65 : B.h * 0.93, 720)
  const x = (B.w - w) / 2
  const y = B.kind === 'portrait' ? B.top : (B.h - h) / 2
  frame(c, x, y, w, h, cyan, 18, '#020c18f8')
  const snatches = snatchRows(view)
  const row = h / (times.sectors.length + (snatches.length ? 8.5 : 6.5))
  const mid = B.w / 2
  const { total } = times
  const pb = previous?.total
  shine(c, raceTime(total) + (!pb || total < pb ? '   NEW BEST' : '   ' + delta(total - pb) + ' 秒'), mid, y + row, row * 0.8, cyan, 'center', w * 0.94)
  write(c, race.divisions.join('   /   '), mid, y + row * 2, row * 0.48, gold, 'center', w * 0.94)
  const line = (labels: string[], n: number, color: string) => {
    labels.forEach((label, i) => write(c, label, x + w * (0.125 + 0.25 * i), y + n * row, row * 0.51, color, 'center', w * 0.234))
  }
  line(['区間', '今回', '自己ベスト', '差（秒）'], 3.3, steel)
  times.sectors.forEach((ms, i) => {
    const best = previous?.sectors[i]
    line([i === times.gates.length ? 'GOAL' : 'GATE ' + (i + 1), raceTime(ms), raceTime(best ?? ms), best ? delta(ms - best) : '初回'],
      4.4 + i, best && ms > best ? white : green)
  })
  if (snatches.length) {
    const labels = snatches.map(([name, value]) => name + '  ' + value)
    line(labels.slice(0, 4), times.sectors.length + 4.6, gold)
    line(labels.slice(4), times.sectors.length + 5.6, cyan)
  }
  write(c, '◀ 左操作で精算へ', mid, y + h - row * 2.1, row * 0.5, amber, 'center')
  backPrompt(c, mid, y + h - row, B.kind, view, t, row * 0.55, w - 20)
}

function results(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const age = t - memo.phaseAt
  const a = Math.max(0, t - memo.reportAt)
  const r = view.result
  if (r?.race && r.details) return splits(c, B, r.race, view, t)
  const reason = (r?.reason ?? view.phase) as Ending
  const [title, sub, color] = ending(view, course)
  const { w, h } = B
  if (reason === 'busted') {
    // The arrest's red / blue strobe, fading out after a few seconds: the result stays up until the player leaves.
    c.save()
    c.globalAlpha *= 1 - clamp01((a - 4) / 2)
    c.fillStyle = Math.floor(t * 2) % 2 ? 'rgba(255, 30, 60, 0.16)' : 'rgba(40, 90, 255, 0.16)'
    c.fillRect(0, 0, w, h)
    c.restore()
  }
  const reveal = reason === 'goal' ? ease(a / 0.6) : 1
  const shade = reason === 'goal' ? 0.1 * reveal : 0.6 * ease(a / 0.5)
  c.fillStyle = `rgba(1, 6, 14, ${shade})`
  c.fillRect(0, 0, w, h)
  const portrait = B.kind === 'portrait'
  // On phones held sideways XRift's VR and menu buttons take the top-right corner (from about 78% of the width).
  const pw = Math.min(w - 32, portrait ? 728 : 1060, B.kind === 'landscape' ? w * 0.56 - 16 : Infinity)
  // Portrait: keep the bottom 30% (joystick and buttons) clear.
  const available = portrait ? Math.min(h * 0.7 - B.top - 10, 1120) : Math.min(h - 60, 680)
  const ph = portrait ? Math.max(880, available) : available
  const x = (w - pw) / 2
  const y = portrait ? B.top + 10 : (h - ph) / 2
  c.save()
  if (available < ph) {
    c.translate(0, y)
    c.scale(1, available / ph)
    c.translate(0, -y)
  }
  c.globalAlpha *= ease(age / 0.4)
  frame(c, x, y, pw, 152 + (ph - 152) * reveal, color, 22, '#020c18f0')
  const failed = r?.failedJob
  if (failed) {
    // A fixed title size leaves room for the second line throughout the fade-in.
    failedJobNotice(c, failed, w / 2, y + 23, pw - 60, 27)
    shine(c, title, w / 2, y + 92, 40, color, 'center', pw - 60, 16, true)
  } else {
    const completed = jobCaption(r)
    spaced(c, 4)
    if (completed) shine(c, completed, w / 2, y + 26, 32, gold, 'center', pw - 60, 8)
    else write(c, r?.ending ? sub : `${gameName.title}  //  RUN REPORT`, w / 2, y + 26, 13, steel, 'center')
    c.letterSpacing = '0px'
    const titleSize = completed ? 52 : title.length > 6 ? 58 : 76
    shine(c, title, w / 2, y + 80, titleSize * (1 + 0.3 * (1 - ease(age / 0.3))), color, 'center', pw - 60, 24, true)
  }
  const caption = r?.race ? raceTime(r.race.times.total) + '　右操作で区間タイム ▶' : sub
  const includeEnding = failed && r?.ending && r.race
  spaced(c, includeEnding ? 0 : 5)
  write(c, includeEnding ? sub + '　' + caption : caption, w / 2, y + 128, 17, white, 'center', pw - 60)
  c.letterSpacing = '0px'
  if (reason === 'wrecked') flatline(c, x + 40, y + 160, pw - 80, a)

  const earned = r?.earned ?? 0
  const grade = r?.grade ?? gradeOf(earned)
  // Return and retry stay available on their usual schedule, even before the tally opens.
  if (reason !== 'quit') {
    c.save()
    c.globalAlpha *= ease((age - 0.8) / 0.3)
    backPrompt(c, w / 2, portrait ? y + ph - 44 : y + ph - 36, B.kind, view, t, portrait ? 34 : 30, pw - 40)
    c.restore()
  }
  if (reveal < 1) {
    c.save()
    c.globalAlpha *= (1 - reveal) * ease((age - 0.4) / 0.4)
    const cy = y + ph - 116
    frame(c, w / 2 - 182, cy - 26, 364, 52, gold, 12, '#140d02e8')
    shine(c, 'RANK ' + grade + '   /   ' + earned + ' C', w / 2, cy, 26, gold, 'center', 336, 8)
    c.restore()
    if (!reveal) {
      c.restore()
      return
    }
  }
  c.globalAlpha *= reveal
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
    reason === 'job'
      ? ['完走ボーナス', '', '対象外', steel]
      : ['ボーナス', r?.armyBonus ? `軍追跡 +${r.armyBonus} C 込み` : 'GOAL 20 / TIME / CLEAN 10', '+' + Math.round(bonus * count) + ' C', gold],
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
  if (r?.stealthBest) write(c, `隠密強奪 最長${r.stealthBest}連続`, col + colW / 2, ry + 12, 16, cyan, 'center', colW - 264)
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
  const snatches = snatchRows(view)
  const showing = snatches.length && Math.floor(a / 5) % 2 === 1 ? snatches : counts
  showing.forEach(([label, value], i) => {
    const cx = sx + (i % 2) * (sw / 2 + 10)
    const cy = sy + Math.floor(i / 2) * rowH
    const cw = sw / 2 - 10
    c.save()
    c.globalAlpha *= ease((a - 0.7 - i * 0.05) / 0.3)
    write(c, label, cx, cy, 15, showing === snatches ? cyan : steel, 'left', cw * 0.54)
    write(c, value, cx + cw, cy, 17, white, 'right', cw * 0.45)
    c.restore()
  })
  const statsEnd = sy + 4 * rowH
  const mx = portrait ? col : x + pw * 0.58
  const mw = portrait ? colW * 0.6 : pw * 0.38
  const my = portrait ? statsEnd + 10 : y + 172
  // The bottom strip of the panel is kept for the way back (backPrompt).
  const mh = portrait ? Math.max(150, Math.min(340, y + ph - 86 - my)) : ph - 172 - 244
  const gx = portrait ? col + colW * 0.8 : mx + mw / 2
  const gw = portrait ? colW * 0.38 : mw
  const gy = portrait ? my + mh / 2 - 60 : my + mh + 12
  c.save()
  c.globalAlpha *= ease((a - 1.1) / 0.4)
  if (!rewardPanel(c, view, mx, my, mw, mh, a)) {
    frame(c, mx, my, mw, mh, color, 12, '#020c18c0')
    pair(c, '到達点', 'REACHED ' + (course.mapDistance(r?.distance ?? view.s) / 1000).toFixed(2) + ' km', mx + 14, my + 15, color, 'left', 13)
    const reached = Math.min(course.length, r?.distance ?? view.s)
    const passed = (course.checkpoints ?? []).filter((cp) => cp.s <= reached).length
    drawRouteMap(c, mx + 5, my + 28, mw - 10, mh - 33, course, { s: reached, next: passed }, t, { labels: 'all', size: portrait ? 13 : 14 })
  }
  c.restore()
  c.save()
  c.globalAlpha *= ease((a - 1.4) / 0.3)
  shine(c, grade, gx, gy + 40, grade.length > 2 ? 40 : 60, grade === 'NEURO' || grade === 'S' ? magenta : color, 'center', gw, 22, true)
  write(c, 'RANK', gx, gy + 84, 13, steel, 'center')
  if (r?.title) write(c, r.title, gx, gy + 106, 15, gold, 'center', gw)
  // run.ts works out the next rank; the HUD preview has no result and asks the same table
  const above = grades.filter(([, min]) => min > earned).pop()
  const next = r?.next ?? (above ? { grade: above[0], need: above[1] - earned } : undefined)
  if (next) write(c, 'あと ' + next.need + ' C で ' + next.grade + '　' + rewards[next.grade], gx, gy + (r?.title ? 128 : 106), 16, white, 'center', gw)
  c.restore()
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
  const gaps = encounterGaps(view)
  const gapSpace = gaps.length ? gapHeight + 8 : 0
  if (kind === 'portrait') {
    // Reserve space above the reticle for the whole stack, including the warnings below the gauges.
    const room = h / 2 - gapSpace
    const compact = room < 650
    let y = Math.min(B.top, Math.max(86, room - 454))
    // Short portrait screens can only fit the objective, gauges and warnings above the road.
    // Leave room below the gauges for the gold truck's name and lock prompt.
    const goldAhead = view.cars.some(car => car.active && car.role === 'gold' && car.cash > 0 && car.s > view.s)
    const latestOnly = gaps.length > 0 || atGate(view) || goldAhead || room < 460
    const radioH = room < 420 ? 0 : latestOnly ? 42 : compact ? 130 : 162
    const coinSize = compact ? 21 : 28
    ar(() => wallet(c, 16, y, w - 304, view, memo, t, coinSize))
    clock(c, w - 144, y + 15, view, t, tone, compact ? 38 : 46, kind)
    y += coinSize * 2.4 + 56
    if (radioH) ar(() => comms(c, 16, y, w - 32, radioH, view, t))
    gapStrip(c, w / 2, y + radioH + 8, w - 32, gaps)
    y += radioH + gapSpace + 10
    // Speed, wanted level and body share a row to leave the road clear.
    const band = speedBand(view)
    shine(c, String(Math.round(view.speed * 3.6)), 78, y + 15, 34, band?.color ?? (signal < 0.5 ? amber : white), 'center', 116, 8, true)
    write(c, 'km/h', 78, y + 40, 12, tone, 'center')
    ar(() => {
      frame(c, 137, y, 416, 52, steel, 8)
      wanted(c, 146, y + 14, 295, view, t - memo.heatAt < 2.4 && blink(t, 3), true)
      write(c, '×' + view.multiplier.toFixed(1), 544, y + 14, 19, gold, 'right')
      if (view.combo) write(c, view.combo + ' COMBO', 544, y + 39, 16, magenta, 'right', 92)
    })
    bodyBar(c, 564, y, w - 580, view, t)
    y += 58
    const stripY = y
    const marking = !!modeFiring(view)
    const notice = !marking && signalNotice(c, w / 2, y + 22, view, memo, t, 22)
    const starting = gaps.length > 0 && t - memo.phaseAt < goTime
    if (!marking && !notice && !starting) ar(() => {
      if (banner(c, w / 2, y + 24, w - 32, view, course, memo, t, 28)) return
      const gate = nextGate(view, course)
      write(c, view.section.name, 20, y + 15, 17, white, 'left', w * 0.5)
      write(c, gate.label, w - 20, y + 15, 16, gate.color, 'right')
    })
    y += 60
    const mapH = Math.min(200, h / 2 - 40 - y)
    const mapW = mapH >= 90 ? 196 : 0
    if (mapW) ar(() => mapPanel(c, 16, y, mapW, mapH, view, course, t, 'current', 14, 420))
    const slotX = 16 + (mapW ? mapW + 10 : 0)
    const slotW = w - 16 - slotX
    const slotCx = slotX + slotW / 2
    const statusY = gaps.length ? y : compact ? stripY + 38 : Math.min(y, h / 2 - 114)
    ar(() => warnings(c, slotCx, statusY, view, t, 16, slotW, mapW ? 2 : 1))
    crosshair(c, w / 2, h / 2, view)
    bustRing(c, w / 2, h / 2, 58, view, t)
    // On short screens the bonus stack and the action share a row above the mode and music.
    const sideBySide = h < 1420
    const actionY = h / 2 + 100
    actionHint(c, w / 2, actionY, view, kind, t, 23)
    if (view.hint) shine(c, view.hint, w / 2, actionY + 50, 18, gold, 'center', w - 40, 6)
    ar(() => {
      if (sideBySide) popups(c, 115, actionY - 42, view, 17, { width: 208 })
      else popups(c, w / 2, actionY + 78, view, 20)
    })
    const footer = portraitFooterY(h)
    rearWarnings(c, w / 2, footer - 12, w * 0.8, view, course, t, 226)
    modePanel(c, 20, footer, 290, 44, view, t, 22)
    quitNote(c, 20, footer + 56, kind)
    // Short portrait windows have no room between the gauges and the reticle.
    nitroGains(c, w - 20, h / 2 + (compact ? 38 : -32), view, compact ? 20 : 22)
    modeMark(c, w / 2, stripY + 28, view, w - 32, 52)
    countdown(c, slotCx, compact || starting ? stripY + 28 : statusY + 40, view, memo, t, 54)
    return
  }

  const phone = kind === 'landscape'
  // Leave the corners to XRift's buttons. The drum spans the gap between the instruments.
  const topY = phone ? 40 : 84
  const rightY = phone ? 124 : pcRightY
  const colW = phone ? Math.min(360, pcColumnWidth(w)) : pcColumnWidth(w)
  const coinSize = phone ? 28 : 34
  const walletH = phone ? coinSize * 2.4 + 46 : pcWalletH
  const walletY = rightY + (phone ? 96 : pcClockH + 12)
  const chainY = walletY + walletH + 12
  const right = w - 24 - colW
  const mid = w / 2
  const gate = atGate(view)
  const radioTop = phone || (gate && !gaps.length) ? 24 : topY
  const radioH = gaps.length || gate ? 42 : phone ? 144 : 172
  const radioW = Math.min(1080, w - 2 * (colW + 36))
  // Phones: the multiplier sits under the nav, above the radar and route map.
  const phoneChainY = topY + 104 + 8
  const phoneRadarY = phoneChainY + 122 + 8
  const phoneRadarH = topY + 104 + 62 + 220 - phoneRadarY
  // PC: the route map under the nav, ending at least 56 above the radar; in a run with a star mode, its panel
  // (100 tall) goes between them and the map gives up the room
  const modeH = modeLook(view) ? 100 : 0
  const mapH = Math.min(420, h - 24 - 250 - (modeH ? modeH + 24 : 56) - (topY + 116))
  ar(() => {
    nav(c, 24, topY, colW, view, course)
    comms(c, mid - radioW / 2, radioTop, radioW, radioH, view, t)
    wallet(c, right, walletY, colW, view, memo, t, coinSize)
    if (phone) chain(c, 24, phoneChainY, colW, view, memo, t)
    else chain(c, right, chainY, colW, view, memo, t)
    // PC: the route map under the nav. Phone: beside the radar, under the multiplier.
    if (phone) mapPanel(c, 24 + 200 + 12, phoneRadarY, 236, phoneRadarH, view, course, t, 'all', 12)
    else mapPanel(c, 24, topY + 116, 330, mapH, view, course, t, 'all', 14)
  })
  clock(c, right + colW / 2, rightY + 8, view, t, tone, phone ? 44 : 52, kind)
  gapStrip(c, mid, radioTop + radioH + 8, radioW, gaps)
  // Warnings and the countdown fit between the radio and the road.
  const upperTop = radioTop + radioH + gapSpace + 10
  const upperBottom = h * 0.37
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
  const actionY = h / 2 + 106
  if (phone) {
    const bodyY = walletY + walletH + 10
    bodyBar(c, right, bodyY, colW, view, t)
    nitroGains(c, w - 28, bodyY + 116, view, 22)
  }
  actionHint(c, mid, actionY, view, kind, t, phone ? 24 : 22)
  if (view.hint) shine(c, view.hint, mid, actionY + 50, 18, gold, 'center', w * 0.5, 6)
  ar(() => {
    if (phone) popups(c, mid, actionY + 80, view, 22, { width: 300, row: true })
    else popups(c, mid, actionY + 80, view, 25)
  })
  if (phone) {
    ar(() => radar(c, 24, phoneRadarY, 200, phoneRadarH, view, course, t))
    speedCluster(c, mid, h - 68, 84, view, t, tone, false)
    quitNote(c, mid, h - 12, kind, 'center')
    // The run's mode at the foot of the left column, under the radar, above the joystick
    modePanel(c, 24, phoneRadarY + phoneRadarH + 10, 340, 72, view, t, 26)
  } else {
    ar(() => radar(c, 24, h - 24 - 250, 220, 250, view, course, t))
    speedCluster(c, mid, h - 56, 124, view, t, tone)
    nitroGains(c, mid - 155, h - 170, view, Math.min(22, (mid - 410) / 13))
    quitNote(c, 24, h - 12, kind)
    // The run's mode in the nav's column, between the route map and the radar
    modePanel(c, 24, topY + 116 + mapH + 10, 330, modeH, view, t, 30)
  }
  // Keep the alerts beside the stereo and clear of the radar and the exit keys on narrow PCs.
  const spread = Math.min(w * 0.6, 1000, w - 640)
  rearWarnings(c, mid, h - (phone ? 130 : 40), spread, view, course, t, phone ? 180 : 292)
  if (marking) {
    const markTop = upperTop + (used ? used + 4 : 0)
    let size = phone ? 68 : 80
    while (size > (phone ? 34 : 40) && markReach(size)[0] + markReach(size)[1] > upperBottom - markTop) size -= 2
    modeMark(c, mid, markTop + markReach(size)[0], view, upperW, size)
  }
  const ring = phone ? 60 : 54
  countdown(c, mid, upperTop + used + ring * 0.72 + 2, view, memo, t, ring)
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
    const [title, , color] = ending(view, course)
    if (r?.race && r.details) return splits(c, B, r.race, view, t)
    if (r?.race) write(c, raceTime(r.race.times.total) + '　右操作で区間タイム ▶', (w - 320) / 2, 26, 22, cyan, 'center', w - 380)
    // Tally on the left, the reached point on the route map on the right
    const lx = (w - 320) / 2
    const failed = r?.failedJob
    shine(c, title, lx, failed ? 67 : 90, failed ? 46 : 64, color, 'center', w - 380, 18, true)
    if (failed) failedJobNotice(c, failed, lx, 111, w - 380, 27)
    else if (r?.completed) write(c, jobCaption(r), lx, 142, 26, gold, 'center', w - 380)
    write(c, (r?.earned ?? 0) + ' C', lx, 190, 56, gold, 'center')
    const rank = 'RANK ' + (r?.grade ?? gradeOf(r?.earned ?? 0))
    if (r?.stealthBest) {
      write(c, rank, lx - 12, 248, 34, magenta, 'right')
      write(c, `隠密強奪 最長${r.stealthBest}連続`, lx + 12, 248, 24, cyan, 'left', lx - 44)
    } else write(c, rank, lx, 248, 34, magenta, 'center')
    if (r?.next) write(c, 'あと ' + r.next.need + ' C で ' + r.next.grade + '　' + rewards[r.next.grade], lx, 284, 20, white, 'center', w - 380)
    if (r?.unlocked) {
      shine(c, 'NEW TRACK UNLOCKED', lx, 318, 24, magenta, 'center', w - 380, 10)
      write(c, '♪ ' + r.unlocked + '  /  STREAM で聴ける', lx, 352, 20, white, 'center', w - 380)
    }
    if (r?.reason !== 'quit' && t - memo.phaseAt > 0.8) backPrompt(c, lx, 400, 'dash', view, t, 30, w - 380)
    if (rewardPanel(c, view, w - 320, 28, 300, 456, t - memo.phaseAt)) return
    const snatches = snatchRows(view)
    if (snatches.length && Math.floor((t - memo.phaseAt) / 5) % 2 === 1) {
      frame(c, w - 320, 28, 300, 456, cyan)
      shine(c, 'SNATCH RECORD', w - 170, 68, 23, cyan, 'center')
      snatches.forEach(([label, value], i) => {
        const y = 124 + i * (snatches.length > 7 ? 46 : 50)
        write(c, label, w - 304, y, 20, steel, 'left', 148)
        write(c, value, w - 36, y, 21, white, 'right', 110)
      })
      return
    }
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
  clock(c, w - 170, 28, view, t, tone, 44, B.kind)
  const gaps = encounterGaps(view)
  speedCluster(c, w / 2, 330, gaps.length ? 132 : 150, view, t, tone)
  modePanel(c, w / 2 - 170, 338, 340, 46, view, t, 21)
  ar(() => {
    wallet(c, w - 20 - 300, 110, 300, view, memo, t, 26)
    chain(c, w - 20 - 300, 110 + 26 * 2.4 + 46 + 10, 300, view, memo, t)
    mapPanel(c, w - 20 - 300, 358, 300, 136, view, course, t, 'current', 18, 420)
  })
  bustRing(c, w / 2, 250, 60, view, t)
  if (gaps.length) {
    // Between radar and clock, above the speedometer. Keep one row for rewards underneath.
    gapStrip(c, 462, 14, 456, gaps)
    ar(() => popups(c, 462, 146, view, 17, { width: 218, row: true }))
  } else ar(() => popups(c, w / 2, 50, view, 28))
  actionHint(c, w / 2, 426, view, 'dash', t, 28)
  signalNotice(c, 120, 350, view, memo, t, 20)
  nitroGains(c, 322, 444, view, 22)
}

/** VR banner board (1024×256) nine meters ahead: section banner, countdown, warnings, result */
function paintBoard(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const { w, h } = B
  if (view.phase === 'boarding') return
  if (ended(view.phase)) {
    const r = view.result
    const reason = (r?.reason ?? view.phase) as Ending
    const [title, sub, color] = ending(view, course)
    if (reason === 'quit') {
      shine(c, title, w / 2, h * 0.42, 110, color, 'center', w - 40, 24, true)
      write(c, sub, w / 2, h * 0.82, 30, white, 'center')
      return
    }
    // Title, its caption, and the way back under them
    const failed = r?.failedJob
    shine(c, title, w / 2, failed ? 40 : h * 0.3, failed ? 64 : 96, color, 'center', w - 40, 24, true)
    if (failed) failedJobNotice(c, failed, w / 2, 96, w - 40, 34)
    const captionY = failed ? 170 : h * 0.59
    const completed = jobCaption(r)
    const gate = r?.discoveries?.gate ? styles.fessler + ' 解放' : ''
    if (completed || gate) shine(c, [completed, gate].filter(Boolean).join('　／　'), w / 2, captionY, completed ? 36 : 26, gold, 'center', w - 40, 8)
    else if (r?.unlocked) write(c, 'NEW TRACK UNLOCKED  ♪ ' + r.unlocked, w / 2, captionY, 26, magenta, 'center', w - 40)
    else write(c, sub, w / 2, captionY, 26, white, 'center')
    if (t - memo.phaseAt > 0.8) backPrompt(c, w / 2, h * 0.83, 'banner', view, t, 28, w - 40)
    return
  }
  if (countdown(c, w / 2, h / 2, view, memo, t, 150)) return
  // A hidden mode firing: its mark takes the board for its moment
  if (modeMark(c, w / 2, h / 2, view, w - 40, 112)) return
  // The board hangs above the cars ahead; the banner and the warnings are see-through so the sky shows.
  if (banner(c, w / 2, h / 2 - 10, w - 40, view, course, memo, t, 72)) return
  if (signalNotice(c, w / 2, h / 2, view, memo, t, 44)) return
  // Keep the advice in a fixed row below the alerts. A third warning row takes priority.
  const bottom = 24 + warnings(c, w / 2, 24, view, t, 32, w - 40, 3)
  const hintY = h - 48
  if (view.hint && bottom <= hintY - 24) shine(c, view.hint, w / 2, hintY, 32, gold, 'center', w - 40, 8)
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
  const caption = course.fessler && data.at === data.s ? '── ' + data.place + ' ──' : '── ' + data.place + 'まで ' + captionDistance(course.mapDistance(data.at) - d) + ' ──'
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
    map((w - 600) / 2, 108, 600, h - 108 - (view.musicTitle ? 56 : 20), 15)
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

/** On phones and in VR, leaving the tab pauses the run and the action resumes it. */
const pauseLines: Record<Layout, [resume: string, back: string]> = {
  pc: ['P で再開（クリックでも可）', `${pcExitKeys} で中断（手持ちは半分）`],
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
  return touchControls() ? 'landscape' : 'pc'
}

/** Seconds between repaints: faster while something on the HUD is animating */
export function repaintGap(view: RunView, memo: Memo, t: number) {
  // A cut's card moves all along (added by kaze)
  if (view.cut) return 1 / 30
  if (ended(view.phase)) return t - memo.reportAt < 2.6 ? 1 / 30 : 1 / 8
  const moving =
    view.phase === 'countdown' ||
    (t - memo.sectionAt > -0.1 && t - memo.sectionAt < 3) ||
    t - memo.phaseAt < 1.2 ||
    t - memo.gainAt < 0.6 ||
    t - memo.damageAt < 0.4 ||
    view.boosting || view.nitroGains.length > 0 || view.nitro >= 1 - 1e-6 ||
    view.popups.some((p) => p.age < (p.kind === 'guardHit' ? guardFlashTime : 0.4)) ||
    // A hidden mode's mark (and the panel flashing with it), also on the VR banner board
    !!modeFiring(view) ||
    // A new transmission rolls the drum.
    view.feed.some((l) => l.age < 0.3)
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

function pursuitReport(c: Pen, B: Box, view: RunView, course: Course, memo: Memo, t: number) {
  const [title, sub, color] = ending(view, course)
  const race = view.result?.race
  const w = Math.min(B.w * 0.9, 780)
  const board = B.kind === 'dash' || B.kind === 'banner'
  const reveal = view.phase === 'goal' && !board ? ease((t - memo.reportAt) / 0.6) : 1
  const h = Math.min(B.h * (0.28 + 0.66 * reveal), 260 + 140 * reveal)
  const mid = B.w / 2
  const y = B.kind === 'portrait' ? B.top + 20 : (B.h - h) * (0.07 + 0.43 * reveal)
  frame(c, mid - w / 2, y, w, h, color, 14, '#020c18f5')
  write(c, '鳴雷   /   REVERSE RTA', mid, y + h * 0.12, h * 0.08, steel, 'center')
  shine(c, title, mid, y + h * 0.33, h * 0.16, color, 'center', w - 32)
  const pb = race?.previous?.total
  const result = race ? raceTime(race.times.total) + (pb ? '　PB ' + delta(race.times.total - pb) + ' 秒' : '　NEW BEST') : sub
  write(c, result, mid, y + h * 0.57, h * 0.09, white, 'center', w - 32)
  backPrompt(c, mid, y + h * 0.82, B.kind, view, t, h * 0.078, w - 25)
}

function pursuitPanel(c: Pen, B: Box, view: RunView, t: number) {
  const chase = view.chase!
  const vr = B.kind === 'dash' || B.kind === 'banner'
  const w = Math.min(B.w * 0.91, 730)
  const x = (B.w - w) / 2
  // Leave the same space as the radio for XRift's mouse lock prompt on PC.
  const y = vr ? 12 : B.kind === 'pc' ? 84 : B.top + 35
  const step = B.kind === 'banner' ? 39 : 46
  const mid = B.w / 2
  const right = x + w - 18
  const gap = chase.ax5.s - view.s
  // Round away from zero so even a fraction beyond the EMP radius reads as out of range.
  const metres = Math.ceil(Math.abs(gap))
  const direction = gap > 0 ? '前方' : gap < 0 ? '後方' : '並走'
  const side = chase.ax5.x > view.x + 1 ? '右 ▶' : chase.ax5.x < view.x - 1 ? '◀ 左' : '同じ車線'
  frame(c, x, y, w, step * 4.25, cyan, 10, '#011526e8')
  write(c, '鳴雷  //  追う者', x + 18, y + step * 0.57, step * 0.52, steel, 'left', w * 0.23)
  shine(c, `AX5  ${direction} ${metres} m`, mid, y + step * 0.57, step * 0.87, cyan, 'center', w * 0.47)
  write(c, side, right, y + step * 0.57, step * 0.65, cyan, 'right', w * 0.22)

  // Either car crossing the finish ends the chase.
  const remaining = Math.ceil(view.checkpoint - Math.max(chase.ax5.s, view.s))
  const timer = formatTime(Math.ceil(view.clock * 10) / 10)
  write(c, '残り ' + timer, x + 18, y + step * 1.5, step * 0.63, view.clock < 10 ? red : white, 'left', w * 0.26)
  write(c, `${gap < 0 ? '自車' : 'AX5'} ゴールまで ${remaining} m`, mid, y + step * 1.5, step * 0.57, white, 'center', w * 0.4)
  write(c, Math.round(view.speed * 3.6) + ' km/h', right, y + step * 1.5, step * 0.56, white, 'right', w * 0.24)
  write(c, chase.emp ? 'EMP 作動中' : chase.burning ? 'ニトロ噴射中' : '追跡中', x + 18, y + step * 2.28, step * 0.52, gold, 'left', w * 0.23)
  write(c, '横か前を塞いで味方と包囲', mid, y + step * 2.28, step * 0.52, white, 'center', w * 0.47)
  write(c, '包囲 ' + Math.floor(chase.capture * 100) + '%', right, y + step * 2.28, step * 0.58, gold, 'right', w * 0.22)

  const ready = canPulse(chase, view.s)
  const status = ready ? '発動可' : chase.cooldown ? `再使用まで ${Math.ceil(chase.cooldown)} 秒` : `射程外　あと ${metres - pulseRange} m`
  const color = ready ? green : chase.cooldown ? steel : amber
  nitroMeter(c, x + 14, y + step * 2.8, w * 0.43, step * 1.26, view, t)
  frame(c, mid - 8, y + step * 2.8, w / 2 - 6, step * 1.26, color, 8)
  write(c, `EMP　射程 ${pulseRange} m`, mid + w * 0.23, y + step * 3.1, step * 0.43, white, 'center')
  shine(c, status, mid + w * 0.23, y + step * 3.69, step * 0.67, color, 'center', w * 0.46, 8)
  // A pulse starts its cooldown before the next tick refreshes the action hint.
  if (ready === (view.action === 'jam')) actionHint(c, mid, y + step * 5.1, view, vr ? 'dash' : B.kind, t, 25)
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
  if (view.chase && view.phase === 'race' && !paused) {
    pursuitPanel(c, B, view, t)
  } else if (view.chase && ended(view.phase)) {
    pursuitReport(c, B, view, course, memo, t)
  } else if (cutting) {
    if (layout !== 'banner' || !paused) paintCut(c, B, view, course, t)
  } else if (layout === 'dash') paintDash(c, B, view, course, memo, t)
  // The banner board hangs over the road: while paused it carries the pause alone.
  else if (layout === 'banner') {
    if (!paused) paintBoard(c, B, view, course, memo, t)
  } else paintScreen(c, B, view, course, memo, t)
  if (!paused && !cutting) {
    if (view.phase === 'countdown' || view.phase === 'race') keyLockNote(c, B, view)
    const hit = view.popups.find(p => p.kind === 'guardHit' && p.age < guardFlashTime)
    if (hit) guardFlash(c, B, hit.age)
  }
  if (paused) pauseScreen(c, B, view, course, t, pauseLines[B.kind], modeLook(view))
  else if (view.musicTitle) nowPlaying(c, B, view.musicTitle, !cutting && view.phase === 'race')
}

// ---------------------------------------------------------------------------
// World-space tags (one small canvas per board)
// ---------------------------------------------------------------------------

export const tagW = 256,
  tagH = 128

export function policeColor(car: Car) {
  return car.role === 'patrol' ? blue : red
}

/** Both the floating label and the brackets change color when the escort gives chase. */
export function escortColor(car: Car) {
  if (car.paint !== 'escort') return
  return car.role === 'pursuit' ? red : '#ffe532'
}

export function isTransport(car: Car) {
  return car.kind === 'armored' || car.role === 'jackpot'
}

export function hasCargoTag(car: Car) {
  return car.cash > 0 && (car.role === 'gold' || isTransport(car))
}

/** Leave the upper strip for lock and tether hints. Only armored transports reveal their cash without a scan. */
function cargoTag(c: Pen, car: Car, accent: string) {
  const truck = car.role === 'gold'
  const color = truck ? gold : amber
  frame(c, 8, 46, tagW - 16, 63, accent, 10, ink)
  chamfer(c, 10, 48, tagW - 20, 36, 9)
  c.fillStyle = color
  c.fill()
  write(c, truck ? voices.gold : voices.armored, tagW / 2, 68, 34, ink, 'center', tagW - 36)
  const scanning = truck && car.scan < 1
  if (truck) write(c, '×' + tuning.goldTruckPay, 18, 97, 25, gold)
  const progress = scanning ? car.scan : car.full ? car.cash / car.full : 1
  const left = truck ? 58 : 18
  cells(c, left, 90, 164 - left, 13, progress, 10, scanning ? cyan : color, scanning ? '#3ef4ff44' : '#ffb34044')
  write(c, scanning ? 'SCAN' : car.cash + ' C', tagW - 20, 97, 24, scanning ? cyan : white, 'right', 68)
  // The tip points down to the roof and follows the colour of the lock.
  c.beginPath()
  c.moveTo(tagW / 2 - 26, 109)
  c.lineTo(tagW / 2 + 26, 109)
  c.lineTo(tagW / 2, 126)
  c.closePath()
  c.fillStyle = accent
  c.fill()
}

/**
 * One tag board (256×128): scanning, cash, police names and threat, or a cargo nameplate.
 * The upper strip carries a popup raised at this car, or else the lock note ('LOCK 48m' or the tether button).
 */
export function paintTag(c: Pen, car: Car, popup: Popup | undefined, t: number, note = '', ready = false) {
  unit = 1
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, tagW, tagH)
  const police = car.kind === 'police'
  const scanned = car.scan >= 1 || isTransport(car)
  const practice = car.role === 'tutorial'
  const cargo = hasCargoTag(car)
  const rival = car.role === 'rival'
  const escort = escortColor(car)
  const accent =
    escort ?? (police ? policeColor(car) : car.locked ? (ready ? green : magenta) : practice || car.role === 'gold' ? gold : cargo ? amber : rival ? red : cyan)
  const top = 52
  if (!cargo) frame(c, 10, top, tagW - 20, 66, accent, 8, '#020f1fd8')
  if (cargo) {
    cargoTag(c, car, accent)
  } else if (escort) {
    write(c, '紅蓮 ESCORT', tagW / 2, top + 33, 34, escort, 'center', tagW - 40)
  } else if (car.role === 'patrol') {
    write(c, 'BH 巡回中', tagW / 2, top + 33, 32, accent, 'center', tagW - 40)
  } else if (police) {
    const on = blink(t, 2 + car.threat * 3)
    write(c, pursuerName(car), 20, top + 18, 17, on ? white : red, 'left', tagW - 40)
    write(c, 'THREAT', 20, top + 46, 13, red)
    cells(c, 80, top + 38, tagW - 110, 14, car.threat, 8, on ? red : '#ff3156aa', '#ff315622')
  } else if (!scanned) {
    write(c, 'SCAN', 20, top + 22, 20, cyan)
    cells(c, 84, top + 14, tagW - 114, 16, car.scan, 8, cyan, '#3ef4ff22')
    write(c, kindNames[car.kind][0], 20, top + 48, 14, steel, 'left', tagW - 40)
  } else if (car.cash > 0) {
    const multiplier = car.copperMultiplier ?? 1
    const amount = car.cash * multiplier
    const i = coinFor(amount)
    coin(c, 32, top + 24, 14, i)
    shine(c, '+' + amount + ' C', 54, top + 24, 28, metals[i], 'left', tagW - 80, 8, true)
    write(c, multiplier > 1 ? '公国×' + multiplier : practice ? 'PRACTICE' : rival ? 'RIVAL' : kindNames[car.kind][0], tagW - 22, top + 18, 13, practice ? gold : rival ? red : steel, 'right', 90)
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
