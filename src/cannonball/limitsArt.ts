// Canvas art for the street gang LIMITS (added by limits): the team colors, the gold-eye emblem, the stencil
// lettering, the plates and flags on their cars, the AR tag over each member and the AR warning sign (a card in
// the PC right column, a wide strip on phones) with the pressure gauge.
// Original designs for this game; only the gang's name and its head's gold eye come from the setting.
import { blink, cells, clamp01, coin, coinFor, ease, metals, popupColors, setFont, shine, white, write, type Pen } from './hudArt'
import { tagH, tagW } from './hudArt'
import type { Car, GangView, Popup } from './types'

/** Team colors: toxic yellow-green on black, gold for the head */
export const acid = '#b6ff1f',
  acidDim = '#b6ff1f55',
  pitch = '#07080a',
  gild = '#ffc83a'

/** Flat black (or `base`) with diagonal acid hazard stripes between x0 and x1 */
function hazard(c: Pen, x0: number, y0: number, x1: number, y1: number, color = acid, step = 18, base = pitch) {
  c.save()
  c.beginPath()
  c.rect(x0, y0, x1 - x0, y1 - y0)
  c.clip()
  c.fillStyle = base
  c.fillRect(x0, y0, x1 - x0, y1 - y0)
  c.fillStyle = color
  const h = y1 - y0
  for (let x = x0 - h; x < x1 + h; x += step * 2) {
    c.beginPath()
    c.moveTo(x, y1)
    c.lineTo(x + step, y1)
    c.lineTo(x + step + h, y0)
    c.lineTo(x + h, y0)
    c.closePath()
    c.fill()
  }
  c.restore()
}

/**
 * The emblem: a horned black shield around one gold eye with a slit pupil, a scar through the other side.
 * (x, y) is the center, r the radius.
 */
export function emblem(c: Pen, x: number, y: number, r: number, eye = gild, rim = acid) {
  c.save()
  c.translate(x, y)
  // Horns
  c.fillStyle = rim
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(side * r * 0.45, -r * 0.55)
    c.quadraticCurveTo(side * r * 1.05, -r * 0.9, side * r * 0.95, -r * 1.35)
    c.quadraticCurveTo(side * r * 0.75, -r * 0.85, side * r * 0.2, -r * 0.75)
    c.closePath()
    c.fill()
  }
  // Shield
  c.beginPath()
  c.moveTo(-r * 0.8, -r * 0.7)
  c.lineTo(r * 0.8, -r * 0.7)
  c.lineTo(r * 0.8, r * 0.15)
  c.quadraticCurveTo(r * 0.7, r * 0.75, 0, r)
  c.quadraticCurveTo(-r * 0.7, r * 0.75, -r * 0.8, r * 0.15)
  c.closePath()
  c.fillStyle = pitch
  c.fill()
  c.lineWidth = Math.max(2, r * 0.12)
  c.strokeStyle = rim
  c.stroke()
  // The gold left eye (the wearer's left: the viewer's right)
  const ex = r * 0.3,
    ey = -r * 0.12
  c.beginPath()
  c.moveTo(ex - r * 0.36, ey)
  c.quadraticCurveTo(ex, ey - r * 0.32, ex + r * 0.36, ey)
  c.quadraticCurveTo(ex, ey + r * 0.32, ex - r * 0.36, ey)
  c.closePath()
  c.save()
  c.shadowColor = eye
  c.shadowBlur = r * 0.5
  c.fillStyle = eye
  c.fill()
  c.restore()
  c.fillStyle = pitch
  c.beginPath()
  c.ellipse(ex, ey, r * 0.06, r * 0.17, 0, 0, Math.PI * 2)
  c.fill()
  // The other side: a scar
  c.strokeStyle = rim
  c.lineWidth = Math.max(1.5, r * 0.09)
  c.beginPath()
  c.moveTo(-r * 0.55, -r * 0.4)
  c.lineTo(-r * 0.08, r * 0.2)
  c.moveTo(-r * 0.5, r * 0.08)
  c.lineTo(-r * 0.18, -r * 0.14)
  c.stroke()
  c.restore()
}

