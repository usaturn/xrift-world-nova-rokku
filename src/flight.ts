import type { Group } from 'three'
import { Batch, Screens, type Reel } from './build'

const campaign: Reel = ['adSushi', 'adGalapagos', 'adSprite']
export function flightBoard() {
  const frame = new Batch(),
    faces = new Screens()
  for (const s of [-1, 1]) {
    for (const end of [-1, 1]) frame.rod([s * 0.51, 0.28, end * 0.42], [s * 0.51, -0.25, 0], 0.011, '#a1bbbc')
    frame.box(s * 0.628, -0.55, 0, 0.023, 0.65, 0.035, '#ff922e')
    frame.box(s * 0.519, 0.276, 0.467, 0.087, 0.032, 0.043, s === 1 ? '#ff394e' : '#45feff')
    frame.box(s * 0.519, 0.276, -0.467, 0.087, 0.032, 0.043, '#ffb354')
    frame.box(0, -0.551 + s * 0.31, 0, 1.24, 0.027, 0.038, '#151928')
  }
  faces.add(campaign, 0, 0, -0.55, 0.005, 1.21, 0.605)
  faces.add(campaign, 0, 0, -0.55, -0.005, 1.21, 0.605, Math.PI)
  return { frame: frame.finish(), faces: faces.finish() }
}

export function positionDrone(flight: Group, t: number) {
  // Smooth turnarounds before the arch. Both faces of the gondola face along the street.
  const u = t * 0.29 - 0.6
  const lift = Math.max(0, -Math.sin(u)) ** 2
  flight.position.set(
    1.35 * Math.cos(u),
    5.46 + 0.16 * Math.cos(2 * u) + 0.055 * Math.sin(t * 1.87) + 1.37 * lift,
    4 + 5.51 * Math.sin(u) + 1.84 * lift,
  )
  flight.rotation.set(0.024 * Math.sin(u - 0.4), -0.22 * Math.sin(u), 0.035 * Math.cos(u - 0.7))
  return u
}
