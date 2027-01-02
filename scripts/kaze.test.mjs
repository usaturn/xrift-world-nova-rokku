import assert from 'node:assert/strict'
import { globSync, statSync } from 'node:fs'
import test from 'node:test'
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { Color, FogExp2, Scene } from 'three'
import { createServer } from 'vite'
import { collection } from '../src/cannonball/collection.ts'
import { discoveries } from '../src/cannonball/discoveries.ts'
import { comboTarget, heatLimit, jobIds, jobs } from '../src/cannonball/jobs.ts'
import { openings } from '../src/cannonball/openings.ts'
import { waypoints, enter, leave, mergeS, turnS, cityFrame } from '../src/cannonball/fessler.ts'
import { forkS, rejoinS } from '../src/cannonball/fesslerLinks.ts'
import { baseSetup, freshProfile, leaders, settle, trial, readProfile, selectJob, stealthTitle, thresholds } from '../src/cannonball/records.ts'

const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } })
test.after(() => vite.close())
const { createRun, tuning } = await vite.ssrLoadModule('/src/cannonball/run.ts')
const { adviceLines } = await vite.ssrLoadModule('/src/cannonball/advice.ts')
const { chats } = await vite.ssrLoadModule('/src/cannonball/radio.ts')
const { radioVoice, jobVoice, trueEnding, escapeEnding, voiceFile } = await vite.ssrLoadModule('/src/cannonball/dialogue.ts')
const { createDriveKeys, watchDriveLock } = await vite.ssrLoadModule('/src/cannonball/secondaryInput.ts')
const { tumbler } = await vite.ssrLoadModule('/src/cannonball/tumbler.ts')
const { createMemo, encounterGaps, gapProgress, limitsTetherReady, paintHud, pursuitGap } = await vite.ssrLoadModule('/src/cannonball/hudArt.ts')
const { course, marks } = await vite.ssrLoadModule('/src/cannonball/course.ts')
const { carSize, cityCopperMultiplier } = await vite.ssrLoadModule('/src/cannonball/types.ts')
const input = { forward: 1, right: 0, look: null, nitro: false }
const tick = (run, n = 1, controls = input) => {
  for (let i = 0; i < n; i++) run.tick(0.05, controls)
}
function launch(options = {}, mode) {
  const run = createRun(course, 0, mode, () => {}, { random: () => 0.4, ...options })
  run.begin()
  while (run.view.phase === 'countdown') tick(run)
  return run
}
function watchIntros(run) {
  const shown = []
  for (let i = 0; run.intro && i < 300; i++) {
    const { kind, progress } = run.intro
    if (kind !== shown.at(-1)) shown.push(kind)
    tick(run)
    if (run.intro?.kind === kind) assert.ok(run.intro.progress > progress)
  }
  assert.equal(run.intro, null)
  return shown
}
function cross(run, at, x = -2) {
  for (const car of run.cars) car.active = false
  Object.assign(run.view, { x, s: at - 1, speed: 60 })
  for (let i = 0; i < 500 && run.view.phase === 'race'; i++) {
    tick(run)
    if (run.view.s >= at && !run.view.cut && !run.intro) break
  }
}

test('Ctrl burns nitro until the last boost key is released, even when Shift changes under Ctrl', () => {
  const run = launch()
  const keys = createDriveKeys(() => true)
  const controls = { ...input }
  const step = () => {
    keys.apply(controls, { forward: 0, right: 0, buttons: { secondary: false } })
    tick(run, 1, controls)
    return run.view.boosting
  }
  const fuel = run.view.nitro
  keys.down({ code: 'ControlLeft', ctrlKey: true })
  assert.ok(step())
  assert.ok(run.view.nitro < fuel)
  keys.down({ code: 'ShiftRight', ctrlKey: true })
  keys.up('ControlLeft')
  assert.ok(step())
  keys.down({ code: 'ControlRight', ctrlKey: true })
  keys.up('ShiftRight')
  assert.ok(step())
  keys.up('ControlRight')
  assert.ok(!step())
})

test('steering still works under Ctrl and clearing held keys hands control back to the seat', () => {
  const keys = createDriveKeys(() => true)
  const controls = { ...input }
  const press = (code, ctrlKey = false) => {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { code, ctrlKey })
    keys.down(event)
    return event
  }
  press('KeyW')
  press('ControlLeft', true)
  keys.apply(controls)
  assert.ok(controls.forward > 0 && controls.nitro)
  keys.up('KeyW')
  assert.ok(press('KeyA', true).defaultPrevented)
  keys.apply(controls)
  assert.ok(controls.right < 0 && controls.forward === 0 && controls.nitro)
  keys.clear()
  const seat = { forward: 0.5, right: 0, buttons: { secondary: false } }
  keys.apply(controls, seat)
  assert.ok(!controls.nitro && !controls.right && controls.forward === seat.forward)
})

test('a fullscreen keyboard lock reserves Ctrl+W for driving and releases it on exit or dismount', async () => {
  const doc = new EventTarget()
  const canvas = { ownerDocument: doc }
  const view = {}
  let captured = new Set()
  const keyboard = {
    async lock(codes) { captured = new Set(codes) },
    unlock() { captured.clear() },
  }
  doc.defaultView = { navigator: { keyboard } }
  const fullscreen = async active => {
    doc.fullscreenElement = active ? { contains: node => node === canvas } : null
    doc.dispatchEvent(new Event('fullscreenchange'))
    await Promise.resolve()
  }
  const stop = watchDriveLock(canvas, view)
  assert.ok(!captured.size)
  await fullscreen(true)
  assert.ok(captured.has('KeyW') && !captured.has('Escape'))
  assert.equal(view.keyLock, 'locked')

  const keys = createDriveKeys(() => true)
  const controls = { ...input, forward: 0 }
  keys.down({ code: 'ControlLeft', ctrlKey: true })
  const forward = Object.assign(new Event('keydown', { cancelable: true }), { code: 'KeyW', ctrlKey: true })
  keys.down(forward)
  keys.apply(controls)
  assert.ok(forward.defaultPrevented && controls.forward > 0 && controls.nitro)
  await fullscreen(false)
  assert.ok(!captured.size)
  stop()

  await fullscreen(true)
  assert.ok(!captured.size)
  const dismount = watchDriveLock(canvas, view)
  await Promise.resolve()
  assert.ok(captured.has('KeyW'))
  dismount()
  assert.ok(!captured.size)
})

test('a refused or obsolete lock never advertises Ctrl protection', async () => {
  const doc = new EventTarget()
  const canvas = { ownerDocument: doc }
  const view = {}
  const pending = Promise.withResolvers()
  const keyboard = { lock: () => pending.promise, unlock() {} }
  doc.defaultView = { navigator: { keyboard } }
  doc.fullscreenElement = { contains: node => node === canvas }
  const stop = watchDriveLock(canvas, view)
  stop()
  pending.resolve()
  await pending.promise
  assert.notEqual(view.keyLock, 'locked')
  keyboard.lock = async () => { throw new Error('Denied') }
  const leave = watchDriveLock(canvas, view)
  await Promise.resolve()
  assert.notEqual(view.keyLock, 'locked')
  leave()
})

test('the collection and the opening track follow airport finishes independently of rank', () => {
  const names = profile => collection(profile).slots.flatMap(({ reward }) => reward ? [reward.name] : [])
  const stale = { ...baseSetup, remix: true }
  const rankOnly = settle(freshProfile(), { earned: thresholds.B })
  assert.deepEqual(names(rankOnly), [])
  assert.ok(!launch({ profile: rankOnly, setup: stale }).view.setup.remix)
  const music = readProfile({ best: { 'ANY%': { total: 9000, gates: [4000], sectors: [4000, 5000] } } }, 1)
  assert.ok(launch({ profile: music, setup: baseSetup }).view.setup.remix)
  assert.deepEqual(names(music), [openings.ignition.shortTitle])

  const ranked = settle(music, { earned: thresholds.A })
  const duel = settle(ranked, { earned: 0, escapedTumbler: true })
  for (const profile of [ranked, duel]) {
    const available = jobIds.filter(id => selectJob(profile, baseSetup, id).job === id)
    assert.deepEqual(names(profile), [...names(music), ...available.map(id => jobs[id][0])])
  }
  const cleared = settle(duel, { earned: 0, completed: 'army' })
  assert.deepEqual(names(cleared), names(duel))
  const status = profile => collection(profile).slots.find(s => s.reward?.name === jobs.army[0]).reward.kind
  assert.notEqual(status(duel), status(cleared))
})

test('the stopwatch includes pauses and cuts but excludes countdown, deadline extensions and the result', () => {
  let time = 13200
  const run = launch({ now: () => time })
  const before = run.view.clock
  run.togglePause()
  time += 2300
  tick(run, 2)
  assert.equal(run.view.clock, before)
  run.action()
  for (const gate of course.checkpoints) {
    time += 18000
    cross(run, gate.s)
  }
  time += 7000
  cross(run, course.length)
  const race = run.view.result.race
  const elapsed = time - 13200
  time += 9000
  tick(run, 3)
  assert.equal(race.times.total, elapsed)
  assert.equal(race.times.sectors.reduce((a, b) => a + b), elapsed)
  assert.ok(race.times.sectors[0] > race.times.sectors[1])
  const saved = settle(freshProfile(), run.view.result)
  assert.deepEqual(readProfile(JSON.parse(JSON.stringify(saved)), course.checkpoints.length), saved)
})

test('a slower finish can improve a sector without replacing the fastest-run splits or restoring PERFECT after repairs', () => {
  function attempt(profile, first, second, damaged) {
    let clock = 0
    const timer = trial(profile, () => clock)
    timer.go()
    clock += first
    if (damaged) timer.hurt()
    timer.gate()
    clock += second
    const race = timer.finish({ damage: 0 }, { earned: 120, bonus: 21 })
    return settle(profile, { race, earned: 120 })
  }
  const first = attempt(freshProfile(), 8000, 9000, false)
  const next = attempt(first, 6000, 12000, true)
  assert.deepEqual(next.best['ANY%'].gates, first.best['ANY%'].gates)
  assert.ok(next.best['ANY%'].sectors[0] < first.best['ANY%'].sectors[0])
  assert.deepEqual(next.best.PERFECT, first.best.PERFECT)
  assert.equal(next.best['1P RTA'], undefined)
})

test('shared boards reject malformed results and rank the best run of each player in each category', () => {
  const entry = { id: 'me', name: 'A', category: 'test', ms: 1200 }
  const rival = { ...entry, id: 'rival', ms: 1000 }
  const faster = { ...entry, ms: 900 }
  assert.deepEqual(leaders([null, entry, rival, faster, { ...entry, ms: -1 }], ['test']), [faster, rival])
})

