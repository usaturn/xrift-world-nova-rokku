// Canvas art for the biker union 新星狂走會 (added by shinsei): the union colors, its emblem (a four-point nova in a
// diamond crest), the tall banners (のぼり) on the riders' cars, the AR tag over each rider and the AR sign (a card
// in the PC right column, a wide strip on phones) with the plate of the union's head, 鬼道“鬼の”真也.
// Original designs and lines for this game; only the names come from the setting. No real flags or crests.
import { blink, cells, clamp01, coin, coinFor, ease, metals, popupColors, setFont, shine, white, write, type Pen } from './hudArt'
import { tagH, tagW } from './hudArt'
import { boss } from './radio'
import type { Car, CrewView, Popup } from './types'

/** Union colors: violet on night black with white embroidery; crimson for the head and for ハンス, pink for キャサリン */
export const violet = '#b45cff',
  violetDim = '#b45cff4d',
  night = '#0b0614',
  pearl = '#f6efff',
  crimson = '#ff2e55',
  rose = '#ff6ad5'
const hot = '#ff3156',
  okay = '#5cff8a',
  gold = '#ffc83a'
/** Translucent fill behind the sign: the road shows through (alpha under 0.5), text carries its own rim */
const veil = '#0a061270',
  veilBase = '#0b061480'
/** Heavy brush-like serif for the embroidered names, falling back to whatever the platform has */
const mincho = '"Noto Serif JP", "Yu Mincho", "YuMincho", "Hiragino Mincho ProN", "IPAPMincho", "Noto Sans JP", serif'

/** The accent of a rider */
export function riderColor(car: Pick<Car, 'crew'>) {
  return car.crew === 'hans' ? crimson : car.crew === 'queen' ? rose : violet
}

/**
 * The union's emblem: a diamond crest (菱) with a sharp four-point nova in it and two short claw cuts across the
 * lower right. (x, y) is the center, r the half height.
 */
export function crest(c: Pen, x: number, y: number, r: number, rim = violet, star = pearl) {
  c.save()
  c.translate(x, y)
  // Diamond: outer rim, dark field, inner rim
  const diamond = (k: number) => {
    c.beginPath()
    c.moveTo(0, -r * k)
    c.lineTo(r * 0.86 * k, 0)
    c.lineTo(0, r * k)
    c.lineTo(-r * 0.86 * k, 0)
    c.closePath()
  }
  diamond(1)
  c.fillStyle = rim
  c.fill()
  diamond(0.84)
  c.fillStyle = night
  c.fill()
  diamond(0.74)
  c.lineWidth = Math.max(1, r * 0.04)
  c.strokeStyle = rim
  c.stroke()
  // Four-point nova: long top and bottom points, short sides
  c.save()
  c.shadowColor = rim
  c.shadowBlur = r * 0.35
  c.beginPath()
  const p = [
    [0, -0.62],
    [0.1, -0.1],
    [0.44, 0],
    [0.1, 0.1],
    [0, 0.62],
    [-0.1, 0.1],
    [-0.44, 0],
    [-0.1, -0.1],
  ]
  p.forEach(([px, py], i) => (i ? c.lineTo(px * r, py * r) : c.moveTo(px * r, py * r)))
  c.closePath()
  c.fillStyle = star
  c.fill()
  c.restore()
  // Claw cuts
  c.strokeStyle = crimson
  c.lineWidth = Math.max(1.2, r * 0.07)
  c.lineCap = 'round'
  c.beginPath()
  for (const k of [0, 1]) {
    c.moveTo(r * (0.14 + k * 0.13), r * (0.5 - k * 0.04))
    c.lineTo(r * (0.42 + k * 0.13), r * (0.18 - k * 0.04))
  }
  c.stroke()
  c.restore()
}

/** Text in the heavy serif with a dark rim and a glow in its color */
function embroider(c: Pen, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', max?: number, glow = 10) {
  c.save()
  c.font = '900 ' + size + 'px ' + mincho
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#05010ae0'
  c.lineWidth = Math.max(3, size * 0.16)
  if (max) c.strokeText(text, x, y, max)
  else c.strokeText(text, x, y)
  c.shadowColor = color
  c.shadowBlur = glow
  c.fillStyle = color
  if (max) c.fillText(text, x, y, max)
  else c.fillText(text, x, y)
  c.restore()
}

/** A run of stitches along a rectangle, like the trim of a 特攻服 */
function stitch(c: Pen, x: number, y: number, w: number, h: number, color: string, dash = 8) {
  c.save()
  c.setLineDash([dash, dash * 0.7])
  c.strokeStyle = color
  c.lineWidth = 2
  c.strokeRect(x, y, w, h)
  c.restore()
}

