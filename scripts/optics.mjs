import { loadImage } from '@napi-rs/canvas'
import { join } from 'node:path'
import { tile, pack, sans, plain } from './lettering.mjs'

const source = process.argv[2]
if (!source) throw Error('Pass the directory containing workshop.png')
const wall = await loadImage(join(source, 'workshop.png'))
tile('workshop', 1268, 634, '#122030', ({ c, w, h }) => c.drawImage(wall, 0, 0, w, h))

const ink = '#081725',
  mint = '#69ffde',
  white = '#edfff7',
  amber = '#ffad49'

// Backlit Landolt chart. The gaps alternate between cardinal and diagonal directions.
tile('chart', 320, 416, ['#e5fff5', '#a2e4d3'], ({ c, word, rect, line }) => {
  rect(0, 0, 320, 52, ink)
  word('視 力 検 査', 99, 26, 151, 29, white)
  word('06 / L + R', 251, 26, 96, 16, mint, sans)
  for (const [row, [y, count, r]] of [
    [110, 2, 34],
    [197, 3, 24],
    [261, 4, 17],
    [311, 5, 12],
    [356, 6, 9],
  ].entries()) {
    word(['0.1', '0.3', '0.5', '0.8', '1.0'][row], 25, y, 30, 13, ink, sans)
    for (let i = 0; i < count; i++) {
      const angle = (((i * 3 + row * 5) % 8) * Math.PI) / 4
      c.beginPath()
      c.arc(47 + ((i + 0.5) * 256) / count, y, r, angle + 0.25, angle + 2 * Math.PI - 0.25)
      c.lineCap = 'butt'
      c.lineWidth = r / 2
      c.strokeStyle = ink
      c.stroke()
    }
  }
  line('#d74030', 12, 16, 393, 155, 393)
  line('#088461', 12, 165, 393, 304, 393)
})

tile('focus', 480, 226, ['#072531', ink], ({ word, disc, rect, line, rays, frame }) => {
  frame('#388d98', 6, 2)
  for (let i = 0; i < 10; i++) {
    line('#154253', 1, 16, 24 + i * 20, 462, 24 + i * 20)
    line('#154253', 1, 24 + i * 20, 16, 24 + i * 20, 210)
  }
  rays(115, 113, 91, 48, mint, 84)
  for (const r of [18, 50, 64, 77]) disc(115, 113, r, '#48dadf', 2)
  for (const s of [-1, 1]) {
    line(white, 3, 115 + s * 40, 113, 115 + s * 96, 113)
    line(white, 3, 115, 113 + s * 40, 115, 113 + s * 96)
  }
  disc(115, 113, 6, amber)
  word('焦点調整', 295, 41, 137, 33, white)
  word('AUTO', 419, 41, 65, 18, mint, sans)
  for (const [row, label] of ['L', 'R'].entries()) {
    const y = 97 + row * 49
    word(label, 236, y, 19, 24, amber, sans)
    for (let j = 0; j < 22; j++) rect(263 + j * 9, y - 10, 6, 20, j < 18 + row ? mint : '#1c5967')
  }
  word('IRIS   /   SYNC      98.2 %', 341, 188, 225, 16, white, sans)
})

for (const [id, title, en, color] of [
  ['samples', '虹彩見本', 'IRIS    /    SERIES   06', mint],
  ['adjust', '深夜調整', 'NIGHT    /    SERVICE', amber],
]) {
  tile(id, 420, 84, ink, ({ word, rect }) => {
    rect(6, 8, 8, 68, color)
    word(title, 126, 42, 185, 45, white)
    word(en, 322, 43, 160, 17, color, sans)
  })
}
tile('nightVision', 492, 104, ['#103649', ink], ({ word, line, disc }) => {
  for (const r of [12, 23, 33]) disc(57, 52, r, mint, 4)
  word('暗視対応', 207, 52, 189, 51, mint)
  line('#78acb3', 2, 325, 18, 325, 86)
  word('六区店', 404, 34, 91, 29, white, plain)
  word('ROKKU  06', 404, 74, 112, 17, amber, sans)
})
pack('optics', 1280)