test('a gang and a patrol joining the chase on the same frame both get their intro before driving resumes', () => {
  for (const kind of ['shinsei', 'limits']) {
    const { start } = course.events.find(event => event.kind === kind)
    const run = launch({ from: start - 2 })
    const { view, cars } = run
    assert.equal(run.intro, null)
    const patrol = cars.find(c => c.active && c.role === 'traffic')
    Object.assign(patrol, { kind: 'police', role: 'patrol', s: view.s + 30 })
    Object.assign(view, { heat: 3, speed: 60 })
    tick(run)
    assert.equal(patrol.role, 'pursuit')
    assert.ok(view[kind] && cars.some(c => c.active && c.role === kind))
    const snapshot = () => [view.s, view.clock, patrol.s, view[kind].age]
    const before = snapshot()
    assert.deepEqual(watchIntros(run).sort(), ['hound', kind])
    assert.deepEqual(snapshot(), before)
    tick(run)
    assert.ok(view.s > before[0] && !run.intro)
    const packOffset = kind === 'limits' ? view.limits.frontOffset : view.shinsei.distance
    assert.deepEqual(encounterGaps(view).map(gap => gap.offset), [packOffset])
  }
})

function encounter(kind, options, mode) {
  const { start } = course.events.find(event => event.kind === kind)
  const run = launch({ ...options, from: start - 2 }, mode)
  run.view.speed = 60
  tick(run)
  watchIntros(run)
  return run
}

test('the LIMITS gap, target and hold time follow the front rider until the last rider drops out', () => {
  const run = encounter('limits')
  const pack = run.cars.filter(c => c.active && c.role === 'limits').sort((a, b) => b.s - a.s)
  const { view } = run
  assert.equal(view.limits.frontOffset, pack[0].s - view.s)
  const approachTarget = view.limits.frontTarget
  pack[0].s = view.s - 12
  tick(run)
  assert.ok(view.limits.frontTarget < approachTarget)
  pack[0].s = view.s - view.limits.frontTarget - 8
  tick(run, 2)
  const progress = () => gapProgress(encounterGaps(view)[0])
  assert.ok(progress().seconds > 0)
  pack[0].job = -1
  tick(run)
  assert.equal(view.limits.frontOffset, pack[1].s - view.s)
  assert.equal(view.limits.frontTarget, approachTarget)
  assert.ok(progress().metres > 0)
  for (const car of pack) car.job = -1
  tick(run)
  assert.equal(view.limits.frontOffset, null)
  assert.deepEqual(encounterGaps(view), [])
})

test('the LIMITS job gives stragglers time to return and never credits a lost rider as defeated', () => {
  const run = encounter('limits', order('limits'))
  const { view } = run
  const rider = run.cars.find(c => c.active && c.gang === 'member')
  const count = view.limits.count
  rider.s = view.s - 12
  tick(run)
  assert.ok(rider.met)
  const hold = Math.ceil(tuning.limits.lose / 0.05) + 1
  rider.s = view.s - (tuning.limits.shake + tuning.limits.far) / 2
  tick(run, hold)
  assert.equal(view.limits.left, count)
  rider.s = view.s - tuning.limits.far - 30
  tick(run, hold)
  assert.equal(view.limits.left, count - 1)
  assert.equal(gapProgress(encounterGaps(view)[0]).fill, 0)
})

test('only the LIMITS job lets a single side shove defeat each rider and settle the run', () => {
  for (const job of ['crew', 'limits']) {
    const run = encounter('limits', order(job))
    const { view } = run
    const pack = run.cars.filter(car => car.active && car.role === 'limits')
    for (const [i, car] of pack.entries()) {
      if (job === 'limits') {
        assert.equal(view.phase, 'race')
        assert.equal(gapProgress(encounterGaps(view)[0]).fill, i / pack.length)
      }
      // Let the last bounce wear off, then steer into the next rider away from the wall.
      tick(run, 10)
      const beside = (car.width + carSize.player.width) / 2
      Object.assign(car, { s: view.s, x: view.x + beside + 0.2, speed: view.speed })
      tick(run)
      tick(run, 3, { ...input, right: 1 })
      assert.equal(car.role === 'down', job === 'limits')
    }
    if (job === 'limits') assertJobClear(run, job)
    else assert.equal(view.phase, 'race')
  }
})

test('the job tether empties a LIMITS wallet with less pressure than the same pass in free play', () => {
  function rob(options) {
    const run = encounter('limits', options)
    const { view } = run
    const car = run.cars.find(c => c.active && c.gang === 'member')
    function alongside() {
      Object.assign(car, { s: view.s + 1, x: view.x + 2.5, speed: view.speed })
      tick(run)
    }
    alongside()
    const pressure = view.limits.pressure
    run.action()
    assert.equal(view.tether?.car, car.id)
    // Stay alongside for half a second, before the first counterattack.
    for (let i = 0; i < 10; i++) alongside()
    return { car, pressure }
  }
  const normal = rob()
  const accepted = rob(order('limits'))
  assert.ok(normal.car.cash > 0 && normal.car.cash < normal.car.full)
  assert.equal(accepted.car.cash, 0)
  assert.ok(accepted.pressure > 0 && accepted.pressure < normal.pressure)
})

test('cruising and reacting to the LIMITS tether prompt clears at least 90% of traffic patterns', async () => {
  const { random } = await vite.ssrLoadModule('/src/build.ts')
  const { start } = course.events.find(e => e.kind === 'limits')
  const cruise = { ...input, forward: 0 }
  const trials = 100
  let cleared = 0
  for (let seed = 1; seed <= trials; seed++) {
    const run = launch({ ...order('limits'), from: start - 220, random: random(seed) })
    const { view } = run
    let promptAt
    for (let i = 0; i < 1000 && view.phase === 'race'; i++) {
      tick(run, 1, cruise)
      if (view.limits && view.limits.phase !== 'approach' && view.limits.phase !== 'harass') break
      // React after the prompt has been visible for half a second. Leave traffic and opponents untouched.
      if (run.intro || !limitsTetherReady(view)) promptAt = undefined
      else if (promptAt == null) promptAt = i
      else if ((i - promptAt) * 0.05 >= 0.5) {
        run.action()
        promptAt = undefined
      }
    }
    if (view.result?.completed === 'limits') cleared++
  }
  assert.ok(cleared / trials >= 0.9, `${cleared}/${trials} jobs cleared`)
})

test('a LIMITS member announces the nitro toll if the head has dropped out', () => {
  for (const dropped of [false, true]) {
    const run = encounter('limits')
    const { view, cars } = run
    if (dropped) cars.find(c => c.active && c.gang === 'head').job = -1
    const nitro = view.nitro
    for (let i = 0; i < 400 && view.limits?.phase !== 'toll'; i++) {
      // Keep the wallet empty by clearing traffic before it can be skimmed.
      for (const car of cars) if (car.role !== 'limits') car.active = false
      view.feed.length = 0
      tick(run)
    }
    assert.equal(view.limits?.phase, 'toll')
    assert.ok(view.limits.amount === 0 && view.nitro < nitro)
    tick(run, Math.ceil(tuning.feed.gap / 0.05) + 1)
    const speaker = dropped ? chats.limitsCrew.who : chats.limitsHead.who
    assert.equal(view.feed.findLast(line => line.side === speaker.side)?.who, speaker.name)
  }
})

test('the wall gap stops tracking Hans when he leaves the formation to attack', () => {
  const run = encounter('shinsei')
  const { view, cars } = run
  const hans = cars.find(c => c.active && c.crew === 'hans')
  const wall = cars.filter(c => c.active && c.crew === 'wall')
  assert.equal(view.shinsei.distance, hans.s - view.s)
  hans.s = view.s + 11
  wall.forEach((car, i) => { car.s = view.s - 7 - i })
  tick(run)
  assert.ok(hans.s > view.s)
  assert.equal(view.shinsei.distance, wall[0].s - view.s)
  tick(run, 10)
  assert.equal(view.shinsei.phase, 'breach')
  assert.deepEqual(encounterGaps(view), [])
})

test('a full-speed lane change settles in the next lane before the next steering input', () => {
  const run = launch({ from: 1800 })
  run.view.speed = 70
  tick(run, 8, { ...input, right: 1 })
  tick(run, 4)
  assert.ok(Math.abs(run.view.x - course.laneX(2)) < 0.01)
  assert.equal(run.car.lat, 0)
})

// Isolate police from unrelated traffic collisions on the straight after the base.
function highway(heat, { mode, ...options } = {}) {
  const run = launch({ from: marks.base[1] + 250, ...options }, mode)
  const { view, cars } = run
  Object.assign(view, { heat, speed: 70, x: course.laneX(2) })
  const pursuing = () => cars.filter(c => c.active && c.kind === 'police' && c.role === 'pursuit')
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds / 0.05); i++) {
      for (const c of cars) if (c.role === 'traffic') c.active = false
      tick(run)
      if (run.intro) watchIntros(run)
    }
    assert.equal(view.phase, 'race')
  }
  function patrol(distance) {
    const car = cars.find(c => !c.active && !c.withdrawing)
    Object.assign(car, carSize.police, {
      active: true, kind: 'police', role: 'patrol', tier: 0, speed: 30,
      desired: 30, x: course.laneX(3), goal: 3, s: view.s + distance, cash: 0,
    })
    return car
  }
  return { run, view, pursuing, advance, patrol }
}

test('patrols and dispatched cars share the same opening, interval and HEAT limit', () => {
  const { view, pursuing, advance, patrol } = highway(3.8)
  advance(3.95)
  const car = patrol(45)
  assert.equal(pursuitGap(view), null)
  advance(0.2)
  assert.equal(car.role, 'pursuit')
  assert.equal(pursuing().length, 1)
  car.s = view.s + 120
  advance(2.3)
  assert.equal(pursuing().length, 2)
  view.heat = 2.8
  advance(0.1)
  assert.equal(pursuing().length, 1)
  assert.ok(!view.drone)
})

test('at the HEAT limit a base patrol lets the player pass and is not replenished', () => {
  // Every eligible patrol spawn succeeds, so a second one would join on the next free stretch.
  const { run, view, pursuing, advance } = highway(2.95, { random: () => 0.001 })
  const patrols = () => run.cars.filter(c => c.active && c.role === 'patrol')
  advance(3)
  assert.equal(patrols().length, 1)
  advance(6)
  assert.ok(view.heat >= 2.5 && patrols().some(c => Math.abs(c.s - view.s) < 60))
  assert.equal(pursuing().length, 1)
  advance(4)
  assert.equal(patrols().length, 0)
  assert.equal(pursuing().length, 1)
})

test('losing one pursuer delays its replacement and leaves only one armored interceptor', () => {
  const { view, pursuing, advance } = highway(5)
  for (let i = 0; i < 120 && pursuing().length < 3; i++) advance(0.1)
  const unit = pursuing().find(c => c.tier === 1)
  assert.ok(unit)
  assert.deepEqual(encounterGaps(view), [])
  pursuing().find(c => c !== unit).s = view.s - 210
  advance(3.9)
  assert.equal(pursuing().length, 2)
  advance(0.3)
  assert.equal(pursuing().length, 3)
  assert.ok(unit.active && unit.tier === 1)
  assert.ok(pursuing().filter(c => c !== unit).every(c => c.s < view.s))
})

function takedownCalls(view) {
  return view.feed.filter(line => /^(reiTakedown|houndDown)\./.test(line.voice))
}