/**
 * A tall banner (のぼり, 128×448) on a pole at a rider's tail: the crest at the top, the words one character a line,
 * a fringe at the bottom
 */
export function paintNobori(c: Pen, text: string, accent: string) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.clearRect(0, 0, w, h)
  const field = c.createLinearGradient(0, 0, 0, h)
  field.addColorStop(0, '#1a0a2c')
  field.addColorStop(1, night)
  c.fillStyle = field
  c.fillRect(0, 0, w, h - 26)
  c.fillStyle = accent
  c.fillRect(0, 0, 10, h - 26)
  c.fillRect(w - 10, 0, 10, h - 26)
  stitch(c, 16, 6, w - 32, h - 40, pearl + 'aa', 7)
  crest(c, w / 2, 54, 36, accent)
  const chars = Array.from(text)
  const room = h - 130 - 30
  const size = Math.min(78, room / chars.length)
  chars.forEach((ch, i) => embroider(c, ch, w / 2, 112 + size * (i + 0.5), size * 0.92, pearl, 'center', w - 30, 6))
  // Fringe
  for (let x = 4; x < w; x += 10) {
    c.fillStyle = i2(x) ? accent : pearl
    c.fillRect(x, h - 26, 5, 22)
  }
}
const i2 = (x: number) => Math.floor(x / 10) % 2 === 0

/** Words on the two banners of a rider: the union's name and a war cry; ハンス and キャサリン fly their own */
export function noboriText(crew: Car['crew'], second: boolean) {
  if (crew === 'hans') return second ? '新星狂走會' : '狂戦士'
  if (crew === 'queen') return second ? '新星狂走會' : '速度女王'
  return second ? '喧嘩上等' : '新星狂走會'
}

/** Names on the tags */
function riderName(car: Car) {
  if (car.crew === 'hans') return '狂戦士 ハンス'
  if (car.crew === 'queen') return '女王 キャサリン'
  if (car.crew === 'raider') return '特攻隊'
  return car.kind === 'bike' ? '夢島エンペラー' : '新星狂走會'
}

/**
 * AR tag over a rider (same 256×128 board as paintTag): crest, embroidered name, the copper on board and how many
 * shoves it still takes. While it winds up a ram the lower line flashes 体当たり with an arrow toward the player.
 * The upper strip shows a popup at this rider, the lock note, or a jeer.
 */
export function paintCrewTag(c: Pen, car: Car, popup: Popup | undefined, t: number, note: string, ready: boolean, playerX: number) {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, tagW, tagH)
  const color = riderColor(car)
  const top = 52
  const charging = (car.charge ?? 0) > 0
  c.fillStyle = charging && blink(t, 8) ? '#3a0612f0' : '#0b0614ec'
  c.fillRect(12, top, tagW - 24, 64)
  c.strokeStyle = car.locked ? (ready ? okay : '#ff3ff0') : charging ? hot : color
  c.lineWidth = car.locked || charging ? 3 : 2
  c.strokeRect(12, top, tagW - 24, 64)
  stitch(c, 17, top + 5, tagW - 34, 54, color + '88', 5)
  crest(c, 40, top + 32, 22, color)
  embroider(c, riderName(car), 68, top + 20, 19, pearl, 'left', tagW - 150, 6)
  if (car.cash > 0) {
    const i = coinFor(car.cash)
    coin(c, tagW - 72, top + 20, 8, i)
    write(c, car.cash + ' C', tagW - 24, top + 20, 17, metals[i], 'right')
  } else write(c, 'EMPTY', tagW - 24, top + 20, 15, '#8cb3cc', 'right')
  if (charging) {
    const left = playerX < car.x
    shine(c, left ? '◀ 体当たり' : '体当たり ▶', tagW / 2 + 22, top + 45, 20, blink(t, 8) ? white : hot, 'center', tagW - 90, 10)
  } else {
    // Shoves left before it goes over
    const hits = Math.max(1, car.hits ?? 1)
    write(c, '転倒まで', 68, top + 45, 12, color)
    for (let i = 0; i < hits; i++) {
      c.fillStyle = color
      c.fillRect(124 + i * 20, top + 39, 14, 12)
    }
    write(c, 'あと ' + hits + ' 押し', tagW - 24, top + 45, 13, pearl + 'cc', 'right')
  }
  if (popup) {
    const a = popup.age
    c.globalAlpha = 1 - clamp01((a - 1.1) / 0.5)
    shine(c, popup.text, tagW / 2, 26 - ease(a / 0.4) * 8, 28 * (1 + 0.4 * (1 - ease(a / 0.18))), popupColors[popup.kind], 'center', tagW - 10, 10, true)
    if (popup.sub) write(c, popup.sub, tagW / 2, 46, 11, color, 'center', tagW - 20)
    c.globalAlpha = 1
  } else if (note) shine(c, note, tagW / 2, 28, ready ? 34 : 24, ready ? okay : '#ff3ff0', 'center', tagW - 30, 10, !ready)
  else if (car.role === 'shinsei') {
    // Unprompted: a jeer now and then.
    const jeers = ['どけコラァ!', '止まれや!', '狂走會ナメんな', 'パラリラ〜', '喧嘩上等!', '轢くぞオラ!']
    const k = Math.floor(t / 2.4 + car.id) % jeers.length
    if (Math.floor(t / 2.4 + car.id * 0.5) % 3 === 0) embroider(c, jeers[k], tagW / 2, 28, 22, color, 'center', tagW - 30, 8)
  }
}

