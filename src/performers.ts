import type { City } from './build'
import { streetAmp } from './layout'
import type { Person } from './rumors/people'

export type Placement = {
  person: Person
  model: string
  role: 'north' | 'south' | 'audience' | 'band'
  x: number
  z: number
  yaw: number
}

export const streetCast: readonly Placement[] = [
  { person: 'commuter', model: '01-office', role: 'north', x: -0.76, z: 7.2, yaw: Math.PI },
  { person: 'diner', model: '02-street', role: 'south', x: 0.81, z: 5.55, yaw: 0 },
  { person: 'scout', model: '03-cyber', role: 'north', x: -0.76, z: -12.3, yaw: Math.PI },
  { person: 'oldtimer', model: '04-haori', role: 'south', x: 0.81, z: -13.95, yaw: 0 },
  { person: 'regular', model: '05-punk-m', role: 'audience', x: 2.28, z: -6.73, yaw: -1.95 },
  { person: 'fan', model: '06-punk-f', role: 'audience', x: 2.31, z: -9.53, yaw: -1.31 },
  { person: 'singer', model: '07-vocal', role: 'band', x: -3.39, z: -7.84, yaw: 1.7 },
  { person: 'guitarist', model: '08-guitar', role: 'band', x: -3.32, z: -9.42, yaw: 1.42 },
  { person: 'bassist', model: '09-bass', role: 'band', x: -3.46, z: -6.29, yaw: 1.94 },
  { person: 'keys', model: '10-keys', role: 'band', x: -3.49, z: -11.04, yaw: 1.52 },
]

// The physical amplifier stays in the street when the projections are off.
export function crowd(c: City) {
  const [ampX, , ampZ] = streetAmp
  c.solid.box(...streetAmp, '#121628')
  c.solid.rod([ampX, 0.31, ampZ + 0.26], [ampX, 0.31, ampZ + 0.32], 0.21, '#546275', 12)
  c.rain.panel('grille', ampX, 0.302, ampZ + 0.33, 0.61, 0.567, 0, '#6b6f78')
  c.signs.card(ampX + 0.01, 0.48, ampZ + 0.34, 0.46, 0.14, 0, 'cme')
  for (let i = 0; i < 8; i++) {
    const x = (i % 2 ? 1 : -1) * 2.9,
      z = -9 - i * 2.3
    const reel = (
      [
        ['adLips', 'adClean', 'adKiss'],
        ['rockSoul', 'adRecords', 'mix'],
        ['adMorning', 'delivery', 'adSushi'],
        ['adGalapagos', 'phone', 'adCar'],
        ['adBios', 'adWork', 'adCalm'],
        ['diver', 'adShow', 'adTerra'],
        ['burger', 'adBun', 'adCFC'],
        ['quiz', 'adMarionette', 'adNews'],
      ] as const
    )[i]
    // Leave the entrance and the raised lightboxes visible along both approaches.
    const y = i === 0 || i === 4 || i === 6 ? 4.82 : 3.02 + (i % 3) * 0.34
    for (const yaw of [0, Math.PI]) c.ar.add(reel, 1.1 + i * 2.57, x, y, z, 1.72, 0.86, yaw)
  }
}