/** "LIMITS" in a heavy face with stencil bridges cut through it */
export function stencil(c: Pen, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', max?: number) {
  c.save()
  c.font = '900 ' + size + 'px Impact, "Arial Black", Arial, sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  if (max) c.fillText(text, x, y, max)
  else c.fillText(text, x, y)
  // Bridges: thin vertical cuts at fixed spacing, as if sprayed through a stencil.
  const width = Math.min(max ?? Infinity, c.measureText(text).width)
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x
  c.globalCompositeOperation = 'destination-out'
  c.fillStyle = '#000'
  const letters = text.length
  for (let i = 0; i < letters; i++) {
    const cx = left + ((i + 0.5) / letters) * width
    c.fillRect(cx - size * 0.03, y - size * 0.06, size * 0.06, size * 0.12)
  }
  c.restore()
}

/** The plate bolted to a car's tail and flanks (512×128) */
export function paintPlate(c: Pen, head: boolean) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.clearRect(0, 0, w, h)
  hazard(c, 0, 0, w, h, head ? gild : acid, 20)
  c.fillStyle = pitch
  c.fillRect(h * 0.12, h * 0.12, w - h * 0.24, h * 0.76)
  emblem(c, h * 0.62, h * 0.55, h * 0.34, gild, head ? gild : acid)
  stencil(c, 'LIMITS', w * 0.58, h * 0.52, h * 0.66, head ? gild : acid, 'center', w - h * 1.6)
}

/** The flag on the pole at the tail (256×160) */
export function paintFlag(c: Pen, head: boolean) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.clearRect(0, 0, w, h)
  c.fillStyle = pitch
  c.fillRect(0, 0, w, h)
  hazard(c, 0, h * 0.82, w, h, head ? gild : acid, 12)
  hazard(c, 0, 0, w, h * 0.12, head ? gild : acid, 12)
  emblem(c, w * 0.5, h * 0.48, h * 0.27, gild, head ? gild : acid)
}

/**
 * AR tag over a LIMITS member (same 256×128 board as paintTag): stencil name, emblem, the copper on board and
 * how hard the pack leans on the player. The upper strip shows a popup at this car or the lock note.
 */
export function paintGangTag(c: Pen, car: Car, popup: Popup | undefined, t: number, note: string, ready: boolean, pressure: number) {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, tagW, tagH)
  const head = car.gang === 'head'
  const color = head ? gild : acid
  const locked = car.locked
  const top = 52
  hazard(c, 10, top, tagW - 10, top + 66, color, 10)
  c.fillStyle = '#050607f0'
  c.fillRect(16, top + 5, tagW - 32, 56)
  c.strokeStyle = locked ? (ready ? '#5cff8a' : '#ff3ff0') : color
  c.lineWidth = locked ? 3 : 1.5
  c.strokeRect(16, top + 5, tagW - 32, 56)
  emblem(c, 42, top + 34, 21, gild, color)
  stencil(c, head ? 'LIMITS HEAD' : 'LIMITS', 70, top + 20, head ? 20 : 24, color, 'left', tagW - 150)
  if (car.cash > 0) {
    const i = coinFor(car.cash)
    coin(c, tagW - 76, top + 20, 9, i)
    write(c, car.cash + ' C', tagW - 24, top + 20, 19, metals[i], 'right')
  } else write(c, 'EMPTY', tagW - 24, top + 20, 16, '#8cb3cc', 'right')
  // Pressure on the player, shared by the whole pack.
  const on = pressure > 0.6 && blink(t, 3 + pressure * 5)
  write(c, '煽り', 70, top + 46, 12, on ? white : color)
  cells(c, 100, top + 40, tagW - 124, 12, pressure, 8, on ? '#ff3156' : color, acidDim)
  if (popup) {
    const a = popup.age
    c.globalAlpha = 1 - clamp01((a - 1.1) / 0.5)
    shine(c, popup.text, tagW / 2, 26 - ease(a / 0.4) * 8, 30 * (1 + 0.4 * (1 - ease(a / 0.18))), popupColors[popup.kind], 'center', tagW - 10, 10, true)
    if (popup.sub) write(c, popup.sub, tagW / 2, 46, 11, color, 'center', tagW - 20)
    c.globalAlpha = 1
  } else if (note) shine(c, note, tagW / 2, 28, ready ? 34 : 24, ready ? '#5cff8a' : '#ff3ff0', 'center', tagW - 30, 10, !ready)
  else if (car.role === 'limits') {
    // Unprompted: the gang's jeer bubble.
    const jeers = ['どけよ!', 'おっせえ!', 'ヒャッハー', 'お宝カーだ']
    const k = Math.floor(t / 2.2 + car.id) % jeers.length
    if (Math.floor(t / 2.2 + car.id * 0.5) % 3 === 0) shine(c, jeers[k], tagW / 2, 28, 22, color, 'center', tagW - 30, 8, true)
  }
}

