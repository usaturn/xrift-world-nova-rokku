// Shared types and constants for the Cannonball drive game. Three parts are built in parallel:
//   core   (run.ts, radio.ts, audio.ts, models.ts, Cannonball.tsx, PlayerCar.tsx, Traffic.tsx, Hazards.tsx) produces RunView
//   course (course.ts, road.ts, scenery/, signArt.ts, CourseScene.tsx, CoursePreview.tsx)                  implements Course
//   hud    (hudArt.ts, ArHud.tsx, ArDash.tsx, ArTags.tsx, HudPreview.tsx, ../harpo/poster.ts)              reads RunView + Course
// Change this file only by agreement. Extra fields may be added; existing ones keep their meaning.

import type { Point } from '../layout'
import type { StarMode } from '../stars'

/** Where course-local (0,0,0) sits inside the world group. Far from Rokku so neither sees the other. */
export const courseOrigin: Point = [6000, 0, 0]

/** The game's display name. The internal id stays 'cannonball'. No space in the title: the shop tab breaks the title
 *  into two lines at a space and then drops the subtitle. The wave dash is U+FF5E (Yuji Syuku has no U+301C). */
export const gameName = { title: 'KAZEになれ', subtitle: '～真夜中の強奪行～' } as const
export const playerCar = { maker: 'モンツァ', model: 'Model AX5' } as const
export const blakkHound = 'BLAKK HOUND'
export const darkTumbler = 'ダークタンブラー'
export const ghostGate = 'ゴーストゲート'
/** Length of the light show at the tunnel exit, in beats after the first downbeat. */
export const midnightLightBeats = 24
export const guardRadius = 1.8
export const guardOffset = 4.5
export const cityCopperMultiplier = 16
export const heatNames = ['クリア', 'マーク', '追跡', '包囲網', '機装', '最重要手配']

// ---------------------------------------------------------------------------
// Constants that the rules (core) and the overlays (hud) must agree on
// ---------------------------------------------------------------------------

export type CarKind = 'compact' | 'sedan' | 'limo' | 'truck' | 'armored' | 'bike' | 'police' | 'limits'

/** Body size in meters: length along -Z, width without mirrors, height. Matches public/cannonball/*.glb */
export const carSize: Record<CarKind | 'player', { length: number; width: number; height: number }> = {
  compact: { length: 3.4, width: 1.8, height: 2.5 },
  sedan: { length: 4.8, width: 2.0, height: 1.25 },
  limo: { length: 7.2, width: 2.15, height: 1.38 },
  truck: { length: 9.0, width: 2.9, height: 3.9 },
  armored: { length: 5.6, width: 2.3, height: 2.56 },
  bike: { length: 2.3, width: 0.85, height: 1.25 },
  police: { length: 4.9, width: 2.2, height: 1.63 },
  /** Added by limits: the street gang LIMITS' monster car (public/cannonball/limits.glb, limits-b.glb; the head's car is 5.8 m) */
  limits: { length: 4.9, width: 2.2, height: 2.1 },
  player: { length: 4.3, width: 1.9, height: 1.07 },
}

/** Side gaps (m, between the two bodies) that decide snatches. hud draws the snatch strips from these */
export const reach = {
  /** Skim when overtaking a scanned car with at most this gap */
  skim: 1.8,
  /** NEURO (double pay) at or below this gap, for skims, tethers and near misses */
  neuro: 0.6,
  /** Near miss at or below this gap */
  near: 0.8,
  /** A tether can hook a car this far ahead / behind along the road ... */
  tetherAhead: 30,
  tetherBehind: 6,
  /** ... with at most this gap, and breaks beyond tetherBreak */
  tetherGap: 3.0,
  tetherBreak: 4.5,
} as const

/** Body gap between the player and a car (negative = overlapping) */
export function sideGap(player: { x: number }, car: { x: number; kind: CarKind }) {
  return Math.abs(car.x - player.x) - (carSize[car.kind].width + carSize.player.width) / 2
}

