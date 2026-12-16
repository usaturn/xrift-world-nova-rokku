import { type City, type XYZ, side } from './build'
import { Fixture } from './fixtures'
import { clothingShop } from './layout'
import { dress } from './dress'
import { jacket } from './jacket'
import { kimono } from './kimono'
import sheet from './boutique.json'

// A matching visor sits below the short jacket. The tinted lens wraps
// around to the earpieces, with a thin strip of cyan along the brow.
function visor(f: Fixture) {
  const shell = '#273358',
    silver = '#b6e8ff',
    cyan = '#4ff7ff'
  const arc = (i: number, y: number): XYZ => {
    const a = (i / 16 - 0.5) * Math.PI
    return [0.184 * Math.sin(a), y + 0.036 * Math.sin(a) ** 2, 0.197 * Math.cos(a)]
  }
  const band = (j: number): XYZ => [
    0.185 * Math.cos((j * Math.PI) / 16),
    0.801 + 0.228 * Math.sin((j * Math.PI) / 16),
    0,
  ]
  for (let i = 0; i < 16; i++) {
    const a = arc(i, 0.841),
      b = arc(i + 1, 0.841)
    f.surface(null, arc(i, 0.701), arc(i + 1, 0.701), b, a, '#0c1733', 0)
    f.rod(a, b, 0.016, silver)
    f.rod(arc(i, 0.8), arc(i + 1, 0.8), 0.007, cyan)
    f.rod(arc(i, 0.701), arc(i + 1, 0.701), 0.01, shell)
    f.rod(band(i), band(i + 1), 0.023, shell)
  }
  for (const s of [-1, 1]) {
    const ear = (x: number): XYZ => [s * x, 0.788, 0]
    f.rod(ear(0.141), ear(0.212), 0.122, shell, 16, 0.119, true)
    f.rod(ear(0.212), ear(0.229), 0.104, cyan, 16, 0.099, true)
    f.rod(ear(0.229), ear(0.246), 0.087, silver, 16, 0.065, true)
  }
}

// A single projection fills the space behind the shutter when connected.
// Finish IDs 0 and 1 belong to the moving clothes. The rest stay fixed.
export function boutique(city: City, z: number) {
  const { railX, spacing } = clothingShop
  for (const s of [-1, 1]) {
    city.shutter.panel('shutter', -5.865, 1.56, z + s * 1.32, 2.64, 3.1, side, '#acaec5', s < 0)
  }
  city.lease.card(-5.84, 1.7, z, 2.05, 0.64, side, 'rent')
  city.ads.card(-4.43, 3.64, z, 4.785, 1.16, side, 'shop')
  city.aura.card(-4.39, 3.64, z, 7.2, 2.64, side, undefined, '#ff1695')

  const f = new Fixture(city, 'boutique', [railX, 0, z], side)
  const b = f.batch
  const lacquer = '#27152e',
    brass = '#dda362',
    onyx = '#100f22'
  function panel(
    key: keyof typeof sheet.rects,
    x: number,
    y: number,
    depth: number,
    w: number,
    h: number,
    tint: string,
  ) {
    const [u, v, width, height] = sheet.rects[key]
    b.finishId = 2
    b.card(...f.p(x, y, depth), w, h, side, undefined, tint)
    b.region(
      (u + 1) / sheet.width,
      1 - (v + height - 1) / sheet.height,
      (u + width - 1) / sheet.width,
      1 - (v + 1) / sheet.height,
    )
  }

  b.finishId = 3
  f.box(0, 1.45, -0.802, 5.36, 2.9, 0.132, onyx)
  f.box(0, 0.15, -0.07, 5.28, 0.3, 1.36, lacquer)
  f.box(0, 2.618, -0.085, 5.28, 0.22, 1.39, onyx)
  for (const s of [-1, 1]) {
    f.box(s * 2.34, 1.36, -0.124, 0.14, 2.62, 1.296, lacquer)
    for (let i = 0; i < 10; i++) f.box(s * 2.25, 1.4, 0.49 - i * 0.126, 0.045, 2.32, 0.047, i % 3 ? lacquer : brass)
  }
  for (const y of [0.065, 0.28, 2.545]) f.box(0, y, 0.616, 4.64, 0.021, 0.02, brass)
  for (const [index, key] of (['jacket', 'kimono', 'dress'] as const).entries()) {
    const x = (index - 1) * spacing
    const color = ['#39eaff', '#ff5575', '#bd75ff'][index]
    const w = index === 1 ? 1.75 : 1.28
    panel('moon', x, 1.418, -0.722, w, 2.27, color)
    b.finishId = 3
    for (const s of [-1, 1]) {
      f.box(x + s * w * 0.5, 1.405, -0.677, 0.033, 2.215, 0.06, brass)
    }
    f.post(x, 0.302, 0, 0.531, 0.062, onyx, 40, 0.501)
    f.post(x, 2.469, 0, 0.43, 0.056, brass, 36, 0.46)
    f.box(x, 0.174, 0.623, 0.94, 0.202, 0.036, onyx)
    panel(key, x, 0.174, 0.645, 0.901, 0.189, '#ffffff')
    b.finishId = 4
    f.post(x, 0.364, 0, 0.493, 0.011, color, 40)
    for (const s of [-1, 1]) f.box(x + s * (w * 0.5 - 0.045), 1.4, -0.653, 0.01, 2.211, 0.016, color)
    b.finishId = 5
    f.post(x, 0.375, 0, 0.478, 0.012, color, 40)
    f.post(x, 2.451, 0, 0.405, 0.018, color, 36)
    city.aura.card(...f.p(x, 0.39, 0.52), 1.96, 0.47, side, undefined, color)
    city.aura.card(...f.p(x, 2.42, 0.44), 1.96, 0.58, side, undefined, color)
    b.finishId = 0
    const garment = new Fixture(city, 'boutique', f.p(x, 0, 0), side)
    if (key === 'jacket') {
      jacket(garment)
      visor(garment)
    } else if (key === 'kimono') kimono(garment)
    else dress(garment)
  }
}
