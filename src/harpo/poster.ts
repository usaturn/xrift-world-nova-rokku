import type { Pen } from '../stream/art'

const paper = '#fff4cf',
  ink = '#091121',
  red = '#ff334e',
  mint = '#70ffdd'

// Screen-printed skyline, moon and broken transmission.
export function deadSignalArt(c: Pen) {
  c.save()
  const disc = c.createRadialGradient(0, -180, 0, 0, -100, 470)
  disc.addColorStop(0, '#ffad59')
  disc.addColorStop(0.5, red)
  disc.addColorStop(1, '#ab0048')
  c.fillStyle = disc
  c.beginPath()
  c.arc(0, 0, 302, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = ink
  for (let j = 0; j < 16; j++) c.fillRect(-310, 16 + j * 18, 650, 1 + j * 0.55)
  for (let j = 0; j < 37; j++) {
    const x = j * 31 - 650,
      y = 100 + 48 * Math.cos(j * 3) + 62 * Math.sin(j * 1.64)
    c.fillStyle = ink
    c.fillRect(x, y, 33, 264)
    c.fillRect(x + 9, y - 34, 4, 37)
    c.fillStyle = '#ff6a61'
    for (let k = 0; k < 4; k++) c.fillRect(x + 5, y + 13 + k * 22, 8 + (k % 2) * 9, 5)
  }
  c.rotate(0.15)
  const polygon = (color: string, ...points: number[]) => {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.closePath()
    c.fill()
  }
  polygon(
    ink,
    -340,
    370,
    -294,
    169,
    -153,
    97,
    -128,
    29,
    -176,
    -56,
    -198,
    -175,
    -157,
    -156,
    -170,
    -229,
    -95,
    -203,
    -71,
    -271,
    -22,
    -225,
    105,
    -279,
    88,
    -212,
    176,
    -219,
    136,
    -170,
    194,
    -160,
    156,
    -57,
    153,
    49,
    114,
    98,
    236,
    124,
    353,
    222,
    420,
    370,
  )
  polygon(
    '#267c7c',
    -142,
    -120,
    -61,
    -160,
    78,
    -148,
    131,
    -112,
    109,
    -15,
    126,
    39,
    66,
    70,
    37,
    145,
    -62,
    133,
    -106,
    43,
    -137,
    9,
  )
  polygon(mint, -143, -112, -46, -157, 92, -152, 33, -105, 56, -114, -3, -50, -99, -89, -114, -43)
  polygon('#79cab0', -87, 42, -45, 8, -9, 12, 14, 35, 45, 36, 55, 97, 4, 141, -62, 105)
  polygon(ink, -127, -73, -12, -30, -42, 4, -113, -19)
  polygon(ink, 0, -35, 127, -104, 114, -25, 29, 3)
  c.shadowBlur = 29
  c.shadowColor = red
  polygon(red, -102, -50, -36, -29, -64, -16, -96, -24)
  polygon(red, 26, -29, 100, -64, 86, -26, 38, -15)
  c.shadowBlur = 0
  polygon(ink, -25, -11, 1, 11, -30, 12)
  polygon(ink, -69, 43, -20, 26, 36, 42, 14, 116, -53, 89)
  for (let j = 0; j < 6; j++) {
    const x = -54 + j * 14,
      y = 32 + Math.abs(j - 2) * 4
    polygon(paper, x, y, x + 11, y, x + 4, y + 12 + (j % 3) * 6)
  }
  polygon('#36546c', -272, 179, -142, 113, -104, 271, -187, 202)
  polygon('#34526b', 139, 111, 256, 141, 120, 207, 161, 208, 43, 285)
  polygon(red, -32, 163, 31, 163, -8, 201, 34, 294, -59, 294, -23, 206)
  c.restore()
}