/**
 * Seat and approximate eye position in the car group (origin on the road under the car's center, -Z forward).
 * Right-hand drive. core may overwrite `eye` with the measured camera position once the player is seated.
 */
export const cockpit: { seat: Point; eye: Point } = { seat: [0.42, 0.55, 0.38], eye: [0.42, 1.2, 0.38] }

/** Opacity of everything drawn as AR (tags, Ghost Gate arches, holo signs, strips). core copies RunView.signal here every frame */
export const arLayer = { value: 1 }

// ---------------------------------------------------------------------------
// Course (implemented by course.ts as `export const course: Course`)
// ---------------------------------------------------------------------------

/**
 * The seven stretches from the Kisara Tatara hideout to the airport (phase 8): the city link road, the Midnight Road,
 * the Boso trunk road junction past the Fesslar main gate, Temple Float, the Tateyama undersea tunnel, the army base
 * and the hydrogen plant branch, and Boso-Minami International Airport. Tables keyed by it (Record<SectionId, …>)
 * make tsc report a section left out.
 */
export type SectionId = 'kisara' | 'midnight' | 'trunk' | 'temple' | 'undersea' | 'base' | 'airport'

/**
 * A control point of a side road in road terms: distance s, lateral x (m, + = right of the centerline) and
 * `up`, the height above the main road surface at that s (default 0). road.ts spur() lays a deck through them.
 */
export type SpurPoint = readonly [s: number, x: number, up?: number]

/**
 * An overhead guide board. `rows` are [place, distance] (at most two). `exit` marks a branch board: the first row
 * is the branch, which leaves from that lane ('left': from the leftmost lane, climbing and crossing over the road to
 * the right), and signArt draws the arrow for it.
 */
export type GuideSign = { at: number; rows: [string, string][]; exit?: 'left' | 'right' }

/** Security rank of an area. Scales the wanted level gained there and colors the HUD */
export type Rank = 'red' | 'yellow' | 'green' | 'white'

/** Sky, fog and HUD accent of a section. course.lookAt blends neighbours over ±150 m (and switches at a cut) */
export type Look = { background: string; fog: string; density: number; accent: string }

export type Section = {
  id: SectionId
  /** Japanese banner text, e.g. 'ミッドナイトロード' */
  name: string
  /** Short Latin caption for the AR banner, e.g. 'MIDNIGHT ROAD' */
  caption: string
  /** Distance along the centerline where the section starts and ends (m) */
  start: number
  end: number
  rank: Rank
  look: Look
}

/**
 * A point on the road. Course-local coordinates (meters), +X east, +Y up, +Z south.
 * `yaw` follows three.js Object3D.rotation.y: the road's forward direction is
 * (-sin(yaw), 0, -cos(yaw)) and its right-hand direction is (cos(yaw), 0, -sin(yaw)).
 */
export type RoadFrame = { x: number; y: number; z: number; yaw: number }

/** Ghost Gate across all lanes: adds `bonus` seconds, banks and repairs on the left, increases risk on the right */
export type Checkpoint = { s: number; bonus: number }

/** 'shinsei' (added by shinsei): the biker union 新星狂走會 rolls across every lane ahead and rams the player */
export type EventKind = 'tutorial' | 'bikes' | 'fortress' | 'convoy' | 'searchlight' | 'roadblock' | 'rival' | 'goldTruck' | 'limits' | 'shinsei'

/**
 * A scripted stretch of road. core spawns its cars, course builds its structures, hud warns about it.
 * For 'roadblock' the barricade line is at `end` and it is announced from `start`.
 * For 'searchlight' the towers stand at start + 75 + 150k (k = 0, 1, ...) while < end.
 */
export type CourseEvent = { kind: EventKind; start: number; end: number }

