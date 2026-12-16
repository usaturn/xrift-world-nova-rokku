import { loadImage } from '@napi-rs/canvas'
import { join } from 'node:path'
import { brush, pack, sans, tile } from './lettering.mjs'

const source = process.argv[2]
if (!source) throw Error('Pass the directory containing silk.png')
const silk = await loadImage(join(source, 'silk.png'))
tile('silk', 896, 896, '#620626', ({ c, w, h }) => c.drawImage(silk, 0, 0, w, h))

// One backlit folding screen, tinted separately in each alcove.
tile('moon', 544, 896, ['#110e23', '#21172b', '#0c0718'], ({ c, w, h, disc, line, star, rect }) => {
  const light = c.createRadialGradient(272, 327, 95, 272, 327, 465)
  light.addColorStop(0, '#eeeeff')
  light.addColorStop(0.48, '#797087')
  light.addColorStop(1, '#151222')
  rect(0, 0, w, h, light)
  // Layered scallops of a seigaiha wave pattern.
  for (let j = 0; j <= 26; j++) {
    for (let x = (j % 2) * 72; x < w + 72; x += 144) {
      disc(x, 1000 - j * 36, 72, '#160c2511')
      for (let r = 8; r <= 72; r += 9) {
        c.beginPath()
        c.arc(x, 1000 - j * 36, r, Math.PI, 2 * Math.PI)
        c.lineWidth = 1.4
        c.strokeStyle = '#f5eded32'
        c.stroke()
      }
    }
  }
  for (const r of [196, 203, 224]) disc(272, 313, r, '#fff8f0', r === 203 ? 3 : 1)
  const moon = c.createLinearGradient(0, 124, 0, 483)
  moon.addColorStop(0, '#fffbf3')
  moon.addColorStop(1, '#efd6e533')
  disc(272, 313, 187, moon)
  for (let i = 0; i < 36; i++) {
    const x = (Math.sin(i * 7.9) * 0.43 + 0.5) * w
    const y = ((i * 157) % 719) + 60
    star(x, y, i % 5 === 0 ? 11 : 4, 4, 0.18, '#fffeed')
  }
  for (let i = 0; i < 13; i++) {
    const x = i * (w / 12)
    line('#00001550', 2, x, 0, x, h)
    line('#ffffff29', 2, x + 2, 0, x + 2, h)
  }
})

for (const [key, id, title, subtitle, tint] of [
  ['jacket', '01', '雨燕', 'SHELL  JACKET', '#66edfc'],
  ['kimono', '02', '花霞', 'FURISODE', '#ffab84'],
  ['dress', '03', '宵星', 'EVENING  GOWN', '#e0b4ff'],
]) {
  tile(key, 476, 100, '#0b071a', ({ word, line, frame, star }) => {
    frame(tint, 4, 2)
    word(id, 55, 50, 46, 30, tint, sans)
    line(tint, 2, 102, 24, 102, 76)
    word(title, 186, 50, 114, 60, '#fff6df', brush)
    word(subtitle, 356, 51, 153, 17, tint, sans)
    star(452, 51, 8, 4, 0.32, tint)
  })
}
pack('boutique', 1464)
