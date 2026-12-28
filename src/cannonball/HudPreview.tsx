// DEV ONLY, owned by the hud part. Mounted by World.tsx when the URL has ?hud.
// Drives ArHud / ArTags with a scripted fake RunView so every HUD state can be checked without driving.
//   ?hud                 the whole script in a loop: boarding, countdown, race with every event, result
//   ?hud=<state>         loop one part: boarding | countdown | race | fortress | busted | result
//   &end=<phase>         ending for ?hud and ?hud=result: goal (default), job, wrecked, busted, timeup or quit
//   &t=<seconds>         freeze at this many seconds into the chosen part (for screenshots)
//   &s=<meters>          where to stand on the course (default 1700)
//   ?hud=cut&cut=<1-5>   a cut's card and veil (added by kaze), standing where that cut starts, in the race just after
//                        GO; &a=<seconds> freezes it this far into the cut (else it plays in a loop). The whole script
//                        (?hud) has no cut: its section change at 12 s is a border without one
// The player stands still on the road; traffic moves relative to the fake speed and drives past.
// The layout follows the device: use the DevTools device emulation (coarse pointer) for the phone layouts.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useTeleport } from '@xrift/world-components'
import { BoxGeometry, Color, FogExp2, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { cannonballModeInfo, isCannonballMode, type StarMode } from '../stars'
import { ArDash } from './ArDash'
import { ArHud } from './ArHud'
import { ArTags } from './ArTags'
import { CourseScene } from './CourseScene'
import { courseAtmosphere } from './CourseSky'
import { MidnightLights } from './MidnightLights'
import { dawnProgress, midnightBeat } from './soundtrack'
import { course } from './course'
import { CutVeil } from './CutVeil'
import { chats } from './radio'
import { ageReadouts, neuroMultiplier, nitroDuration, refillNitro, tuning } from './run'
import {
  arLayer,
  blakkHound,
  carSize,
  courseOrigin,
  cutLength,
  cutVeil,
  keepRate,
  roadPoint,
  type Car,
  type CarKind,
  type CarRole,
  type Ending,
  type Grade,
  type PopupKind,
  type RoadFrame,
  type RunView,
  type Side,
} from './types'

/** Script: boarding 0-4, countdown 4-7, race from 7 for `raceLength` seconds, then the result */
const go = 7
const raceLength = 44
const bustedAt = 31
/** The real result stays until the player leaves it; the preview loops after this long */
const resultLength = 16

type State = 'all' | 'boarding' | 'countdown' | 'race' | 'fortress' | 'busted' | 'result' | 'cut'

function windowOf(state: State, end: number): [number, number] {
  switch (state) {
    case 'boarding':
      return [0, 4]
    case 'countdown':
      return [3.5, go + 2]
    case 'race':
      return [go, end]
    case 'fortress':
      return [go + 28, go + 40]
    case 'busted':
      return [go + 21, end + resultLength]
    case 'result':
      return [end, end + resultLength]
    default:
      return [0, end + resultLength]
  }
}

const trafficKinds: CarKind[] = ['sedan', 'limo', 'compact', 'truck', 'sedan', 'bike', 'limo', 'compact']
const purse: Record<CarKind, [number, number]> = {
  compact: [1, 4],
  sedan: [2, 6],
  limo: [6, 14],
  truck: [2, 5],
  armored: [60, 90],
  bike: [1, 3],
  police: [0, 0],
  limits: [14, 22],
}
const paint: Record<CarKind, string> = {
  compact: '#3b6fd0',
  sedan: '#9aa4b5',
  limo: '#111318',
  truck: '#c9ccd2',
  armored: '#7a2a20',
  bike: '#d03b6b',
  police: '#e8eef8',
  limits: '#b6ff1f',
}
const grades: [Grade, number][] = [
  ['D', 0],
  ['C', 30],
  ['B', 90],
  ['A', 180],
  ['S', 300],
  ['NEURO', 450],
]

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const blankCar = (id: number): Car => ({
  id,
  kind: 'sedan',
  paint: 'plain',
  s: 0,
  x: 0,
  speed: 0,
  cash: 0,
  scan: 0,
  locked: false,
  hit: Infinity,
  threat: 0,
  active: true,
  role: 'traffic',
  tier: 0,
  blink: 0,
  full: 0,
  skimmed: false,
})

function createRun(s0: number, ending: Ending, mode: StarMode) {
  const neuroScale = neuroMultiplier(mode)
  const lanes = [0, 2, 3]
  const playerX = course.laneX(1)
  const end = go + (ending === 'busted' ? bustedAt : raceLength)
  const section0 = course.sectionAt(s0)
  const view: RunView = {
    phase: 'boarding',
    countdown: 3,
    elapsed: 0,
    clock: 45,
    s: s0,
    x: playerX,
    speed: 0,
    maxSpeed: 86,
    nitro: tuning.nitro.start,
    nitroGains: [],
    boosting: false,
    damage: 0.08,
    cash: 0,
    bank: 1287,
    combo: 0,
    comboTime: 0,
    multiplier: 1,
    heat: 0,
    cars: [],
    target: -1,
    popups: [],
    section: section0,
    checkpoint: course.length,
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
    gateUnlocked: false,
    turnRight: false,
    radio: null,
    feed: [],
    hint: null,
    stats: { skims: 0, tethers: 0, neuro: 0, near: 0, takedowns: 0, jackpots: 0, topSpeed: 0 },
    boardLeft: 20,
  }
  let random = rng(7)
  let t = 0
  let ids = 0
  let best = 0
  let travel = 0
  const fired = new Set<string>()
  const between = (lo: number, hi: number) => lo + (hi - lo) * random()
  const nextIndex = () => Math.max(0, course.checkpoints.findIndex((cp) => cp.s > s0))

  function spawn(car: Car, ds: number) {
    car.kind = trafficKinds[Math.floor(random() * trafficKinds.length)]
    car.role = 'traffic'
    car.s = s0 + ds
    car.x = course.laneX(lanes[Math.floor(random() * lanes.length)])
    car.speed = between(22, 32)
    const [lo, hi] = purse[car.kind]
    car.cash = random() < 0.15 ? 0 : Math.round(between(lo, hi))
    car.full = Math.max(1, car.cash)
    car.scan = 0
    car.locked = false
    car.hit = Infinity
    car.threat = 0
    car.blink = 0
    car.skimmed = false
    car.active = true
  }
  function special(kind: CarKind, role: CarRole, ds: number, lane: number, cash: number) {
    const car = view.cars.find((c) => c.role === role) ?? blankCar(ids++)
    if (!view.cars.includes(car)) view.cars.push(car)
    Object.assign(car, { kind, role, s: s0 + ds, x: course.laneX(lane), speed: 30, cash, full: cash, scan: 0, locked: false, hit: Infinity, threat: 0, active: true, blink: 0 })
    return car
  }
  function reset() {
    random = rng(7)
    t = 0
    ids = 0
    best = 0
    travel = 0
    fired.clear()
    Object.assign(view, {
      phase: 'boarding',
      countdown: 3,
      elapsed: 0,
      clock: 45,
      speed: 0,
      nitro: tuning.nitro.start,
      boosting: false,
      damage: 0.08,
      cash: 0,
      combo: 0,
      comboTime: 0,
      multiplier: 1,
      heat: 0,
      target: -1,
      section: section0,
      result: undefined,
      dawn: undefined,
      sent: 0,
      next: nextIndex(),
      tether: null,
      action: 'none',
      bust: 0,
      signal: 1,
      roadblock: null,
      drone: null,
      radio: null,
      hint: null,
      boardLeft: 20,
    })
    view.checkpoint = course.checkpoints[view.next]?.s ?? course.length
    view.stats = { skims: 0, tethers: 0, neuro: 0, near: 0, takedowns: 0, jackpots: 0, topSpeed: 0 }
    view.popups.length = 0
    view.feed.length = 0
    view.nitroGains.length = 0
    view.cars.length = 0
    for (let i = 0; i < 8; i++) {
      const car = blankCar(ids++)
      spawn(car, 20 + i * 24 + between(0, 10))
      view.cars.push(car)
    }
    // Two police cars wait off stage until the pursuit.
    const police = [blankCar(ids++), blankCar(ids++)]
    police.forEach((car, i) => Object.assign(car, { kind: 'police', role: 'pursuit', tier: i, s: s0 - 90, x: course.laneX(i ? 0 : 3), scan: 1, active: false }))
    view.cars.push(...police)
    arLayer.value = 1
  }
  function popup(kind: PopupKind, text: string, sub?: string, car?: number) {
    view.popups.push({ id: ids++, kind, text, sub, age: 0, car })
  }
  /** Like run.ts chatter, without its queue: a line on the comms log */
  function say(who: string, text: string, side: Side = 'crew', urgent = false) {
    const line = { who, text, side, age: 0, ...(urgent ? { urgent: true } : {}) }
    view.feed.push(line)
    if (view.feed.length > tuning.feed.max) view.feed.shift()
    view.radio = line
  }
  function once(name: string, at: number, run: () => void) {
    if (view.elapsed >= at && !fired.has(name)) {
      fired.add(name)
      run()
    }
  }
  function chain() {
    view.combo++
    view.comboTime = mode === 'judgment' ? tuning.combo.judgment : tuning.combo.window
    best = Math.max(best, view.combo)
  }
  function take(car: Car, amount: number, neuro: boolean) {
    const paid = Math.max(1, Math.round(amount * view.multiplier * (neuro ? neuroScale : 1)))
    car.cash = Math.max(0, car.cash - amount)
    view.cash += paid
    car.hit = 0
    return paid
  }
  function finish() {
    const reason = ending
    const held = view.cash - view.sent
    const kept = Math.floor(held * keepRate[reason])
    const bonus = reason === 'goal' ? 20 + Math.floor(view.clock) + (view.damage < 0.5 ? 10 : 0) : 0
    const earned = view.sent + kept + bonus
    let grade: Grade = 'D'
    for (const [g, min] of grades) if (earned >= min) grade = g
    view.phase = reason
    view.tether = null
    // Like run.ts: the click (mobile interact, VR trigger) back to the arcade counts from 2 s after the ending.
    view.action = 'none'
    view.result = {
      earned,
      penalty: held - kept,
      reason,
      completed: reason === 'job' ? 'convoy' : undefined,
      // Like run.ts: the distance from the start, so the result map marks the right spot
      distance: reason === 'goal' ? course.length : Math.min(course.length, Math.round(s0 + travel)),
      snatches: view.stats.skims + view.stats.tethers,
      best,
      bonus,
      sent: view.sent,
      held: kept,
      grade,
      title: grade === 'S' || grade === 'NEURO' ? 'ミッドナイト・ランナー' : undefined,
    }
  }

  function step(dt: number) {
    t += dt
    for (const p of view.popups) p.age += dt
    while (view.popups.length && view.popups[0].age > 3) view.popups.shift()
    for (const car of view.cars) car.hit += dt
    ageReadouts(view, dt)
    if (t < 4) {
      view.boardLeft = 20 - t
      return
    }
    if (t < go) {
      view.phase = 'countdown'
      view.countdown = go - t
      return
    }
    if (t >= end) {
      if (view.phase === 'race') finish()
      view.dawn = dawnProgress(view, t - end)
      view.action = t - end >= 2 ? 'skip' : 'none'
      return
    }
    view.phase = 'race'
    view.elapsed += dt
    const e = view.elapsed
    view.boosting = e >= 14 && e < 18
    view.speed = 58 + 6 * Math.sin(e * 0.4) + (view.boosting ? 22 : 0)
    view.stats.topSpeed = Math.max(view.stats.topSpeed, view.speed)
    if (view.boosting) view.nitro = Math.max(0, view.nitro - (dt * tuning.nitro.hold) / nitroDuration(mode))
    if (e > 2 && e < 4) refillNitro(view, dt * tuning.nitro.slipstream, 'スリップストリーム')
    once('skim', 27, () => refillNitro(view, tuning.nitro.skim, 'かすめ取り'))
    travel += view.speed * dt
    view.clock = Math.max(0, view.clock - dt)
    view.heat = Math.min(5, e < 21 ? 0.3 + e * 0.05 : 1.3 + (e - 21) * 0.2)
    view.multiplier = Math.round((1 + Math.min(10, view.combo) * 0.1) * (1 + Math.floor(view.heat) * 0.15) * 10) / 10
    view.comboTime = Math.max(0, view.comboTime - dt)
    if (view.comboTime <= 0) view.combo = 0
    view.hint = e < 6 ? 'ロックした車の横に並んでテザー' : null

    once('radio1', 1, () => say('フィクサー', '湾岸は今夜も満車だ。財布の厚い車から行け'))
    // Practice target: drops back to us, gets locked, then tethered from 4 to 9.5 s.
    once('practice', 0.01, () => special('limo', 'tutorial', 40, 2, 24))
    const practice = view.cars.find((c) => c.role === 'tutorial')
    view.action = 'none'
    if (practice && practice.active) {
      practice.s = s0 + Math.max(3.2, 40 - e * 9) + (e > 9.5 ? (e - 9.5) * 30 : 0)
      practice.scan = Math.min(1, e / 1.2)
      practice.locked = e > 1.5 && e < 9.5
      if (e > 3 && e < 4) view.action = 'tether'
      if (e >= 4 && e < 9.5) {
        const neuro = e > 6.5
        if (!view.tether) {
          view.tether = { car: practice.id, time: 0, limit: 6, taken: 0, neuro: false }
          view.stats.tethers++
          popup('combo', 'TETHER', 'テザー接続')
          say('VIP リムジン', '運転手、振り切りなさい! 早く!', 'civilian')
        }
        view.tether.time += dt
        view.tether.neuro = neuro
        if (Math.floor((e - dt) * 2.5) !== Math.floor(e * 2.5) && practice.cash > 0) {
          const paid = take(practice, 2, neuro)
          view.tether.taken += paid
          chain()
          if (neuro) view.stats.neuro++
          popup(neuro ? 'perfect' : 'snatch', '+' + paid + ' C', neuro ? `NEURO ×${neuroScale}` : '×' + view.multiplier.toFixed(1), practice.id)
        }
      } else if (view.tether) {
        popup('bonus', 'RELEASE', view.tether.taken + ' C 吸い上げ')
        view.tether = null
      }
      if (e > 13) practice.active = false
    }
    once('gate', 10, () => {
      const cp = course.checkpoints[view.next]
      const bonus = cp?.bonus ?? 30
      view.clock += bonus
      refillNitro(view, tuning.nitro.gate, 'ゲート通過')
      view.sent = view.cash
      view.next = Math.min(course.checkpoints.length, view.next + 1)
      view.checkpoint = course.checkpoints[view.next]?.s ?? course.length
      popup('checkpoint', `GATE ${view.next}  +${bonus}s`, '送金 ' + view.sent + ' C')
    })
    once('section', 12, () => {
      const i = course.sections.indexOf(view.section)
      view.section = course.sections[Math.min(course.sections.length - 1, i + 1)]
      popup('section', view.section.name, view.section.caption)
    })
    once('nitro', 14, () => popup('nitro', 'NITRO'))
    // &mode=<id> (added by mode): a hidden mode fires with the nitro at 14 s, and again in the fortress at 32 s
    if (isCannonballMode(view.mode)) {
      const { flash, line } = cannonballModeInfo[view.mode]
      once('modeFlash', 14.05, () => popup('mode', flash, line))
      once('modeTunnel', 32, () => popup('mode', flash, line))
    }
    if (!view.tether && view.action === 'none' && view.nitro >= tuning.nitro.min - 1e-6 && !view.boosting) view.action = 'nitro'
    // Roadblock announced at 16, barricade passed at 24.
    view.roadblock = e >= 16 && e < 24 ? { s: s0 + 30 + (24 - e) * 22, lane: 2, width: 3.4 } : null
    once('roadblock', 16, () => popup('warning', '検問', 'ROADBLOCK AHEAD'))
    once('crash', 20, () => {
      view.damage = Math.min(1, view.damage + 0.3)
      view.combo = 0
      view.comboTime = 0
      popup('crash', 'CRASH', '損傷 +30%')
    })
    // Pursuit from 21: two police cars close in, the bust ring fills (and empties again unless busted).
    once('pursuit', 21, () => {
      for (const car of view.cars) if (car.kind === 'police') car.active = true
      popup('warning', blakkHound, '追跡車接近')
      say('ナビ', '黒い犬が二匹。左右から挟む気だ')
    })
    once('rei', 22.4, () => say('“暴走課長”レイ', 'その走り、キャノンボールだな!', 'hound'))
    once('limitsComms', 24.5, () => say('LIMITS ヘッド', 'いい車だな。この道の主に挨拶しな', 'limits'))
    once('shinseiComms', 26, () => say('“スピードクィーン”キャサリン', 'のろまね。その車、私が止めてあげる', 'shinsei'))
    once('guardComms', 27.5, () => {
      const { who, lines } = chats.gateClosed
      say(who.name, lines[0], who.side)
    })
    if (e >= 21) {
      const police = view.cars.filter((c) => c.kind === 'police')
      const close = ending === 'busted' ? Math.min(1, (e - 21) / 9) : Math.max(0, Math.min(1, (e - 21) / 5) - Math.max(0, (e - 27) / 4))
      police.forEach((car, i) => {
        car.s = s0 + (i ? -50 + close * 46 : -70 + close * 72)
        car.x = course.laneX(i ? 0 : 2)
        car.threat = close
      })
      view.bust = close * (ending === 'busted' ? 1 : 0.7)
      if (view.bust > 0.45) once('boxed', 0, () => popup('warning', 'BOXED IN', '包囲されています'))
    }
    once('transport', 24, () => {
      special('armored', 'jackpot', 120, 3, 40).scan = 1
      popup('warning', '紅蓮の輸送車', '接近中')
    })
    const transport = view.cars.find((c) => c.role === 'jackpot')
    if (transport && transport.active) {
      transport.s = s0 + 120 - (e - 24) * 18
      if (transport.s < s0 - 25) transport.active = false
      transport.locked = e > 26 && e < 29.5
      if (e > 29 && transport.cash > 0) {
        const paid = take(transport, transport.cash, true)
        view.stats.jackpots++
        chain()
        popup('jackpot', 'JACKPOT', '+' + paid + ' C', transport.id)
      }
    }
    // SSS drone overhead from 27 to 31 (jamming offered).
    view.drone = e >= 27 && e < 31 ? { s: s0 + 60 - (e - 27) * 8, x: course.laneX(1), h: 7 } : null
    if (view.drone) view.action = 'jam'
    // Fortress zone from 30 to 36: the AR layer drops out.
    const inside = e >= 30 && e < 36
    view.midnightBeat = e >= 36 ? midnightBeat(e - 36) : undefined
    view.signal = inside ? Math.max(0, 1 - (e - 30) / 0.3) : Math.min(1, view.signal + dt * 3)
    arLayer.value = view.signal
    once('fortressIn', 30, () => say('ナビ', 'フォートレス帯。ここから先は圏外だ'))
    once('takedown', 38, () => {
      view.stats.takedowns++
      refillNitro(view, tuning.nitro.takedown, '追手撃破')
      chain()
      popup('takedown', 'TAKEDOWN', '追跡車を排除')
    })
    once('steal', 40, () => popup('steal', '-6 C', 'バイクにかすめ取られた'))
    once('miss', 41, () => popup('miss', 'MISS', '空振り'))

    let target: Car | undefined
    for (const car of view.cars) {
      if (!car.active || car.role !== 'traffic') continue
      const before = car.s - s0
      car.s += (car.speed - view.speed) * dt
      const ds = car.s - s0
      if (ds < -30) {
        spawn(car, between(170, 240))
        continue
      }
      if (ds > 0 && ds < 150) car.scan = Math.min(1, car.scan + dt * 0.9)
      car.blink = ds > 40 && ds < 90 && car.id % 3 === 0 ? (car.x < playerX ? 1 : -1) : 0
      const adjacent = Math.abs(car.x - playerX) < course.laneWidth * 1.2
      if (e > 12 && adjacent && ds > 1 && ds < 60 && car.scan >= 1 && car.cash > 0 && !car.skimmed && (!target || ds < target.s - s0)) target = car
      if (before > 1 && ds <= 1 && adjacent) {
        if (car.locked && car.cash > 0 && !car.skimmed) {
          const neuro = random() < 0.35
          const paid = take(car, Math.min(car.cash, Math.ceil(car.cash * 0.6)), neuro)
          car.skimmed = true
          view.stats.skims++
          if (neuro) view.stats.neuro++
          chain()
          popup(neuro ? 'perfect' : 'snatch', '+' + paid + ' C', neuro ? `NEURO ×${neuroScale}` : 'SKIM', car.id)
        } else if (random() < 0.5) {
          chain()
          view.stats.near++
          popup('near', 'NEAR MISS', 'COMBO +1')
        }
      }
    }
    const scripted = practice?.active && practice.locked ? practice : transport?.active && transport.locked ? transport : undefined
    view.target = scripted ? scripted.id : target ? target.id : -1
    for (const car of view.cars) if (car.role === 'traffic') car.locked = car.id === view.target
  }
  function advance(to: number) {
    if (to < t - 1e-3) reset()
    while (t < to - 1e-6) step(Math.min(1 / 30, to - t))
  }
  reset()
  return { view, advance, end }
}

function FakeTraffic({ view }: { view: RunView }) {
  const group = useRef<Group>(null)
  const parts = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1)
    const meshes = Array.from({ length: 14 }, () => {
      const body = new Mesh(box, new MeshBasicMaterial({ color: '#888888' }))
      const lamp = new Mesh(box, new MeshBasicMaterial({ color: '#ff2a3c' }))
      body.add(lamp)
      body.visible = false
      return { body, lamp }
    })
    return { box, meshes, frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame, point: { x: 0, y: 0, z: 0 } }
  }, [])
  useEffect(
    () => () => {
      parts.box.dispose()
      for (const m of parts.meshes) {
        ;(m.body.material as MeshBasicMaterial).dispose()
        ;(m.lamp.material as MeshBasicMaterial).dispose()
      }
    },
    [parts],
  )
  useFrame(({ clock }) => {
    parts.meshes.forEach(({ body, lamp }, i) => {
      const car = view.cars[i]
      body.visible = !!car && car.active && view.phase !== 'boarding'
      if (!car || !body.visible) return
      const { width, height, length } = carSize[car.kind]
      const p = roadPoint(course, car.s, car.x, height / 2, parts.frame, parts.point)
      body.position.set(p.x, p.y, p.z)
      body.rotation.y = parts.frame.yaw
      body.scale.set(width, height, length)
      ;(body.material as MeshBasicMaterial).color.set(paint[car.kind])
      // Tail lights at the back (+Z is behind the car), a light bar on police cars.
      const police = car.kind === 'police'
      lamp.position.set(0, police ? 0.55 : 0.1, police ? 0 : 0.51)
      lamp.scale.set(police ? 0.6 : 0.9, police ? 0.12 : 0.15, police ? 0.15 : 0.02)
      ;(lamp.material as MeshBasicMaterial).color.set(police ? (Math.floor(clock.elapsedTime * 6) % 2 ? '#ff2a3c' : '#2a6bff') : '#ff2a3c')
    })
  })
  return (
    <group ref={group}>
      {parts.meshes.map(({ body }, i) => (
        <primitive key={i} object={body} />
      ))}
    </group>
  )
}

