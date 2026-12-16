import { Batch, type City, side } from './build'
import { Fixture } from './fixtures'
import { clothingShop } from './layout'
import sheet from './boutique.json'

type Product = Exclude<keyof typeof sheet.rects, 'moon'>
type Collection = readonly [Product, Product, Product]

// Each GLB node and its nameplate share the same key and position.
export const collections = [
  ['risky', 'yugiri', 'suzunari'],
  ['tian', 'fairy', 'formality'],
] as const satisfies readonly Collection[]

function artwork(batch: Batch, key: keyof typeof sheet.rects) {
  const [u, v, width, height] = sheet.rects[key]
  batch.region(
    (u + 1) / sheet.width,
    1 - (v + height - 1) / sheet.height,
    (u + width - 1) / sheet.width,
    1 - (v + 1) / sheet.height,
  )
}

export function nameplates(products: Collection) {
  const batch = new Batch()
  products.forEach((key, i) => {
    batch.card((i - 1) * clothingShop.spacing, 0.21, 0.666, 1.35, 0.335, 0)
    artwork(batch, key)
  })
  return batch.finish()
}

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
  b.finishId = 3
  f.box(0, 1.45, -0.802, 5.36, 2.9, 0.132, onyx)
  f.box(0, 0.15, -0.07, 5.28, 0.3, 1.36, lacquer)
  f.box(0, 2.618, -0.085, 5.28, 0.22, 1.39, onyx)
  for (const s of [-1, 1]) {
    f.box(s * 2.34, 1.36, -0.124, 0.14, 2.62, 1.296, lacquer)
    for (let i = 0; i < 10; i++) f.box(s * 2.25, 1.4, 0.49 - i * 0.126, 0.045, 2.32, 0.047, i % 3 ? lacquer : brass)
  }
  for (const y of [0.065, 0.28, 2.545]) f.box(0, y, 0.616, 4.64, 0.021, 0.02, brass)
  for (let index = 0; index < 3; index++) {
    const x = (index - 1) * spacing
    const color = ['#39eaff', '#ff5575', '#bd75ff'][index]
    const w = index === 1 ? 1.75 : 1.28
    b.finishId = 2
    b.card(...f.p(x, 1.418, -0.722), w, 2.27, side, undefined, color)
    artwork(b, 'moon')
    b.finishId = 3
    for (const s of [-1, 1]) {
      f.box(x + s * w * 0.5, 1.405, -0.677, 0.033, 2.215, 0.06, brass)
    }
    f.post(x, 0.302, 0, 0.531, 0.062, onyx, 40, 0.501)
    f.post(x, 2.469, 0, 0.43, 0.056, brass, 36, 0.46)
    f.box(x, 0.21, 0.643, 1.38, 0.36, 0.036, onyx)
    b.finishId = 4
    f.post(x, 0.364, 0, 0.493, 0.011, color, 40)
    for (const s of [-1, 1]) f.box(x + s * (w * 0.5 - 0.045), 1.4, -0.653, 0.01, 2.211, 0.016, color)
    b.finishId = 5
    f.post(x, 0.375, 0, 0.478, 0.012, color, 40)
    f.post(x, 2.451, 0, 0.405, 0.018, color, 36)
    city.aura.card(...f.p(x, 0.39, 0.52), 1.96, 0.47, side, undefined, color)
    city.aura.card(...f.p(x, 2.42, 0.44), 1.96, 0.58, side, undefined, color)
  }
}
