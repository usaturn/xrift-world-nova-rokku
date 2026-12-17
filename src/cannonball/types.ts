// Shared contract for the Cannonball drive game. Three parts are built in parallel:
//   core   (run.ts, Cannonball.tsx, Traffic.tsx, PlayerCar.tsx, audio.ts)  produces RunView
//   course (course.ts, CourseScene.tsx and its parts)                       implements Course
//   hud    (ArHud.tsx, ArTags.tsx, hudArt.ts)                               reads RunView + Course
// Change this file only by agreement. Extra fields may be added; existing ones keep their meaning.

import type { Point } from '../layout'

/** Where course-local (0,0,0) sits inside the world group. Far from Rokku so neither sees the other. */
export const courseOrigin: Point = [6000, 0, 0]

// ---------------------------------------------------------------------------
// Course (implemented by course.ts as `export const course: Course`)
// ---------------------------------------------------------------------------

export type SectionId = 'kisara' | 'midnight' | 'gate' | 'temple' | 'base' | 'port'

export type Section = {
  id: SectionId
  /** Japanese banner text, e.g. 'ミッドナイトロード' */
  name: string
  /** Short Latin caption for the AR banner, e.g. 'MIDNIGHT ROAD' */
  caption: string
  /** Distance along the centerline where the section starts and ends (m) */
  start: number
  end: number
}

/**
 * A point on the road. Course-local coordinates (meters), +Y up.
 * `yaw` follows three.js Object3D.rotation.y: the road's forward direction is
 * (-sin(yaw), 0, -cos(yaw)) and its right-hand direction is (cos(yaw), 0, -sin(yaw)).
 */
export type RoadFrame = { x: number; y: number; z: number; yaw: number }

export interface Course {
  /** Total centerline length (m), from the Kisara Tatara garage (s = 0) to the Tateyama port goal */
  length: number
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
  /** Section containing s */
  sectionAt(s: number): Section
  /** Lateral offset (m, + = right of centerline) of lane i (0 = leftmost) */
  laneX(i: number): number
  /** Route for the minimap: course-local [x, z] points from start to goal, evenly spaced along s */
  outline: [number, number][]
  /** Fog and sky while driving. Cannonball.tsx applies them to the scene and restores Rokku's afterwards */
  atmosphere: { background: string; fog: string; density: number }
}

/** Course-local position of (s, lateral x) plus height above the road surface */
export function roadPoint(course: Course, s: number, x: number, up: number, frame: RoadFrame, out: { x: number; y: number; z: number }) {
  course.frame(s, frame)
  out.x = frame.x + Math.cos(frame.yaw) * x
  out.y = frame.y + up
  out.z = frame.z - Math.sin(frame.yaw) * x
  return out
}

// ---------------------------------------------------------------------------
// Run state (produced by core every frame, read by HUD). Mutated in place; do not copy per frame.
// ---------------------------------------------------------------------------

export type CarKind = 'compact' | 'sedan' | 'limo' | 'truck' | 'armored' | 'bike' | 'police'

export type Car = {
  id: number
  kind: CarKind
  /** Distance along the course (m) and lateral offset (m, + = right) */
  s: number
  x: number
  /** m/s along the course */
  speed: number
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
}

export type Phase = 'boarding' | 'countdown' | 'race' | 'goal' | 'wrecked' | 'busted' | 'timeup' | 'quit'

export type PopupKind = 'snatch' | 'perfect' | 'near' | 'combo' | 'checkpoint' | 'section' | 'warning' | 'crash' | 'nitro' | 'bonus'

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

export interface RunView {
  phase: Phase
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
  /** 0..1 nitro gauge, and whether nitro is burning */
  nitro: number
  boosting: boolean
  /** 0..1 body damage; 1 = wrecked */
  damage: number
  /** Copper snatched this run (before any penalty) and copper held before the run */
  cash: number
  bank: number
  /** Consecutive snatches/near misses and seconds left before the chain breaks */
  combo: number
  comboTime: number
  /** Multiplier currently applied to snatches */
  multiplier: number
  /** 0..5 wanted level (police pressure) */
  heat: number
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
  result?: { earned: number; penalty: number; reason: Phase; distance: number; snatches: number; best: number }
}