function crashHound({ run, view, pursuing }, distance) {
  const [cop] = pursuing()
  const slot = run.cars.findIndex(c => !c.active && !c.withdrawing)
  const sedan = aheadOf(run, slot, distance + 5, 'sedan')
  Object.assign(cop, { s: view.s + distance, x: sedan.x, speed: 65 })
  tick(run)
  assert.equal(cop.role, 'down')
}

test('Hound crashes behind the player, too far ahead or outside the camera still pay without a takedown call', () => {
  for (const [distance, visible] of [[-45, true], [100, true], [20, false]]) {
    const road = highway(2.6, { inView: () => visible })
    road.advance(8)
    const before = road.view.cash
    crashHound(road, distance)
    assert.ok(road.view.cash > before)
    road.advance(3)
    assert.equal(takedownCalls(road.view).length, 0)
  }
})

test('a takedown call expires if the first pursuit announcement still occupies the radio', () => {
  const road = highway(2.6)
  road.advance(4.05)
  assert.equal(road.view.radio.side, 'hound')
  assert.ok(road.view.radio.age < 0.1)
  crashHound(road, 20)
  road.advance(3)
  assert.equal(takedownCalls(road.view).length, 0)
})

test('a queued takedown subtitle leaves only the rest of the original second for audio', () => {
  const road = highway(2.6)
  road.advance(4.6)
  crashHound(road, 20)
  const crashTime = road.run.t
  assert.equal(takedownCalls(road.view).length, 0)
  road.advance(1)
  const [call] = takedownCalls(road.view)
  const wait = road.run.t - crashTime - call.age
  assert.ok(wait > 0 && call.voiceWindow > 0)
  assert.ok(Math.abs(wait + call.voiceWindow - tuning.houndCall.window) < 1e-6)
})

test('a course cut cancels a pending takedown voice while leaving the subtitle in the log', () => {
  const road = highway(2.6)
  road.advance(8)
  crashHound(road, 20)
  const [report] = takedownCalls(road.view)
  assert.ok(report.voice)
  road.view.s = course.cuts.find(c => c.s > road.view.s).s - 1
  tick(road.run)
  assert.ok(road.view.cut)
  assert.ok(road.view.feed.includes(report))
  assert.ok(!report.voice)
})

test('visible Hound crashes get one takedown call each, alternating speakers', () => {
  const road = highway(2.6)
  function report() {
    road.advance(8)
    road.view.feed.length = 0
    crashHound(road, 20)
    road.advance(2)
    const calls = takedownCalls(road.view)
    assert.equal(calls.length, 1)
    return calls[0].who
  }
  assert.notEqual(report(), report())
})

test('a breakthrough behind the player gets a takedown call only for a pursuing Hound', () => {
  for (const chasing of [false, true]) {
    const { run, view, pursuing, advance, patrol } = highway(chasing ? 2.6 : 0, { mode: 'breakthrough' })
    advance(8)
    const cop = chasing ? pursuing()[0] : patrol(-8)
    Object.assign(cop, { x: view.x, s: view.s - 8 })
    run.action()
    assert.equal(cop.role, 'down')
    advance(2)
    assert.equal(takedownCalls(view).length, chasing ? 1 : 0)
  }
})

test('taking down the last Hound holds off patrol conversions and reinforcements for six driving seconds', () => {
  const { run, view, pursuing, advance, patrol } = highway(5, { mode: 'breakthrough' })
  advance(4.1)
  const [cop] = pursuing()
  cop.s = view.s - 8
  run.action()
  assert.equal(cop.role, 'down')
  const car = patrol(40)
  advance(0.2)
  assert.equal(car.role, 'patrol')
  run.togglePause()
  tick(run, 140)
  run.togglePause()
  advance(5.7)
  assert.equal(pursuing().length, 0)
  assert.ok(view.drone)
  advance(0.3)
  assert.equal(pursuing().length, 1)
})

function order(job) {
  const profile = settle(freshProfile(), { earned: thresholds.A, escapedTumbler: true })
  return { profile, setup: selectJob(profile, baseSetup, job) }
}

test('the driving HUD shows only the accepted job after the opening popup fades, even without AR', () => {
  const pen = createCanvas(1600, 900).getContext('2d')
  for (const job of ['crew', 'eco', undefined]) {
    const run = launch(order(job))
    run.view.signal = 0
    const drawn = []
    pen.fillText = text => drawn.push(text)
    paintHud(pen, run.view, course, 'pc', run.t, createMemo())
    const shown = jobIds.filter(id => drawn.some(text => text.includes(jobs[id][0])))
    assert.deepEqual(shown, job ? [job] : [])
  }
})

function assertJobClear(run, job) {
  const { view } = run
  const { result } = view
  assert.equal(view.phase, 'job')
  assert.equal(result.reason, view.phase)
  assert.equal(result.completed, job)
  assert.equal(result.failedJob, undefined)
  assert.equal(result.earned, view.cash)
  assert.equal(result.held, view.cash - view.sent)
  assert.equal(result.bonus, 0)
  assert.equal(result.race, undefined)
  assert.deepEqual(settle(freshProfile(), result).jobs, [job])
  assert.ok(!run.done())
}

function hookConvoy() {
  const start = course.events.find(e => e.kind === 'convoy').start
  const run = launch({ ...order('convoy'), from: start - 1 })
  const { view, cars } = run
  view.speed = 26
  tick(run)
  const truck = cars.find(c => c.active && c.role === 'jackpot')
  const guards = cars.filter(c => c.active && c.role === 'escort' && c.ward === truck.id)
  assert.equal(guards.length, 2)
  Object.assign(view, { target: truck.id, heat: 5, combo: 10, comboTime: 4, x: truck.x + 2.55 })
  truck.s = view.s + 1
  run.action()
  assert.ok(guards.every(c => c.role === 'pursuit'))
  return { run, truck, guards }
}

// Use real lock, action, movement and collision ticks on a straight stretch.
function snatchRun(options = {}, mode) {
  const run = launch({ from: 8400, ...options }, mode)
  for (const car of run.cars) car.active = false
  Object.assign(run.view, { speed: 86, heat: 5, combo: 10, comboTime: 4 })
  return run
}

function aheadOf(run, slot, distance, kind = 'armored', gap = 1.2) {
  const car = run.cars[slot]
  const lane = 2
  const x = course.laneX(lane)
  Object.assign(car, carSize[kind], {
    active: true, role: 'traffic', kind, s: run.view.s + distance, dx: distance,
    x, lane, goal: lane, speed: 24, desired: 24, cash: 40, full: 40, scan: 1, restless: 10,
  })
  run.view.x = x - (car.width + carSize.player.width) / 2 - gap
  return car
}

function passHooked(run, car, controls = input) {
  assert.equal(run.view.action, 'tether')
  run.action()
  assert.equal(run.view.tether?.car, car.id)
  for (let i = 0; car.s > run.view.s && i < 40; i++) tick(run, 1, controls)
  assert.ok(car.s <= run.view.s)
}

test('a solo 300 pass starts RUSH, the next 300 pass empties both transports and settles the job once', () => {
  const run = snatchRun(order('convoy'))
  const { view } = run
  const first = aheadOf(run, 0, 49)
  tick(run)
  run.action()
  tick(run, 4)
  assert.ok(view.tether && first.s - view.s > 30)
  assert.equal(first.cash, first.full)
  for (let i = 0; i < 30 && first.s > view.s; i++) tick(run)
  assert.ok(first.cash > 0 && first.cash < first.full / 2)
  assert.equal(view.snatch.counts.overdrive, 1)
  const atPass = first.cash
  // Continue draining and then let it leave the traffic pool before the second pass.
  tick(run, 32)
  assert.ok(!first.active && first.cash < atPass && first.cash > 0)
  const second = aheadOf(run, 1, 10)
  view.speed = 86
  tick(run)
  passHooked(run, second)
  assert.equal(first.cash + second.cash, 0)
  assert.equal(view.snatch.counts.kaze, 1)
  assert.equal(view.stats.jackpots, 2)
  const haul = (first.full + second.full + 2 * tuning.jackpot) * view.multiplier
  assert.equal(view.cash, haul + 2)
  assertJobClear(run, 'convoy')
})

test('a quick handoff keeps only the last pair, side impact preserves the speed reached on this hook', () => {
  const run = snatchRun()
  const { view } = run
  view.speed = 70
  const first = aheadOf(run, 0, 5)
  tick(run)
  passHooked(run, first)
  const second = aheadOf(run, 1, 12, 'armored', 0.9)
  tick(run)
  assert.notEqual(view.action, 'tether')
  tick(run)
  passHooked(run, second)
  assert.ok(first.cash > second.cash && second.cash > 0)
  const remaining = first.cash
  tick(run, 2) // Clear the second bumper before moving inward.
  const third = aheadOf(run, 2, 15, 'armored', -0.1)
  view.speed = 86
  tick(run, 2)
  passHooked(run, third)
  assert.ok(view.damage > 0 && view.speed * 3.6 < 300)
  assert.equal(first.cash, remaining)
  assert.equal(second.cash + third.cash, 0)
  assert.equal(view.snatch.best, 3)
  assert.equal(view.snatch.counts.kaze, 1)
  assert.ok(view.snatch.total > view.snatch.largest)
})

test('expiry or rear-ending a car prevents a later 300 pass from claiming the previous balance', () => {
  for (const crash of [false, true]) {
    const run = snatchRun()
    run.view.heat = 0
    const first = aheadOf(run, 0, 5)
    tick(run)
    passHooked(run, first)
    if (crash) {
      const obstacle = aheadOf(run, 1, 7)
      obstacle.x = run.view.x
      tick(run)
      obstacle.active = false
      assert.ok(run.view.damage > 0)
    }
    tick(run, crash ? 12 : 101)
    const next = aheadOf(run, 2, 7)
    run.view.speed = 86
    tick(run)
    passHooked(run, next)
    assert.ok(next.cash > 0)
    assert.equal(run.view.snatch.best, 1)
  }
})

test('every star can hook at long range and empty the previous and current car at 300 even after damage', () => {
  for (const mode of [undefined, 'judgment', 'oracle', 'escape', 'breakthrough', 'invincible']) {
    const run = snatchRun({}, mode)
    Object.assign(run.view, { damage: 0.5, speed: 70 })
    const first = aheadOf(run, 0, 46)
    tick(run)
    passHooked(run, first)
    assert.ok(first.cash > 0 && first.cash < first.full, mode)
    tick(run, 8) // Leave the first car outside the breakthrough blast.
    const boost = { ...input, nitro: true }
    tick(run, 20, boost)
    assert.ok(run.view.speed * 3.6 >= 300, mode)
    const second = aheadOf(run, 1, 46)
    tick(run, 1, boost)
    passHooked(run, second, boost)
    assert.equal(first.cash + second.cash, 0, mode)
    assert.equal(run.view.snatch.best, 2, mode)
    assert.equal(run.view.stats.jackpots, 2, mode)
  }
})

