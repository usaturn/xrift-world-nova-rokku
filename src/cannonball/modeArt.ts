// Canvas artwork for the run's star mode (added by mode): the mode panel in the HUD's left column, and the mark that
// slams up in front, above the road, each time a hidden mode's effect fires (《突破》《脱出》《天罰》《神の御言葉》).
// run.ts raises the marks (modeFlash: a popup of kind 'mode' with the reason as its sub); hudArt decides where these
// go and calls them in its virtual units. The canvas transform does not scale shadows or letter spacing, so each
// piece reads the pen's scale and applies it itself.
import { cannonballBonuses, cannonballModeInfo, invincibleInfo, isCannonballMode, type CannonballMode } from '../stars'
import { allowsNitroBoost, type Job } from './jobs'
import type { Popup, RunView } from './types'

type Pen = CanvasRenderingContext2D

/** hudArt's sans, and a Mincho for the seal and the mark (no brush face at run time: weight, rim and slant instead) */
const sans = 'Arial, "Noto Sans JP", "IPAPGothic", "Yu Gothic", "Hiragino Sans", sans-serif'
const serif = '"Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif CJK JP", "Noto Serif JP", "IPAPMincho", serif'
const tau = Math.PI * 2

/** Seconds a mark stays up: shorter than run.ts's tuning.modeFlash (1.5 s), so two marks never overlap */
export const flashLength = 1.4

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3
/** Stable spread: every paint at the same age draws the same picture */
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** '#rrggbb' → 'r, g, b' for rgba() */
const rgbOf = (hex: string) => channels(hex).join(', ')
/** Two hex digits of alpha to append to a '#rrggbb' colour */
const alpha = (a: number) =>
  Math.round(clamp01(a) * 255)
    .toString(16)
    .padStart(2, '0')
/** `a` moved toward `b` by k (both '#rrggbb') */
function mix(a: string, b: string, k: number) {
  const pb = channels(b)
  return '#' + channels(a).map((v, i) => Math.round(v + (pb[i] - v) * k).toString(16).padStart(2, '0')).join('')
}
/** Canvas pixels per unit of the pen as it stands */
function unitOf(c: Pen) {
  const m = c.getTransform()
  return Math.hypot(m.a, m.b) || 1
}
function spaced(c: Pen, em: number, u: number) {
  c.letterSpacing = (em * u).toFixed(1) + 'px'
}

/** What the HUD shows of a run's star mode */
export type ModeLook = {
  name: string
  color: string
  /** Latin caption: BREAKTHROUGH, ESCAPE, JUDGMENT, ORACLE, INVINCIBLE */
  en: string
  /** One kanji for the seal: the first of the mark (突, 脱, 天, 神), 無 for invincibility */
  seal: string
  /** What the mode does, in one line */
  line: string
  /** One of the four hidden modes (invincibility is not hidden) */
  hidden: boolean
}

/** Keep the shop and the HUD consistent about which star bonuses the job permits. */
export function modeEffect(mode: CannonballMode, job: Job | undefined, snatch: boolean) {
  if (!allowsNitroBoost(job)) {
    if (mode === 'escape') return '無給油特急のためニトロ加速不可'
    if (mode === 'breakthrough') return '検問のバリケードを無傷で突破'
    if (mode === 'judgment' && !snatch) return `コンボが ${cannonballBonuses.comboSeconds} 秒続く`
  }
  const info = cannonballModeInfo[mode]
  return snatch && info.snatchLine ? info.snatchLine : info.line
}

/** The run's star mode for the HUD; null in a plain run (and in DEAD SIGNAL's modes, which do not work here) */
export function modeLook(view: RunView): ModeLook | null {
  if (view.mode === 'invincible') {
    const { name, color } = invincibleInfo
    return { name, color, en: 'INVINCIBLE', seal: '無', line: '大破も確保もされない', hidden: false }
  }
  if (!isCannonballMode(view.mode)) return null
  const info = cannonballModeInfo[view.mode]
  const seal = info.flash.replace(/[《》]/g, '').charAt(0)
  const line = modeEffect(view.mode, view.setup?.job, !!view.snatch)
  return { name: info.name, color: info.color, en: view.mode.toUpperCase(), seal, line, hidden: true }
}