/** A cut: where the told distance jumps over the map between two stretches of the course */
export type Cut = {
  /** Course distance (m) where the run stops for the cut */
  s: number
  /** The place the caption counts down to, in Japanese and English, and its course distance (m) */
  place: string
  en: string
  at: number
  /** Told distance (m) just before and just after the cut */
  from: number
  to: number
}

/**
 * Added by kaze: a cut while it plays (RunView.cut). `index` into course.cuts, seconds since it began and its length.
 * The run stands still behind the veil until `length - cutTiming.fade`, then drives on while the veil lifts.
 */
export type CutView = { index: number; age: number; length: number }

/**
 * Timing of a cut (s): the veil falls over `out`; the car's mark slides on the map until `settle` before the veil
 * lifts over the last `fade`. The length runs from `base` plus `perKm` per km skipped, kept to [shortest, longest]
 */
export const cutTiming = { out: 0.3, settle: 0.2, fade: 0.4, base: 1.4, perKm: 0.03, shortest: 1.6, longest: 2.6 } as const

/** Seconds a cut plays: longer for more road skipped */
export function cutLength(cut: Cut): number {
  const { base, perKm, shortest, longest } = cutTiming
  return Math.min(longest, Math.max(shortest, base + (perKm * (cut.to - cut.from)) / 1000))
}

/** Darkness of the veil 0..1: falls over `out`, holds, lifts over the last `fade` */
export function cutVeil(cut: CutView): number {
  const { out, fade } = cutTiming
  return Math.max(0, Math.min(1, cut.age / out, (cut.length - cut.age) / fade))
}

/** Behind the veil: the run stands still (clock, position, traffic, cash, heat) and the action does nothing */
export function cutFrozen(cut: CutView | null | undefined): boolean {
  return !!cut && cut.age < cut.length - cutTiming.fade
}

/** How far the car's mark has slid from the told distance before the cut to the one after, 0..1 (ease in and out) */
export function cutSlide(cut: CutView): number {
  const { out, settle, fade } = cutTiming
  const span = cut.length - fade - settle - out
  const p = span > 0 ? Math.max(0, Math.min(1, (cut.age - out) / span)) : cut.age >= out ? 1 : 0
  return p * p * (3 - 2 * p)
}

export interface Course {
  fessler?: boolean
  /** Total centerline length (m), from the start line (s = 0) to the goal at the airport */
  length: number
  /** Road sampled before the start and after the goal (m): `sample` works on [-pre, length + post] */
  pre: number
  post: number
  /** Lanes in the player's direction of travel (one-way carriageway) */
  lanes: number
  /** Lane width (m) */
  laneWidth: number
  /** Lateral limit for car centers (m from centerline); beyond it the car scrapes the barrier */
  edge: number
  /** In order, covering [0, length] */
  sections: Section[]
  /** Writes the centerline frame at distance s (clamped to [0, length]) into `out` and returns it */
  frame(s: number, out: RoadFrame): RoadFrame
  /** Like frame, but clamped to [-pre, length + post] (garage and run-out) */
  sample(s: number, out: RoadFrame): RoadFrame
  /** Section containing s */
  sectionAt(s: number): Section
  /** Lateral offset (m, + = right of centerline) of lane i (0 = leftmost) */
  laneX(i: number): number
  /** Route for the minimap: course-local [x, z] points from start to goal, evenly spaced along s */
  outline: [number, number][]
  /** Fog and sky before the run starts (boarding). During the run Cannonball.tsx applies lookAt(s) */
  atmosphere: { background: string; fog: string; density: number }
  /** Ghost Gates in order, after the start. The goal is not included */
  checkpoints: Checkpoint[]
  /** Clock at the start (s) */
  startClock: number
  /** Scripted stretches, sorted by start */
  events: CourseEvent[]
  /** Where the player's car waits in the hideout, in road terms (s < 0) */
  garage: { s: number; x: number }
  /** Blended look at s, written into `out` and returned */
  lookAt(s: number, out: Look): Look
  /**
   * Told distance (m on the wide-area map's scale, about 106 km in all) at course distance s, clamped to
   * [0, length]: what the signs, the nav and the results show. Runs at the course's pace inside the stretches, jumps
   * at the cuts and never decreases
   */
  mapDistance(s: number): number
  /** Told distance of the goal: the drawn road's whole length (m) */
  mapLength: number
  /** Where the told distance jumps, in order of s */
  cuts: Cut[]
}

