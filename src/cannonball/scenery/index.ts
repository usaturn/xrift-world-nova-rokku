// Scenery along the route, one module per stretch (phase 8). Everything is placed in road terms (s along the
// centerline, x across it, height above the road) through the Builder, relative to course.ts marks.
//
//   kit.ts       shared parts and the light-spot types (append only)
//   route.ts     guide boards, Ghost Gates, roadblocks, searchlight towers (whole route)
//   kisara.ts    the hideout, Kisara Tatara, the elevated road, the AR wheel          (north)
//   midnight.ts  the Midnight Road: lake, river, hills                               (north)
//   junction.ts  the Fesslar wall and gate, the gate link road, Temple Float, coast   (north)
//   undersea.ts  the undersea tunnel, ventilation tower, lighthouse, underseaCut     (south)
//   port.ts      Tateyama harbour and base                                            (south)
//   plant.ts     the coast past the base, the hydrogen plant link road                (south)
//   airport.ts   garrison, runway, approach lights, goal, terminal                    (south)
//
// Each module draws its own random numbers and exports `beams`, `radars` and `rabbits` (filled at load), which are
// joined here for Beacons.tsx.
import { Color } from 'three'
import { Builder } from '../road'
import type { SignSet } from '../signArt'
import * as airport from './airport'
import * as junction from './junction'
import * as kisara from './kisara'
import type { BeamSpot, Rabbit, RadarSpot } from './kit'
import * as midnight from './midnight'
import * as plant from './plant'
import * as port from './port'
import * as route from './route'
import * as undersea from './undersea'

export type { BeamSpot, Rabbit, RadarSpot } from './kit'
export { wheel } from './kisara'
export { underseaCut } from './undersea'
export { gateAccess } from './junction'

const modules = [kisara, midnight, junction, undersea, port, plant, airport]

/** Searchlights, lighthouse beams and airport beacons (Beacons.tsx) */
export const beams: BeamSpot[] = modules.flatMap((m) => m.beams)
/** Turning radar dishes (Beacons.tsx) */
export const radars: RadarSpot[] = modules.flatMap((m) => m.radars)
/** Sequenced flashers (Beacons.tsx) */
export const rabbits: Rabbit[] = modules.flatMap((m) => m.rabbits)

export function buildScenery(b: Builder, art: SignSet) {
  route.build(b, art)
  for (const m of modules) m.build(b, art)
}

export const moonColor = new Color('#e8eefc')