/** The newest firing of the run's hidden mode while its mark is up (younger than flashLength), else undefined */
export function modeFiring(view: RunView): Popup | undefined {
  for (let i = view.popups.length - 1; i >= 0; i--) {
    const p = view.popups[i]
    if (p.kind === 'mode') return p.age < flashLength ? p : undefined
  }
  return undefined
}

/** 1 the moment the mode fires, down to 0 after `span` seconds: the panel flashes and swells with the mark in front */
export function modeHit(view: RunView, span = 0.6) {
  const mark = modeFiring(view)
  return mark ? 1 - clamp01(mark.age / span) : 0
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

/** Text with a dark rim and a bloom in its colour; `fill` may be a gradient */
function glowText(
  c: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string | CanvasGradient,
  glowColor: string,
  glow: number,
  u: number,
  max?: number,
  align: CanvasTextAlign = 'left',
) {
  c.font = 'bold ' + size + 'px ' + sans
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#01060ee0'
  c.lineWidth = Math.max(3, size * 0.16)
  if (max) c.strokeText(text, x, y, max)
  else c.strokeText(text, x, y)
  c.save()
  c.shadowColor = glowColor
  c.shadowBlur = glow * u
  c.fillStyle = fill
  if (max) c.fillText(text, x, y, max)
  else c.fillText(text, x, y)
  c.restore()
}

/** The mode's seal: a glowing disc with its kanji, a dashed ring turning around it and a ring bursting out on a hit */
function seal(c: Pen, cx: number, cy: number, r: number, look: ModeLook, t: number, hit: number, u: number) {
  const light = mix(look.color, '#ffffff', 0.6)
  c.save()
  const disc = c.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r)
  disc.addColorStop(0, look.color + alpha(0.7 + 0.3 * hit))
  disc.addColorStop(0.55, mix(look.color, '#000000', 0.6) + 'e8')
  disc.addColorStop(1, '#030812f2')
  c.fillStyle = disc
  c.shadowColor = look.color
  c.shadowBlur = (12 + 6 * Math.sin(t * 2.4) + 22 * hit) * u
  c.beginPath()
  c.arc(cx, cy, r, 0, tau)
  c.fill()
  c.shadowBlur = 0
  c.strokeStyle = light + 'c0'
  c.lineWidth = 1.2
  c.beginPath()
  c.arc(cx, cy, r * 0.84, 0, tau)
  c.stroke()
  // The outer ring turns slowly; four ticks turn the other way.
  c.setLineDash([r * 0.42, r * 0.2])
  c.lineDashOffset = -t * r * 0.9
  c.strokeStyle = look.color
  c.lineWidth = Math.max(1.6, r * 0.07)
  c.beginPath()
  c.arc(cx, cy, r * 1.1, 0, tau)
  c.stroke()
  c.setLineDash([])
  c.strokeStyle = light
  c.lineWidth = Math.max(1.4, r * 0.06)
  for (let i = 0; i < 4; i++) {
    const a = -t * 0.8 + (i * tau) / 4
    c.beginPath()
    c.moveTo(cx + Math.cos(a) * r * 1.2, cy + Math.sin(a) * r * 1.2)
    c.lineTo(cx + Math.cos(a) * r * 1.34, cy + Math.sin(a) * r * 1.34)
    c.stroke()
  }
  // The kanji
  const size = r * 1.2
  c.font = '900 ' + size + 'px ' + serif
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#05020af0'
  c.lineWidth = Math.max(2, r * 0.16)
  c.strokeText(look.seal, cx, cy + r * 0.05)
  const ink = c.createLinearGradient(0, cy - size / 2, 0, cy + size / 2)
  ink.addColorStop(0, '#ffffff')
  ink.addColorStop(0.5, light)
  ink.addColorStop(1, look.color)
  c.shadowColor = look.color
  c.shadowBlur = (10 + 14 * hit) * u
  c.fillStyle = ink
  c.fillText(look.seal, cx, cy + r * 0.05)
  c.shadowBlur = 0
  if (hit > 0) {
    c.strokeStyle = '#ffffff' + alpha(hit)
    c.lineWidth = 1 + 3 * hit
    c.beginPath()
    c.arc(cx, cy, r * (1.1 + 1.4 * (1 - hit)), 0, tau)
    c.stroke()
  }
  c.restore()
}