/** Course-local position of (s, lateral x) plus height above the road surface. Works on [-pre, length + post] */
export function roadPoint(course: Course, s: number, x: number, up: number, frame: RoadFrame, out: { x: number; y: number; z: number }) {
  course.sample(s, frame)
  out.x = frame.x + Math.cos(frame.yaw) * x
  out.y = frame.y + up
  out.z = frame.z - Math.sin(frame.yaw) * x
  return out
}

// ---------------------------------------------------------------------------
// Run state (produced by core every frame, read by HUD). Mutated in place; do not copy per frame.
// ---------------------------------------------------------------------------

/** What a car is doing. 'down' = taken down and spinning out */
/** 'limits' (added by limits): a LIMITS gang car harassing the player */
/** 'shinsei' (added by shinsei): a rider of the biker union 新星狂走會 */
export type CarRole = 'traffic' | 'tutorial' | 'escort' | 'jackpot' | 'gold' | 'rival' | 'patrol' | 'pursuit' | 'block' | 'down' | 'limits' | 'shinsei'

export type Jet = {
  phase: 'idle' | 'warning' | 'firing' | 'cooling'
  ignition: number
  /** Seconds of driving left in the Dark Tumbler's post-impact jet lockout. */
  impactLock: number
  narukami?: boolean
  /** Continuous seconds the player has held the required lead over Narukami. */
  separated: number
  /** Narukami's armor absorbs the first heavy impact. */
  armor: boolean
}

/** Body variant. A black escort keeps its appearance when its role changes to pursuit. */
export type Paint = 'plain' | 'escort' | 'military' | 'gold' | 'tutorial' | 'limits' | 'shinsei'

export type Car = {
  id: number
  kind: CarKind
  paint: Paint
  /** Distance along the course (m) and lateral offset (m, + = right) */
  s: number
  x: number
  /** m/s along the course */
  speed: number
  /** Multiplier on whole copper stolen by tethering or skimming. */
  copperMultiplier?: number
  /** Copper still on board that can be snatched */
  cash: number
  /** 0..1: AR scan progress. 1 = cash amount revealed to the player */
  scan: number
  /** True while this car is the current snatch target */
  locked: boolean
  /** Seconds since the last successful snatch from this car (Infinity if never) */
  hit: number
  /** For police: 0..1 how close it is to boxing the player in */
  threat: number
  active: boolean
  role: CarRole
  /** Police: 0 BLAKK HOUND highway patrol, 1 armored unit, 2 N◎VA army Dark Tumbler. 0 for other cars */
  tier: number
  jet?: Jet
  /** Lane change signalled ahead: -1 left, 1 right, 0 none */
  blink: number
  /** Copper on board when the car appeared, for the tag's remaining bar */
  full: number
  /** Already skimmed once (a car can be skimmed only once; tethers still work) */
  skimmed: boolean
  /** Added by limits: the car rides with the street gang LIMITS ('head' = the leader with the gold eye) */
  gang?: 'member' | 'head'
  /** LIMITS and 新星狂走會: negative once the rider has dropped out, even while still on the road. */
  job?: number
  /**
   * Added by shinsei: rides with the biker union 新星狂走會 on an ordinary car or bike dressed up as a 族車.
   * 'wall' rolls across the lanes ahead, 'raider' rams from the side (特攻), 'hans' is “狂戦士”ハンス・ヴィッカーズ
   * (a big truck that runs amok), 'queen' is “スピードクィーン”キャサリン・ライズ (a fast car closing in from behind)
   */
  crew?: 'wall' | 'raider' | 'hans' | 'queen'
  /** Added by shinsei: shoves from the player still needed to knock this rider over */
  hits?: number
  /** Added by shinsei: 1 while the rider winds up a ram on the player, 2 while it lunges, else 0 */
  charge?: number
}

