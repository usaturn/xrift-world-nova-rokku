import { writeFileSync } from 'node:fs'
import { brush, tile } from './lettering.mjs'

// Bake the brush lettering once so the gold leaf reads the same on every device.
tile('marionette', 1280, 180, ['#081321', '#182c40', '#091727', '#07101b'], ({ c, w, h, line, gradient, word }) => {
  const gold = gradient('#977748', '#f3daa0', '#b78e57', '#eed29a', '#876537')
  const foil = c.createLinearGradient(0, -45, 0, 45)
  foil.addColorStop(0, '#fff3d6')
  foil.addColorStop(0.6, '#f0ce8a')
  foil.addColorStop(1, '#ffedc5')
  // Clipped corners, with a pair of open folding fans echoing the nearby theatre.
  line(gold, 4, 36, 12, w - 36, 12, w - 12, 36, w - 12, h - 36, w - 36, h - 12,
    36, h - 12, 12, h - 36, 12, 36, 36, 12)
  for (const x of [98, w - 98]) {
    c.save()
    c.translate(x, h / 2)
    for (let i = -4; i <= 4; i++) {
      const a = i * Math.PI / 12
      line(gold, 4, 0, 36, 72 * Math.sin(a), 36 - 86 * Math.cos(a))
    }
    c.strokeStyle = gold
    c.lineWidth = 6
    c.beginPath()
    c.ellipse(0, 36, 72, 86, 0, -5 * Math.PI / 6, -Math.PI / 6)
    c.stroke()
    line('#eed29a', 7, -12, 39, 12, 39)
    c.restore()
  }
  c.letterSpacing = '8px'
  word('マリオネット', 521, 93, 660, 109, foil, brush, '#e7c58a', 2)
  word('提供', 988, 95, 194, 94, foil, brush, '#e7c58a', 2)
  writeFileSync('public/dak-plate.webp', c.canvas.toBuffer('image/webp', 95))
})