test('judgment keeps the previous balance through a long gap, then expires and frees it', () => {
  for (const delay of [6, 13]) {
    const run = snatchRun({}, 'judgment')
    Object.assign(run.view, { speed: 70, heat: 0 })
    const first = aheadOf(run, 0, 6)
    tick(run)
    passHooked(run, first)
    tick(run, delay * 20, { ...input, forward: -1 }) // Stay before the cut that pauses the RUSH clock.
    assert.ok(first.cash > 0)
    const second = aheadOf(run, 1, 10)
    run.view.speed = 86
    tick(run)
    passHooked(run, second)
    if (delay === 6) assert.equal(first.cash + second.cash, 0)
    else assert.ok(first.cash > 0 && second.cash > 0)
  }
})

test('judgment can snatch before scanning only under nitro and pays more on a handoff', () => {
  function pair(mode, nitro, scan) {
    const run = snatchRun({}, mode)
    for (let i = 0; i < 2; i++) {
      const car = aheadOf(run, i, 11)
      car.scan = scan
      tick(run, 2, { ...input, nitro })
      assert.equal(run.view.action, 'tether')
      run.action()
      tick(run, 2, { ...input, nitro })
      assert.ok(car.s <= run.view.s)
      if (!run.view.snatch.best) break
    }
    return run.view
  }
  assert.equal(pair('judgment', false, 0).snatch.best, 0)
  assert.equal(pair(undefined, true, 0).snatch.best, 0)
  const chain = pair('judgment', true, 0)
  assert.equal(chain.snatch.best, 2)
  assert.ok(chain.cash > pair(undefined, true, 1).cash)
})

test('lightning empties the first car and adds a bonus to the next pair without paying twice', () => {
  function haul(secondSpeed) {
    const run = snatchRun({}, 'escape')
    const { view } = run
    view.speed = 102
    const first = aheadOf(run, 0, 12)
    tick(run)
    passHooked(run, first)
    assert.equal(first.cash, 0)
    assert.equal(view.snatch.counts.lightning, 1)
    view.speed = secondSpeed
    const second = aheadOf(run, 1, 12)
    tick(run, 2)
    passHooked(run, second)
    assert.equal(second.cash, 0)
    assert.equal(view.stats.jackpots, 2)
    return view.cash
  }
  assert.ok(haul(102) > haul(86))
})

test('oracle takes a larger NEURO share and pays extra for precise high-speed passes', () => {
  function steal(mode, gap, speed) {
    const run = snatchRun({}, mode)
    run.view.speed = speed
    const car = aheadOf(run, 0, 6, 'armored', gap)
    tick(run)
    passHooked(run, car)
    return { left: car.cash, paid: run.view.snatch.last.paid }
  }
  assert.ok(steal('oracle', 0.9, 70).left < steal(undefined, 0.9, 70).left)
  const close = steal('oracle', 0.4, 86)
  const far = steal('oracle', 1.2, 86)
  assert.equal(close.left, far.left)
  assert.ok(close.paid > far.paid)
})

test('the duel and Fessler route keep their original tether range even with stars', () => {
  const profile = jobIds.reduce((p, completed) => settle(p, { completed, earned: 500, escapedTumbler: true }), freshProfile())
  for (const style of ['duel', 'fessler']) {
    const run = snatchRun({ from: 1800, profile, setup: { ...baseSetup, style } }, 'judgment')
    const car = aheadOf(run, 0, 46)
    tick(run)
    assert.notEqual(run.view.action, 'tether')
    tick(run, 6)
    passHooked(run, car)
    assert.ok(car.cash > car.full / 2)
  }
})

test('practice advice is voiced until the first finish and stays cautious on the quiet job', () => {
  function practice(profile, job) {
    const run = launch({ profile, setup: { ...baseSetup, remix: false, job } })
    const { view, cars } = run
    const first = cars.find(car => car.active && car.role === 'tutorial').rank
    for (let i = 0; i < 500; i++) {
      const target = cars[view.target]
      if (target?.role === 'tutorial' && target.rank !== first && view.action === 'tether') {
        assert.ok(view.hint)
        return run
      }
      tick(run)
    }
    assert.fail('the next practice car never came into tether range')
  }

  const profile = freshProfile()
  const first = practice(profile)
  const cautious = first.view.hint
  const voice = first.view.adviceVoice
  assert.ok(voice && adviceLines.some(line => line.id === voice))
  Object.assign(first.view, { cash: thresholds.A, clock: 0 })
  tick(first)
  const failed = settle(profile, first.view.result)
  const retry = practice(failed)
  assert.equal(retry.view.hint, cautious)
  assert.equal(retry.view.adviceVoice, voice)
  cross(retry, course.length)
  const cleared = settle(failed, retry.view.result)
  const normal = practice(cleared).view
  const quiet = practice(cleared, 'quiet').view
  assert.notEqual(normal.hint, cautious)
  assert.equal(quiet.hint, cautious)
  const tutorial = radioVoice('tutorial', 0, false)
  for (const view of [normal, quiet]) {
    assert.equal(view.adviceVoice, undefined)
    assert.ok(tutorial && view.feed.some(line => line.voice === tutorial))
  }
})

test('gate advice needs a usable choice and ends on crossing even when the player defers', () => {
  const gate = course.checkpoints[0]
  function approachGate(profile, damage = 0) {
    const run = launch({ profile, from: gate.s - 300 })
    Object.assign(run.view, { speed: 60, damage })
    tick(run)
    return run
  }
  const first = approachGate(freshProfile())
  assert.equal(first.view.hint, null)
  first.view.cash++
  tick(first)
  const transfer = first.view.hint
  assert.ok(transfer)
  assert.ok(first.view.adviceVoice)
  const timeLeft = first.view.adviceRemaining
  tick(first)
  assert.ok(first.view.adviceRemaining > 0 && first.view.adviceRemaining < timeLeft)
  cross(first, gate.s, 2)
  assert.equal(first.view.hint, null)
  assert.equal(first.view.adviceVoice, undefined)

  const cleared = settle(freshProfile(), { earned: 0, titles: [stealthTitle] })
  const defer = approachGate(cleared).view.hint
  assert.ok(defer && defer !== transfer)
  const damaged = approachGate(cleared, 0.7)
  assert.equal(damaged.view.hint, null)
  damaged.view.cash++
  tick(damaged)
  assert.ok(damaged.view.hint && damaged.view.hint !== defer)
  assert.equal(damaged.view.adviceVoice, undefined)
})

test('the convoy warning and the order to rob it never play on the same approach', () => {
  const from = course.events.find(event => event.kind === 'convoy').start - 1
  const attack = radioVoice('convoy', 0, false)
  function approach(options) {
    const run = launch({ from, ...options })
    run.view.speed = 26
    tick(run, Math.ceil(2 * tuning.feed.gap / 0.05))
    assert.ok(run.cars.some(car => car.active && car.role === 'jackpot'))
    return {
      warning: run.view.adviceVoice,
      escort: run.view.feed.some(line => line.who === chats.convoyEscort.who.name),
      attack: run.view.feed.some(line => line.voice === attack),
    }
  }
  const first = approach({ profile: freshProfile() })
  assert.ok(first.warning && first.escort && !first.attack)
  const mission = approach(order('convoy'))
  assert.ok(!mission.warning && !mission.escort && mission.attack)
})

test('the practice pair can be cleared with full throttle and one nitro tap before the last hook', () => {
  const run = launch()
  const { view } = run
  const first = run.cars.find(car => car.active && car.role === 'tutorial').rank
  let boosted = false
  for (let i = 0; i < 500 && view.snatch.best < 2; i++) {
    if (view.snatch.last?.age >= 0.35 && !boosted) {
      run.action()
      boosted = view.boosting
      assert.ok(boosted)
    }
    const target = run.cars[view.target]
    if (target?.role === 'tutorial' && target.s - view.s < 35 && view.action === 'tether' && target.rank !== first) run.action()
    tick(run)
  }
  assert.equal(view.snatch.counts.kaze, 1)
})

test('repassing a vehicle after RUSH expires cannot trigger another high-speed payout', () => {
  const run = snatchRun()
  const { view } = run
  view.speed = 70
  view.heat = 0
  const truck = aheadOf(run, 0, 6)
  tick(run)
  passHooked(run, truck)
  for (let i = 0; i < 104; i++) {
    truck.s = view.s + 60
    tick(run)
  }
  const cash = truck.cash
  truck.s = view.s + 6
  tick(run)
  passHooked(run, truck)
  assert.equal(truck.cash, cash)
  assert.equal(view.snatch.rush, 0)
})

test('the gap follows the leading escort even with a Hound farther ahead', () => {
  const { run: { view }, guards } = hookConvoy()
  const [rear, front] = guards.sort((a, b) => a.s - b.s)
  const hound = { active: true, kind: 'police', role: 'pursuit', tier: 0, s: front.s + 10 }
  const mixed = { ...view, cars: [hound, ...guards] }
  assert.equal(pursuitGap(mixed).offset, front.s - view.s)
  rear.s = front.s + 5
  assert.equal(pursuitGap(mixed).offset, rear.s - view.s)
})

test('only a Hound reports a capture on police radio', () => {
  const { run: convoy, guards } = hookConvoy()
  convoy.view.heat = 0
  const police = highway(1.5)
  police.advance(4.1)
  for (const [run, captor, side] of [[police.run, police.pursuing()[0], 'hound'], [convoy, guards[0], 'escort']]) {
    const { view } = run
    for (const car of run.cars) if (car !== captor) car.active = false
    Object.assign(captor, { s: view.s - 6, x: view.x, speed: view.speed + 1, threat: 0.99 })
    view.feed.length = 0
    tick(run)
    assert.equal(view.phase, 'busted')
    assert.equal(view.result.capturedBy, side)
    assert.equal(view.feed.some(line => line.side === 'hound'), side === 'hound')
  }
})

test('hooking the convoy provokes both escorts and the final payout is included in the immediate settlement', () => {
  const { run, truck, guards } = hookConvoy()
  const { view, cars } = run
  for (let i = 0; i < 100 && view.tether; i++) {
    // Hold NEURO through the ram, without extra rewards from unrelated crashes.
    for (const car of cars) if (car !== truck && !guards.includes(car)) car.active = false
    truck.x = course.laneX(truck.lane)
    truck.s = view.s + 1
    view.x = truck.x + 2.55
    run.car.lat = 0
    view.speed = truck.speed
    tick(run)
    if (truck.cash > 0) assert.equal(view.cash, Math.floor((truck.full - truck.cash) * view.multiplier))
  }
  assert.equal(truck.cash, 0)
  assert.equal(view.stats.jackpots, 1)
  assert.equal(view.cash, 2 * truck.full * view.multiplier)
  assertJobClear(run, 'convoy')
})

test('only the accepted job stops the run when hooking a car reaches the combo target', () => {
  for (const job of ['gold', 'chain']) {
    const run = launch(order(job))
    const { view } = run
    const target = run.cars.find(c => c.active && c.role === 'traffic')
    Object.assign(target, { s: view.s + 1, x: view.x + 3 })
    Object.assign(view, { target: target.id, combo: comboTarget - 1, comboTime: 2, cash: 83, sent: 30 })
    run.action()
    assert.equal(view.combo, comboTarget)
    if (job === 'chain') assertJobClear(run, job)
    else assert.equal(view.phase, 'race')
  }
})