/** Added by limits: the LIMITS gang event, while it runs and for a few seconds after it ends */
export type GangView = {
  /**
   * 'approach' the pack closes in from behind, 'harass' it tailgates and leans on the player.
   * Endings: 'shaken' outrun, 'crushed' every member taken down or emptied, 'toll' the player gave in, 'bored' it left
   */
  phase: 'approach' | 'harass' | 'shaken' | 'crushed' | 'toll' | 'bored'
  /** 0..1: how hard the pack is leaning on the player; at 1 it takes its toll */
  pressure: number
  /** Members still on the player, and how many came */
  left: number
  count: number
  /** Only during 限界突破. Riders shaken off leave the chase without counting towards the job. */
  jobDefeats?: number
  /** Foremost member still chasing, in metres from the player (+ ahead), or null once all have left */
  frontOffset: number | null
  /** Lead to exceed (m) for that member and seconds continuously above it */
  frontTarget: number
  frontHeld: number
  /** The head (gold eye) rides with this pack */
  head: boolean
  /** Seconds since the phase began */
  age: number
  /** Copper won (endings 'shaken' / 'crushed') or lost ('toll') */
  amount: number
}

/** Added by shinsei: the 新星狂走會 event, while it runs and for a few seconds after it ends */
export type CrewView = {
  /**
   * 'approach' the wall rolls ahead and the player closes in, 'rolling' it weaves across the lanes, blocks and rams.
   * Endings: 'breach' the player got through the wall, 'smashed' every rider down, 'wrecked' the riders broke the car
   * enough and left, 'gone' they got bored and left
   */
  phase: 'approach' | 'rolling' | 'breach' | 'smashed' | 'wrecked' | 'gone'
  /** Metres to the front of the wall (+ ahead, − behind) until the last wall rider is cleared. */
  distance: number
  /** Riders still on the road and how many came, riders the player took down */
  left: number
  count: number
  downs: number
  /** Wall riders not yet cleared, and how many make up the wall */
  ahead: number
  wall: number
  /** 0..1: damage the riders did to the car this time, against the most they will do before leaving */
  harm: number
  /** The named riders: ハンス (berserk once he leaves the wall) and キャサリン (once she joins) */
  hans: 'wall' | 'berserk' | 'down' | 'gone' | null
  queen: 'coming' | 'riding' | 'down' | 'gone' | null
  /** Seconds since the phase began, and copper won at the ending */
  age: number
  amount: number
  /** The union's head 鬼道“鬼の”真也 speaking: his line and seconds since it began, or null (the comms log shows it) */
  boss: { text: string; age: number } | null
}

export type Ending = 'goal' | 'job' | 'wrecked' | 'busted' | 'timeup' | 'quit'
export type Phase = 'boarding' | 'countdown' | 'race' | Ending

/** Share of unbanked copper kept at settlement, also displayed on the HUD. */
export const keepRate: Record<Ending, number> = { goal: 1, job: 1, timeup: 1, wrecked: 0.5, quit: 0.5, busted: 0 }

export type PopupKind =
  | 'snatch'
  | 'perfect'
  | 'near'
  | 'combo'
  | 'checkpoint'
  | 'section'
  | 'warning'
  | 'guardHit'
  | 'crash'
  | 'nitro'
  | 'bonus'
  | 'takedown'
  | 'jackpot'
  | 'miss'
  | 'steal'
  /** A hidden star mode's effect firing (《突破》 and the rest), in the mode's colour */
  | 'mode'

export type Popup = {
  id: number
  kind: PopupKind
  /** Main text, e.g. '+12 C' or 'NEAR MISS' */
  text: string
  /** Optional second line */
  sub?: string
  /** Seconds since it was raised */
  age: number
  /** Car it belongs to (AR tags may draw it at the car), if any */
  car?: number
}