const hot = '#ff3156'
/** Translucent fill behind the sign: the road shows through (alpha under 0.5), text carries its own rim */
const veil = '#05060770',
  veilBase = '#07080a80'

export type SignText = [headline: string, detail: string, accent: string]

/**
 * Sign lines for the pack's state: [headline, small line, accent], or null when the sign is down.
 * The small line splits at "  /  " when the sign is too narrow for one line.
 */
export function signText(gang: GangView, canBoost: boolean): SignText | null {
  const a = gang.age
  switch (gang.phase) {
    case 'approach':
      if (gang.jobDefeats != null) return [`全${gang.count}台を倒せ`, 'アクセルを離せ  /  後ろにもテザーが届く', gild]
      return ['LIMITS 接近', gang.head ? 'STREET GANG  /  HEAD WITH THE GOLD EYE' : 'STREET GANG  /  TAILGATE WARNING', acid]
    case 'harass':
      if (gang.jobDefeats != null) return ['LIMITS 襲来', 'テザーで奪い切れ  /  振り切ると未達成', gild]
      return ['LIMITS 襲来', (canBoost ? 'NITRO で振り切れ  /  ' : '') + 'ぶつけさせろ  /  奪い返せ', acid]
    case 'shaken':
      if (gang.jobDefeats != null) return a < 3.5 ? ['限界突破 未達成', `振り切りは撃破に含まれない  /  +${gang.amount} C`, hot] : null
      return a < 3.5 ? ['SHAKE OFF', `LIMITS を振り切った  +${gang.amount} C`, '#5cff8a'] : null
    case 'crushed':
      return a < 3.5 ? ['LIMITS 返り討ち!', `+${gang.amount} C`, gild] : null
    case 'toll':
      return a < 3.5 ? ['煽り負け', gang.amount > 0 ? `通行料 -${gang.amount} C` : 'NITRO を奪われた', hot] : null
    case 'bored':
      return a < 3 ? ['LIMITS 離脱', '群れが去っていく', acid] : null
  }
}

/** One line if it fits `max`, else two, split at the "  /  " that keeps the longer line shortest */
function wrap(c: Pen, text: string, size: number, max: number): string[] {
  setFont(c, size)
  if (c.measureText(text).width <= max) return [text]
  const parts = text.split('  /  ')
  let best = [text],
    widest = Infinity
  for (let i = 1; i < parts.length; i++) {
    const two = [parts.slice(0, i).join('  /  '), parts.slice(i).join('  /  ')]
    const w = Math.max(...two.map((line) => c.measureText(line).width))
    if (w < widest) {
      widest = w
      best = two
    }
  }
  return best
}

/** Members still on the player as little horned pips, right-aligned at `right`; `y` is the middle, `s` the scale */
function pips(c: Pen, gang: GangView, right: number, y: number, s: number, accent: string) {
  for (let i = 0; i < gang.count; i++) {
    const x = right - 12 * s - i * 34 * s
    c.fillStyle = i < gang.left ? accent : '#ffffff30'
    c.beginPath()
    c.moveTo(x - 12 * s, y + 22 * s)
    c.lineTo(x - 12 * s, y - 10 * s)
    c.lineTo(x - 6 * s, y - 22 * s)
    c.lineTo(x, y - 12 * s)
    c.lineTo(x + 6 * s, y - 22 * s)
    c.lineTo(x + 12 * s, y - 10 * s)
    c.lineTo(x + 12 * s, y + 22 * s)
    c.closePath()
    c.fill()
  }
}

/** The pressure gauge: label and percent on one line at `y`, the cells under it */
function gauge(c: Pen, gang: GangView, t: number, x: number, y: number, w: number, size: number, color: string) {
  const p = gang.pressure
  const on = p > 0.65 && blink(t, 3 + p * 6)
  shine(c, '煽り', x, y, size, on ? hot : color, 'left', undefined, 0)
  write(c, 'PRESSURE', x + size * 2.4, y + size * 0.08, size * 0.55, on ? hot : acid + 'bb')
  shine(c, Math.round(p * 100) + '%', x + w, y, size * 1.3, on ? white : color, 'right', undefined, 8)
  cells(c, x, y + size * 0.85, w, size * 1.1, p, 12, on ? hot : color, '#b6ff1f26')
}

