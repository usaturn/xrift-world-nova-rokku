import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.env.SENSOJI_ASSETS
if (!root) throw Error('Set SENSOJI_ASSETS to the assets directory of reso-world-sensoji.')
export const display = 'Dela',
  brush = 'Yuji',
  sans = 'bold',
  plain = 'IPAGothic'
for (const [name, face] of [
  ['DelaGothicOne', display],
  ['YujiSyuku', brush],
]) {
  if (!GlobalFonts.registerFromPath(join(root, 'fonts', name + '-Regular.ttf'), face))
    throw Error('Missing font ' + name)
}

const tiles = []
export function tile(key, w, h, back, paint) {
  const canvas = createCanvas(w, h)
  const c = canvas.getContext('2d')
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function rect(x, y, w, h, ink) {
    c.fillStyle = ink
    c.fillRect(x, y, w, h)
  }
  function gradient(...inks) {
    const g = c.createLinearGradient(0, 0, 0, h)
    inks.forEach((col, i) => g.addColorStop(i / (inks.length - 1), col))
    return g
  }
  function frame(color, inset = 6, stroke = 2) {
    c.strokeStyle = color
    c.lineWidth = stroke
    c.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset)
  }
  function line(color, thickness, ...points) {
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.strokeStyle = color
    c.lineWidth = thickness
    c.stroke()
  }
  function disc(x, y, r, color, width = 0) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }
  // Fit the ink, not the font's em box. Mixed kana and Latin faces have different baselines.
  function word(text, x, y, width, height, color, face = display, outline, stroke = 0) {
    c.save()
    c.font = face === sans ? 'bold 100px DejaVu Sans' : '100px ' + face + ', IPAGothic'
    const m = c.measureText(text)
    c.translate(x, y)
    c.scale(
      width / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
      height / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    )
    const left = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) * 0.5,
      top = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) * 0.5
    if (outline) {
      c.strokeStyle = outline
      c.lineWidth = stroke
      c.strokeText(text, left, top)
    }
    c.fillStyle = color
    c.fillText(text, left, top)
    c.restore()
  }
  function vertical(text, x, y, height, size, color, face = display) {
    Array.from(text).forEach((letter, i) =>
      word(
        letter,
        x,
        y + ((i + 0.5) * height) / text.length,
        size,
        Math.min((height / text.length) * 0.83, size * 1.12),
        color,
        face,
      ),
    )
  }
  function rays(x, y, r, count, ink, inner = 0) {
    c.save()
    c.translate(x, y)
    for (let i = 0; i < count; i++) {
      c.rotate((2 * Math.PI) / count)
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI / count)
      c.arc(0, 0, inner, Math.PI / count, 0, true)
      c.fillStyle = ink
      c.fill()
    }
    c.restore()
  }
  function glow(col, blur) {
    c.shadowColor = col
    c.shadowBlur = blur
  }
  function star(x, y, r, n, ratio, fill, stroke) {
    c.beginPath()
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n,
        rad = i % 2 ? r * ratio : r
      c.lineTo(x + Math.sin(a) * rad, y - Math.cos(a) * rad)
    }
    c.closePath()
    c.fillStyle = fill
    c.fill()
    if (stroke) {
      c.lineWidth = 4
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  rect(0, 0, w, h, Array.isArray(back) ? gradient(...back) : back)
  paint({ w, h, c, rect, gradient, frame, line, disc, word, vertical, rays, glow, star })
  tiles.push({ key, w, h, canvas })
}