export type Tether = {
  /** May switch to the next target while this tether keeps draining. */
  relay?: boolean
  extended?: boolean
  car: number
  /** Seconds since it hooked, and how long it may last */
  time: number
  limit: number
  /** Copper paid out so far by this tether (after multipliers) */
  taken: number
  /** Alongside within reach.neuro: draining at double rate */
  neuro: boolean
}

/** What a tap / click / trigger would do right now */
export type ActionHint = 'tether' | 'jam' | 'nitro' | 'skip' | 'none'

export type Radio = { who: string; text: string; age: number }

/**
 * Added by messages: whose voice a comms log line is, for the speaker's color. 'crew' the Cannonball members,
 * 'hound' BLAKK HOUND, 'army' N◎VA army, 'guard' the Fessler border patrol including “鉄壁の”ミロワール,
 * 'limits' LIMITS, 'shinsei' 新星狂走會, 'civilian' the drivers of the traffic
 */
export type Side = 'crew' | 'hound' | 'army' | 'guard' | 'limits' | 'shinsei' | 'civilian'

/** One comms line. `age` starts when the subtitle appears. `voiceWindow` limits how many seconds later audio may start. */
export type FeedLine = {
  who: string
  text: string
  side: Side
  age: number
  urgent?: boolean
  voice?: string
  voiceWindow?: number
}

/** A recent nitro gain for the HUD breakdown. `amount` is the actual gauge gain (0..1); `age` advances in run.tick */
export type NitroGain = { source: string; amount: number; age: number }

export type Grade = 'D' | 'C' | 'B' | 'A' | 'S' | 'NEURO'

export type Result = {
  /** Longest streak of Ghost Gates passed with a successful stealth theft. */
  stealthBest?: number
  /** The Dark Tumbler broke off pursuit, even if the driver later quit or wrecked. */
  escapedTumbler?: boolean
  completed?: import('./jobs').Job
  failedJob?: { job: import('./jobs').Job; reason: string }
  duel?: 'chasing' | 'escaped' | 'down'
  titles?: import('./records').Title[]
  ending?: 'escape' | 'true'
  race?: import('./records').Attempt
  details?: boolean
  /** Copper handed to finish(): sent + held kept + bonus */
  earned: number
  /** Held copper lost (half on wrecked / quit, all on busted) */
  penalty: number
  reason: Ending
  capturedBy?: 'hound' | 'army' | 'escort'
  distance: number
  /** Skims and tethers that took cash */
  snatches: number
  /** Highest combo */
  best: number
  /** Goal bonus (20 + seconds left + clean run + army bonus), already in earned */
  bonus: number
  /** Highest army reward, already included in bonus */
  armyBonus?: number
  /** Banked at Ghost Gates, and held copper kept */
  sent: number
  held: number
  grade: Grade
  title?: string
  /** Added by core: the next grade up and the copper still needed for it ("あと 23 C で A"); absent at NEURO */
  next?: { grade: Grade; need: number }
  /** Added by Cannonball.tsx: the STREAM track this goal opened (the visitor's first goal only) */
  unlocked?: string
  /** First-time career rewards for this result. The STREAM track has its own visit lifetime. */
  discoveries?: { notices: import('./discoveries').Notice[]; gate: boolean }
}

export type RunStats = {
  skims: number
  tethers: number
  neuro: number
  near: number
  takedowns: number
  jackpots: number
  /** m/s */
  topSpeed: number
}