/** The stencil name with a dark rim under it, so it reads over a bright road */
function name(c: Pen, text: string, x: number, y: number, size: number, color: string, max: number) {
  c.save()
  c.font = '900 ' + size + 'px Impact, "Arial Black", Arial, sans-serif'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#01060ed8'
  c.lineWidth = size * 0.14
  c.strokeText(text, x, y, max)
  c.restore()
  stencil(c, text, x, y, size, color, 'left', max)
}

/**
 * LIMITS sign for the PC right column (512×360), under the wallet and the multiplier: the emblem and the stencil
 * name with the pack's pips, the headline, the small lines (two when long) and, while harassed, the pressure gauge.
 * It unrolls downward from its top edge and only uses the height it needs; the rest stays transparent.
 */
export function paintSign(c: Pen, gang: GangView, t: number, [big, small, accent]: SignText) {
  const w = c.canvas.width
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, c.canvas.height)
  const color = gang.head ? gild : acid
  const harass = gang.phase === 'harass'
  const warn = gang.phase === 'approach' || harass
  const a = gang.age
  const lines = wrap(c, small, 23, w - 40)
  const gaugeY = 186 + lines.length * 30
  const h = harass ? gaugeY + 78 : gaugeY + 2
  const open = harass ? 1 : ease(a / 0.3)
  c.save()
  c.globalAlpha = a < 0.35 && Math.floor(a * 40) % 2 === 0 ? 0.4 : 1
  c.beginPath()
  c.rect(0, 0, w, h * open)
  c.clip()
  c.fillStyle = veil
  c.fillRect(0, 14, w, h - 28)
  c.fillStyle = color + '66'
  c.fillRect(0, 14, 3, h - 28)
  c.fillRect(w - 3, 14, 3, h - 28)
  hazard(c, 0, 0, w, 14, warn && blink(t, 3) ? accent : acidDim, 12, veilBase)
  hazard(c, 0, h - 14, w, h, warn && !blink(t, 3) ? accent : acidDim, 12, veilBase)
  emblem(c, 54, 66, 34, gild, color)
  name(c, 'LIMITS', 100, 64, 52, color, 210)
  if (warn) pips(c, gang, w - 20, 62, 0.85, color)
  c.fillStyle = color + '55'
  c.fillRect(20, 106, w - 40, 2)
  // The headline flashes for its first 2.5 s, then holds.
  const flash = warn && a < 2.5 && !blink(t, 4)
  shine(c, big, w / 2, 144, 44, flash ? white : accent, 'center', w - 36, 14, true)
  lines.forEach((line, i) => shine(c, line, w / 2, 190 + i * 30, 23, white, 'center', w - 36, 0))
  if (harass) gauge(c, gang, t, 22, gaugeY + 12, w - 44, 22, color)
  c.restore()
}

/**
 * The same sign as one wide strip (1024×200) for phones: over the wheel when held upright, right of the speedometer
 * when held sideways. Emblem on the left, headline and small line in the middle, pips on the right, and the
 * pressure gauge along the bottom while harassed. It opens from the middle, within its own width.
 */
export function paintBanner(c: Pen, gang: GangView, t: number, [big, small, accent]: SignText) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, h)
  const color = gang.head ? gild : acid
  const harass = gang.phase === 'harass'
  const warn = gang.phase === 'approach' || harass
  const a = gang.age
  const open = harass ? 1 : ease(a / 0.25)
  c.save()
  c.globalAlpha = a < 0.35 && Math.floor(a * 40) % 2 === 0 ? 0.4 : 1
  c.beginPath()
  c.rect(w / 2 - (w / 2) * open, 0, w * open, h)
  c.clip()
  c.fillStyle = veil
  c.fillRect(0, 18, w, h - 36)
  hazard(c, 0, 4, w, 18, warn && blink(t, 3) ? accent : acidDim, 16, veilBase)
  hazard(c, 0, h - 18, w, h - 4, warn && !blink(t, 3) ? accent : acidDim, 16, veilBase)
  emblem(c, 82, h / 2 + 6, 50, gild, color)
  const mid = harass ? 470 : 500
  const flash = warn && a < 2.5 && !blink(t, 4)
  shine(c, big, mid, harass ? 54 : 70, 56, flash ? white : accent, 'center', 620, 16, true)
  shine(c, small.split('  /  ').join(' / '), mid, harass ? 100 : 126, 28, white, 'center', harass ? 640 : 600, 0)
  if (warn) pips(c, gang, w - 26, harass ? 66 : h / 2, 1, color)
  if (harass) gauge(c, gang, t, 160, 128, w - 160 - 26, 24, color)
  c.restore()
}