test('a last-second gate bonus can pass the combo target and settle on that tick', () => {
  const run = launch(order('chain'))
  Object.assign(run.view, { clock: 1, combo: comboTarget - 1, comboTime: 2 })
  cross(run, course.checkpoints[0].s)
  assert.ok(run.view.combo > comboTarget && run.view.sent > 0)
  assertJobClear(run, 'chain')
})

test('skimming the last copper from the gold truck settles the take on that frame', () => {
  const { start } = course.events.find(e => e.kind === 'goldTruck')
  const run = launch({ ...order('gold'), from: start - 1 })
  tick(run)
  const { view } = run
  const truck = run.cars.find(c => c.active && c.role === 'gold')
  Object.assign(truck, { cash: 1, scan: 1, touched: 2, dx: 1, s: view.s + 1, x: view.x + 3 })
  Object.assign(view, { speed: 70, clock: 0.01 })
  tick(run)
  assert.ok(truck.cash === 0 && view.cash > 0)
  assertJobClear(run, 'gold')
})

test('a nitro tap or held boost that wipes out a gang settles its job immediately', () => {
  const tap = run => run.action()
  // The group falls before the player's next scrape against the wall would total the car.
  const hold = run => tick(run, 1, { ...input, nitro: true, right: 1 })
  for (const [kind, job, boost] of [['limits', 'limits', tap], ['shinsei', 'crew', hold]]) {
    const run = encounter(kind, order(job), 'breakthrough')
    const { view } = run
    Object.assign(view, { target: -1, x: course.edge, damage: 0.999 })
    for (const car of run.cars) if (car.active && car.role === kind) Object.assign(car, { s: view.s, x: course.edge - 2 })
    boost(run)
    assert.ok(view.cash > 0)
    assertJobClear(run, job)
  }
})

function pursuit(random = () => 0.4) {
  const drive = launch({ from: marks.base[1] + 5, previewTumbler: true, random })
  for (let i = 0; i < 300 && !drive.cars.some(c => c.active && c.jet); i++) tick(drive)
  const unit = drive.cars.find(c => c.active && c.jet)
  assert.ok(unit && !unit.jet.narukami)
  watchIntros(drive)
  return { run: drive, unit }
}

test('escaping the Dark Tumbler unlocks the duel even when leaving before the airport', () => {
  const setup = { style: 'duel' }
  const locked = launch({ from: marks.base[0], profile: settle(freshProfile(), { earned: 500 }), setup })
  assert.equal(locked.view.setup.style, 'normal')

  const { run: drive, unit } = pursuit()
  const { target } = pursuitGap(drive.view)
  const progress = () => gapProgress(pursuitGap(drive.view))
  unit.s = drive.view.s + 12
  assert.equal(progress().metres, target + 12)
  unit.s = drive.view.s - target / 2
  assert.equal(progress().fill, 0.5)
  assert.equal(progress().metres, target / 2)
  unit.s = drive.view.s - target + 0.2
  assert.equal(progress().metres, 1)
  unit.s = drive.view.s - target - 10
  tick(drive)
  assert.ok(!unit.active)
  assert.equal(pursuitGap(drive.view), null)
  drive.quit()
  const profile = settle(freshProfile(), drive.view.result)
  const next = launch({ from: marks.base[0], profile, setup })
  assert.ok(next.cars.some(c => c.active && c.jet?.narukami))
})

function challenge(mode, job) {
  const profile = settle(freshProfile(), { earned: job ? thresholds.A : 0, escapedTumbler: true })
  const run = launch({ from: marks.base[0], profile, setup: { style: 'duel', job } }, mode)
  const unit = run.cars.find((c) => c.active && c.jet?.narukami)
  assert.ok(unit)
  watchIntros(run)
  return { run, unit }
}

test('radio, advice, jobs and endings account for every voice file and leave traffic unvoiced', () => {
  const ids = new Set([trueEnding.voice, escapeEnding.voice, ...jobIds.map(jobVoice)])
  for (const line of adviceLines) ids.add(line.id)
  for (const [key, chat] of Object.entries(chats)) {
    for (const duel of [false, true]) {
      for (const index of chat.lines.keys()) {
        const id = radioVoice(key, index, duel)
        if (chat.who.side === 'civilian') assert.equal(id, undefined, key)
        if (id) ids.add(id)
      }
    }
  }
  const files = globSync('voices/*.mp3', { cwd: 'public/cannonball' })
  assert.deepEqual(new Set(files), new Set([...ids].map(voiceFile)))
  for (const path of files) {
    const file = statSync('public/cannonball/' + path)
    assert.ok(file.isFile() && file.size > 0, path)
  }
})

test('the army warning waits for the port and the end of the light show, even if the chorus started late', async () => {
  const { midnightBeat } = await vite.ssrLoadModule('/src/cannonball/soundtrack.ts')
  const [entrance, exit] = marks.undersea
  const run = launch({ from: entrance })
  const { view } = run
  view.cash = tumbler.minCash
  const warning = radioVoice('armyRadio', 0, false)
  const calls = () => view.feed.filter(line => line.voice === warning)
  // The first frame at the exit has no audio clock yet.
  cross(run, exit)
  assert.equal(calls().length, 0)
  view.midnightBeat = midnightBeat(1)
  cross(run, marks.base[0] - 100)
  assert.equal(calls().length, 0)
  view.midnightBeat = midnightBeat(12)
  tick(run, 5)
  assert.equal(calls().length, 1)
  assert.ok(view.s < marks.base[0])
})

test('simultaneous handover calls keep their own voices and each pilot answers a jam', () => {
  const pilots = new Set()
  for (const { run, unit } of [pursuit(), challenge()]) {
    const { view } = run
    const duel = unit.jet.narukami
    const calls = view.feed.filter(line => line.urgent && line.age === 0)
    assert.ok(calls.length > 1 && calls[0].side === 'hound')
    assert.ok(calls.slice(0, -1).some(line => line.voice))
    Object.assign(view, { target: -1, nitro: 1 })
    Object.assign(unit, { s: view.s - 6, x: view.x, threat: 0.5 })
    run.action()
    const reply = view.feed.at(-1)
    assert.ok(reply.voice && unit.jammed > 0)
    assert.equal(reply.voice, radioVoice('tumblerJammed', 0, duel))
    pilots.add(reply.voice)
  }
  assert.equal(pilots.size, 2)
})

test('the handover keeps transports, removes their escorts and releases only departed tether targets', () => {
  for (const keep of [false, true]) {
    const run = launch({ from: marks.base[0] - 5, profile: order('army').profile, setup: { style: 'duel' }, random: () => 0.95 })
    const { view, cars } = run
    const transports = cars.filter(c => c.active && c.kind === 'armored')
    const escort = cars.find(c => c.active && c.role === 'escort')
    assert.ok(transports.length >= 2 && escort)
    const [target, other] = transports
    if (!keep) target.kind = 'sedan'
    Object.assign(view, { speed: target.speed, target: target.id, s: marks.base[0] - 1 })
    Object.assign(target, { s: view.s + 1, x: view.x + 3 })
    run.action()
    assert.equal(view.tether?.car, target.id)
    tick(run)
    assert.equal(run.intro?.kind, 'tumbler')
    assert.ok(other.active && !escort.active && !escort.withdrawing)
    assert.equal(target.active, keep)
    assert.equal(view.tether?.car, keep ? target.id : undefined)
    assert.equal(target.locked, keep)
  }
})

test('both army pursuits leave room between unescorted transports and defer the gold truck until escape', () => {
  const gold = course.events.find(e => e.kind === 'goldTruck')
  for (const { run, unit } of [pursuit(), challenge()]) {
    const { view, cars } = run
    const arrivals = new Set()
    for (let i = 0; i < 1500 && view.s < gold.start; i++) {
      assert.ok(unit.active && view.phase === 'race')
      let inScanRange = 0
      for (const car of cars) {
        if (car === unit || (!car.active && !car.withdrawing)) continue
        assert.equal(car.kind, 'armored')
        arrivals.add(car.rank)
        if (car.s > view.s && car.s - view.s <= tuning.scan.ahead) inScanRange++
      }
      assert.ok(inScanRange <= 1, 'the next transport should not crowd the one being passed')
      // Keep the pursuer close, in the lane beside the transports, through the plant and airport.
      Object.assign(view, { speed: 65, x: course.laneX(3) })
      unit.s = view.s - 30
      tick(run)
    }
    assert.ok(view.s >= gold.start && arrivals.size >= 2)
    for (let i = 0; i < 60 && unit.active; i++) {
      assert.ok(!cars.some(c => c.active && c.role === 'gold'))
      unit.s = view.s - tumbler.escape - 10
      tick(run)
    }
    assert.ok(!unit.active)
    tick(run, 5)
    assert.ok(cars.some(c => c.active && c.role === 'gold'))
    assert.ok(cars.some(c => c.active && c.role === 'traffic' && c.kind !== 'armored'))
  }
})

test('a new heavy impact restarts the HUD countdown and the jet waits for both cooldowns', () => {
  const { run, unit } = pursuit()
  const lead = () => {
    for (const car of run.cars) if (car !== unit) car.active = false
    unit.s = run.view.s - 110
  }
  const advance = () => {
    lead()
    tick(run)
  }
  const hit = () => {
    lead()
    Object.assign(unit, { s: run.view.s - 50, speed: 80 })
    const car = run.cars.find(c => !c.active && !c.withdrawing)
    Object.assign(car, carSize.armored, { active: true, kind: 'armored', role: 'traffic', s: unit.s + 4, x: unit.x, speed: 20 })
    tick(run)
    assert.equal(car.role, 'down')
    assert.equal(unit.jet.phase, 'idle')
  }
  const remaining = () => pursuitGap(run.view).jetLock
  for (let i = 0; i < 50 && unit.jet.phase !== 'firing'; i++) advance()
  assert.equal(unit.jet.phase, 'firing')
  const first = run.t
  hit()
  const initial = remaining()
  assert.ok(initial > 0)
  for (let i = 0; i < 200 && run.t - first < tumbler.interval / 2; i++) advance()
  assert.ok(remaining() > 0 && remaining() < initial)
  const beforePause = remaining()
  run.togglePause()
  tick(run, 20)
  run.togglePause()
  assert.equal(remaining(), beforePause)
  hit()
  assert.equal(remaining(), initial)
  const impact = run.t
  const nextBurst = () => {
    for (let i = 0; i < 400 && unit.jet.phase !== 'firing'; i++) advance()
    assert.equal(unit.jet.phase, 'firing')
    assert.ok(!remaining())
    return run.t
  }
  const second = nextBurst()
  assert.ok(Math.abs(second - impact - tumbler.impactLock) < 0.11)
  hit()
  assert.ok(Math.abs(nextBurst() - second - tumbler.interval) < 0.11)
})