/**
 * Sign lines for the union's state: [headline, small line, accent], or null when the sign is down. The small line
 * splits at "  /  " when the sign is too narrow for one line. Endings stay while the head is still speaking.
 */
export function crewText(crew: CrewView): [string, string, string] | null {
  const a = crew.age
  const hold = a < 3.5 || !!crew.boss
  switch (crew.phase) {
    case 'approach':
      return [`前方 ${crew.distance}m  ローリング`, 'BIKER UNION  /  全車線をふさいでいる', violet]
    case 'rolling':
      return ['ローリング', 'すき間を抜けろ  /  押し返して転ばせろ  /  NITRO で突っ切れ', violet]
    case 'breach':
      if (a < 3.5) return ['突破!', `狂走會の壁を抜けた  +${crew.amount} C`, okay]
      // キャサリン still after the player
      if (crew.queen === 'coming' || crew.queen === 'riding') return ['キャサリン 追走', 'SPEED QUEEN  /  並ばれたら押し返せ', rose]
      return hold ? ['突破!', `狂走會の壁を抜けた  +${crew.amount} C`, okay] : null
    case 'smashed':
      return hold ? ['狂走會 壊滅!', `全員転がした  +${crew.amount} C`, gold] : null
    case 'wrecked':
      return hold ? ['ボコボコにされた', '狂走會が引き上げる', hot] : null
    case 'gone':
      return hold ? ['狂走會 撤収', '群れが去っていく', violet] : null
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

/** The wall riders still ahead as little diamonds (lit), passed or down ones hollow; right-aligned at `right` */
function wallPips(c: Pen, crew: CrewView, right: number, y: number, s: number) {
  for (let i = 0; i < crew.wall; i++) {
    const x = right - 12 * s - i * 30 * s
    c.beginPath()
    c.moveTo(x, y - 14 * s)
    c.lineTo(x + 11 * s, y)
    c.lineTo(x, y + 14 * s)
    c.lineTo(x - 11 * s, y)
    c.closePath()
    if (i < crew.ahead) {
      c.fillStyle = violet
      c.fill()
    } else {
      c.strokeStyle = '#ffffff60'
      c.lineWidth = 2
      c.stroke()
    }
  }
}

/** The fill toward the riders being satisfied: label and percent on one line at `y`, the cells under it */
function harmGauge(c: Pen, crew: CrewView, t: number, x: number, y: number, w: number, size: number) {
  const p = crew.harm
  const on = p > 0.65 && blink(t, 3 + p * 6)
  shine(c, '車体破壊', x, y, size, on ? hot : violet, 'left', undefined, 0)
  write(c, 'DAMAGE', x + size * 4.3, y + size * 0.08, size * 0.55, violet + 'bb')
  shine(c, Math.round(p * 100) + '%', x + w, y, size * 1.3, on ? white : violet, 'right', undefined, 8)
  cells(c, x, y + size * 0.85, w, size * 1.1, p, 12, on ? hot : p > 0.5 ? crimson : violet, '#b45cff26')
}

/** The named riders' states as two chips on one line */
function named(c: Pen, crew: CrewView, t: number, x: number, y: number, w: number, size: number) {
  const chip = (label: string, state: string, color: string, left: number, width: number, flash: boolean) => {
    c.fillStyle = flash && blink(t, 4) ? color + '50' : '#00000040'
    c.fillRect(left, y - size * 0.8, width, size * 1.6)
    c.strokeStyle = color + 'aa'
    c.lineWidth = 1.5
    c.strokeRect(left, y - size * 0.8, width, size * 1.6)
    write(c, label, left + 8, y, size * 0.8, color, 'left', width * 0.55)
    shine(c, state, left + width - 8, y, size, flash ? white : pearl, 'right', width * 0.5, 0)
  }
  const half = (w - 10) / 2
  const hans = crew.hans
  if (hans)
    chip('狂戦士 ハンス', hans === 'wall' ? '壁の中' : hans === 'berserk' ? '暴走中!' : hans === 'gone' ? '離脱' : 'DOWN', crimson, x, half, hans === 'berserk')
  const queen = crew.queen
  if (queen)
    chip(
      '女王 キャサリン',
      queen === 'coming' ? '接近中' : queen === 'riding' ? '追走中!' : queen === 'down' ? 'DOWN' : '離脱',
      rose,
      x + half + 10,
      half,
      queen === 'riding' || queen === 'coming',
    )
  else write(c, '女王 キャサリン  —', x + half + 18, y, size * 0.8, '#ffffff50', 'left', half)
}

/**
 * The head's plate: a crimson band with his title and name, the crest and his line typed out. `h` tall from `y`.
 * It fades in and out with the line.
 */
function bossPlate(c: Pen, crew: CrewView, x: number, y: number, w: number, h: number, size: number, compact = false) {
  const b = crew.boss
  if (!b) return
  const a = b.age
  c.save()
  c.globalAlpha *= clamp01(a / 0.25) * (1 - clamp01((a - 4.1) / 0.5))
  const band = c.createLinearGradient(x, 0, x + w, 0)
  band.addColorStop(0, '#3a0614d8')
  band.addColorStop(0.6, '#1a0510b8')
  band.addColorStop(1, '#0b061470')
  c.fillStyle = band
  c.fillRect(x, y, w, h)
  c.fillStyle = crimson
  c.fillRect(x, y, 6, h)
  c.fillRect(x, y, w, 2)
  c.fillRect(x, y + h - 2, w * 0.6, 2)
  const r = h * 0.36
  crest(c, x + 14 + r, y + h / 2, r, crimson, pearl)
  const left = x + 26 + r * 2
  const shown = Array.from(b.text)
    .slice(0, Math.ceil(a * 18))
    .join('')
  if (compact) {
    // One line: title and name small on the left, the line large after it.
    c.fillStyle = crimson
    c.fillRect(left, y + h / 2 - size * 0.55, size * 1.9, size * 1.1)
    write(c, '総長', left + size * 0.95, y + h / 2, size * 0.75, white, 'center')
    embroider(c, boss.name, left + size * 2.2, y + h * 0.3, size * 0.7, pearl, 'left', w * 0.3, 0)
    embroider(c, '「' + shown + (shown.length < b.text.length ? '▌' : '」'), left + size * 2.2, y + h * 0.68, size * 1.05, white, 'left', x + w - left - size * 2.4, 8)
  } else {
    c.fillStyle = crimson
    c.fillRect(left, y + 12, size * 2.2, size * 1.2)
    write(c, '総長', left + size * 1.1, y + 12 + size * 0.6, size * 0.8, white, 'center')
    embroider(c, boss.name, left + size * 2.5, y + 12 + size * 0.62, size, pearl, 'left', x + w - left - size * 2.7, 4)
    write(c, 'SHINSEI KYOSOKAI  HEAD', left, y + 12 + size * 1.75, size * 0.5, crimson + 'cc')
    embroider(c, '「' + shown + (shown.length < b.text.length ? '▌' : '」'), left - 6, y + h - size * 0.95, size * 1.15, white, 'left', x + w - left - 4, 10)
  }
  c.restore()
}

/** The header shared by the card and the strip: crest and the union's name */
function header(c: Pen, x: number, y: number, size: number, max: number) {
  crest(c, x + size * 0.62, y, size * 0.62, violet)
  embroider(c, '新星狂走會', x + size * 1.45, y - size * 0.06, size, pearl, 'left', max, 12)
}

/**
 * The sign for the PC right column (512×560), under the wallet and the multiplier: the crest and the union's name
 * with the wall's pips, the headline, the small lines, the named riders and, while rolling, the damage gauge; then
 * the head's plate while he speaks. It unrolls downward and only uses the height it needs.
 */
export function paintCrewSign(c: Pen, crew: CrewView, t: number) {
  const w = c.canvas.width
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, c.canvas.height)
  const text = crewText(crew)
  if (!text) return
  const [big, small, accent] = text
  const chase = crew.phase === 'breach' && crew.age >= 3.5 && (crew.queen === 'coming' || crew.queen === 'riding')
  const live = crew.phase === 'approach' || crew.phase === 'rolling' || chase
  const rolling = crew.phase === 'rolling'
  const a = chase ? crew.age - 3.5 : crew.age
  const lines = wrap(c, small, 23, w - 40)
  let y = 186 + lines.length * 30
  const namedY = y + 12
  if (live) y += 44
  const gaugeY = y
  if (rolling) y += 74
  const plateY = y + 6
  const h = crew.boss ? plateY + 132 : y + 4
  const open = ease(a / 0.3)
  c.save()
  c.globalAlpha = live && a < 0.35 && Math.floor(a * 40) % 2 === 0 ? 0.4 : 1
  c.beginPath()
  c.rect(0, 0, w, live ? h * open : h)
  c.clip()
  const body = crew.boss ? plateY - 4 : h
  c.fillStyle = veil
  c.fillRect(0, 10, w, body - 20)
  c.fillStyle = violet + '66'
  c.fillRect(0, 10, 3, body - 20)
  c.fillRect(w - 3, 10, 3, body - 20)
  c.fillStyle = veilBase
  c.fillRect(0, 0, w, 10)
  c.fillStyle = live && blink(t, 3) ? accent : violetDim
  c.fillRect(0, 0, w, 4)
  c.fillRect(0, body - 4, w, 4)
  stitch(c, 8, 14, w - 16, body - 28, pearl + '40', 9)
  header(c, 20, 62, 48, 250)
  if (live && !chase) wallPips(c, crew, w - 22, 60, 0.95)
  c.fillStyle = violet + '55'
  c.fillRect(20, 106, w - 40, 2)
  const flash = live && a < 2.5 && !blink(t, 4)
  shine(c, big, w / 2, 144, 42, flash ? white : accent, 'center', w - 36, 14, true)
  lines.forEach((line, i) => shine(c, line, w / 2, 190 + i * 30, 23, white, 'center', w - 36, 0))
  if (live) named(c, crew, t, 20, namedY, w - 40, 20)
  if (rolling) harmGauge(c, crew, t, 22, gaugeY + 16, w - 44, 21)
  bossPlate(c, crew, 0, plateY, w, 126, 26)
  c.restore()
}

/**
 * The same sign as one wide strip (1024×300) for phones: crest and headline over the small line, the wall's pips
 * on the right, the damage gauge along the bottom while rolling, and the head's plate under it while he speaks.
 */
export function paintCrewBanner(c: Pen, crew: CrewView, t: number) {
  const w = c.canvas.width,
    h = c.canvas.height
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, w, h)
  const text = crewText(crew)
  if (!text) return
  const [big, small, accent] = text
  const chase = crew.phase === 'breach' && crew.age >= 3.5 && (crew.queen === 'coming' || crew.queen === 'riding')
  const live = crew.phase === 'approach' || crew.phase === 'rolling' || chase
  const rolling = crew.phase === 'rolling'
  const a = chase ? crew.age - 3.5 : crew.age
  const top = 196
  const open = live ? ease(a / 0.25) : 1
  c.save()
  c.globalAlpha = live && a < 0.35 && Math.floor(a * 40) % 2 === 0 ? 0.4 : 1
  c.beginPath()
  c.rect(w / 2 - (w / 2) * open, 0, w * open, h)
  c.clip()
  c.fillStyle = veil
  c.fillRect(0, 12, w, top - 24)
  c.fillStyle = live && blink(t, 3) ? accent : violetDim
  c.fillRect(0, 6, w, 5)
  c.fillRect(0, top - 11, w, 5)
  stitch(c, 6, 16, w - 12, top - 32, pearl + '40', 10)
  crest(c, 74, top / 2, 54, violet)
  const mid = 470
  const flash = live && a < 2.5 && !blink(t, 4)
  embroider(c, '新星狂走會', 150, 40, 30, pearl, 'left', 220, 8)
  shine(c, big, mid + 40, rolling ? 60 : 72, 52, flash ? white : accent, 'center', 560, 16, true)
  shine(c, small.split('  /  ').join(' / '), mid + 40, rolling ? 104 : 124, 26, white, 'center', 700, 0)
  if (live && !chase) wallPips(c, crew, w - 24, 44, 1)
  if (rolling) harmGauge(c, crew, t, 150, 136, w - 150 - 26, 22)
  c.restore()
  bossPlate(c, crew, 0, top + 4, w, h - top - 8, 34, true)
}
