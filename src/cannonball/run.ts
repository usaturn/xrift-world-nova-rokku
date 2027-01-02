import { newChase, canPulse, pursue } from './reverse'
import { drivingAdvice } from './advice'
import {
  enabled as snatchEnabled, extraTake, fullTake, rushReward, scanned, snatch, snatchRecord, speedMemory,
  tiers as snatchTiers, type SnatchTier,
} from './snatch'
import { allowsNitroBoost, comboTarget, heatLimit, jobs, unmetJobCondition, type Job } from './jobs'
import { radioVoice } from './dialogue'
// Cannonball game rules (design spec, chapter 2). Pure logic on road coordinates (s along the course,
// x lateral, + = right): no React, no XRift, no scene (the plant link road's track and marks come from road.ts and
// course.ts). One RunView is mutated in place every tick and read by the HUD, the AR tags, the renderers and the sound.
import { cannonballBonuses, cannonballModeInfo, isCannonballMode, type StarMode } from '../stars'
import { cityCourse, inCity, enter, leave, gateS, fromMain, detourSeconds, mergeS, entryCue, exitCue, turnS } from './fessler'
import { forkS } from './fesslerLinks'
import {
  availableStyles, baseSetup, canAcceptJob, freshProfile, playsIgnition, stealthTitle, thresholds, trial, type Profile, type Setup,
} from './records'
import { marks } from './course'
import { armyRewards, escapeGap, narukami, tumbler, tumblerTarget, updateJet } from './tumbler'
import type { Skin } from './models'
import { spurLength, spurRoadAt, type SpurRoad } from './road'
import { bossLines, chats, modeLines, sectionLines, voices, type BossKey, type Chat, type ChatKey, type Voice } from './radio'
import {
  blakkHound,
  carSize,
  cityCopperMultiplier,
  guardRadius,
  cutFrozen,
  cutTiming,
  cutLength,
  darkTumbler,
  heatNames,
  keepRate,
  midnightLightBeats,
  reach,
  sideGap,
  type ActionHint,
  type Car,
  type CarKind,
  type CarRole,
  type Course,
  type CourseEvent,
  type CrewView,
  type Ending,
  type FeedLine,
  type GangView,
  type Grade,
  type Look,
  type PopupKind,
  type Rank,
  type Result,
  type RoadFrame,
  type RunView,
  type SectionId,
  type Side,
} from './types'

export type Cue =
  | 'count'
  | 'go'
  | 'lock'
  | 'snatch'
  | 'highSpeed'
  | 'reach300'
  | 'kaze'
  | 'perfect'
  | 'near'
  | 'combo'
  | 'clamp'
  | 'drain'
  | 'empty'
  | 'jackpot'
  | 'miss'
  | 'crash'
  | 'bump'
  | 'scrape'
  | 'checkpoint'
  | 'stealth'
  | 'section'
  | 'nitro'
  | 'heat'
  | 'warning'
  | 'jet'
  | 'guardLock'
  | 'guardShot'
  | 'takedown'
  | 'tick'
  | 'goal'
  | 'unlock'
  | 'gateOpen'
  | 'wrecked'
  | 'busted'
  | 'timeup'
  // Added by core: a car swishing past (strength = side, -1 left .. 1 right) and a jamming burst
  | 'pass'
  | 'jam'
  // Added by limits: the gang shows up, a horn (strength = side), an engine roar (side), the toll is taken
  | 'limits'
  | 'honk'
  | 'roar'
  | 'toll'
  // Added by shinsei: 新星狂走會 rolls up (a call and the horn tune), a rev call (side), a ram on the player (side),
  // and the head's transmission
  | 'crew'
  | 'call'
  | 'slam'
  | 'boss'
  // Added by kaze: a cut begins (the veil falls)
  | 'cut'

/** What the driver asks for this frame. `look`: gaze yaw relative to the road (radians, + = right), or null */
export type Controls = { forward: number; right: number; nitro: boolean; look: number | null }

export type PreviewStyle = 'reverse' | 'fessler' | 'chorus' | 'hound'

export type RunOptions = {
  previewStyle?: PreviewStyle
  setup?: Setup
  profile?: Profile
  now?: () => number
  random?: () => number
  /** The cockpit camera can rule out crashes outside the driver's field of view. */
  inView?: (course: Course, car: Car) => boolean
  /** Development: start the race at this distance instead of the garage, with 45 s on the clock */
  from?: number
  /** Development preview starting just after a successful military checkpoint. */
  previewTumbler?: boolean
}

// ---------------------------------------------------------------------------
// Tuning: every number the rules use, in one place
// ---------------------------------------------------------------------------

// RunView uses a 0..1 gauge. Set costs and rewards in cells so capacity changes don't rescale them.
export const nitroCells = 16
const chargePerCell = 1 / nitroCells

export const tuning = {
  /** Seconds for the two camera shots introducing a pursuer or gang. */
  introSeconds: 3.2,
  /** m/s: full throttle (stick forward), cruise (stick neutral), nitro */
  full: 70,
  cruise: 60,
  boost: 86,
  /** m/s²: nitro acceleration, slowing down to the target, braking */
  boostAccel: 36,
  overspeed: 6,
  brake: 24,
  /** Lateral target speed = right × (steer + steerGain × min(v / full, 1)), at most lateralAccel m/s² */
  steer: 4.5,
  steerGain: 4.5,
  lateralAccel: 45,
  /** Visual heading offset (radians) */
  yawLimit: (4 * Math.PI) / 180,
  wallDrag: 10,
  wallDamage: 0.06,
  wallBreaksCombo: 0.5,
  /** Top speed × (1 - damageSlow × damage) */
  damageSlow: 0.15,
  /** Scale collision damage. The border guard deals a fixed share of maximum body. */
  damageScale: 0.5,
  guardShotDamage: 0.5,
  /** Body repaired at a Ghost Gate: `amount` for a transfer of `standard` C (× payoutScale), in proportion, at most `max`.
   *  Nothing is repaired when nothing is held */
  dakRepair: { standard: 40, amount: 0.4, max: 1 },
  countdown: 3,
  /** The exit keys and standing up close the result immediately. Delay the click, mobile interact or VR trigger
   *  so the last action of the run doesn't skip the result. */
  skipAfter: 2,
  popupLife: 2.6,
  /** Least seconds between two marks of the run's hidden mode (《突破》 and the rest): its effect may fire every frame */
  modeFlash: 1.5,
  /**
   * The comms log (radio.ts): max lines kept in view.feed (older ones stay until pushed out), seconds a line stays
   * active on view.radio, least seconds between two lines going on the air (urgent ones cut in), least seconds between
   * two lines of the traffic, and seconds a line may wait before it is stale (a line of the traffic, any other line)
   */
  feed: { max: 5, life: 6, gap: 1.2, lowGap: 4, stale: 2.5, wait: 5 },
  capacity: 56,
  spawnAhead: [410, 450] as [number, number],
  despawnBehind: 80,
  goldTruckPay: 2,
  scan: { ahead: 120, behind: 10, side: 9.5, rate: 0.67, gaze: 2.5, drone: 0.5 },
  gazeCone: (15 * Math.PI) / 180,
  lock: { behind: 6, ahead: 80, side: 8, ratio: 1.3, hold: 0.3 },
  combo: { window: 4, late: 3.5, judgment: cannonballBonuses.comboSeconds, pass: 0.3 },
  tether: { limit: 3, long: 4, flight: 0.15, cooldown: 0.4, miss: 0.3, drainSounds: 12 },
  nitro: {
    start: 5 * chargePerCell,
    tap: chargePerCell,
    min: chargePerCell,
    /** Seconds per tap and maximum seconds remaining. */
    burn: 2.25,
    bank: 4.5,
    /** Charge spent or recovered per second. */
    hold: (3.4 / 4.5) * chargePerCell,
    slipstream: 0.8 * chargePerCell,
    jam: 2.5 * chargePerCell,
    skim: 0.5 * chargePerCell,
    gate: chargePerCell,
    stealth: chargePerCell,
    takedown: 2.5 * chargePerCell,
    gainLife: 1.35,
    gainMax: 2,
  },
  /** Metres around the player reached by a jam or 《突破》 */
  jamRadius: 12,
  heatRank: { red: 0.5, yellow: 1, green: 1.3, white: 1.6 } as Record<Rank, number>,
  heatHold: 4,
  heatDecay: 0.08,
  /** Driving seconds before BLAKK HOUND can replace a lost unit or start another chase. */
  houndDelay: { replacement: 4, restart: 6 },
  /** Report a nearby crash within one driving second, including both the subtitle and audio queues. */
  houndCall: { ahead: 60, window: 1 },
  jackpot: 40,
  /** Skim gap in 《神の御言葉》, or in 《天罰》 while boosting */
  wideSkim: 2.4,
  /** Scales every payout. Lower it if the shared bank fills too fast (spec 2.16) */
  payoutScale: 1,
  /** The street gang LIMITS (added by limits) */
  limits: {
    /** m/s: the pack's top speed (nitro outruns it, full throttle does not), the leaving roar, accel / brake (m/s²) */
    top: 75,
    leave: 84,
    /** m/s: catching up when left behind, and while the player burns nitro */
    chase: 80,
    boosted: 72,
    accel: 7,
    brake: 14,
    /** Tailgating gap (m, bumper to bumper) and seconds between nudges */
    gap: 1.6,
    nudge: [3.5, 6] as [number, number],
    /** A member this far behind (m) for `lose` seconds gives up; before it has met the player, `far` */
    shake: 40,
    far: 150,
    lose: 1.2,
    /** Seconds of harassment before the pack gets bored and leaves */
    harass: 32,
    /** Pressure per second with one member on the player, per extra member, falling when none is close */
    rise: 0.05,
    extra: 0.03,
    fall: 0.1,
    /** Pressure per nudge from behind, per side bump, per ram while tethered */
    bump: 0.07,
    side: 0.05,
    ram: 0.04,
    /** Share of the held copper the pack takes when pressure reaches 1 (at least tollMin), and the damage */
    toll: 0.4,
    tollMin: 6,
    tollDamage: 0.12,
    /** Closing speed (m/s) at which a tailgater rear-ending a braking player wrecks itself, or one hitting traffic */
    brakeCheck: 7,
    smash: 8,
    /** Shoves from the player that knock a member out */
    dents: 3,
    /** 限界突破: rear reach and side gap in metres, minimum share of a full wallet drained per second. */
    jobTether: { behind: 50, gap: 4, drain: 1.5 },
    /** Heat per second while the pack is on the player (the noise draws BLAKK HOUND) */
    heat: 0.03,
  },
  /** The biker union 新星狂走會 (added by shinsei): slow, rolling across the lanes, out to break the car, not to rob it */
  shinsei: {
    /** m ahead of the player where the wall appears, and m/s it rolls at (about 95 km/h) */
    spawn: 300,
    pace: 26.5,
    /** Weave of each wall rider round its lane (m) and its rate (rad/s) */
    weave: 1.05,
    weaveRate: 2.1,
    /** The wall rider nearest the player's line slides across to block when the player is this close behind (m),
     *  at most `reach` m off its lane, and the wall turns to face the player (rolling) from `engage` m */
    block: 34,
    reach: 1.6,
    engage: 75,
    /** Top speeds (m/s): raiders (the player's full throttle outruns them, barely), the berserk truck, the queen, leaving */
    raider: 68,
    hans: 62,
    queen: 82,
    leave: 80,
    /** Damage per ram (before damageScale): raider, ハンス, キャサリン; side shoves to knock a car over (a bike: 1) */
    hit: 0.1,
    hansHit: 0.18,
    queenHit: 0.12,
    dents: 2,
    hansDents: 4,
    queenDents: 3,
    /** Body damage the riders may do in all (after damageScale) before they are satisfied and leave; never past 0.9 */
    harm: 0.4,
    /** Seconds into the rolling before キャサリン comes up from behind (at once after an early breach), and the least
     *  seconds she keeps at it after the breach and after she came */
    queenAt: 3,
    queenAfter: 6,
    queenStay: 13,
    /** A wall rider this far (m) behind the player has been passed; seconds of rolling before they give up */
    breach: 12,
    life: 40,
    /** Copper per rider taken down (plus half its cash, +12 for a named rider), for the breach (+4 per down), all down */
    down: 4,
    breachPay: 12,
    smashPay: 20,
    /** Seconds the head's line stays on his plate, and least seconds between his lines about hits */
    bossLife: 4.6,
    bossHit: 8,
  },
}

/** Kept for the renderers: top speeds in m/s */
export const topSpeed = tuning.full
export const boostSpeed = tuning.boost
/** 《脱出》: nitro adds twice the speed over full throttle, reached in the same time */
export const nitroSurge = (mode: StarMode) => (mode === 'escape' ? 2 : 1)
/** 《脱出》: nitro burns three times as long (both taps and holding) */
export const nitroDuration = (mode: StarMode) => (mode === 'escape' ? cannonballBonuses.nitroDuration : 1)
/** The same close pass multiplies skim earnings and tether drain speed. */
export const neuroMultiplier = (mode: StarMode) => (mode === 'oracle' ? cannonballBonuses.neuro : 2)
/** m/s: the speed nitro drives toward on an undamaged car */
export const boostTop = (mode: StarMode) => tuning.full + nitroSurge(mode) * (tuning.boost - tuning.full)

/** Count only the part that fits, even if a boost spends it before the next HUD paint. */
export function refillNitro(view: RunView, amount: number, source: string) {
  const before = view.nitro
  view.nitro = Math.min(1, before + amount)
  const gained = view.nitro - before
  if (gained <= 1e-6) return
  const last = view.nitroGains[view.nitroGains.length - 1]
  if (last && last.source === source && last.age < 0.25) {
    last.amount += gained
    last.age = 0
  } else {
    view.nitroGains.push({ source, amount: gained, age: 0 })
    if (view.nitroGains.length > tuning.nitro.gainMax) view.nitroGains.shift()
  }
}

/** Use run time so both readouts freeze during a pause or course cut. */
export function ageReadouts(view: RunView, dt: number) {
  for (const gain of view.nitroGains) gain.age += dt
  while (view.nitroGains.length && view.nitroGains[0].age > tuning.nitro.gainLife) view.nitroGains.shift()
  for (const line of view.feed) line.age += dt
  const newest = view.feed[view.feed.length - 1]
  view.radio = newest && newest.age <= tuning.feed.life ? newest : null
}

type KindSpec = {
  /** m/s range before the section's pace */
  speed: [number, number]
  cash: [number, number]
  /** Copper per skim (0 = cannot be skimmed) */
  skim: number
  /** Copper per second through a tether */
  drain: number
  tetherHeat: number
  /** Lateral speed while changing lanes (m/s) */
  steer: number
}

export const kinds: Record<CarKind, KindSpec> = {
  compact: { speed: [22, 28], cash: [2, 4], skim: 1, drain: 5, tetherHeat: 0.15, steer: 2.4 },
  sedan: { speed: [24, 31], cash: [4, 7], skim: 1, drain: 6, tetherHeat: 0.15, steer: 2.8 },
  limo: { speed: [27, 33], cash: [12, 20], skim: 2, drain: 9, tetherHeat: 0.3, steer: 1.8 },
  truck: { speed: [18, 23], cash: [6, 10], skim: 2, drain: 6, tetherHeat: 0.15, steer: 1.3 },
  armored: { speed: [26, 26], cash: [40, 40], skim: 0, drain: 8, tetherHeat: 0.4, steer: 1.4 },
  bike: { speed: [32, 40], cash: [1, 3], skim: 1, drain: 4, tetherHeat: 0.1, steer: 4.5 },
  police: { speed: [28, 32], cash: [0, 0], skim: 0, drain: 0, tetherHeat: 0, steer: 5.5 },
  limits: { speed: [60, 66], cash: [14, 22], skim: 3, drain: 10, tetherHeat: 0.1, steer: 5 },
}

/** Police tiers: BLAKK HOUND highway patrol, armored unit, N◎VA army Dark Tumbler */
const tiers = [
  { top: 76, threat: 0.45, name: blakkHound, sub: '追跡車接近' },
  { top: 64, threat: 0.6, name: '機装対策課', sub: '重装甲車 前方' },
  { top: tumbler.top, threat: 0.9, name: darkTumbler, sub: 'BH撤退　N◎VA軍が単独追跡' },
]
/** Pursuers allowed at each wanted level */
const pursuitCap = [0, 1, 1, 2, 3, 3]

export function pursuingHound(car: Car) {
  return car.active && car.kind === 'police' && car.tier !== 2 && car.role === 'pursuit'
}

type Traffic = Exclude<CarKind, 'police' | 'limits'>
/** The vehicles parked across a roadblock's closed lanes (Hazards.tsx draws them) */
export type Barricade = 'police' | 'apc' | 'jeep'
type Zone = {
  density: number
  pace: number
  mix: Record<Traffic, number>
  patrol: 0 | 1
  /** Army ground: military trucks, natural cooling stops at 1, 0.8 HEAT on a barricade hit */
  army: boolean
  /** Later half of the route: the combo window is tuning.combo.late */
  late: boolean
  /** Rush hour on the last 30% of the section: traffic thickens to 24 cars/km */
  rush: boolean
  /** Phase 8: shares of the traffic trucks dressed as a skin (design 8.7 3); the rest stay plain trucks */
  skins: Partial<Record<Skin, number>>
  /** Phase 8: who parks across a roadblock here (design 8.4) */
  barricade: Barricade
}
const mix = (compact: number, sedan: number, limo: number, truck: number, armored: number, bike: number) => ({
  compact,
  sedan,
  limo,
  truck,
  armored,
  bike,
})
/** Cars per km across the four lanes, speed factor, kind ratios and patrols (spec 2.14, 2.12) */
// Trucks: hydrogen tankers on the trunk road down to the plant, army trucks around the base, airport buses past the
// plant branch (the base's trucks use the airport's shares from marks.plantJunction on).
const zones: Record<SectionId, Zone> = {
  kisara: { density: 16, pace: 0.85, mix: mix(5, 4, 1, 1, 0, 1), patrol: 0, army: false, late: false, rush: false, skins: {}, barricade: 'police' },
  midnight: { density: 18, pace: 1.1, mix: mix(2, 4, 1, 3, 0, 1), patrol: 0, army: false, late: false, rush: true, skins: {}, barricade: 'police' },
  trunk: { density: 22, pace: 1, mix: mix(2, 3, 3, 1, 0, 0), patrol: 1, army: false, late: false, rush: false, skins: { tanker: 0.45 }, barricade: 'police' },
  temple: { density: 14, pace: 1.05, mix: mix(1, 3, 4, 1, 0, 2), patrol: 0, army: false, late: true, rush: false, skins: { tanker: 0.45 }, barricade: 'police' },
  undersea: { density: 20, pace: 1, mix: mix(2, 3, 1, 4, 0, 0), patrol: 1, army: false, late: true, rush: false, skins: { tanker: 0.45 }, barricade: 'police' },
  base: { density: 22, pace: 1, mix: mix(2, 2, 1, 4, 1, 0), patrol: 1, army: true, late: true, rush: false, skins: { tanker: 0.3, mtruck: 0.4 }, barricade: 'apc' },
  airport: { density: 24, pace: 0.9, mix: mix(1, 3, 2, 4, 1, 0), patrol: 1, army: true, late: true, rush: false, skins: { bus: 0.5, mtruck: 0.2 }, barricade: 'jeep' },
}

// At full throttle the player closes 100 m on a limo in about 2.5 s, inside the 4 s combo window.
const cityTraffic: Zone = { ...zones.trunk, density: 10, mix: mix(2, 3, 8, 1, 0, 0), patrol: 0, skins: {} }

export function heatName(view: RunView, level: number) {
  return view.setup?.style === 'fessler' && inCity(view.s) ? '公国警戒' : heatNames[level]
}

/** Body repaired at a Ghost Gate for `held` C transferred: proportional, capped by the damage and `dakRepair.max`; 0 if nothing is held */
export function dakRepairFor(held: number, damage: number) {
  if (held <= 0) return 0
  const { standard, amount, max } = tuning.dakRepair
  return Math.min(damage, max, (amount * held) / (standard * tuning.payoutScale))
}

/** Who parks across a roadblock at s (Hazards.tsx) */
export function barricadeAt(course: Course, s: number): Barricade {
  return zones[course.sectionAt(s).id].barricade
}

/** Phase 8: the hydrogen plant link road. Tankers leave the leftmost lane at its first point (design 8.7 3) */
const plantSpur = marks.plantSpur
/** m/s on the link road; the tanker sent over the road crosses when the player is `lead` m short of the crossing */
const spurTune = { speed: 21, lead: 125, signal: 350 }

/** Where the plant link road passes over the middle of the player's carriageway: metres along it, and the road's s there */
function spurCrossing() {
  const spot: SpurRoad = { s: 0, x: 0, up: 0 }
  const end = spurLength(plantSpur)
  for (let d = 0; d < end; d += 1) if (spurRoadAt(plantSpur, d, spot).x >= 0 && spot.up > 3) return { d, s: spot.s }
  return { d: end, s: plantSpur[plantSpur.length - 1][0] }
}

/** Bit of each traffic key in Vehicle.voiced: a car answers each kind of thing at most once */
const civBits = new Map<ChatKey, number>(
  (Object.keys(chats) as ChatKey[]).filter((key) => chats[key].who.side === 'civilian').map((key, i) => [key, i]),
)

export const grades = Object.entries(thresholds) as [Grade, number][]

function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16),
    pb = parseInt(b.slice(1), 16)
  const channel = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t)
  return '#' + ((channel(16) << 16) | (channel(8) << 8) | channel(0)).toString(16).padStart(6, '0')
}

/** Fills in any course member that course.ts does not provide yet, in place. Returns the same course */
export function complete(course: Course): Course {
  const c = course as Partial<Course> & Pick<Course, 'sections' | 'frame' | 'laneX' | 'length' | 'sectionAt'>
  c.pre ??= 320
  c.post ??= 560
  c.sample ??= (s: number, out: RoadFrame) => c.frame(s, out)
  c.checkpoints ??= []
  c.startClock ??= 40
  c.events ??= []
  c.garage ??= { s: -30, x: c.laneX(1) }
  c.lookAt ??= (s: number, out: Look) => {
    const list = c.sections
    let i = list.findIndex((section) => s < section.end)
    if (i < 0) i = list.length - 1
    const here = list[i]
    let other = here,
      t = 0
    if (i > 0 && s < here.start + 150) {
      other = list[i - 1]
      t = 0.5 - (s - here.start) / 300
    } else if (i < list.length - 1 && s > here.end - 150) {
      other = list[i + 1]
      t = 0.5 - (here.end - s) / 300
    }
    out.background = mixHex(here.look.background, other.look.background, t)
    out.fog = mixHex(here.look.fog, other.look.fog, t)
    out.accent = mixHex(here.look.accent, other.look.accent, t)
    out.density = here.look.density * (1 - t) + other.look.density * t
    return out
  }
  return course
}

/** The goal's name on the XYZ popup and the result screen: the last section's caption */
export function goalCaption(course: Course) {
  return course.sections[course.sections.length - 1].caption
}

/** Lateral offset (m) of searchlight k's beam on the road at run time t (spec 2.15) */
export function beamX(k: number, t: number) {
  return 7 * Math.sin((2 * Math.PI * t) / 3.2 + 1.3 * k)
}

/** Searchlight towers of an event: s = start + 75 + 150k while < end */
export function towers(event: CourseEvent) {
  const list: number[] = []
  for (let s = event.start + 75; s < event.end; s += 150) list.push(s)
  return list
}

// ---------------------------------------------------------------------------
// Run state
// ---------------------------------------------------------------------------

export type { Paint } from './types'

