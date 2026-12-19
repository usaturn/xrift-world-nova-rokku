import { Mesh, Raycaster, type BufferGeometry, type Intersection } from 'three'
import { side, type City, type Reel, type XYZ } from '../build'
import { Fixture, art } from '../fixtures'
import { glassFraction } from './art'

const lacquer = '#491029',
  gold = '#f39c41',
  ivory = '#fff2a6',
  ruby = '#ff2458'

function facade(c: City, origin: XYZ, yaw: number, width: number, upper: Reel, lower: Reel, delay: number) {
  const f = new Fixture(c, 'entrance', origin, yaw)
  const height = width
  const rim = height / 2 + 0.16
  const crown = rim + 0.59

  // Bronze steps, enamel, an illuminated lip and a ruby at each corner.
  f.box(0, 0, 0.12, width + 0.82, height + 0.8, 0.32, '#261526')
  f.box(0, 0, 0.29, width + 0.72, height + 0.68, 0.12, gold)
  f.box(0, 0, 0.36, width + 0.58, height + 0.54, 0.1, lacquer)
  f.box(0, 0, 0.42, width + 0.16, height + 0.16, 0.06, ivory)
  c.dak.card(...f.p(0, 0, 0.52), width, height, yaw)
  c.dak.region(0, 1 - glassFraction, 1, 1)

  for (const s of [-1, 1]) {
    const x = s * (width / 2 + 0.18)
    for (const t of [-1, 1]) {
      f.button(x, t * rim, 0.43, 0.25, 0.08, gold, 4, 0.19)
      f.button(x, t * rim, 0.51, 0.16, 0.04, ruby, 4, 0.1)
      c.lamp(...f.p(x, t * rim, 0.56), 1.2, 1.2, ruby, yaw)
    }
    for (let i = -6; i <= 6; i++) {
      f.face(null, x, (i * height) / 14, 0.43, 0.1, 0.13, ivory, art.diode)
    }
    for (let i = 0; i < 3; i++) {
      // Stepped wings extend out from both sides of the nameplate.
      const span = width * (0.15 - 0.025 * i)
      f.box(s * (width * 0.365 + span / 2), crown + 0.23 - 0.205 * i, 0.25, span, 0.12, 0.24, gold)
    }
    f.box(0, s * rim, 0.43, width - 0.25, 0.05, 0.04, ruby)
  }
  // The lower rail steps down into a matching jewel between the chaser lights.
  for (let i = 0; i < 3; i++) {
    f.box(0, -rim - 0.2 - i * 0.1, 0.22, width * (0.64 - i * 0.16), 0.08, 0.25, gold)
  }
  for (let i = -12; i <= 12; i++) {
    if (i) f.face(null, (i * width) / 26, -rim, 0.47, 0.1, 0.1, ivory, art.diode)
  }
  f.button(0, -rim - 0.14, 0.36, 0.27, 0.14, gold, 4, 0.19)
  f.button(0, -rim - 0.14, 0.5, 0.16, 0.05, ruby, 4, 0.1)

  f.box(0, crown, 0.2, width * 0.76 + 0.22, 1.1, 0.44, gold)
  f.box(0, crown, 0.43, width * 0.76 + 0.1, 0.98, 0.08, lacquer)
  c.dak.card(...f.p(0, crown, 0.49), width * 0.76, 0.89, yaw)
  c.dak.region(0, 0, 1, 1 - glassFraction)

  const adWidth = width * 0.96
  c.panel(upper, ...f.p(0, crown + 1 + adWidth / 4, 0.19), adWidth, adWidth / 2, yaw, undefined, delay)
  c.panel(lower, ...f.p(0, -rim - 0.65 - adWidth / 4, 0.19), adWidth, adWidth / 2, yaw, undefined, delay + 3.6)
}

export function streetDak(c: City) {
  c.solid.box(8, 10, -50, 9, 20, 7, '#2b3751')
  facade(c, [8, 10, -46.5], 0, 8.08, ['adMarionette', 'adNews', 'adShow'], ['adBun', 'burger', 'adSushi'], 0)
  facade(c, [3.5, 10, -50], -side, 6.08, ['adUniversity', 'diver', 'adCalm'], ['adCar', 'adCat', 'mocha'], 1.8)
}

// XRift only picks objects within arm's reach. Project the two distant glass
// surfaces onto a virtual control near the user, along the exact same ray.
export function screenControl(buildings: BufferGeometry): Mesh['raycast'] {
  const probe = new Raycaster()
  const walls = new Mesh(buildings)
  const hits: Intersection[] = []
  return function (this: Mesh, ray, result) {
    probe.ray.copy(ray.ray)
    probe.far = Infinity
    hits.length = 0
    Mesh.prototype.raycast.call(this, probe, hits)
    const hit = hits[0]
    if (!hit) return
    walls.matrixWorld.copy(this.matrixWorld)
    probe.far = hit.distance
    hits.length = 0
    walls.raycast(probe, hits)
    if (hits.length) return
    hit.distance = 0.3
    ray.ray.at(hit.distance, hit.point)
    result.push(hit)
  }
}
