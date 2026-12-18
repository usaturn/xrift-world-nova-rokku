// Storefront lettering for HARPO DRIVE: the two game logos (疾風（カゼ）になれ, DEAD SIGNAL) and the marquee's shop name,
// on transparent backgrounds.
// SENSOJI_ASSETS=/path/to/reso-world-sensoji/assets npm run harpo-art
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { display, brush } from './lettering.mjs'

const out = join(import.meta.dirname, '..', 'public', 'harpo')

/**
 * Draw one line of lettering with the font's own proportions: one scale from the ink height (or the width limit),
 * times `condense` across. `draw(x, y)` paints at the ink's top-left after the transform.
 */
function line(c, text, face, x, y, height, spacing, draw, maxWidth = Infinity, condense = 1) {
  c.save()
  c.font = '200px ' + face
  c.letterSpacing = spacing + 'px'
  const m = c.measureText(text)
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const k = Math.min(height / inkH, maxWidth / (inkW * condense))
  c.translate(x, y)
  c.scale(k * condense, k)
  draw(m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  c.restore()
  return inkW * k * condense
}

function save(canvas, name) {
  writeFileSync(join(out, name), canvas.toBuffer('image/webp', 92))
  console.log('wrote public/harpo/' + name)
}

// 疾風（カゼ）になれ ～真夜中の強奪行～: chrome 疾風 with a magenta neon rim and its reading カゼ over it, a cyan
// neon-tube になれ, the subtitle on a slanted plate, speed streaks.
function cannonball() {
  const canvas = createCanvas(1200, 520)
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  // 疾風's ink box before the slant
  const left = 30,
    top = 100,
    height = 250
  c.save()
  c.transform(1, 0, -0.22, 1, 0, 0)
  for (let i = 0; i < 9; i++) {
    const g = c.createLinearGradient(0, 0, 520, 0)
    g.addColorStop(0, '#ff3fd400')
    g.addColorStop(1, i % 2 ? '#3ef4ffaa' : '#ff3fd4aa')
    c.fillStyle = g
    c.fillRect(48 + i * 7, top + 10 + i * 27, 470 - i * 30, 6)
  }
  c.restore()
  c.save()
  c.transform(1, 0, -0.2, 1, 70, 0)
  // The neon rim goes under a dark keyline: the kanji's counters are narrow, and a rim on top would fill them.
  const width = line(
    c,
    '疾風',
    display,
    left,
    top,
    height,
    0,
    (x, y) => {
      c.shadowColor = '#ff2fd0'
      c.shadowBlur = 34
      c.lineWidth = 22
      c.strokeStyle = '#ff3fd4'
      c.strokeText('疾風', x, y)
      c.shadowBlur = 0
      c.lineWidth = 8
      c.strokeStyle = '#0a0418'
      c.strokeText('疾風', x, y)
      const g = c.createLinearGradient(0, 0, 0, y)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(0.45, '#bff8ff')
      g.addColorStop(0.55, '#4fd8ff')
      g.addColorStop(1, '#8a5bff')
      c.fillStyle = g
      c.fillText('疾風', x, y)
    },
    Infinity,
    0.9,
  )
  // The reading, 0.28 of the base's height, centred over its width in the same slant. A dry run measures it.
  const ruby = height * 0.28
  const rubyWidth = line(c, 'カゼ', display, 0, 0, ruby, 12, () => {})
  line(c, 'カゼ', display, left + (width - rubyWidth) / 2, top - ruby - 14, ruby, 12, (x, y) => {
    c.lineWidth = 26
    c.strokeStyle = '#05030f'
    c.strokeText('カゼ', x, y)
    c.shadowColor = '#3ef4ff'
    c.shadowBlur = 24
    c.fillStyle = '#c8fbff'
    c.fillText('カゼ', x, y)
  })
  const tube = 116
  line(c, 'になれ', display, left + width + 30, top + height - tube, tube, 18, (x, y) => {
    c.lineWidth = 22
    c.strokeStyle = '#05030f'
    c.strokeText('になれ', x, y)
    c.shadowColor = '#3ef4ff'
    c.shadowBlur = 30
    c.lineWidth = 7
    c.strokeStyle = '#7ff9ff'
    c.strokeText('になれ', x, y)
    c.strokeText('になれ', x, y)
  })
  c.restore()
  // The subtitle on a slanted magenta-rimmed plate under になれ, centred on the plate's middle row.
  const plate = { x: 500, y: 404, w: 600, h: 92 }
  c.save()
  c.transform(1, 0, -0.2, 1, 0, 0)
  c.fillStyle = '#ff2fa8'
  c.fillRect(plate.x, plate.y, plate.w, plate.h)
  c.fillStyle = '#12051f'
  c.fillRect(plate.x + 7, plate.y + 7, plate.w - 14, plate.h - 14)
  c.restore()
  const subtitle = '～真夜中の強奪行～',
    size = 52,
    room = plate.w - 60,
    row = plate.y + plate.h / 2
  const subtitleWidth = line(c, subtitle, display, 0, 0, size, 6, () => {}, room)
  line(
    c,
    subtitle,
    display,
    plate.x + (plate.w - subtitleWidth) / 2 - 0.2 * row,
    row - size / 2,
    size,
    6,
    (x, y) => {
      c.shadowColor = '#ff3fd4'
      c.shadowBlur = 16
      c.fillStyle = '#ffe9fb'
      c.fillText(subtitle, x, y)
    },
    room,
  )
  save(canvas, 'logo-cannonball.webp')
}

// DEAD SIGNAL: red-lit stencil lettering, torn by horizontal glitch slices and scratches, a dying signal meter.
function deadSignal() {
  const canvas = createCanvas(1200, 520)
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const word = (text, x, y, h, spacing) =>
    line(
      c,
      text,
      display,
      x,
      y,
      h,
      spacing,
      (lx, ly) => {
        c.lineWidth = 30
        c.strokeStyle = '#090204'
        c.strokeText(text, lx, ly)
        c.shadowColor = '#ff1a2e'
        c.shadowBlur = 36
        c.lineWidth = 9
        c.strokeStyle = '#ff2436'
        c.strokeText(text, lx, ly)
        c.shadowBlur = 0
        const g = c.createLinearGradient(0, 0, 0, ly)
        g.addColorStop(0, '#fff3e6')
        g.addColorStop(1, '#ffb3a1')
        c.fillStyle = g
        c.fillText(text, lx, ly)
      },
      840,
    )
  word('DEAD', 60, 26, 190, 6)
  word('SIGNAL', 60, 236, 140, 10)
  for (let i = 0; i < 6; i++) {
    const y = Math.floor(26 + rnd() * 340),
      h = Math.floor(6 + rnd() * 16),
      dx = Math.floor((rnd() - 0.5) * 60)
    const slice = c.getImageData(0, y, 1200, h)
    c.clearRect(0, y, 1200, h)
    c.putImageData(slice, dx, y)
  }
  c.globalCompositeOperation = 'destination-out'
  c.fillStyle = '#000'
  for (let i = 0; i < 240; i++) c.fillRect(60 + rnd() * 820, 26 + rnd() * 360, 2 + rnd() * 26, 1 + rnd() * 3)
  c.globalCompositeOperation = 'source-over'
  // Signal bars: two lit in emergency green, the rest dead, struck through in red.
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i < 2 ? '#40ff9a' : '#40ff9a33'
    c.fillRect(930 + i * 34, 360 - i * 42, 22, 30 + i * 42)
  }
  c.strokeStyle = '#ff2436'
  c.lineWidth = 12
  c.beginPath()
  c.moveTo(912, 206)
  c.lineTo(1104, 396)
  c.stroke()
  line(c, '六区封鎖', brush, 500, 410, 96, 18, (x, y) => {
    c.lineWidth = 16
    c.strokeStyle = '#0a0204'
    c.strokeText('六区封鎖', x, y)
    c.shadowColor = '#ff1a2e'
    c.shadowBlur = 18
    c.fillStyle = '#ff3a3a'
    c.fillText('六区封鎖', x, y)
  })
  save(canvas, 'logo-dead-signal.webp')
}

// The shop name for the marquee and the poster's corner, in warm bulb colour.
function marquee() {
  const canvas = createCanvas(2048, 256)
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  c.font = '200px ' + display
  c.letterSpacing = '40px'
  const m = c.measureText('HARPO DRIVE')
  const inkW = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * 0.9 * (150 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))
  line(
    c,
    'HARPO DRIVE',
    display,
    (2048 - Math.min(1700, inkW)) / 2,
    53,
    150,
    40,
    (x, y) => {
      c.lineWidth = 20
      c.strokeStyle = '#1a0610'
      c.strokeText('HARPO DRIVE', x, y)
      c.shadowColor = '#ffb347'
      c.shadowBlur = 30
      c.fillStyle = '#ffe3a8'
      c.fillText('HARPO DRIVE', x, y)
    },
    1700,
    0.9,
  )
  save(canvas, 'marquee.webp')
}

cannonball()
deadSignal()
marquee()