test('the gap stays anchored through a pass and a change of digit count even with the radio off', () => {
  const { run, unit } = challenge()
  const { view } = run
  view.signal = 0
  const pen = createCanvas(1600, 900).getContext('2d')
  const memo = createMemo()
  function position(offset) {
    unit.s = view.s + offset
    const drawn = []
    pen.fillText = (text, x, y) => {
      if (Number(text) === Math.abs(offset)) drawn.push([x, y, pen.textAlign])
    }
    paintHud(pen, view, course, 'pc', run.t, memo)
    assert.equal(drawn.length, 1)
    return drawn[0]
  }
  assert.deepEqual(position(-137), position(23))
})

test('Narukami requires a continuous lead and the airport before awarding the escape', () => {
  const { run, unit } = challenge()
  const lead = (gap, n) => {
    for (let i = 0; i < n; i++) {
      unit.s = run.view.s - gap
      tick(run)
    }
  }
  const progress = () => gapProgress(pursuitGap(run.view))
  lead(60, 5)
  const early = progress()
  lead(60, 20)
  const held = progress()
  assert.ok(held.seconds > 0 && held.seconds < early.seconds)
  assert.ok(held.fill > early.fill)
  lead(20, 1)
  assert.ok(progress().metres > 0)
  lead(60, 25)
  assert.deepEqual(progress(), held)
  assert.ok(unit.active)
  assert.equal(pursuitGap(run.view).offset, unit.s - run.view.s)
  lead(60, 16)
  assert.ok(!unit.active)
  assert.equal(pursuitGap(run.view), null)
  assert.equal(run.view.result, undefined)
  cross(run, course.length)
  assert.equal(run.view.result.duel, 'escaped')
  assert.ok(run.view.result.ending)
  const escaped = settle(freshProfile(), run.view.result)
  assert.ok(escaped.titles.includes('KAZE'))
  // A single escape grants its ending alongside the titles, once each.
  const saved = settle(escaped, run.view.result)
  const nonMusic = profile => collection(profile).slots.filter(({ reward }) => reward && reward.name !== openings.ignition.shortTitle).length
  assert.equal(nonMusic(saved) - nonMusic({ ...saved, titles: [] }), saved.titles.length + 1)
  const quit = challenge()
  quit.run.quit()
  assert.equal(quit.run.view.result.duel, undefined)
})

function defeatNarukami(job) {
  const { run, unit } = challenge('invincible', job)
  function hit() {
    for (const car of run.cars) if (car !== unit) car.active = false
    Object.assign(unit, { s: run.view.s - 18, speed: 80, jammed: 1 })
    const truck = run.cars.find((c) => !c.active && !c.withdrawing)
    Object.assign(truck, carSize.armored, { active: true, kind: 'armored', role: 'traffic', s: unit.s + 4, x: unit.x, speed: 20 })
    tick(run)
  }
  assert.ok(unit.jet.armor)
  hit()
  assert.ok(!unit.jet.armor)
  assert.equal(unit.role, 'pursuit')
  assert.ok(pursuitGap(run.view))
  hit()
  assert.equal(unit.role, 'down')
  assert.equal(pursuitGap(run.view), null)
  return run
}

test('defeating Narukami ends the army job immediately but an ordinary duel continues to the airport', () => {
  const ordered = defeatNarukami('army')
  assertJobClear(ordered, 'army')
  assert.equal(ordered.view.result.duel, undefined)
  const run = defeatNarukami()
  assert.equal(run.view.phase, 'race')
  tick(run, 5)
  assert.ok(run.cars.some(c => c.active && c.role === 'traffic' && c.kind !== 'armored'))
  cross(run, course.length)
  assert.equal(run.view.result.duel, 'down')
  assert.equal(run.view.result.ending, undefined)
})
test('both sides extend the deadline, and a left gate cools HEAT even with nothing held; only a transfer repairs the car', () => {
  const run = launch()
  const { view } = run
  Object.assign(view, { heat: 1.5, cash: 0, damage: 0.6 })
  const start = { ...view }
  cross(run, course.checkpoints[0].s)
  assert.ok(view.clock > start.clock)
  assert.equal(view.heat, start.heat - 1)
  assert.equal(view.sent, start.sent)
  assert.equal(view.damage, start.damage)
  assert.equal(view.risk, 1)
  const risk = view.risk
  cross(run, course.checkpoints[1].s, 2)
  assert.ok(view.risk > risk)
  assert.equal(view.heat, start.heat - 1)
  assert.equal(view.damage, start.damage)
  view.cash = 33
  cross(run, course.checkpoints[2].s)
  assert.equal(view.sent, view.cash)
  assert.equal(view.heat, 0)
  assert.ok(view.damage < start.damage && view.risk === 1)
})

function passSedan(run, hook) {
  const { view } = run
  aheadOf(run, 0, 4, 'sedan')
  view.speed = 70
  tick(run)
  if (hook) run.action()
  const before = view.heat
  tick(run)
  assert.ok(view.stats.skims > 0)
  return view.heat - before
}

test('a passive skim adds half the HEAT of a tethered pass and does not earn the stealth bonus', () => {
  const passive = launch()
  const active = launch()
  const heat = passSedan(passive, false)
  assert.ok(heat > 0)
  assert.equal(passSedan(active, true), heat * 2)
  assert.ok(active.view.snatch.best > 0)
  for (const run of [passive, active]) {
    run.view.nitro = 0
    cross(run, course.checkpoints[0].s)
    assert.equal(run.view.heat, 0)
  }
  assert.equal(active.view.nitro, passive.view.nitro + tuning.nitro.stealth)
  cross(active, course.length)
  assert.ok(active.view.result.titles.includes(stealthTitle))
})

test('the HEAT countdown pauses with the run and disappears once the car cools', () => {
  const run = launch()
  const { view } = run
  passSedan(run, false)
  const { cooldown, heat } = view
  assert.ok(cooldown > 0)
  run.togglePause()
  tick(run, 20)
  assert.equal(view.cooldown, cooldown)
  run.togglePause()
  const quietTick = () => {
    for (const car of run.cars) car.active = false
    tick(run)
  }
  for (let i = 0; i < 200 && view.heat === heat; i++) quietTick()
  assert.ok(view.heat < heat)
  assert.equal(view.cooldown, 0)
  for (let i = 0; i < 100 && view.heat > 0; i++) quietTick()
  assert.equal(view.heat, 0)
  assert.equal(view.cooldown, undefined)
})

test('a hot leg cannot be rescued by a transfer, but the next leg can start a new stealth streak', () => {
  const run = launch(order('quiet'))
  const { view } = run
  view.heat = heatLimit - 0.01
  passSedan(run, true)
  assert.ok(view.heat >= heatLimit && !view.stealth.eligible)
  cross(run, course.checkpoints[0].s)
  assert.ok(view.heat < heatLimit && view.stealth.eligible)
  assert.equal(view.stealth.streak, 0)
  // Drain without passing. Merely attaching the tether never counts.
  for (const leg of [1, 2]) {
    tick(run, 12)
    const car = aheadOf(run, leg, 5, 'compact')
    Object.assign(view, { speed: car.speed, target: car.id })
    run.action()
    assert.ok(view.tether && !view.stealth.stolen)
    for (let i = 0; i < 20 && !view.tether?.taken; i++) tick(run)
    assert.ok(view.tether?.taken > 0)
    view.nitro = 0
    cross(run, course.checkpoints[leg].s, 2)
    assert.equal(view.stealth.streak, leg)
    assert.equal(view.nitro, tuning.nitro.gate + tuning.nitro.stealth)
  }
  const streak = view.stealth.streak
  cross(run, course.length)
  assert.equal(view.stealth.streak, 0)
  assert.equal(view.result.stealthBest, streak)
  assert.ok(!view.result.titles?.includes(stealthTitle))
  failureReason(run)
})

test('only a finish after deferring every transfer earns ALL IN', () => {
  const run = launch()
  for (const gate of course.checkpoints) cross(run, gate.s, 2)
  assert.equal(run.view.sent, 0)
  cross(run, course.length)
  assert.ok(run.view.result.race.divisions.includes('ALL IN RTA'))
})

test('finish jobs still require the airport and award the normal bonus and time', () => {
  for (const job of ['eco', 'quiet', 'clean', 'steel']) {
    const run = launch(order(job), 'invincible')
    Object.assign(run.view, { damage: 0.95, cash: 350 })
    tick(run)
    assert.equal(run.view.phase, 'race')
    cross(run, course.length, 2)
    const { result } = run.view
    assert.equal(result.reason, 'goal')
    assert.equal(result.failedJob, undefined)
    assert.deepEqual(settle(freshProfile(), result).jobs, [job])
    assert.ok(result.race && result.bonus > 0)
  }
})

test('eco blocks tapped and held boosts but lets a boxed-in driver jam and finish the job', () => {
  const { run, view, advance, pursuing } = highway(1.5, { ...order('eco'), mode: 'breakthrough' })
  advance(4.1)
  const fuel = view.nitro
  assert.equal(view.action, 'none')
  run.action()
  assert.ok(!view.boosting)
  tick(run, 4, { ...input, nitro: true })
  assert.ok(!view.boosting)
  assert.equal(view.nitro, fuel)

  const [cop] = pursuing()
  Object.assign(cop, { s: view.s - 6, x: view.x, threat: 0.6 })
  tick(run)
  assert.equal(view.action, 'jam')
  run.action()
  assert.ok(cop.jammed > 0)
  assert.equal(view.nitro, fuel - tuning.nitro.jam)
  cross(run, course.length)
  assert.equal(view.result.completed, 'eco')
})

test('finishing without a boost cannot unlock an unselected job', () => {
  const { profile } = order()
  const run = launch({ profile })
  cross(run, course.length)
  assert.equal(run.view.result.failedJob, undefined)
  assert.equal(settle(profile, run.view.result).jobs.length, 0)
})

function failureReason({ view: { setup, result } }) {
  assert.equal(result.completed, undefined)
  assert.equal(result.failedJob?.job, setup.job)
  assert.ok(result.failedJob.reason.trim())
  return result.failedJob.reason
}

test('a clean finish reports both a shortfall and a remaining pursuer when both apply', () => {
  function finish(cash, heat) {
    const run = launch({ ...order('clean'), from: course.length - 100 })
    Object.assign(run.view, { cash, heat })
    cross(run, course.length)
    return failureReason(run)
  }
  const shortfall = finish(0, 0)
  const pursued = finish(350, 4)
  const both = finish(0, 4)
  assert.notEqual(shortfall, pursued)
  assert.ok(both.includes(shortfall) && both.includes(pursued))
})