export interface RunView {
  /** PC only. Only a successful Keyboard Lock request makes Ctrl+W safe to advertise. */
  keyLock?: 'available' | 'locked'
  snatch?: ReturnType<typeof import('./snatch').snatchRecord>
  /** Access permission and the driver's pending turn at either Fessler junction. */
  gateUnlocked: boolean
  turnRight: boolean
  chase?: import('./reverse').Chase
  risk?: number
  blockedScan?: boolean
  setup?: import('./records').Setup
  phase: Phase
  /** Title of the playing BGM, absent when the drive is silent. */
  musicTitle?: string
  /** Beat of the west portal chorus, negative during its pickup. Absent when it isn't playing. */
  midnightBeat?: number
  /** Goal sky, from night (0) to daylight (1). Absent on all other phases. */
  dawn?: number
  /** Seconds left on the countdown (phase 'countdown') */
  countdown: number
  /** Seconds since the race started */
  elapsed: number
  /** Seconds left before time up; checkpoints add time */
  clock: number
  /** Player position on the course */
  s: number
  x: number
  /** m/s; HUD shows km/h */
  speed: number
  maxSpeed: number
  /** 0..1 nitro gauge, whether nitro is burning, and recent gains (oldest first, at most two) */
  nitro: number
  boosting: boolean
  nitroGains: NitroGain[]
  /** 0..1 body damage; 1 = wrecked */
  damage: number
  /** Copper snatched this run (before any penalty) and copper held before the run */
  cash: number
  bank: number
  /** Consecutive snatches/near misses and seconds left before the chain breaks */
  combo: number
  comboTime: number
  /** Multiplier currently applied to snatches (combo × heat) */
  multiplier: number
  /** 0..5 wanted level (police pressure) */
  heat: number
  /** Seconds before HEAT drops, zero while cooling, absent at the local floor. */
  cooldown?: number
  /** Peak is for the whole run. Eligibility and actual tether theft reset at each Ghost Gate. */
  stealth?: { peak: number; eligible: boolean; stolen: boolean; streak: number; best: number }
  /** All traffic and police. Check `active` */
  cars: Car[]
  /** Current snatch target id, or -1 */
  target: number
  /** Transient messages, newest last. Core removes them after a few seconds */
  popups: Popup[]
  section: Section
  /** Next checkpoint distance (m) or the goal */
  checkpoint: number
  /** Final tally, filled when the run ends */
  result?: Result

  /** Star mode the run started with */
  mode: StarMode
  /** Copper banked at Ghost Gates; held = cash - sent */
  sent: number
  /** Index into course.checkpoints of the next Ghost Gate (checkpoints.length after the last) */
  next: number
  tether: Tether | null
  action: ActionHint
  /** 0..1 highest police threat; busted at 1 */
  bust: number
  /** 1 normally, fades to 0 inside a fortress zone (no AR) */
  signal: number
  /** Announced roadblock: barricade line, open lane and its width (m) */
  roadblock: { s: number; lane: number; width: number; boardsOnly?: boolean } | null
  /** SSS drone hovering ahead (heat 3+) */
  drone: { s: number; x: number; h: number } | null
  /** Airborne border patrol. Left/right are road distances, target is fixed across the road during a shot. */
  guard: { left: number; right: number; side: number; target: number; charge: number; pulse: number; hit: boolean } | null
  /** The newest comms log line while it is still active (the same object as the last of `feed`), or null */
  radio: Radio | null
  /** Added by messages: the comms log, oldest first, at most five lines. Older lines stay until pushed out */
  feed: FeedLine[]
  /** One line for practice, encounters or contextual driving advice */
  hint: string | null
  /** Recording for the current hint, only until the driver's first finish. */
  adviceVoice?: string
  /** Estimated seconds before the hint disappears or the car passes it. */
  adviceRemaining?: number
  stats: RunStats
  /** Mirrors the run's pause state for the HUD. */
  paused?: boolean
  /** Added by hud (optional): seconds left to board before the run is called off, shown while 'boarding' */
  boardLeft?: number
  /** Added by limits: the LIMITS gang event, or null */
  limits?: GangView | null
  /** Added by shinsei: the 新星狂走會 event, or null */
  shinsei?: CrewView | null
  /** Added by kaze: the cut playing between two stretches of the course (blackout, caption, route map), or null */
  cut?: CutView | null
}