/**
 * The mode panel with its top-left at (x, y): the seal with the mode's kanji on the left, the name large in the
 * mode's colour, and as rows allow a Latin caption above it and the effect in one line under it, in a frame that
 * glows and breathes in the mode's colour with a sheen passing every few seconds. `size`: the name's size; three rows
 * from about 2.9 × size tall, two from 1.9 ×, else one. `hit` (1 → 0, modeHit): the moment of a firing, flashing the
 * frame white and swelling the panel with the mark in front.
 */
export function drawModePanel(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  look: ModeLook,
  t: number,
  hit: number,
  size: number,
) {
  const u = unitOf(c)
  const breath = 0.5 + 0.5 * Math.sin(t * 2.4)
  const light = mix(look.color, '#ffffff', 0.55)
  const rows = h >= size * 2.9 ? 3 : h >= size * 1.9 ? 2 : 1
  const cut = Math.min(16, h * 0.3)
  c.save()
  if (hit > 0) {
    const k = 1 + 0.08 * hit * hit
    c.translate(x + w / 2, y + h / 2)
    c.scale(k, k)
    c.translate(-(x + w / 2), -(y + h / 2))
  }
  // Body: the mode's colour on the left fading into dark glass, glowing around its edge
  c.save()
  chamfer(c, x, y, w, h, cut)
  const back = c.createLinearGradient(x, 0, x + w, 0)
  back.addColorStop(0, look.color + alpha(0.3 + 0.12 * breath + 0.45 * hit))
  back.addColorStop(0.45, '#071428e0')
  back.addColorStop(1, '#020f1fd0')
  c.fillStyle = back
  c.shadowColor = look.color
  c.shadowBlur = (10 + 14 * breath + 30 * hit) * u
  c.fill()
  c.restore()
  // A sheen every 3.2 s, and a white wash on a hit
  c.save()
  chamfer(c, x, y, w, h, cut)
  c.clip()
  c.globalCompositeOperation = 'lighter'
  const sweep = (t % 3.2) / 1.2
  if (sweep < 1) {
    const sx = x - h + (w + 2 * h) * sweep
    c.translate(sx, y)
    c.transform(1, 0, -0.6, 1, 0, 0)
    const sheen = c.createLinearGradient(-h * 0.35, 0, h * 0.35, 0)
    sheen.addColorStop(0, '#ffffff00')
    sheen.addColorStop(0.5, '#ffffff30')
    sheen.addColorStop(1, '#ffffff00')
    c.fillStyle = sheen
    c.fillRect(-h * 0.35, 0, h * 0.7, h)
  }
  c.restore()
  if (hit > 0) {
    c.save()
    chamfer(c, x, y, w, h, cut)
    c.fillStyle = '#ffffff' + alpha(0.38 * hit * hit)
    c.fill()
    c.restore()
  }
  // Frame: a wide soft edge, a bright line that breathes, corner marks
  chamfer(c, x, y, w, h, cut)
  c.lineJoin = 'miter'
  c.strokeStyle = look.color + alpha(0.28 + 0.2 * breath)
  c.lineWidth = 6
  c.stroke()
  c.save()
  c.shadowColor = look.color
  c.shadowBlur = (6 + 10 * breath) * u
  c.strokeStyle = hit > 0 ? mix(light, '#ffffff', hit) : light
  c.lineWidth = 1.8 + 1.6 * hit
  c.stroke()
  c.restore()
  const mark = Math.min(34, w * 0.12)
  const tick = Math.min(16, h * 0.3)
  c.fillStyle = look.color
  c.fillRect(x + w - mark, y - 2, mark, 3)
  c.fillRect(x, y + h - 1, mark, 3)
  c.fillRect(x - 3, y + cut + 3, 3, tick)
  c.fillRect(x + w, y + h - cut - 3 - tick, 3, tick)
  // Seal, then the rows
  const r = Math.min(h * 0.37, 36)
  const ex = x + 10 + r * 1.3
  seal(c, ex, y + h / 2, r, look, t, hit, u)
  const tx = ex + r * 1.3 + 10
  const tw = x + w - 12 - tx
  const tag = (look.hidden ? 'HIDDEN MODE ◆ ' : 'MODE ◆ ') + look.en
  const tagSize = Math.max(10, size * 0.38)
  const nameFill = (cy: number) => {
    const g = c.createLinearGradient(0, cy - size / 2, 0, cy + size / 2)
    g.addColorStop(0, hit > 0.5 ? '#ffffff' : light)
    g.addColorStop(0.6, look.color)
    g.addColorStop(1, mix(look.color, '#000000', 0.15))
    return g
  }
  const caption = (label: string, lx: number, ly: number, max: number) => {
    c.font = 'bold ' + tagSize + 'px ' + sans
    spaced(c, tagSize * 0.16, u)
    c.textAlign = 'left'
    c.textBaseline = 'middle'
    c.fillStyle = light + 'e0'
    c.fillText(label, lx, ly, max)
    c.letterSpacing = '0px'
  }
  const glow = 12 + 8 * breath + 16 * hit
  if (rows === 3) {
    caption(tag, tx, y + h * 0.2, tw)
    glowText(c, look.name, tx, y + h * 0.49, size, nameFill(y + h * 0.49), look.color, glow, u, tw)
    write(c, look.line, tx, y + h * 0.8, Math.max(11, size * 0.43), '#e6f7ffd8', tw)
  } else {
    const ny = rows === 2 ? y + h * 0.36 : y + h / 2
    c.font = 'bold ' + size + 'px ' + sans
    const nw = Math.min(tw, c.measureText(look.name).width)
    glowText(c, look.name, tx, ny, size, nameFill(ny), look.color, glow, u, tw)
    // The Latin name after it where it fits
    const left = tw - nw - size * 0.5
    if (left > tagSize * 4) caption('◆ ' + look.en, tx + nw + size * 0.5, ny + 1, left)
    if (rows === 2) write(c, look.line, tx, y + h * 0.76, Math.max(11, size * 0.5), '#e6f7ffd8', tw)
  }
  c.restore()
}