test('no new hound starts within 1000 m of the goal, while the same HEAT just outside still calls one', () => {
  // Inside the last 1000 m, HEAT above 1 no longer adds a hound and the clean job settles at the goal.
  const inside = launch({ ...order('clean'), from: course.length - 200 })
  const iv = inside.view
  Object.assign(iv, { speed: 0, heat: 0, clock: 100 })
  for (let i = 0; i < 90; i++) {
    for (const car of inside.cars) if (car.role === 'traffic' || car.role === 'patrol') car.active = false
    tick(inside, 1, { ...input, forward: -1 })
  }
  for (const car of inside.cars) car.active = false
  Object.assign(iv, { s: course.length - 990, x: course.laneX(1), speed: 70, heat: 1, cash: 300, clock: 100 })
  iv.section = course.sectionAt(iv.s)
  tick(inside)
  assert.ok(!inside.cars.some(car => car.active && car.role === 'pursuit'))
  let sawPursuit = false
  for (let i = 0; i < 400 && inside.ended < 0; i++) {
    for (const car of inside.cars) if (car.role === 'traffic' || car.role === 'patrol') car.active = false
    tick(inside)
    if (inside.cars.some(car => car.active && car.role === 'pursuit')) sawPursuit = true
  }
  assert.equal(sawPursuit, false)
  assert.equal(iv.result?.completed, 'clean')
  assert.equal(iv.result?.failedJob, undefined)

  // Just outside 1000 m, the same HEAT calls a hound immediately.
  const outside = launch({ from: course.length - 200 })
  const ov = outside.view
  Object.assign(ov, { speed: 0, heat: 0, clock: 100 })
  for (let i = 0; i < 90; i++) {
    for (const car of outside.cars) if (car.role === 'traffic' || car.role === 'patrol') car.active = false
    tick(outside, 1, { ...input, forward: -1 })
  }
  for (const car of outside.cars) car.active = false
  Object.assign(ov, { s: course.length - 1010, x: course.laneX(1), speed: 70, heat: 1, clock: 100 })
  ov.section = course.sectionAt(ov.s)
  tick(outside)
  assert.ok(outside.cars.some(car => car.active && car.role === 'pursuit'))
})

test('a missed chain job reports the peak even after the combo has expired', () => {
  const gate = course.checkpoints.at(-1).s
  const run = launch({ ...order('chain'), from: gate - 100 })
  Object.assign(run.view, { clock: 1, combo: 17, comboTime: 2 })
  cross(run, gate)
  const peak = run.view.combo
  run.view.comboTime = 0
  cross(run, course.length)
  assert.ok(run.view.combo < peak)
  assert.ok(failureReason(run).match(/\d+/g)?.includes(String(peak)))
})

test('an unfinished eco job distinguishes a wreck from running out of time', () => {
  const wreck = launch(order('eco'))
  Object.assign(wreck.view, { x: course.edge, damage: 0.999 })
  tick(wreck, 1, { ...input, right: 1 })
  const late = launch(order('eco'))
  late.view.clock = 0.01
  tick(late)
  assert.equal(wreck.view.phase, 'wrecked')
  assert.equal(late.view.phase, 'timeup')
  assert.notEqual(failureReason(wreck), failureReason(late))
})

test('the sun rises over the airport and the night colours return on a fresh drive', async (t) => {
  const { courseAtmosphere, skyMaterial, updateSky } = await vite.ssrLoadModule('/src/cannonball/CourseSky.tsx')
  const scene = new Scene()
  scene.background = new Color()
  scene.fog = new FogExp2()
  const sky = skyMaterial()
  t.after(() => sky.dispose())
  const look = course.sectionAt(course.length).look
  function draw(dawn) {
    courseAtmosphere(scene, look, dawn)
    const sun = updateSky(sky, scene, 0, dawn ?? 0)
    return { height: sun.y, background: scene.background.getHex(), fog: scene.fog.color.getHex() }
  }
  const night = draw()
  const rising = draw(0.5)
  const late = draw(0.8)
  const morning = draw(1)
  assert.ok(night.height < 0 && rising.height > 0)
  assert.ok(rising.height < late.height && late.height < morning.height, 'the sun keeps climbing as the sky turns blue')
  assert.notEqual(night.background, morning.background)
  assert.notEqual(night.fog, morning.fog)
  assert.deepEqual(draw(0.5), rising, 'colour follows the music independently of the previous frame')
  assert.deepEqual(draw(), night)
})

test('the report leaves the windshield clear for a late sunrise and still opens if the recording stalls', (t) => {
  if (!globalThis.Path2D) {
    globalThis.Path2D = Path2D
    t.after(() => { delete globalThis.Path2D })
  }
  const run = launch()
  cross(run, course.length)
  const pen = createCanvas(1280, 720).getContext('2d')
  function covered(memo, seconds, dawn) {
    run.view.dawn = dawn
    paintHud(pen, run.view, course, 'pc', run.t + seconds, memo)
    const { width, height } = pen.canvas
    return pen.getImageData(width / 2, height / 2, 1, 1).data[3] > 127
  }
  const late = createMemo()
  covered(late, 0, 0)
  assert.ok(!covered(late, 5, 0.1))
  assert.ok(!covered(late, 8, 0.32), 'a late sunrise still gets its moment')
  covered(late, 9, 0.42)
  assert.ok(!covered(late, 10, 0.5), 'the tally should leave the sunrise visible halfway through dawn')
  covered(late, 11, 0.6)
  assert.ok(covered(late, 12, 0.7))

  const stalled = createMemo()
  covered(stalled, 0, 0)
  assert.ok(covered(stalled, 10, 0), 'a stalled recording must not block the report')
})

test('a new reward does not hide the missed job and its reason on the results screens', () => {
  const options = order('chain')
  const run = launch(options)
  run.view.cash = thresholds.S
  cross(run, course.length)
  const { result } = run.view
  result.discoveries = discoveries(options.profile, settle(options.profile, result))
  assert.ok(result.discoveries.notices.length)
  const layouts = [
    ['pc', 1600, 900], ['portrait', 760, 1440], ['landscape', 1440, 720],
    ['dash', 1024, 512], ['banner', 1024, 256],
  ]
  for (const [layout, w, h] of layouts) {
    const pen = createCanvas(w, h).getContext('2d')
    const memo = createMemo()
    paintHud(pen, run.view, course, layout, run.t, memo)
    const drawn = []
    pen.fillText = text => { if (pen.globalAlpha > 0) drawn.push(text) }
    paintHud(pen, run.view, course, layout, run.t + 3, memo)
    assert.ok(drawn.some(text => text.includes(jobs[options.setup.job][0])), layout)
    assert.ok(drawn.includes(result.failedJob.reason), layout)
  }
})

test('the reverse HUD shows a positive shortfall until EMP can fire, then the actual recharge time', async () => {
  const { pulseRange } = await vite.ssrLoadModule('/src/cannonball/reverse.ts')
  const run = launch({ profile: { ...freshProfile(), titles: ['雷鳴を超えし者'] }, setup: { style: 'reverse' } })
  const { view } = run
  const { chase } = view
  const pen = createCanvas(1024, 256).getContext('2d')
  const readout = () => {
    const metres = []
    const seconds = []
    pen.fillText = text => {
      const match = text.match(/(\d+)\s*(m|秒)$/)
      if (match) (match[2] === 'm' ? metres : seconds).push(Number(match[1]))
    }
    paintHud(pen, view, course, 'banner', run.t, createMemo())
    return { metres, seconds }
  }
  const gap = pulseRange + 0.4
  view.s = chase.ax5.s - gap
  run.action(false)
  assert.ok(!chase.cooldown)
  const outside = readout().metres
  assert.ok(outside.includes(Math.ceil(gap)))
  assert.ok(outside.includes(Math.ceil(course.length - chase.ax5.s)))
  const shortfall = Math.ceil(gap - pulseRange)
  assert.ok(outside.includes(shortfall))
  view.s = chase.ax5.s + pulseRange
  const inside = readout().metres
  assert.ok(!inside.includes(shortfall))
  assert.ok(inside.includes(Math.ceil(course.length - view.s)))
  run.action(false)
  assert.ok(chase.cooldown > 0)
  assert.ok(readout().seconds.includes(chase.cooldown))
})

test('overboost cannot drive through the AX5 or escort, and tailgating alone is not a capture', () => {
  const run = launch({ profile: { ...freshProfile(), titles: ['雷鳴を超えし者'] }, setup: { style: 'reverse' } })
  const { view } = run
  const { ax5, wing } = view.chase
  const { player, police } = carSize
  const clear = (a, b, size) => Math.abs(a.x - b.x) >= (size.width + police.width) / 2 - 1e-6 ||
    Math.abs(a.s - b.s) >= (size.length + police.length) / 2 - 1e-6
  Object.assign(view, { x: ax5.x, s: ax5.s - 8, speed: 102 })
  Object.assign(wing, { x: ax5.x, s: view.s - 6, speed: 85 })
  for (let i = 0; i < 40; i++) {
    tick(run, 1, { ...input, nitro: true })
    assert.ok(clear(view, ax5, player) && clear(wing, ax5, player) && clear(view, wing, police))
    assert.ok(view.s < ax5.s)
  }
  assert.equal(view.result, undefined)
})

test('reverse capture needs the escort, stops the RTA at capture and never awards an airport run', () => {
  let time = 0
  const options = {
    now: () => time, profile: { ...freshProfile(), titles: ['雷鳴を超えし者'] }, setup: { style: 'reverse' },
  }
  const run = launch(options, 'invincible')
  const { view } = run
  assert.equal(view.mode, undefined)
  let jammed = false
  for (let i = 0; i < 1500 && !view.result; i++) {
    const { ax5 } = view.chase
    if (view.action === 'jam' && ax5.s - view.s < 20) {
      run.action()
      jammed = true
    }
    time += 50
    const right = Math.sign(ax5.x - view.x) * Math.min(1, Math.abs(ax5.x - view.x))
    tick(run, 1, { forward: ax5.s - view.s > 4 ? 1 : -1, right, nitro: ax5.s - view.s > 34, look: null })
  }
  assert.ok(jammed)
  assert.equal(view.result.reason, 'goal')
  assert.ok(view.s < course.length)
  assert.equal(view.result.race.times.total, time)
  const profile = settle(options.profile, view.result)
  assert.equal(profile.best['ANY%'], undefined)
  assert.ok(profile.best['REVERSE RTA'])
  const lost = launch(options)
  tick(lost, 1450, { ...input, forward: -1 })
  assert.equal(lost.view.result.reason, 'timeup')
  assert.equal(lost.view.result.race, undefined)
})

function atFork(options, ...turns) {
  const run = launch({ ...options, from: forkS - 40 })
  for (const car of run.cars) car.active = false
  run.view.speed = 65
  for (const right of turns) tick(run, 1, { ...input, right })
  tick(run, 16 - turns.length)
  assert.ok(run.view.s > forkS)
  return run
}

test('the right turn requires both achievements and only the detour earns extra time', () => {
  const setup = { style: 'fessler' }
  const earn = (profile, completed) => settle(profile, { completed, earned: 0 })
  const jobs = jobIds.reduce(earn, freshProfile())
  const rich = settle(freshProfile(), { earned: 500 })
  const partial = jobIds.slice(1).reduce(earn, rich)
  for (const profile of [jobs, partial]) {
    assert.equal(atFork({ profile, setup }, 1).course, course)
  }
  const profile = earn(partial, jobIds[0])
  const otherOrder = settle(jobs, { earned: rich.high })
  const straight = atFork({ profile, setup }, 0)
  assert.equal(straight.course, course)
  assert.equal(straight.view.clock, atFork({}, 0).view.clock)
  const cancelled = atFork({ profile }, 1, -1)
  assert.equal(cancelled.course, course)
  assert.equal(cancelled.view.clock, straight.view.clock)
  const turn = atFork({ profile: otherOrder }, 1)
  assert.ok(turn.course.fessler && turn.view.clock > straight.view.clock)
  assert.ok(turn.view.checkpoint > straight.view.checkpoint)
  assert.equal(turn.view.next, straight.view.next)
})

