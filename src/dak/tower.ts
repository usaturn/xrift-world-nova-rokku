import { Mesh, Raycaster, type BufferGeometry, type Intersection } from 'three'
import { side, type City, type Reel, type XYZ } from '../build'
import { Fixture } from '../fixtures'
import { glassFraction, plateHeight, width as canvasWidth } from './art'

const lacquer = '#0b1929'
const bronze = '#866944'
const champagne = '#dfc08a'

function facade(c: City, origin: XYZ, yaw: number, width: number, upper: Reel, lower: Reel, delay: number) {
  const f = new Fixture(c, 'entrance', origin, yaw)
  const rim = width / 2 + 0.16

  // Two narrow brass mouldings separated by recessed midnight-blue lacquer.
  f.box(0, 0, 0.12, width + 0.8, width + 0.8, 0.32, '#10151d')
  f.box(0, 0, 0.29, width + 0.69, width + 0.69, 0.12, bronze)
  f.box(0, 0, 0.36, width + 0.61, width + 0.61, 0.1, lacquer)
  f.box(0, 0, 0.42, width + 0.15, width + 0.15, 0.06, champagne)
  f.box(0, 0, 0.46, width + 0.065, width + 0.065, 0.04, lacquer)
  c.dak.card(...f.p(0, 0, 0.52), width, width, yaw)
  c.dak.region(0, 1 - glassFraction, 1, 1)

  // Short mitred corner inlays and a pair of tapered lines below the screen.
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const x = s * rim
      const y = t * rim
      f.rod([x - s * 0.72, y, 0.426], [x, y, 0.426], 0.009, champagne, 6, 0.035)
      f.rod([x, y, 0.426], [x, y - t * 0.72, 0.426], 0.035, champagne, 6, 0.009)
    }
    f.rod([s * 0.21, -rim - 0.03, 0.43], [s * width * 0.33, -rim - 0.03, 0.43], 0.028, champagne, 6, 0.006)
  }
  f.button(0, -rim - 0.03, 0.41, 0.11, 0.04, champagne, 4, 0.085)

  const plaque = width * 0.68
  const rise = (plaque * plateHeight) / canvasWidth
  const crown = rim + 0.1 + rise / 2
  f.box(0, crown, 0.21, plaque + 0.25, rise + 0.23, 0.36, lacquer)
  f.box(0, crown, 0.41, plaque + 0.13, rise + 0.12, 0.075, bronze)
  c.dak.card(...f.p(0, crown, 0.49), plaque, rise, yaw)
  c.dak.region(0, 0, 1, 1 - glassFraction)

  const adWidth = width * 0.96
  const upperY = crown + rise / 2 + 0.35 + adWidth / 4
  c.panel(upper, ...f.p(0, upperY, 0.19), adWidth, adWidth / 2, yaw, undefined, delay)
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