export type Vehicle = Car & {
  snatched?: boolean
  length: number
  width: number
  lane: number
  goal: number
  /** Lateral velocity (m/s) and body yaw offset from the road (radians) for the renderers */
  lat: number
  yaw: number
  desired: number
  /** Seconds to the next voluntary lane change, and seconds of blinking left before moving */
  restless: number
  warn: number
  /** Escorts: the transport they guard */
  ward: number
  /** Player-relative s on the previous tick, to catch overtakes */
  dx: number
  /** Seconds since the player last touched this car */
  touched: number
  /** Pursuers: order of arrival and job (0 pins, 1 boxes in ahead, 2+ pins the other side) */
  slot: number
  rank: number
  /** Side a pursuer works (+1 right of the player, -1 left) */
  side: number
  /** Seconds left: spinning out after a takedown, reacting to a tether, jammed */
  spin: number
  react: number
  jammed: number
  /** Lateral speed imparted by the Tumbler when it knocks traffic aside. */
  knockback?: number
  /** Seconds left to pull over. Already inactive for collisions, arrests, radar and sirens. */
  withdrawing: number
  /** Armored transports: seconds to the next ram while tethered */
  ram: number
  /** Speed when a reaction started */
  base: number
  /** Phase 8: a truck dressed as another vehicle (hydrogen tanker, army truck, airport bus); rules stay the truck's */
  skin?: Skin
  /** Phase 8: takes the hydrogen plant link road (marks.plantSpur) instead of staying on the road */
  exit?: boolean
  /** Phase 8: height above the road surface (m) while on a link road */
  lift?: number
  /**
   * Phase 8: on the plant link road: metres driven along it and the lateral offset left over from the lane it came
   * from (eased out over the first stretch). No snatches or tethers; no collisions once off the lanes (offRoad)
   */
  spur?: { d: number; shift: number }
  /** Payout factor (gold truck 2) and tether limit (s) */
  pay: number
  limit: number
  /**
   * LIMITS: 0 tailgates, 1 rides alongside leaning in, 2 cuts in ahead and brake-checks, 3 hangs back (the head),
   * -1 drops back beaten or shaken off, -2 roars away ahead, -3 out of the event
   */
  job: number
  /** LIMITS: step within the job, seconds in it, seconds to the next horn */
  stage: number
  timer: number
  honk: number
  /** LIMITS: seconds spent far behind, whether it has reached the player, shoves taken from the player */
  lost: number
  met: boolean
  dents: number
  /** 新星狂走會: lane it rolls in, its place in the formation (m from the wall's line), weave phase, lunge aim (x) */
  home: number
  offset: number
  weave: number
  aim: number
  /** Added by messages: the traffic keys this car's driver already answered (bits from civBits) */
  voiced: number
}

export type Loot = { car: number; kind: 'cash' | 'case'; count: number; id: number }

export type IntroKind = 'hound' | 'limits' | 'shinsei' | 'guard' | 'tumbler'
type Intro = { kind: IntroKind; progress: number }