function write(c: Pen, text: string, x: number, y: number, size: number, color: string, max: number) {
  c.font = 'bold ' + size + 'px ' + sans
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(text, x, y, max)
}

/**
 * The screen's edge in the mode's colour for a moment as the mark lands, and streaks of light rushing in from the left
 * and right edges. Only the edges: the road and the cars ahead keep clear.
 */
export function drawModeRush(c: Pen, w: number, h: number, view: RunView) {
  const mark = modeFiring(view)
  const look = mark && modeLook(view)
  if (!mark || !look) return
  const a = 1 - clamp01(mark.age / 0.7)
  if (a <= 0) return
  const rgb = rgbOf(look.color)
  const cx = w / 2,
    cy = h / 2
  const glow = c.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.8, cx, cy, Math.hypot(cx, cy))
  glow.addColorStop(0, `rgba(${rgb}, 0)`)
  glow.addColorStop(1, `rgba(${rgb}, ${(0.6 * a).toFixed(3)})`)
  c.fillStyle = glow
  c.fillRect(0, 0, w, h)
  c.save()
  c.globalCompositeOperation = 'lighter'
  const light = mix(look.color, '#ffffff', 0.5)
  for (let i = 0; i < 18; i++) {
    const q = clamp01((mark.age - hash(i) * 0.18) / 0.42)
    if (q <= 0 || q >= 1) continue
    const side = i % 2 ? 1 : -1
    const edge = side < 0 ? 0 : w
    const yy = h * (0.06 + 0.88 * hash(i + 4))
    const reach = w * (0.1 + 0.12 * hash(i + 8))
    const head = edge - side * reach * easeOut(q)
    const tail = edge - side * reach * Math.max(0, easeOut(q) - 0.45)
    const streak = c.createLinearGradient(tail, 0, head, 0)
    streak.addColorStop(0, light + '00')
    streak.addColorStop(1, light + alpha(0.85 * (1 - q)))
    c.fillStyle = streak
    const thick = 1.5 + 3 * hash(i + 11)
    c.fillRect(Math.min(head, tail), yy - thick / 2, Math.abs(head - tail), thick)
  }
  c.restore()
}