test('both links turn right over a continuous drivable distance and rejoin before the next Ghost Gate', () => {
  const profile = jobIds.reduce((p, completed) => settle(p, { completed, earned: 500 }), freshProfile())
  const run = launch({ profile, setup: { style: 'fessler' } }, 'invincible')
  const at = (c, s) => c.sample(s, {})
  for (const gate of course.checkpoints.filter(g => g.s < forkS)) {
    // A driver who just makes the last gate before the detour must still have time to get back.
    run.view.clock = 1
    cross(run, gate.s)
  }
  const next = run.view.next
  cross(run, forkS - 12)
  tick(run, 2, { ...input, right: 1 })
  tick(run, 4)
  assert.ok(run.course.fessler)
  const extra = run.course.length - course.length
  assert.equal(leave - enter, 3 * (rejoinS - forkS))
  for (const [from, to] of [[forkS, enter], [leave, mergeS]]) {
    const point = s => run.course.frame(s, {})
    assert.ok(point(from).yaw - point(to - 1).yaw > 1)
    for (let s = from; s < to - 1; s++) {
      const p = point(s), q = point(s + 1)
      assert.ok(Math.abs(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) - 1) < 0.05)
      assert.ok(Math.abs(p.yaw - q.yaw) < 0.03)
    }
  }
  assert.deepEqual(at(run.course, forkS), at(course, forkS))
  assert.deepEqual(at(run.course, mergeS), at(course, rejoinS))
  cross(run, enter)
  const seen = new Set()
  const ticks = Math.ceil(run.view.clock / 0.05)
  for (let i = 0; i < ticks && run.view.s < leave; i++) {
    const s = run.view.s
    seen.add(run.view.section.name)
    assert.equal(run.view.next, next)
    const p = at(run.course, s)
    assert.deepEqual(p, cityFrame(s, {}))
    assert.ok(Math.abs(Math.hypot(p.x - at(run.course, s + 1).x, p.z - at(run.course, s + 1).z) - 1) < 0.05)
    for (const car of run.cars) car.active = false
    tick(run)
  }
  assert.deepEqual([...seen], waypoints.slice(0, -1).map(w => w.name))
  assert.ok(run.view.s >= leave)
  tick(run, 180)
  assert.ok(run.view.s >= leave && run.view.s < turnS)
  assert.equal(run.view.speed, 0)
  tick(run, 2, { ...input, right: 1 })
  for (let i = 0; i < 250 && run.view.s < mergeS; i++) tick(run)
  const s = run.view.s
  assert.ok(s >= mergeS)
  assert.deepEqual(at(run.course, s), at(course, s - extra))
  assert.equal(run.course.mapDistance(s), course.mapDistance(s - extra))
  assert.equal(run.view.result, undefined)
  for (const gate of run.course.checkpoints.slice(next)) {
    assert.deepEqual(at(run.course, gate.s), at(course, course.checkpoints[run.view.next].s))
    cross(run, gate.s)
  }
  cross(run, run.course.length)
  assert.ok(settle(profile, run.view.result).best['TRUE END RTA'])
  const normal = launch({ profile })
  cross(normal, course.length)
  assert.equal(settle(profile, normal.view.result).best['TRUE END RTA'], undefined)
})

test('pursuit switches to the guard past the gate and back to police after merging', () => {
  const run = launch({ previewStyle: 'fessler', from: forkS - 420 })
  const { view, cars } = run
  view.heat = 5
  const pursuing = () => cars.some(c => c.active && c.kind === 'police')
  for (let i = 0; i < 300 && !pursuing(); i++) {
    assert.equal(run.intro, null, 'HEAT alone does not start a chase')
    tick(run)
  }
  assert.ok(pursuing() && view.drone)
  assert.deepEqual(watchIntros(run), ['hound'])
  for (let i = 0; i < 300 && !view.guard; i++) {
    assert.equal(run.intro, null)
    for (const c of cars) if (c.role === 'traffic') c.active = false
    tick(run, 1, { ...input, right: view.s >= forkS - 40 && view.s < forkS ? 1 : 0 })
  }
  assert.ok(view.guard && view.guard.left < view.s && view.guard.right < view.s)
  assert.ok(view.s >= enter && view.s < waypoints[1].s)
  const gate = view.feed.find(line => line.who === chats.gateOpen.who.name)
  const patrol = view.feed.find(line => line.who === chats.guardLaunch.who.name)
  assert.ok(gate && patrol && gate.age > patrol.age)
  assert.equal(gate.side, patrol.side)
  assert.deepEqual(watchIntros(run), ['guard'])
  const initialDamage = view.damage
  for (let i = 0; i < 2300 && view.s < leave; i++) {
    for (const c of cars) if (c.role === 'traffic') c.active = false
    view.heat = 5
    // Take the opening shot, then move across the centre line at every lock.
    if (view.damage > initialDamage && view.guard?.charge) {
      view.x = (view.guard.target > 0 ? -1 : 1) * course.laneWidth / 2
    }
    tick(run)
    assert.ok(!pursuing() && !view.drone && !view.bust && !view.roadblock)
  }
  assert.ok(view.damage > initialDamage)
  assert.ok(view.feed.some(line => line.side === 'guard'))
  assert.ok(view.s >= leave)
  tick(run, 80, { ...input, right: 1 })
  assert.ok(!view.guard && !pursuing())
  for (let i = 0; i < 110; i++) {
    tick(run)
    assert.equal(run.intro, null, 'returning to police jurisdiction does not replay the pursuit intro')
  }
  assert.ok(!view.guard && view.drone && pursuing())
})

test('a border shot can be dodged, halves a fresh body without braking or breaking a combo, and wrecks on the second hit', () => {
  function volley(dodge) {
    const run = launch({ previewStyle: 'fessler', from: waypoints[1].s })
    const { view } = run
    view.speed = 70
    view.combo = 4
    view.comboTime = 30
    let locked = false
    for (let i = 0; i < 300; i++) {
      for (const car of run.cars) car.active = false
      if (!locked && view.guard?.charge > 0) {
        locked = true
        if (dodge) view.x += course.laneWidth
      }
      tick(run)
      if (view.guard?.pulse > 0) break
    }
    assert.ok(locked && view.guard.pulse > 0)
    tick(run, 12)
    return run
  }
  const run = volley(false)
  const hit = run.view, miss = volley(true).view
  assert.ok(!miss.damage && !hit.result)
  assert.equal(hit.damage, 1 - hit.damage)
  assert.equal(hit.speed, miss.speed)
  assert.equal(hit.maxSpeed, miss.maxSpeed)
  assert.equal(hit.combo, miss.combo)
  for (let i = 0; i < 200 && !hit.result; i++) {
    for (const car of run.cars) car.active = false
    tick(run)
  }
  assert.equal(hit.result?.reason, 'wrecked')
})

test('at full throttle most Fessler skims can extend a combo without nitro', () => {
  // The fixed roll puts traffic in the outer lane next to us. Ignore the guard's
  // shots and start counting in the next district, past the initial cars.
  const run = launch({ previewStyle: 'fessler', from: waypoints[1].s }, 'invincible')
  const { view } = run
  view.speed = tuning.full
  let chained = 0, singles = 0
  for (let i = 0; i < 1200 && view.s < leave; i++) {
    const before = view.stats.skims
    tick(run)
    if (view.s < waypoints[2].s || view.stats.skims === before) continue
    if (view.combo > 1) chained++
    else singles++
  }
  assert.ok(view.s >= leave)
  assert.ok(chained > singles, `${chained} skims extended a combo, ${singles} started one`)
})

test('city traffic is lighter and the city multiplier applies to tethers and skims only inside Fessler', () => {
  function take(previewStyle, from, method) {
    const run = launch({ previewStyle, from })
    watchIntros(run)
    const { view, cars } = run
    const traffic = cars.filter(c => c.active && c.role === 'traffic')
    const target = traffic[0]
    for (const car of cars) if (car !== target) car.active = false
    Object.assign(target, { kind: 'limo', x: view.x + 3, s: view.s + 1, speed: 30, cash: 20, full: 20 })
    if (method === 'skim') {
      Object.assign(target, { scan: 1, touched: 2, dx: 1 })
      view.speed = 70
      tick(run)
      assert.ok(view.stats.skims > 0)
      return { cash: view.cash, count: traffic.length }
    }
    Object.assign(view, { speed: 30, target: target.id })
    run.action()
    assert.ok(view.tether)
    for (let i = 0; i < 60 && view.tether; i++) {
      view.speed = target.speed
      target.s = view.s + 1
      target.x = view.x + 3
      tick(run)
    }
    assert.equal(target.cash, 0)
    return { cash: view.cash, count: traffic.length }
  }
  for (const method of ['tether', 'skim']) {
    const inside = take('fessler', waypoints[1].s, method)
    const ordinary = take('normal', waypoints[1].s, method)
    assert.ok(inside.count < ordinary.count)
    assert.ok(ordinary.cash > 0 && inside.cash > ordinary.cash)
    assert.equal(inside.cash, ordinary.cash * cityCopperMultiplier)
    assert.equal(take('fessler', mergeS + 100, method).cash, ordinary.cash)
  }
})

test('the player can clip either edge of a roadblock opening but not drive through a closed lane', () => {
  const { start, end } = course.events.find(event => event.kind === 'roadblock')
  function attempt(heat, offset) {
    const run = launch({ from: start - 10 })
    const { view } = run
    view.heat = heat
    cross(run, start)
    const { lane, width } = view.roadblock
    cross(run, end, course.laneX(lane) + offset(width))
    return view
  }
  for (const heat of [0, 5]) {
    const blocked = attempt(heat, () => course.laneWidth)
    assert.ok(blocked.damage > 0)
    if (!heat) assert.ok(blocked.heat > heat)
    for (const side of [-1, 1]) {
      const clear = attempt(heat, width => side * width * 0.4)
      assert.equal(clear.damage, 0)
      assert.equal(clear.heat, heat)
      assert.ok(clear.speed > blocked.speed && clear.cash > blocked.cash)
    }
  }
})

test('one impact against the same barricade cannot break both layers of Narukami armor', () => {
  const { run, unit } = challenge()
  const barrier = marks.base[1]
  for (const car of run.cars) if (car !== unit) car.active = false
  Object.assign(run.view, { s: barrier - 42, speed: 70 })
  Object.assign(unit, { s: barrier - 1.6, x: 5.4, speed: 70 })
  for (let i = 0; i < 6; i++) run.tick(1 / 60, input)
  assert.ok(run.view.roadblock.boardsOnly)
  assert.ok(unit.s > barrier)
  assert.ok(unit.active && unit.role === 'pursuit')
  assert.ok(unit.speed < run.view.speed)
})