export type Run = {
  course: Course
  view: RunView
  /** The same objects as view.cars, with the AI state the renderers need */
  cars: Vehicle[]
  /** Player's lateral velocity, heading offset (+ = turning right), and effects for the car body */
  car: { lat: number; yaw: number; braking: boolean; scraping: number; shake: number; spin: number }
  /** Seconds since the run ended, or -1 */
  ended: number
  /** Seconds since the run was created; searchlights and other clocks follow it */
  t: number
  /** Progress from 0 to 1. The race waits for all introductions, even on simultaneous arrivals. */
  readonly intro: Intro | null
  finishIntro(): void
  /** Cash and cases flying from a car to the player, newest last (Loot.tsx consumes them) */
  loot: Loot[]
  begin(): void
  tick(dt: number, controls: Controls): void
  /**
   * Tap / click / trigger: skip the result, tether, jam or nitro (spec 2.8); while paused, only resume.
   * `nitro: false` (a PC click) leaves out the nitro, its MISS and its empty sound
   */
  action(nitro?: boolean): void
  /**
   * While paused, tick() freezes the clock, countdown, AI, popups and comms log. action() only resumes the run.
   * Mirrored on view.paused.
   */
  paused: boolean
  /** Pause or resume. Only the countdown and the race pause; on the result screen and after it, nothing happens */
  togglePause(): void
  quit(): void
  /** Raise a popup from outside the rules (boarding hints) */
  say(kind: PopupKind, text: string, sub?: string): void
  /** True once the player skipped the result (click, mobile interact, VR trigger) or quit; it never closes by itself */
  done(): boolean
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const approach = (v: number, target: number, rate: number) =>
  v < target ? Math.min(target, v + rate) : Math.max(target, v - rate)
const player = carSize.player

export function createRun(
  course: Course,
  bank: number,
  mode: StarMode,
  emit: (cue: Cue, strength?: number) => void,
  options: RunOptions = {},
): Run {
  complete(course)
  const profile = options.profile ?? freshProfile()
  const style = options.setup?.style ?? 'normal'
  const preview = import.meta.env.DEV ? options.previewStyle : undefined
  const unlocked = availableStyles(profile)
  const selected = preview === 'chorus' || preview === 'hound' ? 'normal' : preview ?? (unlocked.includes(style) ? style : 'normal')
  const gateUnlocked = selected === 'fessler' || (selected === 'normal' && unlocked.includes('fessler'))
  let cityActive = false
  let traversed = false
  // A point preview can start on the other side of the fork. Otherwise the
  // route is decided on the road, even when the driver chose guidance at the shop.
  if (selected === 'fessler' && options.from !== undefined && options.from > forkS) {
    course = cityCourse(course, () => cityActive)
  }
  // The spur geometry is sampled on the original road. Convert its s, like the mainline landmarks,
  // only when comparing with the race odometer or positioning a vehicle.
  const raceS = (s: number) => course.fessler ? fromMain(s) : s
  function landmarks() {
    const [tunnelIn, tunnelOut] = marks.undersea.map(raceS)
    const [baseFrom, baseTo] = marks.base.map(raceS)
    const plantExit = raceS(plantSpur[0][0])
    const plantJunction = raceS(marks.plantJunction)
    const plantCut = course.cuts.find(cut => cut.at === plantJunction)
    return { tunnelIn, tunnelOut, baseFrom, baseTo, plantExit, plantJunction, plantCut }
  }
  let route = landmarks()
  const timer = trial(profile, options.now ?? (() => performance.now()))
  const random = options.random ?? Math.random
  const between = ([lo, hi]: [number, number]) => lo + random() * (hi - lo)
  const integer = ([lo, hi]: [number, number]) => lo + Math.floor(random() * (hi - lo + 1))
  const chase = selected === 'reverse' ? newChase() : undefined
  if (chase) mode = undefined
  const duel = selected === 'duel'
  const requestedJob = options.setup?.job
  const job = !chase && requestedJob && canAcceptJob(profile, requestedJob) && (requestedJob !== 'army' || duel)
    ? requestedJob : undefined
  const limitsJob = job === 'limits'
  const boostAllowed = allowsNitroBoost(job)
  const advice = drivingAdvice(profile, job, tuning.heatHold)
  // Let the event pay out before settling the run. One input or collision can award several bonuses.
  let completed: Job | undefined
  // The encounter is cleared long before the tally. Keep the count at the end of the fight.
  let remainingRivals: number | undefined
  let goldBlocked = false
  function completeJob(id: Job) {
    if (job === id) completed = id
  }
  let holds = 0
  const risk = () => [1, 1.25, 1.5, 2, 3, 4, 5][Math.min(6, holds)]
  const invincible = mode === 'invincible'
  const surge = nitroSurge(mode)
  const burnScale = nitroDuration(mode)
  const neuroScale = neuroMultiplier(mode)
  const nitroTop = chase ? narukami.top : boostTop(mode)
  // 《突破》: nitro clears nearby traffic (breakout), and closed lanes do no harm (roadblock).
  const breakthrough = mode === 'breakthrough'
  let checkpoints = course.checkpoints
  const garage = course.garage

  const cars: Vehicle[] = Array.from({ length: tuning.capacity }, (_, id) => ({
    id,
    kind: 'sedan',
    s: 0,
    x: 0,
    speed: 0,
    cash: 0,
    scan: 0,
    locked: false,
    hit: Infinity,
    threat: 0,
    active: false,
    role: 'traffic',
    tier: 0,
    blink: 0,
    full: 0,
    skimmed: false,
    length: 4,
    width: 2,
    lane: 0,
    goal: 0,
    lat: 0,
    yaw: 0,
    desired: 0,
    restless: 0,
    warn: 0,
    ward: -1,
    dx: 0,
    touched: Infinity,
    slot: 0,
    rank: 0,
    side: 1,
    spin: 0,
    react: 0,
    jammed: 0,
    withdrawing: 0,
    ram: 2,
    base: 0,
    paint: 'plain',
    pay: 1,
    limit: tuning.tether.limit,
    job: 0,
    stage: 0,
    timer: 0,
    honk: 0,
    lost: 0,
    met: false,
    dents: 0,
    home: 0,
    offset: 0,
    weave: 0,
    aim: 0,
    voiced: 0,
  }))
  const stealth = { peak: 0, eligible: true, stolen: false, streak: 0, best: 0 }
  let heatQuiet = 0
  const view: RunView = {
    gateUnlocked,
    turnRight: false,
    phase: 'boarding',
    chase,
    setup: {
      ...(options.setup ?? baseSetup), style: selected, job,
      remix: playsIgnition(profile, options.setup),
    },
    countdown: tuning.countdown,
    elapsed: 0,
    clock: course.startClock,
    s: garage.s,
    x: garage.x,
    speed: 0,
    maxSpeed: tuning.full,
    nitro: tuning.nitro.start,
    boosting: false,
    nitroGains: [],
    damage: 0,
    cash: 0,
    bank,
    combo: 0,
    comboTime: 0,
    multiplier: 1,
    heat: 0,
    stealth: chase ? undefined : stealth,
    get cooldown() {
      return this.heat > coolingFloor() ? Math.max(0, tuning.heatHold - heatQuiet) : undefined
    },
    cars,
    target: -1,
    popups: [],
    section: course.sectionAt(0),
    checkpoint: checkpoints[0]?.s ?? course.length,
    mode,
    sent: 0,
    next: 0,
    tether: null,
    action: 'none',
    bust: 0,
    signal: 1,
    roadblock: null,
    drone: null,
    guard: null,
    radio: null,
    feed: [],
    hint: null,
    stats: { skims: 0, tethers: 0, neuro: 0, near: 0, takedowns: 0, jackpots: 0, topSpeed: 0 },
    limits: null,
    shinsei: null,
    cut: null,
  }
  let skipped = false
  /** Added by kaze: index into course.cuts of the next cut ahead (cuts.length once all are behind) */
  let nextCut = 0
  const intros: Intro[] = []
  const introduced = new Set<IntroKind>()
  function introduce(kind: IntroKind) {
    if (introduced.has(kind)) return
    clearCrashReports()
    introduced.add(kind)
    intros.push({ kind, progress: 0 })
  }

  const run: Run = {
    course,
    view,
    cars,
    car: { lat: 0, yaw: 0, braking: false, scraping: 0, shake: 0, spin: 0 },
    ended: -1,
    t: 0,
    get intro() { return intros[0] ?? null },
    finishIntro() {
      const intro = intros.shift()
      if (intro?.kind === 'tumbler' && tumblerChasing()) chatter('tumblerHint')
      view.action = hint()
    },
    loot: [],
    begin,
    tick,
    action(nitro) {
      handleAction(nitro)
      // Hooking a car or firing nitro can complete a job between ticks.
      if (completed && run.ended < 0) end('job')
    },
    quit,
    paused: false,
    togglePause,
    say: (kind, text, sub) => popup(kind, text, sub),
    done: () => skipped,
  }

  let popupId = 0
  let lootId = 0
  let spawned = 0
  let holdAnnounced = false
  let burst = 0 // seconds of nitro banked from taps
  let shielded = false // 《突破》: this burn began boxed in, so pursuers' contact does no harm until it ends
  let invulnerable = 0
  let scrapeCue = 0
  let walled = 0 // seconds of continuous wall contact
  let bestCombo = 0
  let carry = 0 // fractional copper owed to the player
  let lastLevel = 0
  let guardStart = 0
  let nextShot = 0
  let guardDamage = 0
  let pursuitClock = 4
  let houndRestUntil = 0
  let army: keyof typeof armyRewards | null = null
  const tumblerChasing = () => army === 'chasing' && !duel
  let armyPending = !!options.previewTumbler
  let spawnClock = 0
  let lockAge = 0
  let lastTetherable = -Infinity
  let tetherCooldown = 0
  const record = snatchRecord(mode)
  if (snatchEnabled(view)) view.snatch = record
  let previousSnatch: Vehicle | undefined
  let speeds = speedMemory(mode)
  let at300 = false
  let drainCarry = 0
  let drainSound = 0
  let neuroShown = false
  let tetherTook = 0 // tethers that took cash
  let lastTick = -1
  let warnedDamage = false
  let warnedBox = 0
  let earlyThrottle = false
  let tutorial = 0
  let practice: Vehicle | undefined
  let practicing = snatchEnabled(view) && options.from === undefined
  let droneX = 0
  let endSpeed = 0
  let snatchHint = false
  // Hidden modes: when the mode's mark last went up, whether this 《突破》 burn has shown its spared contact yet, and
  // what would be left of the combo's grace without 《天罰》 (0: the combo would have broken)
  let flashedAt = -Infinity
  let sparedShown = false
  let grace = 0
  // LIMITS: the pack on the player (one at a time), whether the head was beaten, horn spacing
  type Pack = {
    event: CourseEvent
    members: Vehicle[]
    first: boolean
    head: Vehicle | null
    defeated: number
    pressure: number
    phase: GangView['phase']
    age: number
    amount: number
  }
  let pack: Pack | null = null
  let headDown = false
  // 新星狂走會 (added by shinsei): the union on the road, whether a named rider fell or the wall was breached
  type Crew = {
    event: CourseEvent
    members: Vehicle[]
    hans: Vehicle | null
    queen: Vehicle | null
    phase: CrewView['phase']
    age: number
    /** Seconds since the riders first came on the player (rolling), for the queen and the timeout */
    rolling: number
    amount: number
    downs: number
    harm: number
    /** The wall's line (s), moving at `pace` */
    anchor: number
    pace: number
    blocker: number
    /** The wall riders at the start, for the breach */
    wall: number
    queenState: CrewView['queen']
    queenSince: number
    boss: { text: string; age: number } | null
    queue: { key: BossKey; at: number }[]
    hitLine: number
    said: Set<BossKey>
    /** A rider dropped out of range ahead: the wall pulled away, which is not a breach */
    lost: boolean
  }
  let crew: Crew | null = null
  let oniMarked = false
  let wallBroken = false
  let honkClock = 0
  const lights = new Map<number, number>() // searchlight tower s -> run time of its last hit
  const newEvents = () => course.events.map((event) => ({ ...event, state: 0, lane: 0, width: course.laneWidth, hitByNarukami: false }))
  let events = newEvents()
  // The comms log: lines waiting for the air in order (the traffic's lines behind the others; stale ones are dropped,
  // and an event's ending drops its side's taunts), when each key last spoke, the line each key picked last, and when
  // the last line (and the last traffic line) went on the air.
  type HoundCall = 'reiTakedown' | 'houndDown'
  let nextHoundCall: HoundCall = 'reiTakedown'
  type Waiting = FeedLine & { low: boolean; expires: number; houndCall?: { key: HoundCall; index: number } }
  const feedQueue: Waiting[] = []
  const spoken = new Map<ChatKey, number>()
  const picked = new Map<ChatKey, number>()
  let airedAt = -Infinity
  let lowAt = -Infinity
  // Phase 8: the plant link road's crossing over the road, scratch points on it, and whether the show tanker went
  const crossing = spurCrossing()
  const spurEnd = spurLength(plantSpur)
  const spot: SpurRoad = { s: 0, x: 0, up: 0 },
    spotAhead: SpurRoad = { s: 0, x: 0, up: 0 }
  let tankerSent = false
  let show: Vehicle | null = null

  // --- small helpers ------------------------------------------------------

  function popup(kind: PopupKind, text: string, sub?: string, car?: number) {
    view.popups.push({ id: popupId++, kind, text, sub, age: 0, car })
    if (view.popups.length > 8) view.popups.shift()
  }

  /**
   * The run's hidden mode firing: its mark (《突破》, 《脱出》, 《天罰》, 《神の御言葉》) in the middle, at most once per
   * tuning.modeFlash seconds. Nothing in a run without one of the four modes (none, or invincible). The callers check
   * which mode fired. Returns whether the mark went up (false when held back by the interval or the mode).
   */
  function modeFlash(sub?: string) {
    if (!isCannonballMode(view.mode) || run.t - flashedAt < tuning.modeFlash) return false
    flashedAt = run.t
    popup('mode', cannonballModeInfo[view.mode].flash, sub)
    return true
  }

  /**
   * The one way into the comms log (radio.ts chats). `car`: the traffic car whose driver answers (keys with side
   * 'civilian'). Lines go on the air one by one, tuning.feed.gap apart, except urgent ones. Returns the line, or null
   * when the key keeps quiet: said once already, cooling down, the car already answered so, or the traffic's line
   * would have to wait behind others.
   */
  function chatter(key: ChatKey, car?: Vehicle): string | null {
    const chat: Chat = chats[key]
    if ((army || cityActive) && chat.who.side === 'hound') return null
    if (cityActive && chat.who.side === 'army') return null
    const last = spoken.get(key)
    if (last !== undefined && (chat.once || run.t - last < (chat.cool ?? 0))) return null
    let who = duel && chat.who.name === darkTumbler ? '鳴雷' : chat.who.name
    let lines = chat.lines
    let bit = 0
    if (car) {
      const voice = voiceOf(car)
      bit = 1 << (civBits.get(key) ?? 0)
      if (!voice || car.voiced & bit) return null
      who = voices[voice]
      lines = chat.by?.[voice] ?? lines
    }
    const low = !!chat.low
    if (low && (feedQueue.length >= 2 || feedQueue.some((w) => w.low) || run.t - lowAt < tuning.feed.lowGap)) return null
    if (car) car.voiced |= bit
    let index = Math.floor(random() * lines.length)
    if (lines.length > 1 && index === picked.get(key)) index = (index + 1) % lines.length
    const houndCall = key === 'reiTakedown' || key === 'houndDown' ? { key, index } : undefined
    if (!houndCall) {
      spoken.set(key, run.t)
      picked.set(key, index)
    }
    const line: Waiting = {
      who, text: lines[index], side: chat.who.side, age: 0, urgent: !!chat.urgent, low, houndCall,
      expires: run.t + (houndCall ? tuning.houndCall.window : low ? tuning.feed.stale : tuning.feed.wait),
      voice: car ? undefined : radioVoice(key, index, duel),
    }
    if (chat.urgent) air(line)
    else {
      const traffic = feedQueue.findIndex((w) => w.low)
      if (!low && traffic >= 0) feedQueue.splice(traffic, 0, line)
      else feedQueue.push(line)
      if (view.phase === 'race' && feedQueue.length === 1 && run.t - airedAt >= tuning.feed.gap) air(feedQueue.shift()!)
    }
    return line.text
  }

  /** Drops the lines of a side still waiting: an event's ending is not followed by its stale taunts */
  function hush(side: Side) {
    for (let i = feedQueue.length - 1; i >= 0; i--) if (feedQueue[i].side === side) feedQueue.splice(i, 1)
  }

  // The driving clock freezes during a camera cut. Keep the log, but cancel any report still waiting to start.
  function clearCrashReports() {
    for (let i = feedQueue.length - 1; i >= 0; i--) if (feedQueue[i].houndCall) feedQueue.splice(i, 1)
    for (const line of view.feed) if (line.voiceWindow !== undefined) line.voice = undefined
  }

  /** Puts a line on the air: the newest of view.feed (at most tuning.feed.max) and view.radio */
  function air(line: Waiting) {
    const shown: FeedLine = { who: line.who, text: line.text, side: line.side, age: 0, urgent: line.urgent, voice: line.voice }
    // Expired reports neither consume a speaker's turn nor start their cooldown.
    if (line.houndCall) {
      const { key, index } = line.houndCall
      shown.voiceWindow = line.expires - run.t
      spoken.set(key, run.t)
      picked.set(key, index)
      nextHoundCall = key === 'reiTakedown' ? 'houndDown' : 'reiTakedown'
    }
    view.feed.push(shown)
    while (view.feed.length > tuning.feed.max) view.feed.shift()
    view.radio = shown
    airedAt = run.t
    if (line.low) lowAt = run.t
  }

  /** Who answers for a car of the traffic, or null (police, gangs, the practice cars) */
  function voiceOf(car: Vehicle): Voice | null {
    if (car.role === 'escort') return 'escort'
    if (car.role === 'gold') return 'gold'
    if (car.kind === 'armored') return 'armored'
    if (car.role !== 'traffic') return null
    if (car.skin === 'tanker') return 'tanker'
    if (car.skin === 'bus') return 'bus'
    if (car.skin === 'mtruck' || car.paint === 'military') return 'army'
    return car.kind === 'compact' ? 'taxi' : car.kind === 'sedan' ? 'car' : car.kind === 'limo' || car.kind === 'truck' || car.kind === 'bike' ? car.kind : null
  }

  function zone(s: number) {
    return cityActive ? cityTraffic : zones[course.sectionAt(s).id]
  }

  function laneOf(x: number) {
    return clamp(Math.round(x / course.laneWidth + (course.lanes - 1) / 2), 0, course.lanes - 1)
  }

  function coolingFloor() {
    return zones[view.section.id].army ? 1 : 0
  }

  function addHeat(amount: number, scaled = true) {
    const factor = scaled ? tuning.heatRank[view.section.rank] : 1
    view.heat = clamp(view.heat + amount * factor, 0, 5)
    // A transfer or tunnel exit later in this tick cannot undo a sighting.
    if (view.heat >= heatLimit) {
      if (job === 'quiet' && stealth.peak < heatLimit) {
        popup('warning', jobs.quiet[0] + '　未達', `HEAT ${heatLimit} 到達`)
        emit('warning')
      }
      stealth.eligible = false
    }
    stealth.peak = Math.max(stealth.peak, view.heat)
    heatQuiet = 0
  }

  function multiplier() {
    return (1 + 0.15 * Math.min(view.combo, 10)) * (1 + 0.1 * Math.floor(view.heat))
  }

  /** Apply the vehicle's copper multiplier only to whole copper, keeping fractional carry at the normal rate. */
  function payout(base: number, factor = 1, minimum = 0, exchange = 1) {
    const raw = base * multiplier() * factor * tuning.payoutScale + carry
    let whole = Math.floor(raw)
    carry = raw - whole
    if (whole < minimum) {
      whole = minimum
      carry = 0
    }
    whole *= exchange
    view.cash += whole
    return whole
  }

  /** The combo's grace without 《天罰》 (shorter in the late sections) */
  function plainWindow() {
    return zones[view.section.id].late ? tuning.combo.late : tuning.combo.window
  }

  function comboWindow() {
    return mode === 'judgment' ? tuning.combo.judgment : plainWindow()
  }

  /** Takes seconds off the combo's grace (and off what it would have been without 《天罰》) */
  function wearCombo(seconds: number) {
    view.comboTime = Math.max(0, view.comboTime - seconds)
    grace = Math.max(0, grace - seconds)
  }

  function chain(count: number) {
    const before = view.combo
    // 《天罰》: the combo goes on where the plain grace had already run out.
    if (mode === 'judgment' && before > 0 && grace <= 0) modeFlash(`${before + count} COMBO 継続`)
    grace = plainWindow()
    view.combo += count
    view.comboTime = comboWindow()
    bestCombo = Math.max(bestCombo, view.combo)
    if (view.combo >= comboTarget) completeJob('chain')
    if (before < 10 && view.combo >= 10) chatter('topCombo')
    if (Math.floor(view.combo / 5) > Math.floor(before / 5)) {
      popup('combo', `${view.combo} COMBO`, `×${multiplier().toFixed(2)}`)
      emit('combo', view.combo)
    }
  }

  function breakCombo() {
    view.combo = 0
    view.comboTime = 0
    grace = 0
  }

  let nitroMaxAt = -99
  function gainNitro(amount: number, source: string) {
    const before = view.nitro
    refillNitro(view, amount, source)
    if (view.phase === 'race' && before < 1 - 1e-6 && view.nitro >= 1 - 1e-6 && run.t - nitroMaxAt >= 12) {
      nitroMaxAt = run.t
      popup('nitro', 'NITRO MAX', 'フル充填')
      if (boostAllowed) chatter('nitroFull')
    }
  }

  function fling(car: Vehicle, kind: Loot['kind'], count: number) {
    run.loot.push({ car: car.id, kind, count, id: lootId++ })
    if (run.loot.length > 16) run.loot.shift()
  }

  // --- traffic ------------------------------------------------------------

  /**
   * A tanker on the plant link road that has left the lanes: out past the carriageway or up over the traffic. Until
   * then (followSpur eases it out of the leftmost lane over its first 20 m or so) it is still traffic in that lane, so
   * the player, the cars behind and the pursuers run into it. Every car-to-car check skips a car only by this.
   */
  function offRoad(car: Vehicle) {
    return !!car.spur && ((car.lift ?? 0) > 1.5 || Math.abs(car.x) - car.width / 2 > (course.lanes / 2) * course.laneWidth)
  }

  function free(s: number, x: number, gap: number, except?: Vehicle) {
    for (const car of cars)
      if (car.active && car !== except && car.role !== 'down' && !offRoad(car) && Math.abs(car.s - s) < gap && Math.abs(car.x - x) < 2.6)
        return false
    return true
  }

  function spawn(kind: CarKind, s: number, lane: number, role: CarRole, speed?: number): Vehicle | null {
    // Applies to escorts and scripted vehicles as well as ordinary traffic.
    if (army === 'chasing' && kind !== 'armored') return null
    // Keep just one slot reserved for the RUSH window. At 300 km/h it can
    // be well behind the despawn line before the second vehicle is overtaken.
    const car = cars.find((c) => !c.active && !c.withdrawing && c !== previousSnatch)
    if (!car) return null
    const spec = kinds[kind]
    const size = carSize[kind]
    car.kind = kind
    car.role = role
    car.active = true
    car.s = s
    car.lane = car.goal = lane
    car.x = course.laneX(lane)
    car.length = size.length
    car.width = size.width
    car.desired = speed ?? between(spec.speed) * zone(s).pace
    car.speed = car.desired
    car.cash = car.full = integer(spec.cash)
    car.copperMultiplier = cityActive ? cityCopperMultiplier : 1
    car.scan = 0
    car.locked = false
    car.hit = Infinity
    car.threat = 0
    car.tier = 0
    car.blink = 0
    car.skimmed = false
    car.snatched = false
    car.lat = 0
    car.yaw = 0
    car.restless = between([6, 15])
    car.warn = 0
    car.ward = -1
    car.dx = s - view.s
    car.touched = Infinity
    car.slot = 0
    car.rank = spawned++
    car.side = random() < 0.5 ? -1 : 1
    car.spin = 0
    car.react = 0
    car.jammed = 0
    car.jet = undefined
    car.knockback = undefined
    car.ram = 2
    car.base = car.speed
    car.paint = kind === 'truck' && zone(s).army && random() < 0.6 ? 'military' : 'plain'
    car.skin = role === 'traffic' && kind === 'truck' ? dress(s) : undefined
    if (car.skin) car.paint = 'plain'
    // Some tankers from well before the plant branch take its link road (design 8.7 3).
    car.exit = car.skin === 'tanker' && s < route.plantExit - 300 && random() < 0.6
    car.lift = 0
    car.spur = undefined
    car.pay = 1
    car.limit = kind === 'armored' ? tuning.tether.long : tuning.tether.limit
    car.gang = undefined
    car.crew = undefined
    car.hits = car.charge = 0
    car.job = car.stage = car.timer = car.lost = car.dents = 0
    car.home = lane
    car.offset = car.weave = car.aim = 0
    car.voiced = 0
    car.honk = between([1, 3])
    car.met = false
    // Half the bikes ride the lane line.
    if (kind === 'bike' && random() < 0.5) car.x += course.laneWidth * 0.5 * (lane === course.lanes - 1 ? -1 : 1)
    return car
  }

  /** A traffic truck's skin where it appears (zone shares; past the plant branch the airport's) */
  function dress(s: number): Skin | undefined {
    const skins = s >= route.plantJunction ? zones.airport.skins : zone(s).skins
    let roll = random()
    for (const [skin, share] of Object.entries(skins) as [Skin, number][]) {
      roll -= share
      if (roll < 0) return skin
    }
    return undefined
  }

  function escort(ward: Vehicle, offset: number, lane: number) {
    const lanes = [lane, ward.lane - 1, ward.lane + 1].filter((l) => l >= 0 && l < course.lanes)
    const car = spawn('sedan', ward.s + offset, lanes[0], 'escort', ward.speed)
    if (!car) return
    car.ward = ward.id
    car.paint = 'escort'
    car.cash = car.full = 0
  }

  function totalWeight(z: Zone) {
    return Object.values(z.mix).reduce((sum, weight) => sum + weight, 0)
  }

  function pick(z: Zone): Traffic {
    const entries = Object.entries(z.mix) as [Traffic, number][]
    let roll = random() * totalWeight(z)
    for (const [kind, weight] of entries) {
      roll -= weight
      if (roll <= 0 && weight > 0) return kind
    }
    return 'sedan'
  }

  function density(s: number) {
    // Leave more room for passing while the tunnel walls block the radar signal.
    if (s >= route.tunnelIn && s < route.tunnelOut) return 16
    const z = zone(s)
    const here = course.sectionAt(s)
    return z.rush && s >= here.start + 0.7 * (here.end - here.start) ? 24 : z.density
  }

  function blockedAt(s: number) {
    return events.some((e) => e.kind === 'roadblock' && e.state < 2 && s > e.end - 300 && s < e.end + 40)
  }

  function addTraffic(s: number, lane: number, speed?: number) {
    const z = zone(s)
    if (army === 'chasing') {
      // Keep the former transport density (double for the Tumbler) without filling the vacated lanes.
      const perKm = z.density * z.mix.armored * (duel ? 1 : 2) / totalWeight(z)
      if (!perKm || cars.some(c => c.active && c.kind === 'armored' && Math.abs(c.s - s) < 1000 / perKm)) return null
      return spawn('armored', s, lane, 'traffic', speed)
    }
    const kind = pick(z)
    const car = spawn(kind, s, lane, 'traffic', speed)
    if (car && kind === 'armored') escort(car, -12, lane > 0 ? lane - 1 : lane + 1)
    return car
  }

  function trafficLane() {
    // Leave more space to dodge between the two outer lanes under the patrol.
    if (cityActive && random() < 0.8) return random() < 0.5 ? 0 : course.lanes - 1
    if (practicing) return random() < 0.5 ? 0 : course.lanes - 1
    return integer([0, course.lanes - 1])
  }

  function populate(dt: number) {
    spawnClock -= dt
    if (spawnClock > 0) return
    let count = 0
    for (const car of cars) if (car.active && car.role === 'traffic') count++
    if (count >= density(view.s + 200) * 0.53) return
    // Faster cars come up from behind when the player dawdles.
    const fromBehind = view.speed < 24 && random() < 0.4
    const s = fromBehind ? view.s - tuning.despawnBehind + 10 : view.s + between(tuning.spawnAhead)
    if (s > course.length - 30 || s < 40 || blockedAt(s)) return
    // Stagger the city traffic so two lanes don't close together during a warning shot.
    if (cityActive && cars.some(car => car.active && Math.abs(car.s - s) < 75)) return
    const lane = trafficLane()
    if (!free(s, course.laneX(lane), 24)) return
    addTraffic(s, lane, fromBehind ? Math.max(view.speed + 10, 30) : undefined)
    spawnClock = 0.12
  }

  function fill(from: number) {
    // Traffic already on the road, leaving the start clear.
    const spacing = 1000 / density(from + 100)
    // In Fessler, keep the first cars at least 90 m apart and the last one in range even from 160 m before the gate.
    const jitter = spacing * (cityActive ? 0.1 : 0.5)
    for (let s = Math.max(from + 60, 50); s < from + tuning.spawnAhead[0]; s += spacing) {
      const lane = trafficLane()
      if (!free(s, course.laneX(lane), 20) || blockedAt(s)) continue
      addTraffic(s + random() * jitter, lane)
    }
  }

  function leaderOf(car: Vehicle, lookahead: number, x = car.x) {
    let best: Vehicle | null = null
    let gap = lookahead
    for (const other of cars) {
      if (!other.active || other === car || offRoad(other)) continue
      const d = other.s - car.s
      if (d <= 0 || d >= gap || Math.abs(other.x - x) > (other.width + car.width) / 2 + 0.3) continue
      gap = d
      best = other
    }
    return { leader: best, gap: best ? gap - (best.length + car.length) / 2 : Infinity }
  }

  /** May a car move into this lane? Not into the lane right beside the player (spec 2.14) */
  function canEnter(car: Vehicle, lane: number, ignorePlayer = false) {
    if (lane < 0 || lane >= course.lanes) return false
    if (practicing && (car.role === 'traffic' || car.role === 'tutorial')) return false
    const x = course.laneX(lane)
    if (!free(car.s, x, 9 + car.length, car)) return false
    if (ignorePlayer) return true
    return !(Math.abs(view.s - car.s) < 6 + (car.length + player.length) / 2 && Math.abs(view.x - x) < 2.8)
  }

  function signal(car: Vehicle, direction: number, warning: number) {
    car.blink = direction
    car.warn = warning
  }

  function steerTraffic(car: Vehicle, dt: number) {
    const spec = kinds[car.kind]
    let target = car.desired
    const tethered = view.tether?.car === car.id
    if (car.react > 0) {
      car.react -= dt
      if (car.kind === 'compact') target = Math.min(target, car.base - 8)
      if (car.kind === 'limo') target = 38
    }
    // Follow the car ahead, and the player when the player is ahead in the same lane.
    const { leader, gap } = leaderOf(car, 70)
    const playerAhead = view.s > car.s && Math.abs(view.x - car.x) < (car.width + player.width) / 2 + 0.3
    const playerGap = playerAhead ? view.s - car.s - (player.length + car.length) / 2 : Infinity
    const safe = 7 + car.speed * 0.45
    if (leader && gap < safe) target = Math.min(target, leader.speed - (safe - gap) * 0.4)
    if (playerGap < safe) target = Math.min(target, view.speed - (safe - playerGap) * 0.4)
    // Lane changes are signalled 1.2 s ahead.
    car.restless -= dt
    const road = view.roadblock
    if (car.warn > 0) {
      car.warn -= dt
      if (car.warn <= 0) {
        const lane = car.lane + car.blink
        // A truck reacting to a tether swerves in regardless of the player beside it.
        if (canEnter(car, lane, car.kind === 'truck' && car.react > 0)) car.goal = lane
        else car.blink = 0
      }
    } else if (car.lane === car.goal && car.blink === 0) {
      const stuck = leader && gap < safe * 1.6 && leader.speed < car.desired - 2
      const merging = road && car.s > road.s - 260 && car.s < road.s && car.lane !== road.lane
      if (car.exit && car.s > route.plantExit - spurTune.signal) {
        // Bound for the plant: over to the leftmost lane and signal left for the link road.
        if (car.lane > 0) {
          if (canEnter(car, car.lane - 1)) signal(car, -1, 0.6)
        } else car.blink = -1
      } else if (merging) {
        const direction = Math.sign(road.lane - car.lane)
        if (canEnter(car, car.lane + direction)) signal(car, direction, 0.6)
      } else if (stuck || (!cityActive && car.restless <= 0)) {
        car.restless = between([6, 15])
        const options = [-1, 1].filter((d) => canEnter(car, car.lane + d))
        if (options.length) signal(car, options[Math.floor(random() * options.length)], 1.2)
      }
    }
    car.speed = approach(car.speed, Math.max(0, target), (target < car.speed ? 8 : 2.5) * dt)
    let goalX = course.laneX(car.goal)
    // Bikes ride the lane lines; a tethered limo or bike weaves.
    if (car.kind === 'bike' && car.lane === car.goal) goalX = car.x + (goalX - car.x) * 0.02
    if ((tethered || car.react > 0) && (car.kind === 'limo' || car.kind === 'bike') &&
      !(car.role === 'tutorial' && snatchEnabled(view)))
      goalX += Math.sin(run.t * 3 + car.id) * 1
    const steer = car.react > 0 && car.kind === 'truck' ? 3 : spec.steer
    car.lat = approach(car.lat, clamp((goalX - car.x) * 2, -steer, steer), 12 * dt)
    car.x = clamp(car.x + car.lat * dt, -course.edge, course.edge)
    if (car.lane !== car.goal && Math.abs(course.laneX(car.goal) - car.x) < 0.3) {
      car.lane = car.goal
      car.blink = 0
    }
  }

  // --- police ---------------------------------------------------------------

  function steerPolice(car: Vehicle, dt: number) {
    const dx = car.s - view.s
    if (car.jet) {
      if (run.intro) return
      const phase = car.jet.phase
      car.react = Math.max(0, car.react - dt)
      car.jet.impactLock = Math.max(0, car.jet.impactLock - dt)
      if (car.react <= 0 && car.jammed <= 0) updateJet(car.jet, run.t, -dx)
      if (car.jet.narukami) {
        if (phase === 'warning' && car.jet.phase === 'firing') car.goal = course.laneX(laneOf(car.x))
        if (car.jet.phase === 'cooling') car.speed = Math.min(car.speed, narukami.cooling)
        view.blockedScan = car.jet.phase === 'warning' && car.jammed <= 0
      }
      if (phase !== 'warning' && car.jet.phase === 'warning') emit('jet')
      const goal = tumblerTarget(car, view, run.car.lat, (car.width + player.width) / 2)
      // After a heavy impact the driver can still brake and steer, but can't accelerate yet.
      if (car.react <= 0 || goal.speed < car.speed) {
        const acceleration = goal.speed < car.speed ? 20 : car.jet.phase === 'firing' ? 26 : 9
        car.speed = approach(car.speed, Math.max(-6, goal.speed), acceleration * dt)
      }
      const steer = dx > 6 ? 3.5 : 6
      car.lat = approach(car.lat, clamp((goal.x - car.x) * 2.5, -steer, steer), 20 * dt)
      car.x = clamp(car.x + car.lat * dt, -course.edge, course.edge)
      car.jammed = Math.max(0, car.jammed - dt)
      return
    }
    const tier = tiers[car.tier]
    const top = tier.top - (car.jammed > 0 ? 15 : 0)
    car.jammed = Math.max(0, car.jammed - dt)
    let target = car.desired
    let goalX = car.x
    const beside = (car.width + player.width) / 2
    if (car.role === 'pursuit') {
      if (car.tier === 1) {
        // Armored unit: sits in the traffic ahead and closes the player's lane, then rams alongside.
        if (dx > 4) {
          goalX = dx < 140 ? view.x : car.x
          target = dx < 70 ? Math.max(Math.min(20, view.speed), view.speed - 12) : dx < 140 ? 34 : 30
        } else if (dx > -8) {
          goalX = view.x + car.side * (beside - 0.4)
          target = view.speed
        } else target = top
      } else {
        // The side away from the nearer barrier, so the push drives the player into the wall.
        if (dx < -12 || car.slot !== 0) car.side = car.slot === 0 ? (view.x <= 0 ? 1 : -1) : view.x <= 0 ? -1 : 1
        if (car.slot === 0) car.side = view.x <= 0 ? 1 : -1
        car.restless -= dt
        if (car.restless < -3) car.restless = 3.5 + random() * 2.5
        const easing = car.restless <= 0
        const ahead = car.slot === 1
        if (dx < -12) {
          // Catch up in the player's lane, then swing out.
          target = dx < -40 ? Math.min(top, view.speed + 14) : Math.min(top, view.speed + 6)
          goalX = dx < -30 ? view.x : view.x + car.side * (beside + 0.8)
        } else if (ahead && dx < 14) {
          // Get past the player, then cut in.
          target = Math.min(top, view.speed + 7)
          goalX = view.x + car.side * (beside + 0.6)
        } else if (ahead) {
          // In the player's lane ahead: brake to box the player in.
          target = dx < 40 ? Math.max(18, view.speed - (easing ? 2 : 6)) : view.speed
          goalX = view.x
        } else if (easing) {
          target = view.speed - 3
          goalX = view.x + car.side * (beside + 2.4)
        } else {
          // Alongside: hold level and lean in toward the barrier.
          target = view.speed + clamp(-dx * 0.9, -5, 5)
          goalX = view.x + car.side * (beside - 0.15)
        }
      }
      // Blocked ahead (25 m, more at a high closing speed): take a free neighbouring lane. Close to the
      // player a pursuer with no way round ploughs on and gets taken down; out of sight it brakes.
      const look = Math.max(25, (car.speed - 20) * 1.1)
      const { leader, gap } = leaderOf(car, look, car.x)
      if (leader && gap < look && leader.role !== 'pursuit') {
        const left = car.x - course.laneWidth,
          right = car.x + course.laneWidth
        const room = (x: number) => Math.abs(x) <= course.edge && free(car.s + gap / 2, x, gap / 2 + 8, car)
        if (room(left) && Math.abs(left - goalX) <= Math.abs(right - goalX)) goalX = left
        else if (room(right)) goalX = right
        else if (room(left)) goalX = left
        else if (Math.abs(dx) > 60 || car.tier === 1) target = Math.min(target, leader.speed - 2)
      }
      target = Math.min(target, top)
    } else if (car.role === 'escort') {
      const ward = cars[car.ward]
      if (ward && ward.active && ward.role !== 'down') {
        target = ward.speed + clamp(ward.s - 12 - car.s, -6, 6)
        goalX = ward.x + (car.x < ward.x ? -1 : 1) * course.laneWidth
        goalX = clamp(goalX, -course.edge, course.edge)
      } else car.role = 'traffic'
    } else if (car.role === 'patrol') {
      const { leader, gap } = leaderOf(car, 40)
      if (leader && gap < 20) target = Math.min(target, leader.speed)
      goalX = course.laneX(car.goal)
    }
    goalX = clamp(goalX, -course.edge, course.edge)
    // A pursuer that overshot a player who has slowed right down backs up to them (up to 6 m/s).
    const floor = car.role === 'pursuit' && car.kind === 'police' && dx > 8 && dx < 120 && view.speed < 12 ? -6 : 0
    if (floor < 0) target = Math.min(target, view.speed - 6)
    car.speed = approach(car.speed, Math.max(floor, target), (target < car.speed ? 12 : 9) * dt)
    // Cutting in ahead and the heavy armored unit steer slowly, so the player can dodge them.
    const steer = car.role === 'pursuit' && ((car.slot === 1 && dx > 0) || car.tier === 1) ? (car.tier === 1 ? 2.5 : 3.5) : kinds.police.steer
    car.lat = approach(car.lat, clamp((goalX - car.x) * 2.5, -steer, steer), 20 * dt)
    car.x = clamp(car.x + car.lat * dt, -course.edge, course.edge)
  }

  function withdraw(car: Vehicle) {
    car.active = false
    car.threat = 0
    car.blink = car.x < 0 ? -1 : 1
    car.withdrawing = 3
  }

  function delayHounds() {
    const delay = cars.some(pursuingHound) ? tuning.houndDelay.replacement : tuning.houndDelay.restart
    houndRestUntil = run.t + delay
  }

  /** Hand over only once the army car actually has a free spawn point and a slot in the pool. */
  function handOverPursuit(unit: Vehicle) {
    hush('hound')
    hush('civilian')
    chatter(duel ? 'duelAlarm' : 'reiWithdraw')
    armyPending = false
    army = 'chasing'
    unit.jet = { phase: 'idle', ignition: -Infinity, impactLock: 0, narukami: duel, separated: 0, armor: duel }
    introduce('tumbler')
    if (duel) {
      chatter('duelWarning')
      chatter('duelGo')
    } else chatter('tumblerLaunch')
    view.drone = null
    view.bust = 0
    show = null
    if (view.roadblock) view.roadblock.boardsOnly = true
    for (const car of cars) {
      if (car === unit || car.kind === 'armored') continue
      car.active = car.locked = false
      car.withdrawing = 0
    }
    if (view.target >= 0 && !cars[view.target].active) view.target = -1
    if (view.tether && !cars[view.tether.car].active) release()
    lastTetherable = -Infinity
  }

  /** The mainline vehicles keep going straight. Never move them (or a tether) onto a link. */
  function clearRoad() {
    stopRush()
    release()
    lastTetherable = -Infinity
    tetherCooldown = 0
    view.target = -1
    view.bust = 0
    view.drone = null
    view.guard = null
    crew = null
    view.shinsei = null
    run.loot.length = 0
    feedQueue.length = 0
    view.feed.length = 0
    view.radio = null
    view.popups.length = 0
    for (const car of cars) {
      car.active = car.locked = false
      car.withdrawing = 0
    }
  }

  function crossBorder(entering: boolean) {
    cityActive = entering
    if (entering) fill(gateS)
    else {
      clearRoad()
      chatter('guardRecall')
    }
  }

  /** Only the right turn earns the extra time. Keep the checkpoint count, split
   * times and the original road intact for a driver who goes straight. */
  function takeFork() {
    course = run.course = cityCourse(course, () => cityActive)
    checkpoints = course.checkpoints
    route = landmarks()
    events = newEvents().filter(event => event.start >= forkS)
    // Both routes have exactly the same cuts up to the fork.
    nextCut = course.cuts.findIndex(cut => cut.s >= enter)
    clearRoad()
    view.setup!.style = 'fessler'
    view.turnRight = false
    view.clock += detourSeconds
    popup('checkpoint', `公国正門 +${detourSeconds}s`)
    emit('checkpoint')
  }

  function junctions(previous: number, right: number) {
    // Give the four-second directions time to finish. Steering still belongs to the DAK until entryCue.
    const beforeFork = !course.fessler && previous < forkS
    if (beforeFork && view.s >= forkS - Math.max(310, 4.8 * view.speed)) {
      chatter(gateUnlocked ? 'gateFork' : 'gateClosed')
    }
    const entering = beforeFork && view.s >= entryCue
    const leaving = course.fessler && previous < turnS && view.s >= exitCue
    if (entering || leaving) {
      // A short steering input also works on a touch stick. Left cancels the pending turn.
      if (gateUnlocked && Math.abs(right) > 0.3) view.turnRight = right > 0
    }
    if (entering && view.s >= forkS) {
      if (view.turnRight) takeFork()
      else if (view.setup?.style === 'fessler') view.setup.style = 'normal'
    }
    if (leaving) {
      if (!view.turnRight) {
        // Wait at the last bend if the driver missed the sign. Keep steering
        // available even at rest; do not roll onto the wrong carriageway.
        const stop = turnS - 2
        view.s = Math.min(view.s, stop)
        view.speed = Math.min(view.speed, Math.sqrt(90 * (stop - view.s)))
      } else if (view.s >= turnS) view.turnRight = false
    }
    if (course.fessler && previous < mergeS && view.s >= mergeS) {
      traversed = true
      pursuitClock = 2
      fill(view.s)
    }
  }

  /** Two flying interceptors come up from behind, then take turns painting a strip across the road.
   * The lock stays where it was announced. A lane change always clears it, even under full boost. */
  function guardPatrol(dt: number) {
    if (view.s < gateS) return
    if (!view.guard) {
      guardStart = run.t
      nextShot = run.t + 5
      view.guard = { left: view.s - 24, right: view.s - 32, side: 1, target: 0, charge: 0, pulse: 0, hit: false }
      introduce('guard')
      chatter('guardLaunch')
      chatter('guardAim')
      chatter('guardLoot')
    }
    const guard = view.guard
    const age = run.t - guardStart
    const lead = 3 * Math.sin(age * 0.85)
    guard.left = view.s + Math.min(21 + lead, -24 + age * 20)
    guard.right = view.s + Math.min(21 - lead, -32 + age * 17)
    guard.pulse = Math.max(0, guard.pulse - dt / 0.65)
    const remaining = nextShot - run.t
    if (remaining >= 1.5) return
    if (!guard.charge) {
      guard.side *= -1
      guard.target = view.x
      emit('guardLock', guard.side)
      if (age > 10) chatter('guardFire')
    }
    if (remaining > 0) {
      guard.charge = 1 - remaining / 1.5
      return
    }
    nextShot += 8
    guard.charge = 0
    guard.pulse = 1
    guard.hit = Math.abs(view.x - guard.target) <= guardRadius
    emit('guardShot', guard.side)
    if (!guard.hit) {
      popup('near', '回避', '国境警備隊')
      return
    }
    if (invincible) {
      popup('near', '警告射撃 無効', '無敵')
      return
    }
    // Track this share separately so it never reduces top speed or breaks the combo.
    const damage = Math.min(tuning.guardShotDamage, 1 - view.damage)
    timer.hurt()
    guardDamage += damage
    view.damage += damage
    popup('guardHit', '警告射撃 命中', `車体 −${Math.round(damage * 100)}%`)
    checkDamage()
  }

  function police(dt: number) {
    pursuitClock -= dt
    const level = Math.min(5, Math.floor(view.heat))
    const cap = pursuitCap[level]
    const pursuers = cars.filter(pursuingHound).sort((a, b) => a.rank - b.rank)
    // Falling HEAT recalls excess cars without granting escape rewards or a reprieve.
    while (pursuers.length > cap) withdraw(pursuers.pop()!)
    let escaped = false
    let escapedHound = false
    let escapedArmy = false
    for (const car of cars) {
      if (!car.active || car.role !== 'pursuit') continue
      const clear = view.s - car.s >= escapeGap(car)
      if (car.jet?.narukami) {
        car.jet.separated = clear ? car.jet.separated + dt : 0
        if (car.jet.separated < narukami.seconds) continue
        view.blockedScan = false
      } else if (!clear) continue
      const hound = pursuingHound(car)
      car.active = false
      if (car.jet) escapedArmy = true
      else if (hound) {
        escapedHound = true
        delayHounds()
      }
      const firstEscape = !preview && car.jet && !car.jet.narukami && !profile.escapedTumbler
      popup('bonus', car.jet?.narukami ? '追跡断念' : 'ESCAPED', firstEscape ? '「決戦　鳴雷」を解放' : '追跡を振り切った')
      emit('checkpoint')
      escaped = true
    }
    if (escapedArmy && army === 'chasing') {
      army = 'escaped'
      hush('army')
      chatter('tumblerGone')
    } else if (escaped) {
      if (escapedHound) chatter('reiEscaped')
      if (!cars.some((car) => car.active && car.role === 'pursuit')) chatter('houndGone')
    }
    // Neither agency sends reinforcements after the handover, even at maximum HEAT.
    if (army) {
      if (tumblerChasing() && !spoken.has('tumblerLure') && run.t - airedAt >= tuning.feed.gap) {
        const ahead = cars.some(car =>
          car.active && car.role === 'traffic' && car.kind === 'armored' && car.s > view.s && car.s - view.s <= tuning.scan.ahead
        )
        if (ahead) chatter('tumblerLure')
      }
      return
    }
    let chasing = 0
    for (const car of pursuers) if (car.active) car.slot = chasing++
    if (duel && view.s >= route.baseFrom) armyPending = true
    const rear = view.s - (duel && armyPending ? 35 : 110)
    // The military clearance is earned at the gate, independent of police spawn slots or later HEAT.
    const dispatch = armyPending && !view.cut && (duel || (view.s > (route.plantCut?.s ?? route.baseTo) && rear > route.baseTo + 5))
    const available = !armyPending && run.t >= houndRestUntil && view.section.id !== 'kisara'
    // No new hound joins in the last 1000 m: the goal settles the run before the driver could shake it off.
    // A dispatched army car is not a hound and keeps its own rules.
    const nearGoal = course.length - view.s < 1000
    const patrol = cars.find(car => car.active && car.role === 'patrol')
    // A patrol can start the first chase immediately. After that it competes
    // with dispatch for the same slot and must wait out the same interval.
    const nearby = patrol && view.heat >= 2.5 && Math.abs(patrol.s - view.s) < 60
    const interval = Math.max(2, 6 - view.heat)
    const armored = chasing === 2 && level >= 4 && !pursuers.some(car => car.active && car.tier === 1)
    const tier = dispatch ? 2 : armored ? 1 : 0
    if (!nearGoal && available && nearby && chasing < cap && !armored && (chasing === 0 || pursuitClock <= 0)) {
      patrol.role = 'pursuit'
      patrol.slot = chasing++
      patrol.rank = spawned++
      pursuitClock = interval
      introduce('hound')
      chatter('reiPatrol')
    } else if (dispatch || (!nearGoal && available && chasing < cap && pursuitClock <= 0)) {
      let lane = laneOf(view.x)
      if (dispatch) {
        for (let i = 0; i < course.lanes && !free(rear, course.laneX(lane), 20); i++) lane = (lane + 1) % course.lanes
      }
      const car =
        tier === 1
          ? spawn('police', view.s + 260, integer([0, course.lanes - 1]), 'pursuit', 30)
          : free(rear, course.laneX(lane), 20)
            ? spawn('police', rear, lane, 'pursuit', Math.min(tiers[tier].top, view.speed + 14))
            : null
      if (car) {
        car.tier = tier
        car.cash = car.full = 0
        car.restless = 4 + random() * 2
        car.rank = -1000 + spawned // keep arrival order ahead of converted patrols
        popup('warning', duel && dispatch ? '鳴雷' : tiers[tier].name, tiers[tier].sub)
        emit('warning')
        if (tier === 2) {
          handOverPursuit(car)
          return
        }
        car.slot = chasing++
        introduce('hound')
        chatter('reiFirst')
      }
      pursuitClock = interval
    }
    // At HEAT 0 a patrol can still cruise without chasing.
    if (available && !patrol && (level === 0 || chasing < cap) && zone(view.s).patrol && random() < dt * 0.3) {
      const lane = integer([0, course.lanes - 1])
      const s = view.s + tuning.spawnAhead[0] - 20
      if (s < course.length - 50 && !blockedAt(s) && free(s, course.laneX(lane), 25)) {
        const car = spawn('police', s, lane, 'patrol', 30)
        if (car) car.cash = car.full = 0
      }
    }
    // SSS drone ahead from level 3.
    if (level >= 3) {
      if (!view.drone) {
        popup('warning', 'SSS DRONE', '追跡ドローン')
        emit('warning')
        chatter('reiDrone')
        droneX = view.x
      }
      droneX += (view.x - droneX) * Math.min(1, dt * 1.5)
      view.drone = { s: view.s + 40, x: droneX, h: 8 }
    } else view.drone = null
  }

  // A sweep can take down a whole gang in the same frame. Count each car, play the impact once.
  let lastTakedownAt = -1
  function recordTakedown() {
    view.stats.takedowns++
    if (lastTakedownAt === run.t) return
    lastTakedownAt = run.t
    emit('takedown')
  }

  function takedown(car: Vehicle, cause?: 'breakthrough') {
    if (car.role === 'down') return
    if (car.jet?.narukami && car.jet.armor) {
      car.jet.armor = false
      car.jammed = 0
      car.react = 0.8
      car.jet.phase = 'idle'
      car.speed *= 0.65
      car.threat = 0
      view.blockedScan = false
      popup('bonus', '鳴雷　装甲破壊', '次の一撃で撃破')
      return
    }
    if (view.tether?.car === car.id) release()
    const hound = pursuingHound(car)
    const pursuit = car.kind === 'police' || car.role === 'pursuit' || car.role === 'escort'
    car.role = 'down'
    if (hound) delayHounds()
    car.spin = 2
    car.threat = 0
    car.locked = false
    if (car.tier === 2) {
      view.blockedScan = false
      if (duel) completeJob('army')
      army = 'down'
      hush('army')
    }
    // Reward nearby crashes even when the driver couldn't see them.
    if (view.phase !== 'race' || Math.abs(car.s - view.s) > 150) return
    const paid = payout(6)
    chain(2)
    gainNitro(tuning.nitro.takedown, pursuit ? '追手撃破' : 'テイクダウン')
    addHeat(0.3)
    popup('takedown', `TAKEDOWN +${paid} C`, undefined, car.id)
    recordTakedown()
    if (car.tier === 2) chatter('tumblerDown')
    else if (hound && !view.cut && !run.intro) {
      const ahead = car.s - view.s
      // A direct 《突破》 hit is deliberate even when the pursuer is just behind the bumper.
      if (cause === 'breakthrough' || (ahead >= 0 && ahead <= tuning.houndCall.ahead && (options.inView?.(course, car) ?? true)))
        chatter(nextHoundCall)
    }
  }

  // --- the player's car -------------------------------------------------------

  function hurt(amount: number, crash: boolean, text?: string) {
    if (amount > 0) timer.hurt()
    view.damage = Math.min(invincible ? 0.95 : 1, view.damage + amount * tuning.damageScale)
    run.car.shake = Math.max(run.car.shake, crash ? 1 : 0.5)
    if (crash) {
      stopRush()
      breakCombo()
      popup('crash', text ?? 'CRASH', `損傷 ${Math.round(view.damage * 100)}%`)
    }
    checkDamage()
  }

  function checkDamage() {
    if (view.damage >= 0.75 && !warnedDamage) {
      warnedDamage = true
      popup('warning', 'DAMAGE', '車体損傷 危険')
      emit('warning')
      chatter('damage')
    }
    if (view.damage < 0.6) warnedDamage = false
    if (view.damage >= 1) end('wrecked')
  }

  function drive(dt: number, controls: Controls) {
    const racing = view.phase === 'race'
    const forward = racing ? controls.forward : 0
    const right = racing ? controls.right : 0
    // Nitro: taps bank burn time; Shift, Ctrl or B burns while held.
    burst = Math.max(0, burst - dt)
    if (!controls.nitro) holdAnnounced = false
    const holding = racing && boostAllowed && controls.nitro && view.nitro > 0
    if (holding) {
      // Holding nitro completes the practice step just like a tap.
      if (tutorial === 2) tutorial = 3
      view.nitro = Math.max(0, view.nitro - (tuning.nitro.hold / burnScale) * dt)
      if (view.nitro <= 0) chatter('nitroEmpty')
    }
    const was = view.boosting
    view.boosting = racing && (burst > 0 || holding)
    if (view.boosting && !was && burst <= 0) {
      popup('nitro', 'NITRO')
      emit('nitro')
      // A held button can burn trickles of refill after running dry. Announce it once per press.
      if (mode === 'escape' && !holdAnnounced) modeFlash(`ニトロ持続 ×${burnScale}`)
      holdAnnounced = true
      breakout()
      if (completed) return end('job')
    }
    if (!view.boosting) shielded = false
    const slow = 1 - tuning.damageSlow * (view.damage - guardDamage)
    run.car.braking = forward < -0.3 || run.ended >= 0
    if (run.ended >= 0) {
      // Endings: the goal and time up coast down over 2 s, a wreck spins out, a bust stops hard.
      // At least 4 m/s²: the result stays up, and a car ending at a standstill must not roll on for good once bumped.
      const rate = view.phase === 'busted' ? 30 : view.phase === 'wrecked' ? 25 : Math.max(4, endSpeed / 2)
      view.speed = Math.max(0, view.speed - rate * dt)
      if (view.phase === 'wrecked' && run.ended < 1.5) run.car.spin += dt * 7 * (1 - run.ended / 1.5)
    } else if (!racing) view.speed = 0
    else if (view.boosting) {
      const limit = nitroTop * (snatchEnabled(view) ? 1 - snatch.boostDamage * (view.damage - guardDamage) : slow)
      view.speed =
        view.speed > limit
          ? Math.max(limit, view.speed - tuning.overspeed * dt)
          : Math.min(limit, view.speed + tuning.boostAccel * surge * dt)
    } else if (forward < -0.3) view.speed = Math.max(0, view.speed - tuning.brake * dt)
    else {
      const vt = (chase ? (forward > 0.3 ? tumbler.top : 68) : forward > 0.3 ? tuning.full : tuning.cruise) * slow
      if (view.speed > vt) view.speed = Math.max(vt, view.speed - tuning.overspeed * dt)
      else view.speed = Math.min(vt, view.speed + (4 + 12 * (1 - view.speed / vt)) * dt)
    }
    view.maxSpeed = (chase ? tumbler.top : tuning.full) * slow

    // Lateral: steer toward a lateral speed; less authority at walking pace.
    const authority =
      (tuning.steer + tuning.steerGain * Math.min(view.speed / tuning.full, 1)) * (view.speed < 10 ? view.speed / 10 : 1)
    run.car.lat = approach(run.car.lat, right * authority, tuning.lateralAccel * dt)
    view.x += run.car.lat * dt
    const yaw = clamp(Math.atan2(run.car.lat, Math.max(view.speed, 1)), -tuning.yawLimit, tuning.yawLimit)
    run.car.yaw = approach(run.car.yaw, yaw, 0.6 * dt)
    run.car.scraping = Math.max(0, run.car.scraping - dt * 3)
    if (Math.abs(view.x) > course.edge) {
      view.x = Math.sign(view.x) * course.edge
      run.car.lat = -Math.sign(view.x) * 1.2
      const turningRight = gateUnlocked && right > 0.3 && (
        view.s >= entryCue && (view.s < forkS || course.fessler && view.s < forkS + 150) ||
        course.fessler && view.s >= exitCue && view.s < mergeS
      )
      if (racing && !turningRight) {
        view.speed = Math.max(0, view.speed - tuning.wallDrag * dt)
        run.car.scraping = 1
        walled += dt
        if (walled >= tuning.wallBreaksCombo && view.combo > 0) breakCombo()
        scrapeCue -= dt
        if (scrapeCue <= 0) {
          emit('scrape')
          scrapeCue = 0.22
        }
        hurt(tuning.wallDamage * dt, false)
      }
    } else walled = 0
    view.s += view.speed * dt
    run.car.shake = Math.max(0, run.car.shake - dt * 2.5)
    view.stats.topSpeed = Math.max(view.stats.topSpeed, view.speed)
    if (racing && snatchEnabled(view)) {
      if (view.speed >= snatch.kaze && !at300) emit('reach300')
      at300 = view.speed >= snatch.kaze
      if (view.tether) speeds.sample(view.speed, run.t)
    }
    // Slipstream: following a car in the same lane fills the nitro.
    if (racing && !view.boosting) {
      for (const car of cars) {
        if (!car.active || car.role === 'down' || offRoad(car)) continue
        const gap = car.s - view.s - (car.length + player.length) / 2
        if (gap > 4 && gap < 20 && Math.abs(car.x - view.x) < 1.2) {
          gainNitro(tuning.nitro.slipstream * dt, 'スリップストリーム')
          break
        }
      }
    }
  }

  // --- overtakes, snatches and collisions --------------------------------------

  function stopRush() {
    record.rush = 0
    record.last = null
    previousSnatch = undefined
  }

  function tetherPayout(car: Vehicle, take: number) {
    const paid = payout(take, car.pay * risk(), 0, car.copperMultiplier)
    if (paid > 0) stealth.stolen = true
    return paid
  }

  function collectExtra(car: Vehicle, tier: SnatchTier) {
    const take = extraTake(car.cash, tier, mode)
    car.cash -= take
    car.hit = 0
    if (take > 0) tetherPayout(car, take)
    // A normal skim on this same crossing may already have taken the last coin.
    if (car.cash === 0) finishDrain(car)
  }

  function highSpeedPass(car: Vehicle, tier: SnatchTier, gap: number, before: number) {
    const tether = view.tether!
    car.snatched = true
    tether.relay = true
    tetherCooldown = snatch.cooldown
    lastTetherable = -Infinity
    const prior = previousSnatch
    const all = fullTake(snatchTiers[tier])
    // Use live balances: normal drain may have continued after the previous pass.
    if (all && prior && prior.cash > 0 && prior.role !== 'down') collectExtra(prior, tier)
    collectExtra(car, tier)
    previousSnatch = car
    record.counts[tier]++
    record.rush++
    record.best = Math.max(record.best, record.rush)
    const reward = rushReward(record.rush, mode, tier, gap)
    view.cash += reward.copper
    if (reward.cells) gainNitro(reward.cells * chargePerCell, 'SNATCH RUSH')
    const paid = view.cash - before
    record.total += paid
    record.largest = Math.max(record.largest, paid)
    record.last = { tier, paid, age: 0, rush: record.rush }
    emit(all ? 'kaze' : 'highSpeed', record.rush)
    fling(car, 'cash', all ? 14 : 5)
    if (!car.cash) release()
  }

  function passed(car: Vehicle) {
    const dy = car.x - view.x
    const gap = sideGap(view, car)
    const rel = view.speed - car.speed
    if (gap < 4) emit('pass', Math.sign(dy) * clamp(1 - gap / 4, 0.1, 1))
    if (car.touched < 1 || gap < -0.05) return
    const boosting = view.boosting
    const wide = mode === 'oracle' || (mode === 'judgment' && boosting)
    const skim = kinds[car.kind].skim
    if (scanned(view, car) && car.cash > 0 && skim > 0 && !car.skimmed && gap <= (wide ? tuning.wideSkim : reach.skim) && rel >= 4) {
      const neuro = gap <= reach.neuro
      const take = Math.min(car.cash, skim * (car.role === 'tutorial' ? 2 : 1))
      car.cash -= take
      if (car.cash === 0 && car.role === 'gold') completeJob('gold')
      car.skimmed = true
      car.hit = 0
      const paid = payout(take, risk() * (neuro ? neuroScale : 1) * car.pay, 1, car.copperMultiplier)
      view.stats.skims++
      if (neuro) view.stats.neuro++
      chain(neuro ? 2 : 1)
      gainNitro(neuro ? 2 * chargePerCell : tuning.nitro.skim, neuro ? 'ニューロ奪取' : 'かすめ取り')
      const skimHeat = car.kind === 'limo' ? 0.2 : 0.1
      addHeat(view.tether?.car === car.id ? skimHeat : skimHeat / 2)
      popup(neuro ? 'perfect' : 'snatch', neuro ? 'ニューロ!' : `SNATCH +${paid} C`, neuro ? `+${paid} C` : undefined, car.id)
      // The skims only the mode allows, and 《神の御言葉》's extra neuro payout
      if (mode === 'judgment' && boosting && (car.scan < 1 || gap > reach.skim))
        modeFlash(car.scan < 1 ? 'スキャン無しでかすめ取った' : '離れた車からかすめ取った')
      if (mode === 'oracle' && (neuro || gap > reach.skim)) modeFlash(neuro ? `ニューロ ×${neuroScale}` : '離れた車からかすめ取った')
      emit(neuro ? 'perfect' : 'snatch', view.combo)
      fling(car, 'cash', neuro ? 3 : 1)
      snatchHint = true
      chatter('civSkim', car)
      return
    }
    if (gap <= reach.near && rel >= 8) {
      const neuro = gap <= reach.neuro
      chain(neuro ? 2 : 1)
      const fortress = view.signal < 0.5 ? 2 : 1
      gainNitro((neuro ? 2 : 1) * chargePerCell * (boosting ? 2 : 1) * fortress, neuro ? 'ニューロ回避' : 'ニアミス')
      view.stats.near++
      if (neuro) view.stats.neuro++
      popup(neuro ? 'perfect' : 'near', neuro ? 'ニューロ!' : 'NEAR MISS', undefined, car.id)
      emit(neuro ? 'perfect' : 'near')
      chatter(neuro ? 'civNeuro' : 'civNear', car)
      return
    }
    if (view.combo > 0) {
      view.comboTime = Math.min(comboWindow(), view.comboTime + tuning.combo.pass)
      if (grace > 0) grace = Math.min(plainWindow(), grace + tuning.combo.pass)
    }
  }

  function collide(dt: number) {
    invulnerable -= dt
    const racing = view.phase === 'race'
    for (const car of cars) {
      if (!car.active || car.role === 'down' || offRoad(car)) continue
      const dx = car.s - view.s
      const dy = car.x - view.x
      car.touched += dt
      if (car.dx > 0 && dx <= 0 && view.phase === 'race') {
        const before = view.cash
        passed(car)
        if (view.tether?.car === car.id && !car.snatched && snatchEnabled(view)) {
          const gap = sideGap(view, car)
          const tier = speeds.tier(run.t, gap, record.rush)
          if (tier && gap <= reach.skim && scanned(view, car)) highSpeedPass(car, tier, gap, before)
        }
      }
      car.dx = dx
      const halfL = (car.length + player.length) / 2
      const halfW = (car.width + player.width) / 2
      if (Math.abs(dx) >= halfL || Math.abs(dy) >= halfW) continue
      const depthS = halfL - Math.abs(dx)
      const depthX = halfW - Math.abs(dy)
      const away = dy > 0 ? -1 : 1
      if (!racing) {
        // The result stays up until the player leaves: the stopped car (and the seat with it) is not
        // pushed any more. Whoever touches it is moved off instead.
        if (Math.abs(dy) > halfW * 0.55 || depthX < depthS * 0.3 || car.kind === 'bike') car.x -= away * (depthX + 0.05)
        else {
          car.s = view.s + (dx > 0 ? halfL : -halfL)
          car.speed = dx > 0 ? Math.max(car.speed, view.speed) : Math.min(car.speed, view.speed)
        }
        continue
      }
      const police = car.kind === 'police' || car.role === 'pursuit' || car.role === 'escort'
      // Who moved into whom: the player's lateral velocity toward the car.
      const playerPushed = run.car.lat * -away > 1
      car.touched = 0
      if (Math.abs(dy) > halfW * 0.55 || depthX < depthS * 0.3 || car.kind === 'bike') {
        // Side contact: both bounce apart.
        view.x += away * (depthX * 0.6 + 0.05)
        car.x -= away * (depthX * 0.4 + 0.05)
        run.car.lat = away * 5
        car.lat = -away * 3
        // Ran into a 族 bike from behind: it goes over.
        if (racing && car.role === 'shinsei' && car.kind === 'bike' && car.job >= 0 && dx > 0 && view.speed - car.speed > 5) {
          if (invulnerable <= 0) crewHurt(0.04, false, '')
          invulnerable = Math.max(invulnerable, 0.3)
          emit('crash', view.speed - car.speed)
          crewDown(car, view.boosting ? 'NITRO RAM' : '転倒')
          continue
        }
        // A 新星狂走會 raider lunging across: its ram, unless the player was the one shoving.
        if (invulnerable <= 0 && racing && car.role === 'shinsei' && car.stage === 3 && car.job >= 0 && !playerPushed) {
          invulnerable = 0.5
          crewRam(car, away)
          continue
        }
        if (invulnerable <= 0 && racing) {
          invulnerable = 0.4
          if (car.tier === 1 && car.role === 'pursuit') {
            view.speed *= 0.85
            if (spared(car)) emit('bump')
            else {
              hurt(0.12, true, 'RAM')
              emit('crash', 20)
            }
          } else {
            view.speed *= 0.93
            wearCombo(1)
            if (!spared(car)) hurt(car.role === 'limits' || car.role === 'shinsei' ? 0.02 : 0.04, false)
            emit('bump')
          }
          if (playerPushed) addHeat(police ? 0.3 : 0.05)
          if (car.role === 'limits') shoved(car, playerPushed)
          if (car.role === 'shinsei') crewShoved(car, playerPushed)
        }
      } else if (dx > 0 && car.role === 'shinsei' && racing) {
        // Rear-ended a 新星狂走會 rider: a bike (or a car hit under nitro) goes over, a car holds the player up.
        const impact = Math.max(0, view.speed - car.speed)
        view.s = car.s - halfL
        view.speed = Math.min(view.speed, Math.max(car.speed - 4, 12))
        if (view.tether) release()
        if (invulnerable <= 0) {
          invulnerable = 0.6
          crewHurt((0.05 + 0.003 * impact) * (view.boosting ? 1.3 : 1), true, 'CRASH')
          emit('crash', impact)
          // Under nitro a car goes over (a truck does not), and every ram from behind counts as a shove; bikes are
          // handled with the side contacts.
          car.dents++
          const need = car.crew === 'hans' ? crewTune.hansDents : car.crew === 'queen' ? crewTune.queenDents : crewTune.dents
          if (car.job >= 0 && ((view.boosting && car.kind !== 'truck') || car.dents >= need)) crewDown(car, view.boosting ? 'NITRO RAM' : 'RAM')
          else car.speed = Math.max(car.speed, view.speed + 2 + impact * 0.2)
        }
      } else if (dx > 0) {
        // Rear-ended the car ahead.
        const impact = Math.max(0, view.speed - car.speed)
        view.s = car.s - halfL
        const after = Math.max(car.speed - 6, 15)
        view.speed = Math.min(view.speed, after)
        car.speed = Math.max(car.speed + impact * 0.25, view.speed + 3)
        if (view.tether) release()
        if (invulnerable <= 0 && racing) {
          invulnerable = 0.6
          if (spared(car)) emit('bump')
          else {
            hurt((0.06 + 0.004 * impact) * (view.boosting ? 1.5 : 1), true)
            emit('crash', impact)
          }
          chatter('civRear', car)
          addHeat(police ? 0.3 : 0.05)
          if (car.role === 'limits' && pack) pack.pressure += tuning.limits.bump
        }
      } else if (car.role === 'limits' && car.job >= 0) {
        // A LIMITS tailgater nudging the bumper, or ploughing into a brake check.
        view.s = car.s + halfL
        rammed(car, car.speed - view.speed, racing)
      } else {
        // Hit from behind.
        view.s = car.s + halfL
        view.speed += 5
        car.speed = Math.min(car.speed, view.speed - 6)
        if (invulnerable <= 0 && racing) {
          invulnerable = 0.4
          if (!spared(car)) hurt(0.03, false)
          emit('bump')
        }
      }
    }
    if (!racing) return
    // The army's armor knocks traffic aside. A jam opens a window to lure it into a heavy vehicle.
    for (const cop of cars) {
      if (!cop.active || (cop.role !== 'pursuit' && cop.role !== 'escort')) continue
      for (const other of cars) {
        if (!other.active || other === cop || other.role === 'down' || offRoad(other)) continue
        const dx = other.s - cop.s
        if (dx <= 0 || dx >= (other.length + cop.length) / 2) continue
        if (Math.abs(other.x - cop.x) >= (other.width + cop.width) / 2 - 0.2) continue
        if (cop.speed - other.speed > 6) {
          if (cop.jet) {
            if (other.kind === 'truck' || other.kind === 'armored') {
              if (cop.jammed > 0) {
                takedown(cop)
                break
              }
              const impact = tumbler.impact[other.kind]
              cop.jet.phase = 'idle'
              if (!cop.jet.narukami) {
                if (boostAllowed && cop.jet.impactLock <= 0) chatter('tumblerImpact')
                cop.jet.impactLock = tumbler.impactLock
              }
              cop.speed = Math.min(cop.speed, impact.speed)
              cop.react = Math.max(cop.react, impact.recovery)
            }
            if (view.tether?.car === other.id) release()
            other.role = 'down'
            other.spin = 1.5
            other.knockback = other.x < cop.x ? -8 : 8
            other.locked = false
            if (Math.abs(cop.s - view.s) < 80) emit('bump')
            continue
          }
          other.speed = Math.max(0, other.speed - 6)
          takedown(cop)
          if (cop.kind === 'police' && cop.tier !== 2 && Math.abs(other.s - view.s) < 150) chatter('civCop', other)
          break
        }
        cop.speed = Math.min(cop.speed, other.speed - 1)
      }
    }
    // LIMITS members plough into traffic they did not see coming (the player swerved round it at the last moment).
    for (const member of cars) {
      if (!member.active || member.role !== 'limits') continue
      for (const other of cars) {
        if (!other.active || other === member || other.role === 'down' || other.gang || offRoad(other)) continue
        const dx = other.s - member.s
        if (dx <= 0 || dx >= (other.length + member.length) / 2) continue
        if (Math.abs(other.x - member.x) >= (other.width + member.width) / 2 - 0.2) continue
        // Only a member the player has blinded (a tailgater who saw nothing past the player's tail) or just shoved
        // smashes into it; the others are skilled enough to get away with being held up.
        if (member.met && member.react > 0 && member.speed - other.speed > gangTune.smash) {
          other.speed = Math.max(0, other.speed - 6)
          crush(member, 'SMASHED')
          if (Math.abs(other.s - view.s) < 150) chatter('civGang', other)
          break
        }
        member.speed = Math.min(member.speed, other.speed - 1)
        member.x += Math.sign(member.x - other.x || 1) * 0.08
      }
    }
    // 新星狂走會 riders: a lunge that missed the player and found another car (or the barrier) ends in a wipeout.
    for (const rider of cars) {
      if (!rider.active || rider.role !== 'shinsei' || rider.job < 0) continue
      const lunging = rider.stage === 3 && rider.crew !== 'wall'
      if (lunging && rider.crew !== 'hans' && Math.abs(rider.x) >= course.edge - 0.02 && Math.abs(rider.lat) > 4) {
        crewDown(rider, 'WIPEOUT', Math.abs(rider.s - view.s) < 30)
        continue
      }
      for (const other of cars) {
        if (!other.active || other === rider || other.role === 'down' || offRoad(other)) continue
        const ds = other.s - rider.s
        if (Math.abs(ds) >= (other.length + rider.length) / 2) continue
        if (Math.abs(other.x - rider.x) >= (other.width + rider.width) / 2 - 0.15) continue
        if (lunging && rider.crew !== 'hans') {
          other.lat = Math.sign(other.x - rider.x || 1) * 3
          crewDown(rider, 'WIPEOUT', Math.abs(rider.s - view.s) < 30)
          break
        }
        // Side by side or nose to tail: ease apart. The berserk truck just shoves the other one aside.
        if (rider.crew === 'hans' && rider.stage > 0) {
          other.x = clamp(other.x + Math.sign(other.x - rider.x || 1) * 0.14, -course.edge, course.edge)
          if (ds > 0 && Math.abs(other.x - rider.x) < (other.width + rider.width) / 2 - 0.6) rider.speed = Math.min(rider.speed, other.speed - 0.5)
          continue
        }
        if (ds > 0) rider.speed = Math.min(rider.speed, other.speed - 0.5)
        rider.x += Math.sign(rider.x - other.x || 1) * 0.06
      }
    }
    threat(dt)
  }

  function threat(dt: number) {
    let boxing = 0
    for (const car of cars)
      if (car.active && car.role === 'pursuit' && Math.abs(car.s - view.s) <= 8 && Math.abs(car.x - view.x) <= 4.5) boxing++
    // Convoy escorts also give chase. Credit the vehicle driving the capture gauge.
    let leader: Vehicle | undefined
    for (const car of cars) {
      if (!car.active || car.role !== 'pursuit') {
        if (car.kind === 'police') car.threat = 0
        continue
      }
      const close = Math.abs(car.s - view.s) <= 8 && Math.abs(car.x - view.x) <= 4.5 && view.speed <= car.speed + 2
      if (close) car.threat += tiers[car.tier].threat * (boxing >= 2 || view.speed < 22 ? 1.5 : 1) * dt
      else car.threat -= 0.35 * dt
      car.threat = clamp(car.threat, 0, invincible ? 0.9 : 1)
      if (car.threat > (leader?.threat ?? 0)) leader = car
    }
    view.bust = leader?.threat ?? 0
    warnedBox -= dt
    if (boxed() && warnedBox <= 0) {
      warnedBox = 3
      popup('warning', 'BOXED IN', '包囲されています')
      emit('warning')
      if (leader && pursuingHound(leader)) chatter('reiBoxed')
    }
    if (leader && view.bust >= 1 && !invincible) {
      end('busted', pursuingHound(leader) ? 'hound' : leader.tier === 2 ? 'army' : 'escort')
    }
  }

  // --- scan, lock and the action ------------------------------------------------

  function inJobTetherRange(car: Vehicle) {
    if (!limitsJob || !riding(car) || car.cash <= 0 || (record.rush && car.snatched)) return false
    const dx = car.s - view.s
    return dx >= -gangTune.jobTether.behind && dx <= reach.tetherAhead && sideGap(view, car) <= gangTune.jobTether.gap
  }

  function scan(dt: number, look: number | null) {
    const gaze = look ?? 0
    const rate = view.blockedScan ? 0 : tuning.scan.rate * (view.drone ? tuning.scan.drone : 1)
    const current = view.target >= 0 ? cars[view.target] : null
    let best: Vehicle | null = null
    let bestScore = 0
    let currentScore = 0
    for (const car of cars) {
      car.locked = false
      if (!car.active || car.role === 'down') continue
      const dx = car.s - view.s
      const dy = car.x - view.x
      const seen = Math.abs(Math.atan2(dy, Math.max(dx, 0.5)) - gaze) < tuning.gazeCone
      if (car.kind !== 'police' && car.scan < 1 && dx < tuning.scan.ahead && dx > -tuning.scan.behind && Math.abs(dy) < tuning.scan.side)
        car.scan = Math.min(1, car.scan + rate * (seen ? tuning.scan.gaze : 1) * dt)
      if (view.phase !== 'race' || car.kind === 'police' || car.cash <= 0) continue
      // On touch devices the same button fires nitro and the hook. Keep the
      // nitro prompt available on the approach to the third practice car.
      if (practicing && record.rush && car !== practice) continue
      if (record.rush && (car.snatched || dx <= 0)) continue
      if (dx < -tuning.lock.behind || dx > tuning.lock.ahead || Math.abs(dy) > tuning.lock.side) continue
      const score = (car.cash * (seen ? 2 : 1)) / (1 + Math.max(dx, 0) / 20 + Math.abs(dy) / 3.6)
      if (car === current) currentScore = score
      if (score > bestScore) {
        best = car
        bestScore = score
      }
    }
    lockAge += dt
    let target: Vehicle | null = current && currentScore > 0 ? current : null
    if (!target) {
      target = best
      lockAge = 0
    } else if (best && best !== target && bestScore > currentScore * tuning.lock.ratio && lockAge >= tuning.lock.hold) {
      target = best
      lockAge = 0
    }
    // Keep the prompt steady while the driver reacts, even when a richer car passes in front.
    if (limitsJob && pack && view.phase === 'race') {
      const rival = current && inJobTetherRange(current) ? current : pack.members.find(inJobTetherRange)
      if (rival) target = rival
    }
    if (target) target.locked = true
    if (target && target.id !== view.target) emit('lock')
    view.target = target ? target.id : -1
  }

  function tetherable() {
    if (view.phase !== 'race' || (view.tether && !view.tether.relay) || tetherCooldown > 0 || view.target < 0) return null
    const car = cars[view.target]
    if (inJobTetherRange(car)) return car
    const dx = car.s - view.s
    const fast = snatchEnabled(view) && view.speed >= snatch.flash
    if (dx < -reach.tetherBehind || dx > (fast ? snatch.ahead : reach.tetherAhead)) return null
    if (sideGap(view, car) > (fast ? snatch.gap : reach.tetherGap)) return null
    return car
  }

  function jammable() {
    if (view.phase !== 'race' || view.nitro < tuning.nitro.jam) return null
    for (const car of cars)
      if (car.active && car.role === 'pursuit' && (car.threat >= 0.3 || (car.jet?.narukami && view.blockedScan)) && Math.hypot(car.s - view.s, car.x - view.x) <= tuning.jamRadius) return car
    return null
  }

  function hint(): ActionHint {
    // The result screen: back to the arcade, once the run's last taps can no longer land here.
    if (run.ended >= tuning.skipAfter && view.phase !== 'quit') return 'skip'
    if (view.phase !== 'race' || cutFrozen(view.cut) || run.intro) return 'none'
    if (chase) return canPulse(chase, view.s) ? 'jam' : 'nitro'
    if (tetherable()) return 'tether'
    // Phones share one action button. Only prefer a breakout over jamming when boost is available.
    if (boostAllowed && breakthrough && boxed()) return 'nitro'
    if (jammable()) return 'jam'
    return boostAllowed ? 'nitro' : 'none'
  }

  /** The BOXED IN warning's threshold */
  function boxed() {
    return view.bust > 0.45
  }

  /** 《突破》 hits once on ignition. A burn started while boxed in also shields against incoming pursuers. */
  function breakout() {
    if (!breakthrough) return
    const surrounded = boxed()
    const before = view.stats.takedowns
    let hitHound = false
    for (const car of cars) {
      if (!car.active || car.role === 'down' || offRoad(car)) continue
      if (Math.hypot(car.s - view.s, car.x - view.x) > tuning.jamRadius) continue
      if (pursuingHound(car)) hitHound = true
      if (view.target === car.id) view.target = -1
      // Use each gang's own defeat rules so pack bonuses, loot and named riders still count.
      if (car.role === 'limits') crush(car, 'NITRO RAM')
      else if (car.role === 'shinsei') crewDown(car, 'NITRO RAM')
      else takedown(car, 'breakthrough')
    }
    if (surrounded) {
      shielded = true
      sparedShown = false
      emit('jam')
      if (hitHound) chatter('reiBreakout')
    }
    const count = view.stats.takedowns - before
    if (count) modeFlash(`${count} 台テイクダウン`)
    else if (surrounded) modeFlash('包囲を突破')
    resolveGroupJob()
  }

  // The last opponent can fall between ticks or just before a crash. Pay the group bonus
  // through the normal encounter logic without advancing the simulation.
  function resolveGroupJob() {
    if (limitsJob && pack && pack.defeated === pack.members.length) gang(0)
    if (job === 'crew' && crew && crew.downs === crew.members.length) crewTick(0)
  }

  /**
   * Contact with this car does no harm: a pursuer during a 《突破》 burn. The first such contact of a burn whose mark
   * gets past modeFlash's interval shows it (a contact right after breakout's own mark does not use up the burn's one)
   */
  function spared(car: Vehicle) {
    if (!shielded || car.role !== 'pursuit') return false
    if (!sparedShown) sparedShown = modeFlash('追手に当たっても無傷')
    return true
  }

  function handleAction(nitro = true) {
    // While paused the action only resumes: the same tap must not also fire nitro or miss a tether.
    if (run.paused) return togglePause()
    // Behind a cut's veil it does nothing: taps held through it must not fire a tether or nitro on resuming.
    if (cutFrozen(view.cut)) return
    const kind = hint()
    if (kind === 'skip') {
      skipped = true
      return
    }
    if (kind === 'none') return
    if (kind === 'tether') return hook(tetherable()!)
    if (chase && kind === 'jam') {
      chase.emp = 3
      chase.cooldown = 8
      emit('jam')
      return
    }
    if (kind === 'jam') {
      const car = jammable()!
      view.nitro -= tuning.nitro.jam
      car.threat = car.tier === 2 ? car.threat / 2 : 0
      car.jammed = car.tier === 2 ? tumbler.jam : 3
      if (car.jet && car.jet.phase !== 'cooling') car.jet.phase = 'idle'
      if (car.jet?.narukami) view.blockedScan = false
      popup('bonus', 'JAMMED', '追跡車の電子系を妨害', car.id)
      emit('jam')
      if (car.tier === 2) chatter('tumblerJammed')
      else if (pursuingHound(car)) chatter('reiJammed')
      return
    }
    // A PC click never fires nitro, and so never shows MISS or plays the empty sound either.
    if (!nitro) return
    // Nitro, unless a tether was possible a moment ago (a late tap on a phone should not fire nitro).
    if (run.t - lastTetherable < tuning.tether.miss) {
      popup('miss', 'MISS')
      emit('miss')
      return
    }
    if (view.nitro < tuning.nitro.min - 1e-6) {
      popup('miss', 'NITRO EMPTY')
      emit('empty')
      chatter('nitroEmpty')
      return
    }
    const use = Math.min(tuning.nitro.tap, view.nitro)
    view.nitro -= use
    if (view.nitro < 1e-6) view.nitro = 0
    burst = Math.min(tuning.nitro.bank * burnScale, burst + (tuning.nitro.burn * burnScale * use) / tuning.nitro.tap)
    if (!view.boosting) {
      popup('nitro', 'NITRO')
      emit('nitro')
      if (mode === 'escape') modeFlash(`ニトロ持続 ×${burnScale}`)
      view.boosting = true
    }
    breakout()
    if (tutorial === 2) tutorial = 3
  }

  function hook(car: Vehicle) {
    release()
    speeds = speedMemory(mode)
    speeds.sample(view.speed, run.t)
    view.tether = { car: car.id, time: 0, limit: car.limit, taken: 0, neuro: false, extended: car.s - view.s > reach.tetherAhead }
    neuroShown = false
    drainCarry = 0
    addHeat(kinds[car.kind].tetherHeat)
    chain(1)
    view.stats.tethers++
    emit('clamp')
    car.hit = 0
    if (tutorial === 1) tutorial = 2
    // How the car reacts (spec 2.14)
    car.base = car.speed
    if (car.role === 'tutorial' && snatchEnabled(view)) return
    if (car.gang) {
      // A LIMITS member does not take it lying down: it rams back.
      car.ram = 1.1
      emit('honk', Math.sign(car.x - view.x))
    } else if (car.crew) {
      // A 新星狂走會 rider answers with its horn; its own ramming does the rest.
      emit('honk', Math.sign(car.x - view.x))
    } else if (car.kind === 'compact') car.react = 2
    else if (car.kind === 'limo' || car.kind === 'bike') car.react = car.limit + 1
    else if (car.kind === 'sedan') {
      const direction = view.x < car.x ? 1 : -1
      if (canEnter(car, car.lane + direction, true)) signal(car, direction, 0.15)
    } else if (car.kind === 'truck' && random() < 0.4) {
      car.react = 2
      signal(car, Math.sign(view.x - car.x) || 1, 0.6)
      chatter('civSwerve', car)
      return
    } else if (car.kind === 'armored') {
      car.ram = 2
      if (mode === 'oracle') modeFlash('輸送車を一気に吸う')
      for (const guard of cars)
        if (!army && guard.active && guard.role === 'escort' && guard.ward === car.id) {
          chatter('civEscort', guard)
          guard.role = 'pursuit'
          guard.rank = spawned++
          guard.restless = 4
        }
    }
    chatter('civTether', car)
  }

  function release() {
    const tether = view.tether
    if (!tether) return
    view.tether = null
    if (!tether.relay) tetherCooldown = tuning.tether.cooldown
    if (tether.taken > 0 || tether.relay) tetherTook++
    if (tether.taken > 0) popup('snatch', `+${tether.taken} C`, 'TETHER', tether.car)
  }

  function drain(dt: number) {
    const tether = view.tether
    if (!tether) return
    const car = cars[tether.car]
    tether.time += dt
    const dx = car.s - view.s
    const gap = sideGap(view, car)
    const jobRider = limitsJob && riding(car)
    if (
      !car.active ||
      car.role === 'down' ||
      view.phase !== 'race' ||
      tether.time >= tether.limit ||
      dx > (tether.extended ? snatch.ahead : reach.tetherAhead) + 3 ||
      dx < -(jobRider ? gangTune.jobTether.behind : 30) ||
      gap > reach.tetherBreak
    )
      return release()
    if (tether.extended) {
      if (dx > reach.tetherAhead) return
      tether.extended = false
    }
    // Armored transports ram the player every 2 s while hooked, LIMITS members every 1.5 s.
    if (car.kind === 'armored' || car.gang) {
      car.ram -= dt
      if (car.ram <= 0) {
        car.ram = car.gang ? 1.5 : 2
        car.x += Math.sign(view.x - car.x) * 0.6
        if (gap <= 1.5) {
          view.x += Math.sign(view.x - car.x) * 1.5
          run.car.lat = Math.sign(view.x - car.x) * 4
          hurt(car.gang ? 0.04 : 0.06, false)
          popup('crash', 'RAM', car.gang ? 'LIMITS の体当たり' : '輸送車の体当たり')
          if (car.gang && pack) pack.pressure += tuning.limits.ram
          emit('bump')
        }
      }
    }
    if (tether.time < tuning.tether.flight) return
    const aligned = Math.abs(dx) <= 3
    const neuro = aligned && gap <= reach.neuro
    let rate: number
    if (car.kind === 'armored') rate = mode === 'oracle' || gap <= 1 ? 8 : 2
    else rate = kinds[car.kind].drain * clamp((reach.tetherGap - gap) / 2.4, 0.3, 1) * (aligned ? 1 : 0.5)
    if (car.role === 'gold') rate = 8 * clamp((reach.tetherGap - gap) / 2.4, 0.3, 1) * (aligned ? 1 : 0.5)
    if (jobRider) rate = Math.max(rate * 3, car.full * gangTune.jobTether.drain)
    if (neuro) rate *= neuroScale
    tether.neuro = neuro
    if (neuro && !neuroShown) {
      neuroShown = true
      view.stats.neuro++
      popup('perfect', 'ニューロ!', `DRAIN ×${neuroScale}`, car.id)
      if (mode === 'oracle') modeFlash(`ニューロ ×${neuroScale}`)
      emit('perfect')
    }
    drainCarry += rate * dt
    drainSound -= dt
    while (drainCarry >= 1 && car.cash > 0) {
      drainCarry -= 1
      car.cash -= 1
      tether.taken += tetherPayout(car, 1)
      if (drainSound <= 0) {
        drainSound = 1 / Math.min(tuning.tether.drainSounds, rate)
        emit('drain', rate)
        fling(car, 'cash', 1)
      }
    }
    if (car.cash > 0) return
    finishDrain(car)
    release()
  }

  function finishDrain(car: Vehicle) {
    if (car.role === 'gold') completeJob('gold')
    chain(1)
    gainNitro(0.5 * chargePerCell, '吸い切り')
    if (car.kind === 'armored') {
      completeJob('convoy')
      view.stats.jackpots++
      const paid = payout(tuning.jackpot)
      addHeat(1)
      chain(2)
      popup('jackpot', `JACKPOT +${paid} C`, '紅蓮の輸送車を空にした', car.id)
      emit('jackpot')
      fling(car, 'case', 4)
      chatter('jackpot')
      chatter('civEmpty', car)
    } else if (car.gang) emptied(car)
    else {
      popup('bonus', 'EMPTY', undefined, car.id)
      emit('empty')
      if (car.role === 'gold') fling(car, 'case', 2)
      chatter('civEmpty', car)
    }
  }

  // --- scripted stretches --------------------------------------------------------

  const practiceHints = [
    '光る車の横を、帯の上でかすめて抜け',
    advice.cautious ? 'テザーは控えめに。HEATを抑えて走れ' : '横に並んでテザー。張り付くほど多く吸える',
    boostAllowed ? 'ニトロで一気に加速しろ' : 'ニトロはジャミングに使え',
  ]

  // Space practice cars relative to the last pass so the third is reachable
  // inside the five-second window even after a slow start.
  function snatchPractice(event: (typeof events)[number]) {
    if (view.s >= event.end) practicing = false
    if (!practicing || view.phase !== 'race') return
    if (view.s > 60) chatter('tutorial')
    if (practice && (!practice.active || practice.s < view.s)) practice = undefined
    if (!practice && event.state < 3) {
      const lane = laneOf(view.x)
      const next = lane < course.lanes / 2 ? lane + 1 : lane - 1
      const last = event.state === 2
      const car = spawn(event.state === 1 ? 'limo' : 'sedan', view.s + (last ? 125 : 175), next, 'tutorial', 24)
      if (car) {
        car.paint = 'tutorial'
        car.cash = car.full = last ? 40 : car.cash * 2
        car.scan = 1
        practice = car
        event.state++
      }
    }
    if (!practice) {
      practicing = false
      return
    }
    view.hint = advice.practice(event.state, record)
    view.adviceVoice = advice.practiceVoice(event.state)
    if (view.adviceVoice) view.adviceRemaining = (practice.s - view.s) / Math.max(1, view.speed - practice.speed)
  }

  function scripted(dt: number) {
    for (const event of events) {
      const { kind, start, end } = event
      if (kind === 'tutorial') {
        if (snatchEnabled(view)) {
          snatchPractice(event)
          continue
        }
        // Practice marks at s 150, 550 and 1000, in the lane beside the player.
        const marks = [150, 550, 1000]
        if (event.state < marks.length && view.s >= marks[event.state] - 330 && view.s < end) {
          const s = marks[event.state]
          const lane = clamp(laneOf(view.x) + (random() < 0.5 ? -1 : 1), 0, course.lanes - 1)
          const kindOf: CarKind = event.state === 1 ? 'limo' : 'sedan'
          const car = spawn(kindOf, Math.max(s, view.s + 120), lane, 'tutorial', event.state === 1 ? 30 : 24)
          if (car) {
            car.paint = 'tutorial'
            car.cash = car.full = car.cash * 2
            car.scan = 1
          }
          event.state++
        }
        if (view.phase === 'race') {
          if (tutorial === 0 && (snatchHint || view.s > 520)) tutorial = 1
          if (tutorial === 1 && view.s > 980) tutorial = 2
          if (tutorial === 2 && view.s > end) tutorial = 3
          if (view.s < end) {
            view.hint = practiceHints[tutorial] ?? null
            if (tutorial < 2) view.adviceVoice = advice.practiceVoice(tutorial + 1)
          }
          // Not on a start past the practice (?cannonball=<section>, which marks the tutorial skipped)
          if (view.s > 60 && event.state !== 9) chatter('tutorial')
        }
      } else if (kind === 'bikes') {
        if (event.state === 0 && view.s >= start - 330) {
          event.state = 1
          for (let i = 0; i < 6; i++) {
            const car = spawn('bike', Math.max(start, view.s + 200) + i * 14 + random() * 6, i % course.lanes, 'traffic')
            if (car) car.x = course.laneX(car.lane) + (random() - 0.5) * course.laneWidth
          }
        }
      } else if (kind === 'fortress') {
        const inside = view.s >= start && view.s <= end
        view.signal = approach(view.signal, inside ? 0 : 1, dt / (inside ? 0.3 : 0.6))
        // Warn before the cut to the harbour, leaving time for Leon and the tuner's last call before signal loss.
        const ahead = start - view.s
        if (ahead > 0 && !spoken.has('tunnel')) {
          if (ahead < Math.max(250, 3.5 * view.speed)) chatter('tunnel')
          else if (view.heat >= 1 && ahead < Math.max(800, 12 * view.speed)) chatter('reiTunnel')
        }
        if (event.state === 0 && inside) {
          event.state = 1
          popup('warning', 'NO SIGNAL', 'FORTRESS')
          emit('section')
        } else if (event.state === 1 && view.s > end) {
          event.state = 2
          popup('bonus', 'SIGNAL RESTORED', 'AR 復帰')
          emit('section')
          view.heat = Math.max(0, view.heat - 1.5)
          chatter('tunnelOut')
        }
      } else if (kind === 'convoy') {
        if (event.state === 0 && view.s >= start) {
          event.state = 1
          const lane = integer([0, course.lanes - 1])
          const car = spawn('armored', view.s + 350, lane, 'jackpot', 26)
          if (car) {
            escort(car, -12, lane > 0 ? lane - 1 : lane + 1)
            escort(car, 12, lane < course.lanes - 1 ? lane + 1 : lane - 1)
          }
          // Keep the same radio slot and traffic timing without telling a cautious driver to attack.
          chatter(advice.avoidConvoy ? 'convoyEscort' : 'convoy')
        }
      } else if (kind === 'searchlight') {
        if (view.phase !== 'race' || view.s < start - 10 || view.s > end + 10) continue
        towers(event).forEach((s, k) => {
          if (Math.abs(view.s - s) >= 4 || Math.abs(view.x - beamX(k, run.t)) >= 3) return
          if (run.t - (lights.get(s) ?? -Infinity) < 2) return
          lights.set(s, run.t)
          addHeat(0.6, false)
          popup('warning', 'SEARCHLIGHT', '発見された')
          emit('heat', Math.floor(view.heat))
          chatter('reiSearchlight')
        })
      } else if (kind === 'limits') {
        // Not while 新星狂走會 is still around: the two gangs never ride at once (design 8.5)
        if (event.state === 0 && view.phase === 'race' && view.s >= start && !pack && !crew) {
          event.state = 1
          startPack(event)
        } else if (event.state === 0 && view.s > end) event.state = 9
      } else if (kind === 'shinsei') {
        if (event.state === 0 && view.phase === 'race' && view.s >= start && !crew && !pack) {
          event.state = 1
          startCrew(event)
        } else if (event.state === 0 && view.s > end) event.state = 9
      } else if (kind === 'roadblock') roadblock(event)
      else if (kind === 'goldTruck') {
        if (event.state === 0 && view.s >= start - 300 && view.s < end) {
          // Escaping after the spawn window closes is too late for the truck to appear.
          goldBlocked = army === 'chasing'
          if (goldBlocked) continue
          event.state = 1
          const car = spawn('truck', Math.max(start, view.s + 300), integer([0, course.lanes - 1]), 'gold', 22)
          if (car) {
            car.paint = 'gold'
            car.cash = car.full = 20
            car.pay = tuning.goldTruckPay
            car.limit = tuning.tether.long
            chatter('goldTruck')
          }
        }
      }
    }
  }

  function roadblock(event: (typeof events)[number]) {
    const line = event.end
    if (event.state === 0 && view.s >= event.start) {
      event.state = 1
      event.lane = integer([0, course.lanes - 1])
      event.width = view.heat >= 3 ? 2.4 : course.laneWidth
      const boardsOnly = army === 'chasing'
      view.roadblock = { s: line, lane: event.lane, width: event.width, boardsOnly }
      // Clear the stretch out of sight so the barricade is not jammed with traffic.
      for (const car of cars)
        if (car.active && car.role === 'traffic' && car.s > line - 300 && car.s < line + 40 && car.s - view.s > 150) car.active = false
      popup('warning', `検問 ${Math.round(line - view.s)}m`, `開いている車線 ${event.lane + 1}`)
      emit('warning')
      chatter(zone(line).army && !boardsOnly ? 'roadblockArmy' : 'roadblockAhead')
      chatter('reiRoadblock')
    }
    const standing = event.state === 1 || (event.state === 2 && view.roadblock?.s === line)
    if (standing) {
      const openX = course.laneX(event.lane)
      // Pursuers through a closed lane hit the barricade, also the ones following the player through it.
      for (const car of cars) {
        if (!car.active || (car.role !== 'pursuit' && car.role !== 'limits')) continue
        if (car.s < line - 1 || car.s - car.speed * 0.05 >= line || Math.abs(car.x - openX) <= event.width / 2) continue
        // The collision window can span several frames. The same barrier only deals one hit.
        if (car.jet?.narukami) {
          if (event.hitByNarukami) continue
          event.hitByNarukami = true
        }
        if (car.role === 'limits') {
          crush(car, 'BARRICADE')
          chatter('limitsBarricade')
        } else takedown(car)
      }
    }
    if (event.state === 1) {
      if (view.roadblock) view.roadblock.s = line
      const openX = course.laneX(event.lane)
      if (view.s >= line) {
        event.state = 2
        // This run's cash includes Ghost Gate transfers. Check before the checkpoint pays out or raises HEAT.
        if (!duel && line === route.baseTo && view.cash >= tumbler.minCash && view.heat >= 5) {
          armyPending = true
          chatter('armyClearance')
        }
        // Allow the car's sides to clip the boards if its centre is in the visible gap.
        const clear = Math.abs(view.x - openX) <= event.width / 2
        if (clear) {
          const paid = payout(10)
          chain(3)
          popup('jackpot', '検問突破!', `+${paid} C`)
          emit('jackpot')
          chatter('reiRoadblockPassed')
          chatter('roadblockClear')
        } else if (breakthrough) {
          modeFlash('バリケードを押し通った')
          emit('bump')
          chatter('reiBarricade')
        } else {
          view.speed = Math.min(view.speed, 10)
          hurt(0.35, true, 'BARRICADE')
          emit('crash', 40)
        }
        if (!clear) addHeat(zone(line).army ? 0.8 : 0.5, false)
      }
    }
    // The barricade stays up while pursuers that can still score a takedown (within 150 m) come through.
    if (event.state === 2 && view.roadblock?.s === line && view.s > line + 150) view.roadblock = null
  }

  // --- the street gang LIMITS (added by limits) -------------------------------------
  // A pack rolls up from behind, tailgates, leans in from the side and brake-checks from ahead. Pressure builds
  // while members are on the player; at 1 they take a toll. Outrun them (nitro), make them crash (swerve round
  // traffic, brake-check, shove into the barrier, lead them into a roadblock) or rob them (skim, tether).

  // The job needs the entire pack. Give stragglers a chance to catch up even after first contact.
  const gangTune = limitsJob ? {
    ...tuning.limits,
    shake: tuning.limits.far,
    dents: 1,
    rise: tuning.limits.rise / 2,
    extra: tuning.limits.extra / 2,
  } : tuning.limits
  const hints = [
    '前の車の直前で車線を変え、ぶつけさせろ',
    advice.cautious ? '幅寄せをかわして LIMITS を引き離せ' : '横に並んだ LIMITS からテザーで奪い返せ',
  ]
  if (boostAllowed) hints.unshift('ニトロで LIMITS を振り切れ')

  function riding(car: Vehicle) {
    return car.active && car.role === 'limits' && car.job >= 0
  }

  function shakeDistance(car: Vehicle) {
    return car.met ? gangTune.shake : gangTune.far
  }

  /** Added by kaze: a hound in pursuit, a LIMITS car or a 新星狂走會 rider on the player within 150 m */
  function chased() {
    return cars.some(
      (car) =>
        car.active &&
        Math.abs(car.s - view.s) <= 150 &&
        (car.role === 'pursuit' || riding(car) || (car.role === 'shinsei' && car.job >= 0)),
    )
  }

  /** The side of the player with room for a car alongside, keeping `side` when it still fits */
  function roomySide(car: Vehicle) {
    const beside = (car.width + player.width) / 2 + 0.8
    const left = view.x - beside >= -course.edge,
      right = view.x + beside <= course.edge
    if (car.side < 0 ? left : right) return car.side
    return left ? -1 : right ? 1 : car.side
  }

  function startPack(event: CourseEvent) {
    // A LIMITS stretch with another one still to come sends scouts; the last one brings the head. (Before shinsei the
    // course had two and the first sent scouts; now 新星狂走會 took that stretch and the one left brings the head.)
    const first = course.events.some((e) => e.kind === 'limits' && e.start > event.start)
    // Three scouts the first time; later the head with three cars and a bike.
    const lineup: [CarKind, 'member' | 'head', number][] = first
      ? [
          ['limits', 'member', 0],
          ['limits', 'member', 1],
          ['limits', 'member', 2],
        ]
      : [
          ['limits', 'member', 0],
          ['limits', 'member', 1],
          ['bike', 'member', 2],
          ['limits', 'member', 1],
          ['limits', 'head', 3],
        ]
    const members: Vehicle[] = []
    let head: Vehicle | null = null
    const home = laneOf(view.x)
    lineup.forEach(([kind, rank, job], i) => {
      const lane = clamp(home + [0, -1, 1, 1, 0][i], 0, course.lanes - 1)
      let s = view.s - 60 - i * 12
      for (let k = 0; k < 4 && !free(s, course.laneX(lane), 14); k++) s -= 9
      const car = spawn(kind, s, lane, 'limits', Math.min(gangTune.leave, view.speed + 16))
      if (!car) return
      car.gang = rank
      car.paint = 'limits'
      car.job = job
      car.side = job === 1 ? (members.some((m) => m.job === 1) ? 1 : -1) : i % 2 ? 1 : -1
      car.scan = 1
      car.base = view.speed
      car.honk = between([0.5, 2])
      if (kind === 'bike') car.cash = car.full = integer([10, 14])
      if (rank === 'head') {
        car.cash = car.full = 40
        car.pay = 1.5
        car.limit = tuning.tether.long
        car.length = 5.8
        head = car
      }
      members.push(car)
    })
    if (!members.length) return
    pack = { event, members, first, head, defeated: 0, pressure: 0, phase: 'approach', age: 0, amount: 0 }
    introduce('limits')
    popup('warning', 'LIMITS 接近', head ? 'STREET GANG — HEAD' : 'STREET GANG')
    emit('limits')
    chatter(head ? 'limitsHead' : 'limits')
    chatter('limitsCrew')
    if (cars.some(pursuingHound)) chatter('reiGang')
  }

  /** The nearest car ahead of a LIMITS member in its path, not counting the pack */
  function trafficAhead(car: Vehicle, lookahead: number) {
    let leader: Vehicle | null = null
    let gap = lookahead
    for (const other of cars) {
      if (!other.active || other === car || other.gang || offRoad(other)) continue
      const d = other.s - car.s
      if (d <= 0 || d >= gap || Math.abs(other.x - car.x) > (other.width + car.width) / 2 + 0.3) continue
      gap = d
      leader = other
    }
    return { leader, gap: leader ? gap - (leader.length + car.length) / 2 : Infinity }
  }

  /** Free road ahead (m) in the lane at x for a LIMITS member, or -1 when a car is alongside there */
  function roomAhead(car: Vehicle, x: number) {
    let room = 200
    for (const other of cars) {
      if (!other.active || other === car || other.gang || other.role === 'down' || offRoad(other)) continue
      if (Math.abs(other.x - x) >= (other.width + car.width) / 2 + 0.3) continue
      const ds = other.s - car.s
      const reach = (other.length + car.length) / 2
      if (Math.abs(ds) < reach + 2) return -1
      if (ds > 0) room = Math.min(room, ds - reach)
    }
    return room
  }

  /** Steering for a LIMITS member (see Vehicle.job) */
  function steerLimits(car: Vehicle, dt: number) {
    const dx = car.s - view.s
    const beside = (car.width + player.width) / 2
    const contact = (car.length + player.length) / 2
    // What the driver sees of the player's speed lags a little: a sudden brake catches a tailgater out.
    car.base += (view.speed - car.base) * Math.min(1, dt / 0.35)
    const seen = car.base
    car.timer -= dt
    let target = seen
    let goalX = car.x
    let blind = false
    let steer = 6
    if (car.job === -1) {
      // Beaten or shaken off: drop back toward the edge and fall out of sight.
      target = Math.max(12, view.speed - 20)
      goalX = course.laneX(car.x < 0 ? 0 : course.lanes - 1)
    } else if (car.job === -2 || car.job === -3) {
      // Leaving with a roar, round the player.
      target = gangTune.leave
      if (Math.abs(car.x - view.x) < beside + 1 && dx > -25 && dx < contact + 4)
        goalX = clamp(view.x + (car.x >= view.x ? 1 : -1) * (beside + 1.6), -course.edge, course.edge)
      if (Math.abs(goalX) >= course.edge - 0.01) goalX = view.x - Math.sign(goalX) * (beside + 1.6)
    } else if (dx < -14 && car.job !== 3) {
      // Closing in: in the player's lane for the tailgater, the lane beside for the others.
      target = view.speed + (dx < -40 ? 16 : 9)
      if (car.job === 0) goalX = view.x
      else {
        car.side = roomySide(car)
        goalX = view.x + car.side * (beside + 1.4)
      }
    } else if (car.job === 0) {
      // Tailgate bumper to bumper, headlights flashing; every few seconds a nudge.
      steer = 6.5
      if (car.timer <= 0) {
        car.stage = car.stage ? 0 : 1
        car.timer = car.stage ? 0.9 : between(gangTune.nudge)
      }
      const want = -(contact + (car.stage ? -0.6 : gangTune.gap))
      target = seen + clamp((want - dx) * 1.5, -10, 9)
      goalX = view.x
      // Right behind the player it sees only the player's tail, and still for a moment after the player swerves.
      if (dx > -12 && Math.abs(car.x - view.x) < 1.6) car.react = 0.45
      blind = car.react > 0
    } else if (car.job === 1) {
      // Alongside: hold a little off, then lean in (幅寄せ). A second car on the same side flanks behind.
      if (car.timer <= 0) {
        car.stage = car.stage ? 0 : 1
        car.timer = car.stage ? 1.1 : between([1.2, 2.4])
        car.side = roomySide(car)
      }
      let flank = 0
      for (const other of pack?.members ?? [])
        if (other !== car && riding(other) && other.job === 1 && other.side === car.side && other.id < car.id) flank++
      const want = -flank * 9
      target = seen + clamp((want - dx) * 1.2, -7, 7)
      goalX = view.x + car.side * (beside + (car.stage ? -0.3 : 1.1))
    } else if (car.job === 2) {
      // Get past, cut in, brake-check, pull away, again.
      const ahead = dx > contact + 6
      if (dx < -(contact + 4) && car.stage !== 0) car.stage = 0
      if (car.stage === 0) {
        car.side = roomySide(car)
        target = view.speed + 9
        goalX = view.x + car.side * (beside + 1.3)
        if (ahead) {
          car.stage = 1
          car.timer = 0.7
          if (view.phase === 'race') emit('roar', clamp((car.x - view.x) / 6, -1, 1))
        }
      } else if (car.stage === 1) {
        target = view.speed + 2
        goalX = view.x
        if (car.timer <= 0) {
          car.stage = 2
          car.timer = 1.3
        }
      } else if (car.stage === 2) {
        target = view.speed - 11
        goalX = view.x
        if (car.timer <= 0) {
          car.stage = 3
          car.timer = 2.6
          if (view.phase === 'race') emit('roar', 0)
        }
      } else {
        target = dx < 26 ? view.speed + 7 : view.speed
        if (car.timer <= 0) car.stage = ahead ? 1 : 0
        car.timer = car.stage === 1 ? 0.7 : car.timer
      }
    } else {
      // The head hangs back in the middle of it all, until the members thin out.
      target = seen + clamp((-16 - dx) * 0.8, -8, 8)
      goalX = view.x + car.side * 2.2
    }
    // Traffic ahead: take a free lane or brake. A tailgater sees nothing past the player's tail.
    car.react = Math.max(0, car.react - dt)
    // Traffic ahead: move to the lane with the most room, or brake. A tailgater sees nothing past the player's tail.
    const look = blind ? 3 : Math.max(30, (car.speed - 15) * 1.6)
    const { leader, gap } = trafficAhead(car, look)
    let emergency = false
    // Room needed to move across into a lane: enough to close on traffic there for about a second.
    const need = 12 + Math.max(0, car.speed - 25) * 0.6
    // Traffic makes way for the gang: the car ahead signals and pulls over to a free lane.
    if (leader && leader.role === 'traffic' && gap < 45 && car.job >= 0 && leader.blink === 0 && leader.lane === leader.goal) {
      const ways = [-1, 1].filter((d) => canEnter(leader, leader.lane + d))
      if (ways.length) signal(leader, ways[Math.floor(random() * ways.length)], 0.2)
    }
    if (leader && gap < look) {
      let best = NaN,
        most = Math.max(gap + 6, Math.min(need, 60))
      for (const x of [car.x - course.laneWidth, car.x + course.laneWidth]) {
        if (Math.abs(x) > course.edge + 0.5) continue
        const room = roomAhead(car, clamp(x, -course.edge, course.edge))
        if (room > most || (room === most && Math.abs(x - goalX) < Math.abs(best - goalX))) {
          best = x
          most = room
        }
      }
      if (!Number.isNaN(best)) goalX = best
      else if (gap < 15) target = Math.min(target, leader.speed - 2)
      // Never faster than it can still stop behind the car ahead (braking hard) while it moves across.
      const cap = leader.speed + Math.sqrt(2 * 28 * Math.max(0, gap - 2))
      if (cap < target) target = cap
      emergency = target < car.speed - 3
    } else if (!blind && Math.abs(goalX - car.x) > 0.6) {
      const across = car.x + Math.sign(goalX - car.x) * Math.min(course.laneWidth, Math.abs(goalX - car.x))
      if (roomAhead(car, clamp(across, -course.edge, course.edge)) < need) goalX = car.x
    }
    goalX = clamp(goalX, -course.edge, course.edge)
    // Before reaching the player the pack comes up fast. After that it catches up when left behind, but the
    // nitro outruns it.
    const top =
      car.job === -2 || car.job === -3 || (!car.met && dx < -25)
        ? gangTune.leave
        : car.job < 0
          ? gangTune.top
          : view.boosting
            ? gangTune.boosted
            : dx < -15
              ? gangTune.chase
              : gangTune.top
    target = clamp(target, 0, top)
    car.desired = target
    const rate = target > car.speed ? (car.job < -1 || dx < -15 ? 11 : gangTune.accel) : emergency ? 30 : gangTune.brake
    car.speed = approach(car.speed, target, rate * dt)
    car.lat = approach(car.lat, clamp((goalX - car.x) * 2.4, -steer, steer), 20 * dt)
    car.x = clamp(car.x + car.lat * dt, -course.edge, course.edge)
  }

  /** A member is out: a takedown the player earned, if it happened in sight after the pack reached them */
  function crush(car: Vehicle, label: string) {
    if (car.role === 'down') return
    if (view.tether?.car === car.id) release()
    const counted = car.job >= 0
    const loot = Math.ceil(car.cash * 0.5)
    car.role = 'down'
    car.spin = 2
    car.threat = 0
    car.locked = false
    car.job = -3
    if (pack && counted && pack.members.includes(car)) pack.defeated++
    // Only a member still on the player, beaten in sight, pays out.
    if (!counted || view.phase !== 'race' || Math.abs(car.s - view.s) > 150 || !car.met) return
    if (car.gang === 'head') headDown = true
    const paid = payout(5 + loot)
    car.cash = 0
    car.hit = 0
    chain(2)
    gainNitro(tuning.nitro.takedown, 'LIMITS撃破')
    addHeat(0.15)
    popup('takedown', `${label} +${paid} C`, car.gang === 'head' ? 'LIMITS HEAD DOWN' : 'LIMITS DOWN', car.id)
    recordTakedown()
    fling(car, 'cash', 3)
    if (car.gang === 'head') {
      chatter('limitsHeadDown')
      chatter('limitsHeadDownGang')
    } else chatter('limitsDown')
  }

  /** Emptied through a tether: the member drops back with nothing */
  function emptied(car: Vehicle) {
    if (pack && car.job >= 0 && pack.members.includes(car)) pack.defeated++
    if (car.gang === 'head') headDown = true
    car.job = -1
    chatter(car.gang === 'head' ? 'limitsHeadDown' : 'limitsEmptied')
    popup('jackpot', 'むしり返した!', car.gang === 'head' ? 'LIMITS ヘッドの財布' : 'LIMITS の財布を空にした', car.id)
    emit('jackpot')
    chain(1)
    fling(car, car.gang === 'head' ? 'case' : 'cash', 2)
  }

  /** Side contact with a member: the player shoving it (into the barrier) or the member leaning in */
  function shoved(car: Vehicle, byPlayer: boolean) {
    if (car.job < 0) return
    if (byPlayer) {
      car.dents++
      car.react = 0.8
      if (Math.abs(car.x) >= course.edge - 0.3) crush(car, 'WALL SLAM')
      else if (car.dents >= gangTune.dents) crush(car, 'KNOCKOUT')
      else {
        car.stage = 0
        car.timer = 1.2
      }
    } else if (pack) {
      // Leaned in once: back off and try again in a moment.
      pack.pressure += gangTune.side
      car.stage = 0
      car.timer = between([1.4, 2.6])
      emit('honk', Math.sign(car.x - view.x))
    }
  }

  /** A tailgater touched the rear bumper: a nudge, or a crash into a brake check */
  function rammed(car: Vehicle, closing: number, racing: boolean) {
    if (!racing) {
      car.speed = Math.min(car.speed, view.speed - 2)
      return
    }
    if (closing >= gangTune.brakeCheck) {
      view.speed += 2
      run.car.shake = 1
      hurt(0.05, false)
      emit('crash', closing)
      crush(car, 'BRAKE CHECK')
      return
    }
    view.speed += 1.5
    car.speed = Math.min(car.speed, view.speed - 2)
    car.stage = 0
    car.timer = between(gangTune.nudge)
    if (invulnerable > 0) return
    invulnerable = 0.4
    run.car.shake = Math.max(run.car.shake, 0.8)
    hurt(0.025, false)
    wearCombo(0.5)
    if (pack) pack.pressure += gangTune.bump
    emit('bump')
    emit('honk', 0)
  }

  function finish(p: Pack, phase: GangView['phase']) {
    if (limitsJob) remainingRivals = p.members.length - p.defeated
    p.phase = phase
    p.age = 0
    p.amount = 0
    hush('limits')
    const headRiding = p.head && riding(p.head)
    if (phase === 'crushed') {
      completeJob('limits')
      const paid = payout(10 + 4 * p.members.length + (p.head ? 15 : 0))
      p.amount = paid
      chain(3)
      gainNitro(3 * chargePerCell, 'LIMITS壊滅')
      emit('jackpot')
      chatter('limitsCrushedGang')
      chatter('limitsCrushed')
    } else if (phase === 'shaken') {
      const paid = payout(5 + 3 * p.defeated)
      p.amount = paid
      gainNitro(2.5 * chargePerCell, '振り切り')
      emit('checkpoint')
      chatter('limitsShakenGang')
      chatter('limitsShaken')
    } else if (phase === 'toll') {
      const held = Math.max(0, view.cash - view.sent)
      const take = Math.min(held, Math.max(gangTune.tollMin, Math.ceil(held * gangTune.toll)))
      view.cash -= take
      p.amount = take
      if (take <= 0) view.nitro = Math.max(0, view.nitro - 3 * chargePerCell)
      emit('toll')
      chatter(take === 0 && headRiding ? 'limitsTollNitro' : 'limitsToll')
      // A beating, never the wreck itself: the gang wants the car on the road for next time.
      const beating = Math.min(gangTune.tollDamage + (take > 0 ? 0 : 0.08), Math.max(0, 0.9 - view.damage))
      hurt(beating, true, take > 0 ? `通行料 -${take} C` : 'LIMITS')
    } else {
      emit('roar', 0)
      chatter(headRiding ? 'limitsBoredHead' : 'limitsBored')
    }
    for (const car of p.members) if (riding(car)) car.job = phase === 'toll' || phase === 'bored' ? -2 : -1
  }

  /** The pack's pressure, departures, the head stepping in and the endings; mirrored into view.limits */
  function gang(dt: number) {
    const p = pack
    honkClock -= dt
    if (!p) {
      view.limits = null
      return
    }
    p.age += dt
    const live = p.phase === 'approach' || p.phase === 'harass'
    if (live && view.phase === 'race') {
      let left = 0,
        close = 0,
        members = 0
      for (const car of p.members) {
        if (car.job < 0) continue
        if (!car.active || car.role !== 'limits') {
          car.job = -3
          continue
        }
        const dx = car.s - view.s
        if (!car.met && dx > -18) car.met = true
        car.lost = dx < -shakeDistance(car) ? car.lost + dt : 0
        if (car.lost > gangTune.lose) {
          car.job = -1
          if (car.met) popup('near', 'SHAKE', 'LIMITS 脱落', car.id)
          continue
        }
        left++
        if (car.gang !== 'head') members++
        if (car.job !== 3 && Math.abs(dx) < 10 && Math.abs(car.x - view.x) < 4.4) close++
        // Horns and roars while on the player, and the taunts that go with them.
        car.honk -= dt
        if (car.met && Math.abs(dx) < 30 && car.honk <= 0 && honkClock <= 0) {
          car.honk = between([2, 4.2])
          honkClock = 0.6
          const horn = random() < 0.7
          emit(horn ? 'honk' : 'roar', clamp((car.x - view.x) / 6, -1, 1))
          if (horn && p.phase === 'harass' && car.gang !== 'head') chatter('limitsHorn')
        }
        if (p.phase === 'harass' && car.met) {
          // Headlights flashing right behind (Traffic.tsx), leaning in alongside, the brake check ahead
          if (car.job === 0 && dx > -12 && dx < 0) chatter('limitsPassing')
          else if (car.job === 1 && car.stage === 1 && Math.abs(dx) < 8) chatter(car.gang === 'head' ? 'limitsHeadSqueeze' : 'limitsSqueeze')
          else if (car.job === 2 && car.stage === 2) chatter('limitsBrake')
        }
      }
      // The head steps in when its members thin out.
      const head = p.head
      if (head && head.job === 3 && riding(head) && members <= 1 && p.phase === 'harass') {
        head.job = 1
        head.stage = 0
        head.timer = 0.5
        emit('roar', 0)
        chatter('headUp')
        chatter('limitsHeadUp')
      }
      if (p.phase === 'approach' && p.members.some((car) => car.met && car.job >= 0)) {
        p.phase = 'harass'
        p.age = 0
        emit('roar', 0)
        chatter('limitsTaunt')
      }
      if (p.phase === 'harass') {
        const rise = close ? (gangTune.rise + gangTune.extra * (close - 1)) * (view.boosting ? 0.25 : 1) : -gangTune.fall
        p.pressure = clamp(p.pressure + rise * dt, 0, 1)
        if (p.pressure > 0.7) chatter('limitsGauge')
        addHeat(gangTune.heat * dt, false)
        if (p.first && !limitsJob) view.hint = hints[Math.floor(p.age / 5) % hints.length]
      }
      if (left === 0) finish(p, p.defeated >= p.members.length ? 'crushed' : 'shaken')
      else if (p.pressure >= 1) finish(p, 'toll')
      else if ((p.phase === 'harass' && p.age > gangTune.harass) || view.s > p.event.end + 500) finish(p, 'bored')
    } else if (!live && p.age > 4.5) {
      pack = null
      view.limits = null
      return
    }
    let left = 0
    let front: Vehicle | undefined
    for (const car of p.members) {
      if (!riding(car)) continue
      left++
      if (!front || car.s > front.s) front = car
    }
    const shown = (view.limits ??= {
      phase: p.phase, pressure: 0, left: 0, count: 0, head: false, age: 0, amount: 0,
      frontOffset: null, frontTarget: 0, frontHeld: 0,
    })
    shown.phase = p.phase
    shown.pressure = p.pressure
    shown.left = left
    if (limitsJob) shown.jobDefeats = p.defeated
    shown.frontOffset = front ? front.s - view.s : null
    shown.frontTarget = front ? shakeDistance(front) : 0
    shown.frontHeld = front?.lost ?? 0
    shown.count = p.members.length
    shown.head = !!p.head
    shown.age = p.age
    shown.amount = p.amount
  }

  // --- the biker union 新星狂走會 (added by shinsei) -----------------------------------
  // Unlike LIMITS they do not care for speed or cash: ordinary cars and bikes dressed up as 族車 roll across every
  // lane ahead at about 95 km/h, weaving, and the rider in the player's way slides across to block. Raiders (特攻)
  // drop back beside the player and ram from the side; ハンス leaves the wall in his truck and runs amok; キャサリン
  // comes up fast from behind. Get through the wall (breach), knock them over, or take the beating until they are
  // satisfied. Their head 鬼道真也 speaks on his own plate (view.shinsei.boss).

  const crewTune = tuning.shinsei
  const crewHints = ['揺れる壁のすき間を抜けろ', '寄ってくる車はフェイントでかわせ', '横から押し返せば転ぶ']
  if (boostAllowed) crewHints.push('ニトロなら突っ切れる')

  function inWall(car: Vehicle) {
    return car.crew === 'wall' || (car.crew === 'hans' && car.stage === 0)
  }

  /** Queues one of 鬼道真也's lines `delay` seconds from now (each kind once, 'hit' and 'down' again after a while) */
  function boss(key: BossKey, delay = 0) {
    const c = crew
    if (!c) return
    if (key === 'hit' || key === 'down') {
      if (run.t - c.hitLine < crewTune.bossHit) return
      c.hitLine = run.t
    } else if (c.said.has(key)) return
    c.said.add(key)
    c.queue.push({ key, at: run.t + delay })
    c.queue.sort((a, b) => a.at - b.at)
  }

  function startCrew(event: CourseEvent) {
    const line = view.s + crewTune.spawn
    // Clear the stretch out of sight around the wall so it is not jammed with traffic.
    for (const car of cars)
      if (car.active && car.role === 'traffic' && car.s - view.s > 150 && car.s > line - 90 && car.s < line + 140) car.active = false
    // Four across the lanes (a bike, a car, a bike and ハンス's truck at the right), two raiders a row behind.
    const lineup: [CarKind, 'wall' | 'raider' | 'hans', number, number][] = [
      ['bike', 'wall', 0, 0],
      ['sedan', 'wall', 1, 4],
      ['bike', 'wall', 2, -2],
      ['truck', 'hans', 3, 6],
      ['compact', 'raider', 1, -26],
      ['bike', 'raider', 2, -34],
    ]
    const members: Vehicle[] = []
    let hans: Vehicle | null = null
    lineup.forEach(([kind, role, lane, offset], i) => {
      const car = spawn(kind, line + offset, lane, 'shinsei', crewTune.pace)
      if (!car) return
      car.crew = role
      car.paint = 'shinsei'
      car.home = lane
      car.offset = offset
      car.weave = i * 1.7 + random() * 0.8
      car.x = course.laneX(lane) + crewTune.weave * Math.sin(run.t * crewTune.weaveRate + car.weave)
      car.scan = 1
      car.base = view.speed
      car.honk = between([0.5, 2.5])
      car.side = lane < 2 ? -1 : 1
      car.cash = car.full = kind === 'bike' ? integer([3, 5]) : integer([5, 8])
      if (role === 'hans') {
        car.cash = car.full = 16
        hans = car
      }
      members.push(car)
    })
    if (!members.length) return
    crew = {
      event,
      members,
      hans,
      queen: null,
      phase: 'approach',
      age: 0,
      rolling: 0,
      amount: 0,
      downs: 0,
      harm: 0,
      anchor: line,
      pace: crewTune.pace,
      blocker: -1,
      wall: members.filter((car) => inWall(car)).length,
      queenState: null,
      queenSince: 0,
      boss: null,
      queue: [],
      hitLine: -Infinity,
      said: new Set(),
      lost: false,
    }
    introduce('shinsei')
    emit('crew')
    chatter('shinsei')
    boss('approach', 2.4)
  }

  function spawnQueen() {
    const c = crew
    if (!c) return
    const lane = laneOf(view.x) === 0 ? 1 : laneOf(view.x) - 1
    let s = view.s - 95
    for (let k = 0; k < 4 && !free(s, course.laneX(lane), 14); k++) s -= 10
    const car = spawn('sedan', s, lane, 'shinsei', Math.min(crewTune.queen, view.speed + 18))
    c.queenState = 'coming'
    if (!car) {
      c.queenState = 'gone'
      return
    }
    car.crew = 'queen'
    car.paint = 'shinsei'
    car.stage = 1
    car.scan = 1
    car.base = view.speed
    car.side = -1
    car.cash = car.full = 28
    car.pay = 1.5
    car.limit = tuning.tether.long
    car.honk = 0.4
    c.queen = car
    c.queenSince = run.t
    c.members.push(car)
    emit('roar', -0.6)
    chatter('shinseiQueen')
    boss('queen', 1.8)
  }

  /** Free side of the player for a rider coming alongside, keeping `side` when it still fits */
  function crewSide(car: Vehicle) {
    const beside = (car.width + player.width) / 2 + 0.9
    const left = view.x - beside >= -course.edge,
      right = view.x + beside <= course.edge
    if (car.side < 0 ? left : right) return car.side
    return left ? -1 : right ? 1 : car.side
  }

  /** Steering for a 新星狂走會 rider (see Car.crew; job -1 dropped back, -2 leaving, -3 out) */
  function steerCrew(car: Vehicle, dt: number) {
    const c = crew
    const dx = car.s - view.s
    const beside = (car.width + player.width) / 2
    const contact = (car.length + player.length) / 2
    car.base += (view.speed - car.base) * Math.min(1, dt / 0.35)
    const seen = car.base
    car.timer -= dt
    car.react = Math.max(0, car.react - dt)
    const pace = c?.pace ?? crewTune.pace
    let target = pace
    let goalX = car.x
    let steer = car.kind === 'bike' ? 4.5 : car.kind === 'truck' ? 2.2 : 3.4
    let top = crewTune.raider
    const rolling = c?.phase === 'rolling'
    if (car.job === -1) {
      // Passed or beaten: ease off and fall out of sight.
      target = Math.max(10, Math.min(pace, view.speed - 16))
    } else if (car.job === -2) {
      // Leaving with a roar, round the player.
      target = crewTune.leave
      top = crewTune.leave
      if (Math.abs(car.x - view.x) < beside + 1 && dx > -25 && dx < contact + 4)
        goalX = clamp(view.x + (car.x >= view.x ? 1 : -1) * (beside + 1.6), -course.edge, course.edge)
      if (Math.abs(goalX) >= course.edge - 0.01) goalX = view.x - Math.sign(goalX) * (beside + 1.6)
    } else if (inWall(car) || (car.crew === 'raider' && car.stage === 0)) {
      // Roll across the lanes in formation, each round its own lane. The wall rider nearest the player's line
      // slides across to block once the player is close behind; raiders wait a row behind.
      const lane = course.laneX(car.home)
      goalX = lane + crewTune.weave * (car.kind === 'truck' ? 0.4 : 1) * Math.sin(run.t * crewTune.weaveRate + car.weave)
      if (c && rolling && c.blocker === car.id && dx > 0 && dx < crewTune.block) {
        goalX = clamp(view.x, lane - crewTune.reach, lane + crewTune.reach)
        steer = car.kind === 'truck' ? 1.6 : 2.4
      } else steer = car.kind === 'truck' ? 1.2 : 2
      target = pace + clamp(((c?.anchor ?? car.s) + car.offset - car.s) * 0.8, -5, 5)
      top = pace + 6
      if (car.crew === 'raider' && dx < 60 && dx > -20 && rolling) car.stage = 1
    } else {
      // Raiders, ハンス run amok and キャサリン: alongside, wind up (blinking toward the player), lunge across, recover.
      const hans = car.crew === 'hans'
      const queen = car.crew === 'queen'
      top = queen ? crewTune.queen : hans ? crewTune.hans : crewTune.raider
      if (car.stage === 3) {
        // The lunge: committed to where the player was, at the speed it had.
        target = car.speed
        goalX = car.aim
        steer = hans ? 5.5 : queen ? 9 : 8
        if (car.timer <= 0) {
          car.stage = 4
          car.timer = between([1.4, 2.4])
        }
      } else if (car.stage === 2) {
        target = dx > 3 ? car.speed : seen + clamp(-dx * 1.6, -6, 6)
        goalX = view.x + car.side * (beside + 1.9)
        car.blink = -car.side
        if (car.timer <= 0) {
          car.stage = 3
          car.timer = hans ? 0.9 : 0.65
          car.aim = clamp(view.x - car.side * 1.1, -course.edge, course.edge)
          car.blink = 0
          if (view.phase === 'race') emit('roar', clamp((car.x - view.x) / 6, -1, 1))
        }
      } else if (car.stage === 4) {
        target = seen + clamp(-dx * 0.8, -6, 6)
        goalX = view.x + car.side * (beside + 2.4)
        car.blink = 0
        if (car.timer <= 0) {
          car.stage = 1
          car.lost = 0
        }
      } else {
        car.side = crewSide(car)
        target = dx < -20 ? (queen ? top : view.speed + 14) : seen + clamp(-dx * 1.3, -9, 9)
        goalX = view.x + car.side * (beside + 1.3)
        const level = Math.abs(dx) < (hans ? 3.5 : 2.6) && Math.abs(car.x - view.x) < beside + 2.6
        car.lost = level ? car.lost + dt : 0
        // A player coming up fast from behind is met with a swipe timed for when it draws level.
        const closing = view.speed - car.speed
        const meet = dx > 0 && closing > 6 ? (dx - 1) / closing : Infinity
        const off = Math.abs(car.x - view.x)
        const ambush = !hans && meet < 0.75 && off > beside * 0.85 && off < beside + 3.4
        if ((car.lost > (queen ? 0.35 : 0.55) || ambush) && view.phase === 'race') {
          car.stage = 2
          car.timer = ambush ? Math.max(0.25, meet - 0.2) : hans ? 0.95 : queen ? 0.5 : 0.7
          car.lost = 0
          emit('honk', clamp((car.x - view.x) / 6, -1, 1))
          // Beside the player (out of the view ahead): a warning in the HUD row, toward the rider's side.
          if (Math.abs(dx) < 8) popup('warning', car.x > view.x ? '体当たり ▶' : '◀ 体当たり', hans ? '狂戦士ハンス' : queen ? '女王キャサリン' : '狂走會の特攻', car.id)
        }
      }
    }
    // Other riders side by side: keep clear of them (the berserk truck does not care).
    if (c && car.job >= 0 && car.crew !== 'hans')
      for (const other of c.members) {
        if (other === car || !other.active || other.role !== 'shinsei') continue
        if (Math.abs(other.s - car.s) > (other.length + car.length) / 2 + 2) continue
        const min = (other.width + car.width) / 2 + 0.25
        if (car.x <= other.x) goalX = Math.min(goalX, other.x - min)
        else goalX = Math.max(goalX, other.x + min)
      }
    // Traffic ahead: the wall drives it on (drivers flee a 族); the others take a free lane or brake.
    if (car.job >= 0 && car.stage !== 3) {
      const { leader, gap } = trafficAhead(car, 60)
      if (leader && leader.role === 'traffic' && inWall(car)) leader.desired = Math.max(leader.desired, pace + 7)
      if (leader && gap < 22) {
        if (!inWall(car) && car.crew !== 'raider') {
          for (const x of [car.x - course.laneWidth, car.x + course.laneWidth])
            if (Math.abs(x) <= course.edge && roomAhead(car, x) > gap + 8) {
              goalX = x
              break
            }
        }
        const cap = leader.speed + Math.sqrt(2 * 24 * Math.max(0, gap - 2))
        if (cap < target) target = cap
      }
    }
    goalX = clamp(goalX, -course.edge, course.edge)
    target = clamp(target, 0, top)
    car.desired = target
    const rate = target > car.speed ? (car.crew === 'queen' || car.crew === 'raider' || car.job === -2 || dx < -15 ? 13 : 7) : 16
    car.speed = approach(car.speed, target, rate * dt)
    car.lat = approach(car.lat, clamp((goalX - car.x) * 2.4, -steer, steer), (car.stage === 3 ? 40 : 16) * dt)
    car.x = clamp(car.x + car.lat * dt, -course.edge, course.edge)
  }

  /** Damage from the riders: counted in full toward their fill, but never past their limit or 0.9 of the body */
  function crewHurt(amount: number, crash: boolean, text: string) {
    const c = crew
    const scaled = amount * tuning.damageScale
    const room = Math.min(c ? Math.max(0, crewTune.harm - c.harm) : scaled, Math.max(0, 0.9 - view.damage))
    if (c) c.harm += scaled
    hurt(Math.min(scaled, room) / tuning.damageScale, crash, text)
  }

  /** A rider's lunge landed on the player's flank */
  function crewRam(car: Vehicle, away: number) {
    const heavy = car.crew === 'hans'
    view.x += away * (heavy ? 1.1 : 0.6)
    run.car.lat = away * (heavy ? 9 : 7)
    view.speed *= heavy ? 0.86 : 0.93
    run.car.shake = 1
    if (view.tether) release()
    crewHurt(heavy ? crewTune.hansHit : car.crew === 'queen' ? crewTune.queenHit : car.kind === 'bike' ? crewTune.hit * 0.6 : crewTune.hit, true, heavy ? '狂戦士の体当たり' : '体当たり')
    emit('slam', -away)
    car.stage = 4
    car.timer = between([1.6, 2.6])
    car.lat = -away * 2
    car.speed = Math.max(0, car.speed - 3)
    boss('hit', 0.6)
  }

  /** Side contact with a rider that was not its ram: the player shoving it, or just rubbing */
  function crewShoved(car: Vehicle, byPlayer: boolean) {
    if (car.job < 0) return
    car.react = 0.6
    if (!byPlayer) {
      emit('honk', Math.sign(car.x - view.x))
      return
    }
    car.dents++
    const need = car.kind === 'bike' ? 1 : car.crew === 'hans' ? crewTune.hansDents : car.crew === 'queen' ? crewTune.queenDents : crewTune.dents
    if (car.kind !== 'truck' && Math.abs(car.x) >= course.edge - 0.35) crewDown(car, 'WALL SLAM')
    else if (car.dents >= need) crewDown(car, car.kind === 'bike' ? '転倒' : 'KNOCKOUT')
    else if (car.crew !== 'wall') {
      car.stage = 4
      car.timer = between([1, 1.8])
    }
  }

  /** A rider is out. It pays when the player brought it down in sight */
  function crewDown(car: Vehicle, label: string, byPlayer = true) {
    if (car.role === 'down') return
    if (view.tether?.car === car.id) release()
    const c = crew
    const riding = car.job >= 0
    const loot = Math.ceil(car.cash * 0.5)
    car.role = 'down'
    car.spin = 2
    car.threat = 0
    car.locked = false
    car.blink = 0
    car.charge = 0
    car.job = -3
    if (!c || !c.members.includes(car)) return
    if (car.crew === 'queen') c.queenState = 'down'
    if (!riding || !byPlayer || view.phase !== 'race' || Math.abs(car.s - view.s) > 150) return
    c.downs++
    const named = car.crew === 'hans' || car.crew === 'queen'
    const paid = payout(crewTune.down + loot + (named ? 12 : 0))
    car.cash = 0
    car.hit = 0
    chain(2)
    gainNitro(2 * chargePerCell, '狂走會撃破')
    addHeat(0.12)
    popup('takedown', `${label} +${paid} C`, car.crew === 'hans' ? 'ハンス DOWN' : car.crew === 'queen' ? 'キャサリン DOWN' : '狂走會 DOWN', car.id)
    recordTakedown()
    fling(car, 'cash', 3)
    if (named) oniMarked = true
    if (car.crew === 'hans') boss('hansDown', 0.8)
    else if (car.crew === 'queen') boss('queenDown', 0.8)
    else boss('down', 0.8)
  }

  function finishCrew(c: Crew, phase: CrewView['phase']) {
    if (job === 'crew') remainingRivals = c.members.length - c.downs
    c.phase = phase
    c.age = 0
    c.amount = 0
    view.hint = null
    // Lines about the fight that have not been spoken yet are dropped; the ending's line follows.
    c.queue.length = 0
    hush('shinsei')
    // Through the wall before キャサリン came: she comes after the player now.
    if (phase === 'breach' && c.queenState === null) spawnQueen()
    if (phase === 'breach') {
      wallBroken = true
      const paid = payout(crewTune.breachPay + 4 * c.downs)
      c.amount = paid
      chain(3)
      gainNitro(2.5 * chargePerCell, '壁突破')
      emit('jackpot')
      chatter('shinseiBreach')
      boss('breach', 1.2)
    } else if (phase === 'smashed') {
      completeJob('crew')
      wallBroken = true
      oniMarked = true
      const paid = payout(crewTune.smashPay + 5 * c.members.length)
      c.amount = paid
      chain(3)
      gainNitro(3 * chargePerCell, '狂走會壊滅')
      emit('jackpot')
      chatter('shinseiSmashed')
      boss('smashed', 1.2)
    } else if (phase === 'wrecked') {
      emit('roar', 0)
      chatter('shinseiWrecked')
      boss('wrecked', 0.4)
    } else {
      emit('call', 0)
      chatter('shinseiGone')
      boss('gone', 0.4)
    }
    // Passed wall riders drop back; the raiders and ハンス give up; キャサリン keeps at it a little longer after a breach.
    for (const car of c.members) {
      if (!car.active || car.role !== 'shinsei' || car.job < 0) continue
      if (car.crew === 'queen' && phase === 'breach') continue
      car.blink = 0
      car.job = phase === 'wrecked' || phase === 'gone' ? -2 : -1
    }
  }

  /** The union's flow, the head's lines and the endings; mirrored into view.shinsei */
  function crewTick(dt: number) {
    const c = crew
    if (!c) {
      view.shinsei = null
      return
    }
    c.age += dt
    c.anchor += c.pace * dt
    if (c.boss) {
      c.boss.age += dt
      if (c.boss.age > crewTune.bossLife) c.boss = null
    }
    if (c.queue.length && run.t >= c.queue[0].at && (!c.boss || c.boss.age > 2.2)) {
      const { key } = c.queue.shift()!
      // His line goes to the comms log; c.boss keeps it for the spacing and the sign's hold.
      const text = chatter(bossLines[key])
      if (text) {
        c.boss = { text, age: 0 }
        if (view.phase === 'race') emit('boss')
      }
    }
    const live = c.phase === 'approach' || c.phase === 'rolling'
    let left = 0,
      ahead = 0,
      wall = Infinity,
      blocker: Vehicle | null = null,
      nearest = Infinity
    for (const car of c.members) {
      if (car.job < 0) continue
      if (!car.active || car.role !== 'shinsei') {
        if (car.role === 'shinsei' && car.s > view.s) c.lost = true
        car.job = -3
        continue
      }
      const dx = car.s - view.s
      if (!car.met && Math.abs(dx) < 40) car.met = true
      left++
      const need = car.kind === 'bike' ? 1 : car.crew === 'hans' ? crewTune.hansDents : car.crew === 'queen' ? crewTune.queenDents : crewTune.dents
      car.hits = Math.max(1, need - car.dents)
      car.charge = inWall(car) ? 0 : car.stage === 2 ? 1 : car.stage === 3 ? 2 : 0
      if (inWall(car)) {
        wall = Math.min(wall, dx)
        if (dx > -crewTune.breach) ahead++
        const off = Math.abs(course.laneX(car.home) - view.x)
        if (dx > 0 && dx < crewTune.block && off < nearest) {
          nearest = off
          blocker = car
        }
      }
      // Calls and horns while on the player.
      car.honk -= dt
      if (Math.abs(dx) < 70 && car.honk <= 0 && honkClock <= 0 && view.phase === 'race') {
        car.honk = between([2.4, 5])
        honkClock = 0.8
        emit(random() < 0.55 ? 'call' : 'honk', clamp((car.x - view.x) / 6, -1, 1))
      }
    }
    c.blocker = blocker?.id ?? -1
    // キャサリン after a breach: a few more seconds, then off ahead with a parting word.
    const queen = c.queen
    if (queen && queen.job >= 0 && !live && c.age > crewTune.queenAfter && run.t - c.queenSince > crewTune.queenStay) {
      queen.job = -2
      queen.blink = 0
      c.queenState = 'gone'
      chatter('shinseiQueenGone')
    }
    if (live && view.phase === 'race') {
      if (c.phase === 'approach' && wall < crewTune.engage) {
        c.phase = 'rolling'
        c.age = 0
        emit('call', 0)
        chatter('shinseiCall')
        boss('rolling', 0.3)
      }
      if (c.phase === 'rolling') {
        c.rolling += dt
        view.hint = crewHints[Math.floor(c.rolling / 4.5) % crewHints.length]
        // ハンス runs amok once the player is beside the wall's right end or someone went down.
        const hans = c.hans
        if (hans && hans.job >= 0 && hans.stage === 0 && (Math.abs(hans.s - view.s) < 16 || (c.downs > 0 && hans.s - view.s < 40))) {
          hans.stage = 1
          hans.side = hans.x > view.x ? 1 : -1
          popup('takedown', '狂戦士 暴走!', 'ハンスが壁を抜けて襲ってくる', hans.id)
          emit('roar', clamp((hans.x - view.x) / 6, -1, 1))
          chatter('shinseiHans')
          boss('hans', 1.6)
        }
        if (c.queenState === null && c.rolling > crewTune.queenAt) spawnQueen()
      }
      const wallLeft = c.members.some((car) => inWall(car) && car.job >= 0)
      // Riders that left the range ahead were never passed: the wall got away, no breach.
      if (left === 0) finishCrew(c, c.downs >= c.members.length ? 'smashed' : c.lost ? 'gone' : 'breach')
      else if (c.phase === 'rolling' && (ahead === 0 || !wallLeft)) finishCrew(c, c.lost ? 'gone' : 'breach')
      else if (c.harm >= crewTune.harm) finishCrew(c, 'wrecked')
      else if (c.rolling > crewTune.life || c.age > crewTune.life + 25 || view.s > c.event.end + 400) finishCrew(c, 'gone')
    } else if (!live) {
      const riding = c.members.some((car) => car.active && car.role === 'shinsei' && car.job >= 0)
      if (!riding && c.age > 5 && !c.boss && !c.queue.length) {
        crew = null
        view.shinsei = null
        return
      }
    }
    // Mirror for the HUD.
    let shownLeft = 0,
      shownAhead = 0,
      front = -Infinity
    for (const car of c.members)
      if (car.active && car.role === 'shinsei' && car.job >= 0) {
        shownLeft++
        if (inWall(car) && car.s - view.s > -crewTune.breach) {
          shownAhead++
          front = Math.max(front, car.s)
        }
      }
    const hansState: CrewView['hans'] = !c.hans
      ? null
      : c.hans.role === 'down' || c.hans.job === -3
        ? 'down'
        : c.hans.job < 0 || !c.hans.active
          ? 'gone'
          : c.hans.stage === 0
          ? 'wall'
          : 'berserk'
    const shown = (view.shinsei ??= {
      phase: c.phase,
      distance: 0,
      left: 0,
      count: 0,
      downs: 0,
      ahead: 0,
      wall: 0,
      harm: 0,
      hans: null,
      queen: null,
      age: 0,
      amount: 0,
      boss: null,
    })
    shown.phase = c.phase
    shown.distance = shownAhead ? front - view.s : 0
    shown.left = shownLeft
    shown.count = c.members.length
    shown.downs = c.downs
    shown.ahead = shownAhead
    shown.wall = c.wall
    shown.harm = clamp(c.harm / crewTune.harm, 0, 1)
    shown.hans = hansState
    shown.queen = c.queen && c.queen.role === 'down' ? 'down' : c.queenState === 'coming' && c.queen && c.queen.met ? 'riding' : c.queenState
    shown.age = c.age
    shown.amount = c.amount
    shown.boss = c.boss
  }

  // --- flow -----------------------------------------------------------------------

  function begin() {
    if (view.phase !== 'boarding') return
    const location = chase ? route.baseFrom : options.from
    if (location !== undefined) {
      const from = clamp(location, 0, course.length - 50)
      for (const car of cars) car.active = false
      view.s = from
      cityActive = !!course.fessler && inCity(from)
      view.x = course.laneX(1)
      view.clock = 45
      if (course.fessler && from < mergeS) view.clock += detourSeconds
      if (options.previewTumbler) addHeat(5, false)
      else if (preview === 'hound') addHeat(1.5, false)
      if (preview === 'chorus') view.cash = tumbler.minCash
      view.next = checkpoints.findIndex((cp) => cp.s > from)
      if (view.next < 0) view.next = checkpoints.length
      view.section = course.sectionAt(from)
      // The cuts at or before the start are behind the run: a start on a section's first metre shows none there.
      nextCut = course.cuts.findIndex((c) => c.s > from)
      if (nextCut < 0) nextCut = course.cuts.length
      for (const event of events) if (event.end < from || (event.kind !== 'roadblock' && event.start < from)) event.state = 9
      if (chase) {
        view.nitro = 1
        view.clock = (course.length - from) / 61
        view.checkpoint = course.length
      } else if (!course.fessler || cityActive || from >= mergeS) fill(from)
    }
    view.phase = 'countdown'
    view.countdown = tuning.countdown
    chatter(chase ? 'reverse' : 'countdown')
    if (job) popup('bonus', jobs[job][0], jobs[job][1])
    // A hidden mode (not invincible): the crew's lines wait in the queue behind the countdown's and go on the air
    // once the race is on.
    if (isCannonballMode(mode)) {
      chatter('modeStart')
      chatter(modeLines[mode])
    }
    emit('count')
  }

  function togglePause() {
    run.paused = !run.paused && run.ended < 0 && (view.phase === 'countdown' || view.phase === 'race')
    view.paused = run.paused
  }

  function end(reason: Ending, capturedBy?: Result['capturedBy']) {
    // A quit or a stand-up behind a cut's veil: the result comes up at once.
    view.cut = null
    intros.length = 0
    if (run.ended >= 0) return
    stopRush()
    // A job already cleared in this tick takes precedence over a subsequent crash or arrest.
    if (!completed && (reason === 'wrecked' || reason === 'busted')) resolveGroupJob()
    if (completed) reason = 'job'
    // Quitting from the pause: the result is not paused.
    run.paused = false
    view.paused = false
    release()
    feedQueue.length = 0
    run.ended = 0
    endSpeed = view.speed
    view.phase = reason
    view.boosting = false
    view.target = -1
    view.hint = null
    view.adviceVoice = undefined
    view.adviceRemaining = undefined
    for (const car of cars) car.locked = false
    const pursued = !!view.guard || !!view.drone || cars.some(car => car.active && (car.role === 'pursuit' || riding(car) || (car.role === 'shinsei' && car.job >= 0)))
    view.guard = null
    // The run is over: a LIMITS pack still on the car rides off instead of circling the stopped car.
    if (pack) for (const car of pack.members) if (riding(car)) car.job = -2
    if (crew) for (const car of crew.members) if (car.active && car.role === 'shinsei' && car.job >= 0) car.job = -2
    // Their boards and the head's lines do not stay over the results screen.
    pack = null
    view.limits = null
    crew = null
    view.shinsei = null
    const held = view.cash - view.sent
    const kept = Math.floor(held * keepRate[reason])
    const reward = reason === 'goal' && army ? armyRewards[army] : undefined
    const bonus = !chase && reason === 'goal' ? 20 + Math.floor(view.clock) + (view.damage < 0.3 ? 10 : 0) + (reward?.bonus ?? 0) : 0
    const earned = Math.max(0, Math.round(view.sent + kept + bonus))
    const grade = grades.find(([, min]) => earned >= min)![0]
    const higher = grades[grades.findIndex(([g]) => g === grade) - 1]
    let title: string | undefined
    if (earned > 0) {
      if (reward) title = reward.title
      else if (headDown) title = 'LIMITS BREAKER'
      // Added by shinsei: took down ハンス or キャサリン, or the whole union: 鬼道真也 will remember the car.
      else if (oniMarked) title = 'MARKED BY ONI'
      else if (view.stats.takedowns >= 3 || stealth.peak >= 5) title = 'HOUND BAITER'
      else if (wallBroken) title = 'WALL BREAKER'
      else if (view.stats.near >= 30) title = 'NEURO DRIVER'
      else if (bonus >= earned * 0.35) title = 'SPEED STAR'
      else if (view.cash >= earned * 0.7) title = 'CASH HUNTER'
    }
    view.result = {
      earned,
      completed,
      penalty: held - kept,
      reason,
      capturedBy: reason === 'busted' ? capturedBy : undefined,
      armyBonus: reward?.bonus,
      distance: Math.round(clamp(view.s, 0, course.length)),
      snatches: view.stats.skims + tetherTook,
      best: bestCombo,
      stealthBest: stealth.best,
      bonus,
      sent: view.sent,
      held: kept,
      grade,
      title,
      next: higher ? { grade: higher[0], need: higher[1] - earned } : undefined,
    }
    if (job && !completed && view.countdown === 0) {
      const failure = unmetJobCondition(job, view.result, {
        maxHeat: stealth.peak, damage: view.damage, pursued, escapedArmy: army === 'escaped', goldBlocked, wallBroken, remainingRivals,
      })
      if (failure !== null) view.result.failedJob = { job, reason: failure }
      else view.result.completed = job
    }
    if (!duel && army === 'escaped') view.result.escapedTumbler = true
    if (reason === 'goal') {
      if (chase) {
        view.result.race = timer.finish(view, view.result)
        emit('goal')
        return
      }
      if (duel && army) {
        view.result.duel = army
        const title = army === 'down' ? '神殺し' : army === 'escaped' ? '雷鳴を超えし者' : '生還者'
        view.result.titles = [title]
        if (army === 'escaped') {
          view.result.ending = 'escape'
          if (!mode) view.result.titles.push('KAZE')
        }
        view.result.title = view.result.titles.join(' / ')
      }
      if (view.setup?.style === 'normal' && options.from === undefined && stealth.peak < heatLimit && stealth.best > 0) {
        view.result.titles = [stealthTitle]
        view.result.title = stealthTitle
      }
      if (holds === checkpoints.length && holds > 0) {
        view.result.titles = [...(view.result.titles ?? []), '一攫千金']
        view.result.title = [view.result.title, '一攫千金'].filter(Boolean).join(' / ')
      }
      if (traversed && options.from === undefined) view.result.ending = 'true'
      if (options.from === undefined) view.result.race = timer.finish(view, view.result)
      popup('bonus', 'XYZ', goalCaption(course))
      chatter('goal')
    }
    if (reason === 'wrecked') {
      popup('crash', 'FLATLINE', '大破')
      chatter('wrecked')
    }
    if (reason === 'busted') {
      popup('warning', 'BUSTED', '確保')
      if (capturedBy === 'army') chatter('tumblerCapture')
      else {
        if (capturedBy === 'hound') chatter('reiBusted')
        chatter('busted')
      }
    }
    if (reason === 'timeup') popup('warning', 'TIME UP', '時間切れ')
    if (reason !== 'quit') emit(reason === 'job' ? 'goal' : reason)
  }

  function quit() {
    if (run.ended < 0) end('quit')
    skipped = true
  }

  // Settle the incoming leg before starting the next with post-transfer HEAT.
  function finishStealthLeg() {
    if (stealth.eligible && stealth.stolen) {
      stealth.streak++
      stealth.best = Math.max(stealth.best, stealth.streak)
      gainNitro(tuning.nitro.stealth, '隠密強奪')
      popup('perfect', '隠密強奪', stealth.streak > 1 ? `${stealth.streak} 区間連続` : '成功')
      emit('stealth')
    } else stealth.streak = 0
    stealth.eligible = view.heat < heatLimit
    stealth.stolen = false
  }

  function progress(dt: number) {
    if (view.phase !== 'race') return
    if (completed) return end('job')
    view.elapsed += dt
    view.clock = Math.max(0, view.clock - dt)
    wearCombo(dt)
    if (view.comboTime <= 0) view.combo = 0
    // On army ground a left gate can take HEAT below the natural cooling floor.
    heatQuiet += dt
    if (heatQuiet > tuning.heatHold && view.heat > coolingFloor()) {
      view.heat = Math.max(coolingFloor(), view.heat - tuning.heatDecay * dt)
    }
    const level = Math.floor(view.heat)
    // Keep the first kilometre out of the tunnel clear of the army warning, even at full boost.
    // If the chorus started late, let its lights finish before airing the whole exchange.
    const afterChorus = view.midnightBeat === undefined || view.midnightBeat >= midnightLightBeats
    if (!duel && view.s >= route.tunnelOut + 1000 && view.s < route.baseTo && afterChorus && view.cash >= tumbler.minCash) {
      chatter('armyRadio')
      if (level === 5) {
        chatter('reiStandBy')
        chatter('armyRumour')
      }
    }
    if (level > lastLevel) {
      if (!cityActive || view.s >= gateS) popup('warning', `HEAT ${level}`, heatName(view, level))
      emit('heat', level)
      if (level >= 4) {
        chatter('heat4')
        chatter('reiArmored')
      } else if (level >= 2) chatter('reiHeat')
    } else if (level === 0 && lastLevel > 0 && spoken.has('reiFirst')) chatter('reiLost')
    lastLevel = level
    // A cut (added by kaze): the run stops here for the blackout. The rest of the frame waits, so the new section's
    // banner, its sound and its line come on the first frame after it (view.section still holds the old one).
    if (nextCut < course.cuts.length && view.s >= course.cuts[nextCut].s && run.ended < 0) {
      clearCrashReports()
      view.cut = { index: nextCut, age: 0, length: cutLength(course.cuts[nextCut]) }
      nextCut++
      emit('cut')
      return
    }
    const section = course.sectionAt(view.s)
    if (section !== view.section) {
      view.section = section
      popup('section', section.name, section.caption)
      emit('section')
      if (course.fessler && section.start === forkS) chatter('gateApproach')
      else if (course.fessler && section.start === leave) chatter('gateExit')
      else if (course.fessler && inCity(view.s)) {
        if (section.start === enter) {
          addHeat(3, false)
          chatter('gateOpen')
        }
      } else if (traversed && section.id === 'temple') chatter('gateReturn')
      else {
        const line = sectionLines[section.id]
        if (line) chatter(line)
      }
    }
    // Ghost Gates: more time, bank the held cash, patch the car.
    while (view.next < checkpoints.length && view.s >= checkpoints[view.next].s) {
      const checkpoint = checkpoints[view.next]
      if (view.clock < 5) {
        const paid = payout(5)
        chain(2)
        popup('bonus', 'ギリギリ!', `+${paid} C`)
        chatter('dakClose')
      }
      view.clock += checkpoint.bonus
      popup('checkpoint', `GATE ${view.next + 1}  +${checkpoint.bonus}s`, timer.gate())
      const held = view.cash - view.sent
      const defer = view.x >= 0
      holds = defer ? holds + 1 : 0
      view.risk = risk()
      if (defer) {
        popup('bonus', '送金保留 ×' + risk(), '手持ち ' + held + ' C　修理なし')
      } else {
        const cooled = view.heat > 0
        view.heat = Math.max(0, view.heat - 1)
        if (held > 0) {
          const repair = dakRepairFor(held, view.damage)
          view.sent = view.cash
          view.damage -= repair
          guardDamage = Math.min(guardDamage, view.damage)
          const percent = Math.round(repair * 100)
          const repairs = repair >= 0.01 ? `修理 +${percent}%` : 'GHOST GATE'
          popup('bonus', `送金 +${held} C`, cooled ? repairs + '　HEAT ↓' : repairs)
          chatter('dak')
        } else {
          if (cooled) popup('bonus', 'HEAT ↓', '送金なし')
          chatter('dakTime')
        }
      }
      gainNitro(tuning.nitro.gate, 'ゲート通過')
      emit('checkpoint')
      finishStealthLeg()
      view.next++
    }
    view.checkpoint = checkpoints[view.next]?.s ?? course.length
    view.multiplier = Math.round(multiplier() * 100) / 100
    if (view.multiplier >= 3) chatter('topMulti')
    if (view.clock < 10 && view.clock + dt >= 10) chatter('lastSeconds')
    const second = Math.ceil(view.clock)
    if (view.clock < 10 && second !== lastTick) {
      lastTick = second
      emit('tick', view.clock)
    }
    // A last-second Ghost Gate bonus can itself bring the combo to the target.
    if (completed) end('job')
    else if (view.s >= course.length) end('goal')
    else if (view.clock <= 0) end('timeup')
  }

  // --- tankers to the hydrogen plant (phase 8) ------------------------------------------

  /** A tanker in the leftmost lane at the link road's start turns onto it; any other car gives up the exit */
  function enterSpur(car: Vehicle, d = 0) {
    if (d === 0 && (car.lane !== 0 || Math.abs(car.x - course.laneX(0)) > 1)) {
      car.exit = false
      if (car.blink < 0 && car.lane === car.goal) car.blink = 0
      return
    }
    spurRoadAt(plantSpur, d, spot)
    car.spur = { d, shift: d === 0 ? car.x - spot.x : 0 }
    car.cash = 0
    car.scan = 0
    car.locked = false
    if (view.tether?.car === car.id) release()
    followSpur(car, 0)
  }

  /** Drives along the link road: s, x and height from its track, heading from its slope; gone at its end */
  function followSpur(car: Vehicle, dt: number) {
    const on = car.spur!
    car.speed = approach(car.speed, car === show ? car.desired : spurTune.speed, 3 * dt)
    on.d += car.speed * dt
    if (on.d >= spurEnd) {
      car.active = false
      return
    }
    spurRoadAt(plantSpur, on.d, spot)
    spurRoadAt(plantSpur, on.d + 4, spotAhead)
    car.s = raceS(spot.s)
    car.x = spot.x + on.shift * Math.max(0, 1 - on.d / 50)
    car.lift = spot.up
    car.yaw = Math.atan2(spotAhead.x - spot.x, Math.max(0.5, spotAhead.s - spot.s))
    car.blink = on.d < 70 ? -1 : 0
  }

  /** Seconds until the player is spurTune.lead m short of the crossing at the current speed */
  function crossingEta() {
    return (raceS(crossing.s) - spurTune.lead - view.s) / Math.max(view.speed, 8)
  }

  /**
   * The show tanker (design 8.7 3): sent so that it passes over the road on the link road when the player is
   * spurTune.lead m short of the crossing, like the landing jet. Timed from the player's s and speed; it starts in
   * the leftmost lane at most 120 m before the link road, or on the link road when the player comes late. On the
   * way it keeps adjusting its speed to the player's, so a crash or a burst of nitro does not spoil the moment.
   */
  function tankers() {
    if (show) {
      const p = show.spur ? show.spur.d : show.s - route.plantExit
      if (!show.active || !show.exit) show = null
      else if (p >= crossing.d) show.desired = spurTune.speed
      else {
        const eta = crossingEta()
        show.desired = eta > 0.5 ? clamp((crossing.d - p) / eta, 12, 32) : 32
      }
      return
    }
    if (tankerSent || view.phase !== 'race' || view.s < route.plantExit - 1600) return
    const eta = crossingEta()
    const p = crossing.d - spurTune.speed * eta
    if (p < -120) return
    tankerSent = true
    const s = p < 0 ? route.plantExit + p : route.plantExit
    // Too late to show it crossing ahead (a start past the base, or a crawl): skip rather than pop it in close.
    if (eta < 3 || s - view.s < 250) return
    if (p < 0 && !free(s, course.laneX(0), 20)) {
      tankerSent = false
      return
    }
    const car = spawn('truck', s, 0, 'traffic', spurTune.speed)
    if (!car) return
    car.skin = 'tanker'
    car.paint = 'plain'
    car.exit = true
    car.blink = -1
    show = car
    if (p >= 0) enterSpur(car, p)
  }

  function traffic(dt: number) {
    for (const car of cars) {
      if (car.withdrawing) {
        car.withdrawing = Math.max(0, car.withdrawing - dt)
        car.speed = Math.max(0, car.speed - 16 * dt)
        car.s += car.speed * dt
        const x = approach(car.x, car.blink * course.edge, 3.5 * dt)
        car.yaw = approach(car.yaw, Math.atan2(x - car.x, Math.max(12, car.speed) * dt), 1.2 * dt)
        car.x = x
        continue
      }
      if (!car.active) continue
      car.hit += dt
      if (car.role === 'down') {
        if (car.knockback) {
          car.x = clamp(car.x + car.knockback * dt, -course.edge, course.edge)
          car.knockback = approach(car.knockback, 0, 9 * dt)
        }
        car.spin -= dt
        car.yaw += dt * 9
        car.speed = Math.max(0, car.speed - 18 * dt)
        car.s += car.speed * dt
        if (car.spin <= 0) car.active = false
        continue
      }
      if (car.spur) {
        followSpur(car, dt)
        if (car.s - view.s < -tuning.despawnBehind) car.active = false
        continue
      }
      if (car.role === 'limits') steerLimits(car, dt)
      else if (car.role === 'shinsei') steerCrew(car, dt)
      else if (car.kind === 'police' || car.role === 'pursuit' || car.role === 'escort') steerPolice(car, dt)
      else steerTraffic(car, dt)
      car.s += car.speed * dt
      car.yaw = approach(car.yaw, car.speed > 1 ? Math.atan2(car.lat, car.speed) : 0, 1.2 * dt)
      if (car.exit && car.s >= route.plantExit && car.role === 'traffic') {
        enterSpur(car)
        if (car.spur) continue
      }
      const dx = car.s - view.s
      const gang = car.role === 'limits' || car.role === 'shinsei'
      const behind = gang && car.job >= 0 ? 200 : tuning.despawnBehind
      // Tankers for the plant start beyond the usual spawn distance. The show tanker stays wherever it was put: it
      // goes about 16 s ahead of its moment, which is well past 900 m at full speed or under nitro.
      const ahead = gang && car.job === -2 ? 220 : car === show ? Infinity : car.exit ? 900 : tuning.spawnAhead[1] + 80
      // police() handles pursuit distance on the next tick so an escape and its reward cannot be lost here.
      if ((car.role !== 'pursuit' && dx < -behind) || dx > ahead || car.s > course.length + 40) {
        car.active = false
        car.locked = false
      }
    }
  }

  function tick(rawDt: number, controls: Controls) {
    // Paused: no time passes, and none is owed on resuming.
    if (run.paused) return
    const intro = run.intro
    if (intro) {
      intro.progress += clamp(rawDt, 0, 0.1) / tuning.introSeconds
      if (intro.progress >= 1) run.finishIntro()
      return
    }
    const dt = clamp(rawDt, 0, 0.05)
    // Behind a cut's veil (added by kaze) nothing moves, the clock, the popups and the comms log neither; the run
    // drives on as the veil starts to lift.
    const cut = view.cut
    if (cut) {
      const held = cutFrozen(cut)
      cut.age += dt
      if (course.fessler && cut.age >= cutTiming.out) {
        const boundary = course.cuts[cut.index].s
        if (boundary === enter && !cityActive) crossBorder(true)
        if (boundary === leave && cityActive) crossBorder(false)
      }
      if (cutFrozen(cut)) return
      // Driving on: a pursuer still close gets a line, so it reads as having chased the car over the road skipped.
      if (held && chased()) chatter('cutChase')
      if (cut.age >= cut.length) view.cut = null
    }
    view.hint = null
    view.adviceVoice = undefined
    view.adviceRemaining = undefined
    run.t += dt
    tetherCooldown = Math.max(0, tetherCooldown - dt)
    if (record.last) {
      record.last.age += dt
      if (record.last.age > record.window + 1e-6) stopRush()
    }
    for (const p of view.popups) p.age += dt
    while (view.popups.length && view.popups[0].age > tuning.popupLife) view.popups.shift()
    ageReadouts(view, dt)
    // Discard stale calls before airing the next one.
    if (view.phase === 'race') {
      for (let i = feedQueue.length - 1; i >= 0; i--)
        if (run.t > feedQueue[i].expires) feedQueue.splice(i, 1)
      if (feedQueue.length && run.t - airedAt >= tuning.feed.gap) air(feedQueue.shift()!)
    }
    if (view.phase === 'countdown') {
      const before = Math.ceil(view.countdown)
      view.countdown = Math.max(0, view.countdown - dt)
      if (controls.forward > 0.3 && view.countdown > 0.6) earlyThrottle = true
      if (view.countdown <= 0) {
        view.phase = 'race'
        timer.go()
        if (chase) view.speed = 68
        popup('section', view.section.name, view.section.caption)
        // A start inside a section (?cannonball=<section>) hears its line here: progress() only speaks on a change.
        const line = sectionLines[view.section.id]
        // A preview starting inside the tunnel or at the port has already passed the approach.
        if (cityActive) chatter('gateOpen')
        else if (line && (line !== 'undersea' || view.s < route.tunnelIn)) chatter(line)
        emit('go')
        // Rocket start: throttle opened in the last moment of the countdown, not held all along.
        if (controls.forward > 0.3 && !earlyThrottle) {
          gainNitro(3.4 * chargePerCell, 'ロケット発進')
          popup('nitro', 'ROCKET START')
          emit('nitro')
        }
      } else if (Math.ceil(view.countdown) < before) emit('count')
    }
    if (run.ended >= 0) {
      run.ended += dt
      if (!chase && view.result?.race && run.ended > 1 && Math.abs(controls.right) > 0.55) view.result.details = controls.right > 0
    }
    const previous = view.s
    drive(dt, controls)
    if (chase) {
      if (view.phase === 'race') {
        view.elapsed += dt
        view.clock = Math.max(0, view.clock - dt)
        view.section = course.sectionAt(view.s)
        if (!view.boosting) view.nitro = Math.min(1, view.nitro + 0.75 * chargePerCell * dt)
        const captured = pursue(chase, view, dt)
        if (chase.ax5.s >= course.length || view.s >= course.length || !view.clock) end('timeup')
        else if (captured) end('goal')
      }
      view.action = hint()
      return
    }
    if (view.phase === 'race') {
      junctions(previous, controls.right)
      // The scene changes under the veil. No old pursuer gets a final collision across the border.
      if (course.fessler && cityActive !== inCity(view.s)) {
        progress(dt)
        return
      }
      if (course.fessler && !cityActive && view.s >= forkS && view.s < mergeS) {
        progress(dt)
        view.action = hint()
        return
      }
      populate(dt)
      if (cityActive) guardPatrol(dt)
      else {
        if (army !== 'chasing') tankers()
        police(dt)
      }
    }
    scripted(dt)
    traffic(dt)
    collide(dt)
    scan(dt, controls.look)
    if (tetherable()) lastTetherable = run.t
    drain(dt)
    gang(dt)
    crewTick(dt)
    progress(dt)
    advice.road(view, checkpoints[view.next])
    view.action = hint()
  }

  if (!chase) fill(garage.s)
  return run
}
