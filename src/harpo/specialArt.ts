import type { Pen } from '../stream/art'

// Special-move caption: a slanted brush title over a dark band, with slashes, a glint and drifting sparks.
const font = 'px "Noto Sans JP", "Yu Gothic", "Hiragino Sans", Arial, sans-serif'
const dancePalette = ['#bd63ff', '#3ff2d2', '#f6e8ff'] as const
const finishPalette = ['#ffc94a', '#ff4b2b', '#fff6d8'] as const
const cuts: [number, number, number, number, number][] = [
  [-0.36, -38, 0.34, 36, 0],
  [0.33, -40, -0.3, 34, 0.07],
]

const clamp = (t: number) => Math.min(1, Math.max(0, t))
const ease = (t: number) => 1 - (1 - clamp(t)) ** 3
// Stable spread for the sparks: every frame of the same progress draws the same picture.
const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

export function drawSpecial(
  c: Pen,
  title: string,
  dance: boolean,
  progress: number,
  x: number,
  y: number,
  width: number,
) {
  const p = clamp(progress)
  const [main, second, light] = dance ? dancePalette : finishPalette
  const w = Math.min(width, 510)
  const enter = ease(p / 0.18)
  const fade = p > 0.82 ? (1 - p) / 0.18 : 1
  c.save()
  c.translate(x, y)
  c.globalAlpha = fade

  // Slanted band that opens from the center, edged with the two theme colors.
  c.save()
  c.transform(1, 0, -0.32, 1, 0, 0)
  const half = (w / 2) * (0.6 + 0.4 * enter)
  const band = c.createLinearGradient(-half, 0, half, 0)
  band.addColorStop(0, main + '00')
  band.addColorStop(0.18, '#07040fd0')
  band.addColorStop(0.82, '#07040fd0')
  band.addColorStop(1, second + '00')
  c.fillStyle = band
  c.fillRect(-half, -34, half * 2, 68)
  c.fillStyle = main
  c.fillRect(-half * 0.85, -36, half * 1.7 * enter, 2)
  c.fillStyle = second
  c.fillRect(half * 0.85 - half * 1.7 * enter, 34, half * 1.7 * enter, 2)
  c.restore()

  c.shadowBlur = 12
  if (dance) {
    // Two ribbons weaving behind the title, like partners in the dance of death.
    const reveal = ease(p / 0.45)
    for (let i = 0; i < 2; i++) {
      c.strokeStyle = c.shadowColor = i ? second : main
      c.lineWidth = 3 - i
      c.beginPath()
      for (let k = 0; k <= 40; k++) {
        const u = (k / 40) * reveal
        const py = Math.sin(u * 9 + p * 6 + i * Math.PI) * 26 * (1 - u * 0.3)
        if (k) c.lineTo((u - 0.5) * w * 0.94, py)
        else c.moveTo((u - 0.5) * w * 0.94, py)
      }
      c.stroke()
    }
  } else {
    // A crossed pair of blade cuts that draw in fast and leave a cooling trail.
    for (const [ax, ay, bx, by, start] of cuts) {
      const draw = ease((p - start) / 0.12)
      if (draw <= 0) continue
      const cool = ease((p - start - 0.1) / 0.6)
      const [sx, sy, ex, ey] = [ax * w, ay, (ax + (bx - ax) * draw) * w, ay + (by - ay) * draw]
      const [nx, ny] = [-(ey - sy) * 0.03, (ex - sx) * 0.03]
      c.globalAlpha = fade * (1 - cool * 0.8)
      c.shadowColor = second
      for (const [color, thick] of [
        [second, 1 - cool * 0.6],
        [light, 0.35],
      ] as const) {
        c.fillStyle = color
        c.beginPath()
        c.moveTo(sx, sy)
        c.quadraticCurveTo((sx + ex) / 2 + nx * thick, (sy + ey) / 2 + ny * thick, ex, ey)
        c.quadraticCurveTo((sx + ex) / 2 - nx * thick, (sy + ey) / 2 - ny * thick, sx, sy)
        c.fill()
      }
    }
    c.globalAlpha = fade
  }

  // Sparks: violet/teal motes spiral upward for the dance, gold embers burst and fall for the finisher.
  c.shadowBlur = 0
  for (let i = 0; i < 22; i++) {
    const t = (p - hash(i) * 0.4) / 0.6
    if (t <= 0 || t >= 1) continue
    const ox = (hash(i + 7) - 0.5) * w * 0.9
    const oy = (hash(i + 13) - 0.5) * 50
    const px = dance ? ox + Math.sin(t * 6 + i) * 14 : ox + Math.sign(ox) * t * 60
    const py = dance ? oy - t * 40 : oy + t * t * 40 - t * 26
    c.globalAlpha = fade * (1 - t)
    c.fillStyle = [main, second, light][i % 3]
    c.beginPath()
    c.arc(px, py, (1.4 + 2.2 * hash(i + 3)) * (1 - t * 0.6), 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = fade

  // Title: readable from the first frame, settling from a slight zoom into a slanted, outlined brush stroke.
  const size = Math.min(54, (w * 0.86) / Math.max(4, title.length))
  const s = 1.16 - 0.16 * enter
  c.transform(s, 0, -0.2 * s, s, 0, 0)
  c.font = '900 ' + size + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.shadowColor = second
  c.shadowBlur = 14 + 6 * Math.sin(p * Math.PI)
  c.lineWidth = 10
  c.strokeStyle = main
  c.strokeText(title, 0, 2, w * 0.86)
  c.shadowBlur = 0
  c.lineWidth = 7
  c.strokeStyle = '#090619'
  c.strokeText(title, 0, 2, w * 0.86)
  const fill = c.createLinearGradient(0, -size / 2, 0, size / 2)
  fill.addColorStop(0, light)
  fill.addColorStop(0.32, light)
  fill.addColorStop(0.72, main)
  fill.addColorStop(1, second)
  c.fillStyle = fill
  c.fillText(title, 0, 2, w * 0.86)

  // One soft glint sweeps across the title once; it starts at the left edge, so rapid restarts do not strobe.
  const g = ease((p - 0.04) / 0.4)
  if (g > 0 && g < 1) {
    const gx = (g - 0.5) * w * 0.9
    const glint = c.createLinearGradient(gx - 36, 0, gx + 36, 0)
    glint.addColorStop(0, light + '00')
    glint.addColorStop(0.5, light + '55')
    glint.addColorStop(1, light + '00')
    c.globalCompositeOperation = 'lighter'
    c.fillStyle = glint
    c.fillText(title, 0, 2, w * 0.86)
  }
  c.restore()
}