/** Half the band's height per unit of the mark's size */
const bandHalf = 0.62
const enSize = (size: number) => Math.max(10, size * 0.17)
const subSize = (size: number) => Math.max(13, size * 0.24)

/**
 * How far a mark of `size` reaches above and below its centre once it has landed, captions on its rules included:
 * the layouts fit it into the room above the road with this
 */
export function markReach(size: number): [above: number, below: number] {
  return [size * bandHalf + enSize(size) * 0.72, size * bandHalf + subSize(size) * 0.72]
}

/**
 * The mark of a firing (`mark`: a popup 'mode' younger than flashLength) centred on (cx, cy) in a see-through band
 * `maxW` wide: it slams down from large to `size` with a flash, a shock ring and a split of colour, sparks and
 * streaks of light burst along the band, a glint sweeps it once, then it lifts and fades by flashLength. The mode's
 * Latin name sits on the band's upper rule, the reason (mark.sub) small on the lower one: markReach.
 * A long mark shrinks to fit maxW.
 */
export function drawModeFlash(c: Pen, look: ModeLook, mark: Popup, cx: number, cy: number, maxW: number, size: number) {
  const age = mark.age
  if (age < 0 || age >= flashLength) return
  const u = unitOf(c)
  const light = mix(look.color, '#ffffff', 0.6)
  const land = 0.14
  const k = clamp01(age / land)
  const impact = age < land ? 0 : 1 - clamp01((age - land) / 0.5)
  const bounce = age < land ? 0 : Math.sin(clamp01((age - land) / 0.18) * Math.PI)
  const zoom = age < land ? 1.7 - 0.7 * k * k : 1 - 0.045 * bounce
  const out = clamp01((age - (flashLength - 0.34)) / 0.34)
  const open = easeOut(age / 0.24)
  c.save()
  c.font = '900 ' + size + 'px ' + serif
  const raw = c.measureText(mark.text).width
  const fit = maxW * 0.84
  const fs = raw > fit ? (size * fit) / raw : size
  const tw = Math.min(raw, fit)
  const half = (maxW / 2) * (0.2 + 0.8 * open)
  const bh = fs * bandHalf * (1 - 0.5 * out)
  c.translate(cx, cy - out * fs * 0.25)
  c.globalAlpha *= 1 - out
  const base = c.globalAlpha

  // The band: dark and see-through, fading out at both ends, slanted, with the mode's colour in its core
  c.save()
  c.transform(1, 0, -0.18, 1, 0, 0)
  const band = c.createLinearGradient(-half, 0, half, 0)
  band.addColorStop(0, '#04060e00')
  band.addColorStop(0.18, '#04060e70')
  band.addColorStop(0.82, '#04060e70')
  band.addColorStop(1, '#04060e00')
  c.fillStyle = band
  c.fillRect(-half, -bh, half * 2, bh * 2)
  const core = c.createLinearGradient(-half, 0, half, 0)
  core.addColorStop(0, look.color + '00')
  core.addColorStop(0.5, look.color + alpha(0.2 + 0.35 * impact))
  core.addColorStop(1, look.color + '00')
  c.fillStyle = core
  c.fillRect(-half, -bh * 0.55, half * 2, bh * 1.1)
  // Rules along the top and bottom, drawn out from the middle
  for (const [ry, from] of [
    [-bh, 0],
    [bh, 0.04],
  ] as const) {
    const reach = half * easeOut((age - from) / 0.3)
    if (reach <= 0) continue
    const rule = c.createLinearGradient(-reach, 0, reach, 0)
    rule.addColorStop(0, look.color + '00')
    rule.addColorStop(0.5, light)
    rule.addColorStop(1, look.color + '00')
    c.save()
    c.shadowColor = look.color
    c.shadowBlur = 8 * u
    c.fillStyle = rule
    c.fillRect(-reach, ry - 1.5, reach * 2, 3)
    c.restore()
  }
  c.restore()

  c.save()
  c.globalCompositeOperation = 'lighter'
  // Impact: a flare behind the mark, a line of light across the band and a ring thrown outward
  if (impact > 0) {
    // Both kept flat, inside the band's height: nothing reaches up to the clock or down to the road
    c.save()
    const r = tw * 0.5 + fs * (0.6 + 1.2 * (1 - impact))
    c.scale(1, (bh * 1.1) / r)
    const flare = c.createRadialGradient(0, 0, 0, 0, 0, r)
    flare.addColorStop(0, '#ffffff' + alpha(0.5 * impact))
    flare.addColorStop(0.4, look.color + alpha(0.35 * impact))
    flare.addColorStop(1, look.color + '00')
    c.fillStyle = flare
    c.fillRect(-r, -r, r * 2, r * 2)
    c.restore()
    c.strokeStyle = light + alpha(0.85 * impact)
    c.lineWidth = 1.5 + 4 * impact
    c.beginPath()
    c.ellipse(0, 0, tw * 0.45 + fs * 2.2 * (1 - impact), bh * (0.7 + 0.45 * (1 - impact)), 0, 0, tau)
    c.stroke()
    const reach = (maxW / 2) * (0.5 + 0.5 * easeOut((age - land) / 0.25))
    const line = c.createLinearGradient(-reach, 0, reach, 0)
    line.addColorStop(0, light + '00')
    line.addColorStop(0.3, light + alpha(0.7 * impact))
    line.addColorStop(0.5, '#ffffff' + alpha(impact))
    line.addColorStop(0.7, light + alpha(0.7 * impact))
    line.addColorStop(1, light + '00')
    c.fillStyle = line
    const lh = 2 + 5 * impact
    c.fillRect(-reach, -lh / 2, reach * 2, lh)
  }
  // Streaks of light shooting out along the band
  for (let i = 0; i < 10; i++) {
    const start = land * 0.6 + hash(i) * 0.3
    const q = (age - start) / (0.4 + 0.3 * hash(i + 3))
    if (q <= 0 || q >= 1) continue
    const dir = i % 2 ? 1 : -1
    const yy = (hash(i + 5) - 0.5) * bh * 1.6
    const len = maxW * (0.08 + 0.12 * hash(i + 9))
    const head = dir * (tw * 0.3 + (half - tw * 0.3) * easeOut(q))
    const tail = head - dir * len
    const streak = c.createLinearGradient(tail, 0, head, 0)
    streak.addColorStop(0, look.color + '00')
    streak.addColorStop(1, light + alpha(0.9 * (1 - q)))
    c.fillStyle = streak
    const thick = 1.2 + 2.2 * hash(i + 2)
    c.fillRect(Math.min(head, tail), yy - thick / 2, len, thick)
  }
  // Sparks bursting out sideways and falling
  const tints = [look.color, light, '#ffffff']
  for (let i = 0; i < 30; i++) {
    const q = (age - land - hash(i) * 0.2) / (0.5 + 0.45 * hash(i + 1))
    if (q <= 0 || q >= 1) continue
    const side = i % 2 ? 1 : -1
    const a = (hash(i + 2) - 0.5) * 1.6
    const speed = fs * (1.4 + 3.6 * hash(i + 4))
    const e = easeOut(q)
    const px = side * (tw * 0.15 + Math.cos(a) * speed * e) + (hash(i + 6) - 0.5) * tw * 0.6
    const py = Math.sin(a) * speed * 0.3 * e + q * q * fs * 0.6
    c.globalAlpha = base * (1 - q)
    c.fillStyle = tints[i % 3]
    c.beginPath()
    c.arc(px, py, (1.2 + 2.4 * hash(i + 3)) * (1 - q * 0.6), 0, tau)
    c.fill()
  }
  c.globalAlpha = base
  c.restore()

  // The captions on the rules (drawn after the mark): the Latin name above, the reason below, each on a dark slip
  const slip = (text: string, y: number, s: number, color: string, em: number) => {
    c.font = 'bold ' + s + 'px ' + sans
    spaced(c, s * em, u)
    const width = c.measureText(text).width + s * 1.4
    c.letterSpacing = '0px'
    const show = easeOut((age - 0.1) / 0.2)
    if (show <= 0) return
    c.save()
    c.globalAlpha = base * show
    c.fillStyle = '#04060ed0'
    c.beginPath()
    c.moveTo(-width / 2 + s * 0.4, y - s * 0.72)
    c.lineTo(width / 2 + s * 0.4, y - s * 0.72)
    c.lineTo(width / 2 - s * 0.4, y + s * 0.72)
    c.lineTo(-width / 2 - s * 0.4, y + s * 0.72)
    c.closePath()
    c.fill()
    c.strokeStyle = look.color + 'c0'
    c.lineWidth = 1.2
    c.stroke()
    c.font = 'bold ' + s + 'px ' + sans
    spaced(c, s * em, u)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(text, 0, y + 1, maxW * 0.8)
    c.letterSpacing = '0px'
    c.restore()
  }

  // The mark: slanted heavy Mincho, an outer rim in the mode's colour with a strong glow, a dark inner rim, a fill
  // from white into the mode's colour
  c.save()
  c.scale(zoom, zoom)
  c.transform(1, 0, -0.14, 1, 0, 0)
  c.font = '900 ' + fs + 'px ' + serif
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  // Ghosts of the slam while it comes down
  if (age < land) {
    for (let j = 1; j <= 2; j++) {
      c.save()
      c.globalAlpha = base * 0.22 * (1 - k) * (3 - j)
      c.scale(1 + 0.22 * j, 1 + 0.22 * j)
      c.fillStyle = light
      c.fillText(mark.text, 0, 0)
      c.restore()
    }
  }
  c.globalAlpha = base * clamp01(age / 0.05)
  // A split of colour as it lands (the AR's own glitch colours)
  if (impact > 0.3) {
    const split = fs * 0.07 * impact
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = base * impact * 0.7
    c.fillStyle = '#3ef4ff'
    c.fillText(mark.text, -split, 0)
    c.fillStyle = '#ff3ff0'
    c.fillText(mark.text, split, 0)
    c.restore()
  }
  c.shadowColor = look.color
  c.shadowBlur = (22 + 18 * impact) * u * zoom
  c.strokeStyle = look.color
  c.lineWidth = fs * 0.16
  c.strokeText(mark.text, 0, 0)
  c.shadowBlur = 0
  c.strokeStyle = '#0a0512'
  c.lineWidth = fs * 0.075
  c.strokeText(mark.text, 0, 0)
  const ink = c.createLinearGradient(0, -fs / 2, 0, fs / 2)
  ink.addColorStop(0, '#ffffff')
  ink.addColorStop(0.35, light)
  ink.addColorStop(0.75, look.color)
  ink.addColorStop(1, mix(look.color, '#000000', 0.25))
  c.fillStyle = ink
  c.fillText(mark.text, 0, 0)
  if (impact > 0) {
    c.fillStyle = '#ffffff' + alpha(0.75 * impact * impact)
    c.fillText(mark.text, 0, 0)
  }
  // One glint across the mark
  const g = easeOut((age - 0.2) / 0.5)
  if (g > 0 && g < 1) {
    const gx = (g - 0.5) * tw * 1.2
    const glint = c.createLinearGradient(gx - fs * 0.6, 0, gx + fs * 0.6, 0)
    glint.addColorStop(0, '#ffffff00')
    glint.addColorStop(0.5, '#ffffff90')
    glint.addColorStop(1, '#ffffff00')
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = glint
    c.fillText(mark.text, 0, 0)
  }
  c.restore()
  // Over the mark's edges, so they stay readable
  slip('◆ ' + look.en + ' ◆', -bh, enSize(fs), light, 0.3)
  if (mark.sub) slip(mark.sub, bh, subSize(fs), '#ffffff', 0.04)
  c.restore()
}