export async function campaigns() {
  // Sprite sheet number, then zero-based index in reading order.
  const slots = {
    adSushi: [15, 5],
    adGalapagos: [6, 6],
    adSprite: [15, 7],
    adRecords: [15, 3],
    adUniversity: [5, 2],
    adCFC: [20, 9],
    adTerra: [19, 5],
    adBios: [21, 4],
    adWork: [9, 0],
    adLips: [10, 5],
    adMorning: [12, 9],
    adNews: [2, 6],
    adKiss: [9, 6],
    adClean: [1, 5],
    adBun: [22, 9],
    adShow: [21, 3],
    adCat: [18, 0],
    adCalm: [9, 1],
    adImpulse: [10, 0],
    adMarionette: [9, 2],
    adCar: [6, 3],
  }
  const cache = new Map()
  for (const [id, [sheet, n]] of Object.entries(slots)) {
    if (!cache.has(sheet))
      cache.set(
        sheet,
        await loadImage(join(root, 'nova_creative', 'nova_sprite_' + String(sheet).padStart(2, '0') + '.png')),
      )
    const src = cache.get(sheet)
    if (src.width !== 1024 || src.height !== 1280) throw Error('Unexpected sheet ' + sheet)
    tile(id, 512, 256, 'black', ({ c }) =>
      c.drawImage(src, (n % 2) * 512, Math.floor(n / 2) * 256, 512, 256, 0, 0, 512, 256),
    )
  }
  // A second programme for STREAM's tall exterior screen, using the same artist
  // as the Burglar label's street campaign. Preserve the original 2:1 artwork.
  tile('audition', 512, 792, ['#261233', '#af183d', '#150d22'], ({ c, word, disc, rect, frame, rays, glow }) => {
    rays(374, 201, 518, 43, '#f54a5a44')
    disc(389, 153, 167, '#251828')
    for (let r = 61; r < 168; r += 7) disc(389, 153, r, '#944360', 1)
    disc(389, 153, 58, '#ef5226')
    disc(389, 153, 13, '#190d2c')
    c.save()
    c.translate(13, 41)
    c.rotate(-0.094)
    word('六区の', 163, 62, 273, 83, '#fff4bf', 'Yuji', '#160e25', 8)
    word('新しい声。', 245, 174, 437, 107, '#fff4bf', 'Yuji', '#160e25', 9)
    c.restore()
    rect(0, 275, 512, 290, '#251122')
    c.drawImage(cache.get(15), 512, 256, 512, 256, 0, 292, 512, 256)
    glow('#e21c55', 17)
    word('公開オーディション', 256, 614, 434, 54, '#ffe9a5')
    word('S T R E A M', 256, 693, 388, 48, '#ffedfe', sans)
    word('ASAKUSA    /    ROKKU    •    LIVE HOUSE', 256, 752, 386, 16, '#ffcc8c', sans)
    frame('#ff924e', 8, 3)
  })
  const files = readdirSync(join(root, 'nova_tatekan'))
    .filter((s) => s.endsWith('.png'))
    .sort()
  // The actual artwork on 01 and 06 is the reverse of the legacy filenames.
  for (const [index, id] of [
    'kawato',
    'tailor',
    'neuro',
    'sushi',
    'meat',
    'nezu',
    'repair',
    null, // The riverside shop now has its own guitar blade.
    'mirage',
    'bar',
  ].entries()) {
    if (!id) continue
    const src = await loadImage(join(root, 'nova_tatekan', files[index]))
    for (const col of [0, 1]) {
      const half = Math.floor(src.width / 2)
      tile(id + (col ? 'B' : 'A'), 176, 880, 'black', ({ c, w, h }) => {
        c.imageSmoothingQuality = 'high'
        c.drawImage(src, col * (src.width - half), 0, half, src.height, 0, 0, w, h)
      })
    }
  }
}

export function pack(name = 'signs', width = 4096) {
  // Give the overview mip levels actual edge pixels, not black gutters.
  const pad = 6,
    rects = {}
  let bottom = 0
  const shelves = []
  tiles.sort((a, b) => b.h - a.h || b.w - a.w)
  for (const { key, w, h } of tiles) {
    let shelf = shelves.find((row) => row.x + w + pad <= width)
    if (!shelf) {
      shelf = { x: pad, y: bottom + pad }
      shelves.push(shelf)
      bottom += h + pad * 2
    }
    if (key in rects) throw Error('Duplicate ' + key)
    rects[key] = [shelf.x, shelf.y, w, h]
    shelf.x += w + pad * 2
  }
  const height = Math.ceil(bottom / 4) * 4
  if (height > 4096) throw Error('Atlas overflow ' + height)
  const atlas = createCanvas(width, height),
    ctx = atlas.getContext('2d')
  for (const { key, canvas, w, h } of tiles) {
    const [left, top] = rects[key]
    for (const [sx, sw, dx, dw] of [
      [0, 1, -pad, pad],
      [0, w, 0, w],
      [w - 1, 1, w, pad],
    ])
      for (const [sy, sh, dy, dh] of [
        [0, 1, -pad, pad],
        [0, h, 0, h],
        [h - 1, 1, h, pad],
      ])
        ctx.drawImage(canvas, sx, sy, sw, sh, left + dx, top + dy, dw, dh)
  }
  console.log(tiles.length + ' tiles, ' + width + ' × ' + height)
  writeFileSync('public/' + name + '.webp', atlas.toBuffer('image/webp', 94))
  writeFileSync('src/' + name + '.json', JSON.stringify({ width, height, rects }, null, 2) + '\n')
}