const states: State[] = ['boarding', 'countdown', 'race', 'fortress', 'busted', 'result', 'cut']
const endings = Object.keys(keepRate)

export function HudPreview() {
  const query = new URLSearchParams(window.location.search)
  const asked = query.get('hud') as State | null
  const state: State = asked && states.includes(asked) ? asked : 'all'
  // ?hud=cut: which cut (1-5) and how far into it
  const cutIndex = state === 'cut' ? Math.min(course.cuts.length, Math.max(1, Number(query.get('cut')) || 1)) - 1 : -1
  const cut = cutIndex >= 0 ? course.cuts[cutIndex] : undefined
  const cutAge = query.has('a') ? Number(query.get('a')) : undefined
  const s0 = cut ? cut.s : Number(query.get('s')) || 1700
  const freeze = query.has('t') ? Number(query.get('t')) : undefined
  // &pause (added by pause-map): the run paused, to check the pause screen over any part
  const pause = query.has('pause')
  const askedEnd = query.get('end') as Ending | null
  const ending: Ending = state === 'busted' ? 'busted' : askedEnd && endings.includes(askedEnd) ? askedEnd : 'goal'
  // &mode=<id> (added by mode): the run's star mode, breakthrough | escape | judgment | oracle | invincible
  const askedMode = query.get('mode')
  const mode: StarMode = askedMode === 'invincible' || isCannonballMode(askedMode) ? askedMode : undefined
  const fixedNitro = query.has('nitro') ? Number(query.get('nitro')) : undefined
  const forcedBoost = query.has('boost')
  const run = useMemo(() => createRun(s0, ending, mode), [s0, ending, mode])
  const span = useMemo(() => windowOf(state, run.end), [state, run])
  const { teleport } = useTeleport()
  const scene = useThree((root) => root.scene)
  const stand = useMemo(() => {
    const f: RoadFrame = { x: 0, y: 0, z: 0, yaw: 0 }
    const p = roadPoint(course, s0, course.laneX(1), 0, f, { x: 0, y: 0, z: 0 })
    return { p, yaw: f.yaw }
  }, [s0])
  // The player may not exist yet on the first frames: repeat the teleport while the camera is off the road.
  const placed = useRef({ tries: 0, last: -9 })
  const look = useMemo(() => course.lookAt(s0, { background: '', fog: '', density: 0, accent: '' }), [s0])
  useEffect(() => {
    placed.current = { tries: 0, last: -9 }
  }, [stand])
  // Drive under the course atmosphere like the real game does, and give the street's back afterwards.
  useEffect(() => {
    const background = scene.background
    const fog = scene.fog
    scene.background = new Color(look.background)
    scene.fog = new FogExp2(look.fog, look.density)
    return () => {
      scene.background = background
      scene.fog = fog
      arLayer.value = 1
    }
  }, [scene, look])
  const eye = useMemo(() => new Vector3(), [])
  const spot = useMemo(() => new Vector3(), [])
  useFrame(({ clock, camera }) => {
    const [from, to] = span
    if (cut) {
      // A moment into the race, before the script's events; the run stands in the section before the cut
      run.advance(go + 1)
      const { view } = run
      const length = cutLength(cut)
      view.section = course.sectionAt(cut.s - 0.01)
      view.cut = { index: cutIndex, age: cutAge ?? clock.elapsedTime % (length + 0.8), length }
      arLayer.value = view.signal * (1 - cutVeil(view.cut))
    } else run.advance(from + (freeze ?? clock.elapsedTime % (to - from)))
    courseAtmosphere(scene, look, run.view.dawn)
    if (fixedNitro !== undefined && Number.isFinite(fixedNitro)) run.view.nitro = Math.min(1, Math.max(0, fixedNitro))
    if (forcedBoost) run.view.boosting = true
    run.view.paused = pause && (run.view.phase === 'countdown' || run.view.phase === 'race')
    const t = clock.elapsedTime
    const tries = placed.current
    if (t < 60 && t - tries.last > 1) {
      const { p, yaw } = stand
      camera.getWorldPosition(eye)
      // Also catches falling through the road before the slab's collider exists.
      if (eye.distanceTo(spot.set(courseOrigin[0] + p.x, courseOrigin[1] + p.y + 1.5, courseOrigin[2] + p.z)) > 4) {
        tries.tries++
        tries.last = t
        teleport({ position: [courseOrigin[0] + p.x, courseOrigin[1] + p.y + 0.3, courseOrigin[2] + p.z], yaw: (yaw * 180) / Math.PI })
      }
    }
  })
  return (
    <group>
      <ArHud view={run.view} course={course} />
      <group position={courseOrigin}>
        <CourseScene view={run.view} />
        <MidnightLights view={run.view} course={course} />
        <RigidBody type="fixed" colliders={false} position={[stand.p.x, stand.p.y - 0.5, stand.p.z]} rotation-y={stand.yaw}>
          <CuboidCollider args={[16, 0.5, 40]} />
        </RigidBody>
        <FakeTraffic view={run.view} />
        {/* Stands in for the player's car group, so the VR boards can be checked with the emulator. */}
        <group position={[stand.p.x, stand.p.y, stand.p.z]} rotation-y={stand.yaw}>
          <ArDash view={run.view} course={course} />
          <CutVeil view={run.view} />
        </group>
        <ArTags view={run.view} course={course} />
      </group>
    </group>
  )
}
