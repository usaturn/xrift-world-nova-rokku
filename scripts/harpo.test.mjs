import test from 'node:test'
import assert from 'node:assert/strict'
import { Ray, Vector3 } from 'three'
import { saveScore, readScores, recentScores, historySize } from '../src/harpo/scores.ts'
import { coins } from '../src/harpo/wallet.ts'
import {
  createNight,
  attackTime,
  gameOverTime,
  reloadTime,
  exitDelay,
  blastTime,
  slashTime,
} from '../src/harpo/night.ts'
import { pointsPerGrade } from '../src/harpo/grades.ts'
import {
  stars,
  starCount,
  starTotal,
  lightStars,
  starMode as modeFor,
  starSize,
  deadSignalRules,
  cannonballRules,
} from '../src/stars.ts'

// DEAD SIGNAL's guard: all of Amadeus's stars, whatever else is lit
const deadSignalGuard = { artist: 'アマデウス', only: false }
const starMode = (lit) => modeFor(lit, deadSignalGuard, deadSignalRules)
const guardCount = (lit) => starCount(lit, deadSignalGuard.artist)
const guardTotal = starTotal(deadSignalGuard.artist)
import { streets } from '../src/harpo/streets.ts'
import { kiosks, walls } from '../src/layout.ts'

const player = { x: 1, y: 0, z: -20 }
const aim = (x, z, y = 1.5) => new Ray(new Vector3(x, y, z), new Vector3(0, 0, 1))
function step(game, seconds, at = player) {
  let returns = 0
  for (let i = 0; i < Math.ceil(seconds * 60); i++) if (game.tick(at, 1 / 60)) returns++
  return returns
}

function launch(bank = 0, mode, stock, roll) {
  let seed = 17
  let random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const game = createNight(
    bank,
    () => {},
    () => random(),
    mode,
    stock,
  )
  game.tick(player, 1 / 60)
  if (roll) random = roll
  return game
}

test('a crowd reaches an idle player and ends the run once, with a chance to dodge the attack', () => {
  const game = launch()
  const { state } = game
  assert.ok(state.zombies.length >= 15)
  for (const z of state.zombies) {
    assert.equal(
      walls.some(
        ([x, y, center, w, h, d]) =>
          y >= 0 && y - h / 2 < 1.8 && Math.abs(x - z.x) < w / 2 && Math.abs(center - z.z) < d / 2,
      ),
      false,
    )
  }
  for (let i = 0; i < 1200 && !state.zombies.some((z) => z.attack); i++) game.tick(player, 1 / 60)
  const attacker = state.zombies.find((z) => z.attack)
  assert.ok(attacker)
  step(game, attackTime, { ...player, z: -26 })
  assert.equal(attacker.attack, 0)
  assert.equal(state.over, 0)
  for (let i = 0; i < 1200 && !state.over; i++) game.tick(player, 1 / 60)
  assert.ok(state.over)
  game.fire(aim(player.x, player.z))
  assert.equal(state.flash, 0)
  assert.equal(step(game, gameOverTime / 2), 0)
  assert.equal(step(game, gameOverTime), 1)
})

test('one kill adds one copper, carrying into each denomination including across runs', () => {
  for (const [bank, denomination] of [
    [0, 'copper'],
    [9, 'silver'],
    [49, 'gold'],
    [99, 'platinum'],
  ]) {
    const game = launch(bank)
    const { state } = game
    // Use a single ordinary target even when the wallet unlocks both titans and penetration.
    crowd(game, [player.x, player.z + 2])
    game.fire(aim(player.x, player.z))
    step(game, 0.16)
    game.fire(new Ray(new Vector3(player.x, 1.5, player.z), new Vector3(0, 1, 0)))
    assert.equal(state.kills, 1)
    assert.equal(state.bank, bank + 1)
    const balance = coins(state.bank)
    assert.equal(balance[denomination], 1)
    assert.equal(
      Object.values(balance).reduce((a, b) => a + b),
      1,
    )
    assert.equal(launch(state.bank).state.kills, 0)
  }
})

test('a street terminal blocks shots and a defeated zombie cannot earn credit twice', () => {
  const game = launch()
  const [x, , z] = kiosks.adNorth
  const target = game.state.zombies[0]
  game.state.zombies.length = 1
  Object.assign(target, { x, z: z + 1 })
  game.fire(aim(x, z - 1, 1))
  assert.equal(target.health, 1)
  step(game, 0.16)
  game.fire(aim(x, z + 0.5, 1))
  step(game, 0.16)
  game.fire(aim(x, z + 0.5, 1))
  assert.equal(game.state.kills, 1)
})

test('normal shots stop at the first enemy, a streak pierces the crowd and clearing it starts a harder wave', () => {
  const game = launch()
  const { state } = game
  state.zombies.forEach((z, i) => Object.assign(z, { x: player.x, z: player.z + 2 + i * 0.45 }))
  const ray = aim(player.x, player.z)
  while (!state.boost && state.kills < 10) {
    const before = state.kills
    game.fire(ray)
    assert.equal(state.kills, before + 1)
    step(game, 0.16)
  }
  assert.ok(state.boost)
  const initial = state.kills
  game.fire(ray)
  assert.ok(state.kills > initial + 1)
  step(game, 0.5)
  assert.ok(state.intermission)
  const wave = state.wave
  step(game, state.intermission + 0.1)
  assert.ok(state.wave > wave)
  assert.ok(state.zombies.some((z) => z.health > 1))
})

test('an empty magazine automatically reloads and rapid input cannot bypass the delay', () => {
  const game = launch()
  const miss = aim(player.x, player.z, 4)
  const initial = game.state.ammo
  for (let i = 0; i < initial; i++) {
    game.fire(miss)
    step(game, 0.16)
  }
  game.fire(miss)
  assert.equal(game.state.ammo, 0)
  step(game, reloadTime)
  game.fire(miss)
  game.fire(miss)
  assert.equal(game.state.ammo, initial - 1)
})

test('the horde can follow through narrow shop entrances and around the station without crossing walls', () => {
  const map = streets()
  const from = { x: 9, z: 15 }
  for (const to of [
    { x: -6.6, z: -20 },
    { x: 6.5, z: 10 },
    { x: -9, z: -2 },
  ]) {
    map.follow(to)
    for (let i = 0; i < 1500 && Math.hypot(to.x - from.x, to.z - from.z) > 0.8; i++) {
      const waypoint = map.waypoint(from, to)
      const dx = waypoint.x - from.x,
        dz = waypoint.z - from.z
      const scale = Math.max(1, Math.hypot(dx, dz) / 0.05)
      const previous = { ...from }
      map.move(from, dx / scale, dz / scale)
      assert.ok(map.canReach(previous, from))
    }
    assert.ok(Math.hypot(to.x - from.x, to.z - from.z) <= 0.8)
  }
})

test('crowd separation cannot pin two walkers between the vending machine and the pole', () => {
  const game = launch()
  const { zombies } = game.state
  zombies.length = 2
  Object.assign(zombies[0], { x: 3.8551, z: -13.028, speed: 1 })
  Object.assign(zombies[1], { x: 4.1299, z: -12.359, speed: 1 })
  step(game, 7, { x: 4, y: 0, z: -23 })
  assert.ok(zombies.every((z) => z.z < -15))
})

test('simultaneous finishes, completion in reverse order, and late reads preserve the latest distinct runs per game', async () => {
  const store = new Map()
  let release
  const pending = new Promise((resolve) => {
    release = resolve
  })
  const shared = {
    async increment(key, amount) {
      const next = (store.get(key) ?? 0) + amount
      store.set(key, next)
      return next
    },
    async set(key, row) {
      if (row.id === 'first') await pending
      store.set(key, row)
    },
    async list() {
      return [...store].map(([key, value]) => ({ key, value }))
    },
  }
  const first = { id: 'first', name: '灯', at: 10, points: 0 }
  const second = { id: 'second', name: '雨', at: 15, points: 23, invincible: true }
  const delayed = saveScore(shared, 'arcade', first)
  await saveScore(shared, 'arcade', second)
  await saveScore(shared, 'other', { ...second, id: 'another' })
  release()
  await delayed
  const loaded = await readScores(shared, 'arcade')
  const live = { ...first, id: 'third', at: 20, points: 1 }
  const rows = recentScores([live], [...loaded, second], 21)
  assert.deepEqual(rows, [live, second, first])

  const keys = new Set()
  for (let at = 30; at < 30 + 3 * historySize; ++at) {
    await saveScore(shared, 'arcade', { ...live, id: String(at), at })
    if (at === 30 + historySize) for (const key of store.keys()) keys.add(key)
  }
  assert.deepEqual(new Set(store.keys()), keys)
  const last = recentScores(rows, await readScores(shared, 'arcade'), 1000)
  assert.equal(last.length, historySize)
  assert.ok(last.every(({ at }, i) => at === 29 + 3 * historySize - i))
})

test('invalid shared scores cannot crowd out a real run or break the display', () => {
  const run = { id: 'a', name: '朝\n顔\u202e', at: 1000, points: 0 }
  const rows = recentScores([], [null, 6, { ...run, id: 'b', points: -1 }, { ...run, id: 'c', at: 1e12 }, run], 1050)
  assert.deepEqual(rows, [{ ...run, name: '朝顔' }])
})

test('pavement inlays respond to crossing, ignore overflight and teleports, and count distinct guard stars per visit', () => {
  const others = stars.filter((star) => star.name !== deadSignalGuard.artist)
  const guarded = stars.filter((star) => star.name === deadSignalGuard.artist)
  const start = new Set()
  const place = ({ x, z }) => ({ x, y: 0, z })
  let lit = others.reduce((old, star) => lightStars(old, place(star)), start)
  assert.equal(lit.size, others.length)
  assert.equal(guardCount(lit), 0)
  const target = place(guarded[0])
  const side = (offset) => ({ ...target, z: target.z + starSize * offset })
  assert.equal(lightStars(lit, { ...target, y: 2 }), lit)
  assert.equal(lightStars(lit, side(4), side(-4)), lit)
  lit = lightStars(lit, side(0.65), side(-0.65))
  assert.equal(guardCount(lit), 1)
  lit = lightStars(lit, target, side(0.65))
  assert.equal(guardCount(lit), 0)
  assert.equal(lightStars(lit, target, target), lit)
  assert.equal(lightStars(lit, side(0.65), target), lit)
  lit = lightStars(lit, target, side(0.65))
  for (const star of guarded.slice(1)) {
    assert.ok(guardCount(lit) < guardTotal)
    lit = lightStars(lit, place(star))
  }
  assert.equal(guardCount(lit), guardTotal)
  const active = launch(0, starMode(lit))
  assert.ok(active.state.invincible)
  const off = lightStars(lit, target, side(-0.65))
  assert.equal(guardCount(off), guardTotal - 1)
  assert.ok(!launch(0, starMode(off)).state.invincible)
  assert.ok(active.state.invincible)
  assert.equal(guardCount(start), 0)
})

test('invincible play blocks repeated strikes, and a deliberate look down and interact ends the run just once', () => {
  const game = launch(0, 'invincible')
  const { state } = game
  for (let i = 0; i < 1500 && !state.shield; i++) game.tick(player, 1 / 60)
  assert.ok(state.shield)
  assert.equal(step(game, gameOverTime + attackTime * 2), 0)
  assert.equal(state.over, 0)
  assert.equal(state.kills, 0)
  const down = new Ray(new Vector3(player.x, 1.5, player.z), new Vector3(0, -1, 0))
  const hold = () => {
    for (let i = 0; i <= 60 * exitDelay; i++) assert.equal(game.tick(player, 1 / 60, -1), false)
  }
  game.fire(down)
  hold()
  game.tick(player, 1 / 60, 0)
  game.fire(down)
  hold()
  game.fire(down)
  game.fire(down)
  assert.equal(step(game, 1), 1)
})

test('a grade earned in a run changes play immediately and survives restarting with the same wallet', () => {
  const game = launch(pointsPerGrade - 1)
  const { state } = game
  const initial = { grade: state.grade, delay: state.shotTime, reload: state.reloadTime }
  Object.assign(state.zombies[0], { x: player.x, z: player.z + 2 })
  game.fire(aim(player.x, player.z))
  assert.ok(state.upgraded > 0)
  assert.equal(state.grade, initial.grade + 1)
  assert.ok(state.shotTime < initial.delay)
  assert.ok(state.reloadTime < initial.reload)
  const replay = launch(state.bank)
  assert.equal(replay.state.grade, state.grade)
  assert.equal(replay.state.kills, 0)
  const miss = aim(player.x, player.z, 4)
  const before = replay.state.ammo
  replay.fire(miss)
  replay.tick(player, (initial.delay + state.shotTime) / 2)
  replay.fire(miss)
  assert.equal(replay.state.ammo, before - 2)
  assert.equal(launch().state.grade, initial.grade)
})

test('higher grades hit tougher enemies and penetrate a second target without unrestricted chain fire', () => {
  const game = launch(pointsPerGrade * 3)
  const targets = game.state.zombies.slice(0, 3)
  for (const [i, z] of targets.entries()) Object.assign(z, { x: player.x, z: player.z + 2 + i, health: 3 })
  game.fire(aim(player.x, player.z, 1))
  assert.ok(targets[0].health < 2 && targets[1].health < 2)
  assert.equal(targets[2].health, 3)
})

const sky = new Ray(new Vector3(player.x, 1.5, player.z), new Vector3(0, 1, 0))
const crowd = (game, ...places) => {
  const { zombies } = game.state
  zombies.length = places.length
  places.forEach(([x, z], i) => Object.assign(zombies[i], { x, z, size: 1, speed: 0, health: 1 }))
  return zombies
}

const artist = (name) => stars.flatMap((star, i) => (star.name === name ? [i] : []))
const berries = artist('ブルーベリー')
const amadeus = artist('アマデウス')
const quincy = artist('クインシー・ジョーンズ')

test('only the exact pavement combinations grant a guaranteed weapon effect', () => {
  const mode = (...indices) => starMode(new Set(indices))
  assert.equal(mode(...berries), 'finisher')
  assert.equal(mode(...berries.slice(1)), undefined)
  assert.equal(mode(...berries, amadeus[0]), undefined)
  for (const a of amadeus) for (const q of quincy) assert.equal(mode(a, q), 'dance')
  assert.equal(mode(amadeus[0], amadeus[1]), undefined)
  assert.equal(mode(amadeus[0], quincy[0], berries[0]), undefined)
  assert.equal(mode(amadeus[0], quincy[0], quincy[1]), undefined)
})

test('Cannonball has its own combinations: one artist\'s stars alone, and DEAD SIGNAL\'s do nothing there', () => {
  const guard = { artist: 'ジェニファー・ロックウェル', only: true, tint: '#46c8ff' }
  const mode = (...indices) => modeFor(new Set(indices), guard, cannonballRules)
  assert.equal(mode(...amadeus), 'oracle')
  assert.equal(mode(...artist('アイリーン・タミヤ')), 'judgment')
  assert.equal(mode(...quincy), 'escape')
  assert.equal(mode(...artist('結城あや')), 'breakthrough')
  assert.equal(mode(...amadeus.slice(1)), undefined)
  assert.equal(mode(...quincy, amadeus[0]), undefined)
  assert.equal(mode(...berries), undefined)
  assert.equal(mode(amadeus[0], quincy[0]), undefined)
})

test('a valid attack rolls once, with the lower one percent triggering the weapon special', () => {
  for (const blade of [false, true]) {
    const rolls = [0.01, 0.009999]
    const game = launch(0, undefined, undefined, () => rolls.shift())
    const { state } = game
    const [near, rear, distant] = crowd(game, [1, -18], [1, -23], [1, -6])
    near.health = 80
    if (blade) game.fire(sky)
    game.togglePause()
    const ray = aim(player.x, player.z)
    game.fire(ray)
    game.togglePause()
    game.fire(ray)
    game.fire(ray)
    assert.ok(near.health < 80 && !near.fall && !rear.fall && !distant.fall)
    assert.equal(rolls.length, 1)
    step(game, slashTime)
    game.fire(ray)
    assert.equal(rolls.length, 0)
    assert.ok(near.fall)
    assert.equal(!!rear.fall, blade)
    assert.equal(!!distant.fall, !blade)
    assert.equal(state.kills, 2)
    assert.equal(state.score, blade ? 6 : 2)
    const remaining = state.special.time
    game.togglePause()
    step(game, 2)
    assert.equal(state.special.time, remaining)
    game.togglePause()
    step(game, 2)
    assert.ok(!state.special)
  }
})

test('the guaranteed finisher clears the visible 120 degree fan on each shot, including heavy targets', () => {
  const game = launch(0, starMode(new Set(berries)), undefined, () => 0.8)
  const { state } = game
  const side = (degrees) => [
    player.x + 1.7 * Math.sin((degrees * Math.PI) / 180),
    player.z + 1.7 * Math.cos((degrees * Math.PI) / 180),
  ]
  const [left, right, outside, behind] = crowd(game, side(-60), side(60), side(60.1), side(180))
  left.health = 24
  const ammo = state.ammo
  game.fire(aim(player.x, player.z))
  assert.ok(left.fall && right.fall && !outside.fall && !behind.fall)
  step(game, state.shotTime)
  game.fire(new Ray(sky.origin.clone(), new Vector3(1, 0, 0)))
  assert.ok(outside.fall && !behind.fall)
  assert.equal(state.score, 3)
  assert.equal(state.ammo, ammo - 2)
  const [x, , z] = kiosks.adNorth
  Object.assign(behind, { x, z: z + 1 })
  step(game, state.shotTime)
  game.fire(aim(x, z - 1))
  assert.ok(!behind.fall)
})

test('the pair of stars turns every blade swing into the radial dance, leaving the pistol and grenades to their own rules', () => {
  const game = launch(pointsPerGrade, starMode(new Set([amadeus[1], quincy[2]])), undefined, () => 0.8)
  const { state } = game
  const [rear, side, far] = crowd(game, [1, -25], [-2, -21], [1, -5])
  const ammo = state.ammo
  game.fire(aim(player.x, player.z, 4))
  assert.equal(state.ammo, ammo - 1)
  assert.ok(!state.special && !rear.fall && !side.fall)
  step(game, state.shotTime + 0.01)
  const stock = state.grenades
  game.fire(sky)
  game.fire(new Ray(sky.origin.clone(), new Vector3(0, -0.5, 1).normalize()))
  assert.equal(state.grenades, stock - 1)
  assert.ok(!state.special && !rear.fall && !side.fall)
  game.fire(sky)
  const swing = aim(player.x, player.z)
  game.fire(swing)
  assert.ok(state.special && rear.fall && side.fall && !far.fall)
  assert.equal(state.kills, 2)
  assert.equal(state.score, 6)
  step(game, slashTime)
  far.z = -10
  game.fire(swing)
  assert.ok(far.fall)
  assert.equal(state.kills, 3)
  assert.equal(state.score, 9)
})

test('leveling widens a near miss without reaching a zombie behind a sign', () => {
  const shot = aim(player.x, player.z, 1.03)
  const base = launch()
  const improved = launch(pointsPerGrade)
  for (const game of [base, improved]) {
    crowd(game, [player.x + 0.43, player.z + 3])
    game.fire(shot)
  }
  assert.equal(base.state.kills, 0)
  assert.equal(improved.state.kills, 1)
  const [x, , z] = kiosks.adNorth
  const high = launch(10 * pointsPerGrade)
  crowd(high, [x, z + 0.49])
  high.fire(aim(x, z - 2, 1))
  assert.equal(high.state.kills, 0)
})

test('the blade sweeps nearby targets in front, scores the finishing blow and leaves a real kill count', () => {
  const game = launch()
  const { state } = game
  const [left, right, back, side, far] = crowd(game, [0, -18.5], [2, -18.5], [1, -21], [2, -20], [1, -16])
  left.health = 4
  right.attack = attackTime / 2
  const ammo = state.ammo
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  assert.ok(left.fall && right.fall)
  assert.ok(!back.fall && !side.fall && !far.fall)
  assert.equal(state.kills, 2)
  assert.equal(state.chain, state.kills)
  assert.equal(state.score, 3 * state.kills)
  assert.equal(state.reward, state.score)
  assert.equal(state.ammo, ammo)
  step(game, slashTime)
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  assert.ok(far.fall)
  assert.equal(state.score, 7)
  assert.equal(state.kills, 3)
})

test('a blade upgrade applies to the next sweep, including reach, width and power, and survives a retry', () => {
  const bank = pointsPerGrade - 2
  const game = launch(bank)
  const { state } = game
  const [first, tough, far, wide] = crowd(game, [0, -18.5], [1, -18.5], [1, -17.2], [2.25, -19])
  const hp = 14
  tough.health = hp
  const swing = aim(player.x, player.z)
  game.fire(sky)
  game.fire(swing)
  const damage = hp - tough.health
  assert.ok(first.fall && !far.fall && !wide.fall && damage > 0)
  assert.equal(state.bank, bank + 3)
  assert.ok(state.grenades > 0)
  game.togglePause()
  step(game, 2)
  game.togglePause()
  game.fire(swing)
  assert.equal(hp - tough.health, damage)
  step(game, slashTime)
  game.fire(swing)
  assert.ok(far.fall && wide.fall)
  assert.ok(hp - tough.health > damage * 2)
  assert.equal(state.score, 3 * state.kills)
  const replay = launch(bank + state.score, undefined, state.grenades)
  assert.equal(replay.state.grade, state.grade)
  assert.equal(replay.state.score, 0)
  crowd(replay, [1, -17.2])
  replay.fire(sky)
  replay.fire(sky)
  replay.fire(swing)
  assert.equal(replay.state.score, 3)
})

test('only the weapon dealing the final hit sets the score for a tougher enemy', () => {
  for (const bladeFirst of [true, false]) {
    const game = launch()
    const [target] = crowd(game, [1, -18])
    target.health = 5
    const attack = aim(player.x, player.z, 1)
    if (bladeFirst) game.fire(sky)
    game.fire(attack)
    assert.equal(game.state.score, 0)
    step(game, slashTime)
    game.fire(sky)
    game.fire(attack)
    assert.equal(game.state.kills, 1)
    assert.equal(game.state.score, bladeFirst ? 1 : 3)
  }
})

test('a blade cannot hit through a street terminal or score a falling target twice', () => {
  const game = launch()
  const [x, , z] = kiosks.adNorth
  const [hidden, near] = crowd(game, [x, z + 1], [x, z - 0.5])
  game.fire(sky)
  const swing = aim(x, z - 1.5)
  game.fire(swing)
  assert.ok(!hidden.fall && near.fall)
  game.fire(sky)
  game.fire(swing)
  assert.equal(game.state.score, 3)
})

test('cycling weapons skips locked grenades, consumes no rounds and keeps the pistol magazine intact', () => {
  const game = launch(pointsPerGrade - 1)
  const { state } = game
  const initial = state.weapon
  const before = state.ammo
  game.fire(sky)
  const blade = state.weapon
  assert.notEqual(blade, initial)
  game.fire(sky)
  assert.equal(state.weapon, initial)
  assert.equal(state.ammo, before)
  crowd(game, [player.x, player.z + 3], [player.x, player.z + 11])
  game.fire(aim(player.x, player.z))
  assert.ok(state.grenades > 0)
  game.fire(sky)
  assert.notEqual(state.weapon, initial)
  assert.notEqual(state.weapon, blade)
  game.fire(sky)
  assert.equal(state.weapon, blade)
  game.fire(sky)
  assert.equal(state.weapon, initial)
  assert.equal(state.ammo, before - 1)
})

test('a grenade bursts on the first contact, scores the group once and refills on an upgrade', () => {
  const game = launch(2 * pointsPerGrade - 2, undefined, 1)
  const { state } = game
  const [target, near, far] = crowd(game, [1, -17], [-1, -17], [1, -10])
  near.health = 3
  const ammo = state.ammo
  game.fire(sky)
  const shot = aim(player.x, player.z)
  game.fire(shot)
  assert.ok(state.blast.time > 0 && target.fall && near.fall && !far.fall)
  assert.equal(state.kills, 2)
  assert.equal(state.reward, 2)
  assert.ok(state.grenades > 1)
  const remaining = state.grenades
  game.fire(shot)
  assert.equal(state.kills, 2)
  assert.equal(state.grenades, remaining)
  assert.equal(state.ammo, ammo)
  step(game, 1)
  assert.equal(state.blast.time, 0)
  assert.equal(state.grenades, remaining)
})

test('a wall impact only reaches enemies on the near side, even during boost', () => {
  const game = launch(pointsPerGrade)
  const { state } = game
  const [x, , z] = kiosks.adNorth
  const [near, behind] = crowd(game, [x + 1.4, z - 1], [x, z + 1])
  state.boost = 2
  const before = state.grenades
  game.fire(sky)
  game.fire(aim(x, z - 3, 1))
  assert.ok(near.fall && !behind.fall)
  assert.equal(state.grenades, before - 1)
  assert.equal(launch(state.bank, undefined, state.grenades).state.grenades, before - 1)
})

test('floor impacts use the last charge and leave a usable pistol across retries', () => {
  const game = launch(pointsPerGrade, undefined, 1)
  const { state } = game
  const initial = state.weapon
  const [near, far] = crowd(game, [-1, -17], [1, -9])
  game.fire(sky)
  game.fire(new Ray(sky.origin.clone(), new Vector3(0, -0.5, 1).normalize()))
  assert.ok(near.fall && !far.fall)
  assert.equal(state.grenades, 0)
  assert.equal(state.weapon, initial)
  const replay = launch(state.bank, undefined, state.grenades)
  replay.fire(sky)
  assert.notEqual(replay.state.weapon, initial)
  replay.fire(sky)
  assert.equal(replay.state.weapon, initial)
  assert.equal(replay.state.grenades, 0)
  crowd(replay, [player.x, player.z + 3])
  replay.fire(aim(player.x, player.z))
  assert.equal(replay.state.kills, 1)
})

test('a blast interrupts attackers and a new streak bonus makes a reloading pistol immediately usable', () => {
  const game = launch(pointsPerGrade)
  const { state } = game
  const empty = state.ammo
  for (let i = 0; i < empty; ++i) {
    game.fire(aim(player.x, player.z, 4))
    step(game, state.shotTime + 0.01)
  }
  assert.ok(state.reload)
  const [attacker] = crowd(game, [1, -19], [2, -18], [0, -18], [-1, -18], [1, -17], [1, -10])
  attacker.attack = attackTime / 2
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  assert.equal(attacker.attack, 0)
  assert.ok(state.boost > 0)
  const before = state.kills
  game.fire(sky)
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  assert.equal(state.kills, before + 1)
})

test('grenades fire more than ten times in a row, refill only on a level-up even during boost, then fall back to the pistol', () => {
  const game = launch(2 * pointsPerGrade - 1)
  const { state } = game
  const { zombies } = state
  const template = { ...zombies[0] }
  const full = state.grenades
  const pistol = state.weapon
  const floor = new Ray(sky.origin.clone(), new Vector3(0, -0.5, 1).normalize())
  // A tight pack in the lane, plus one far walker that keeps the wave from ending.
  const pack = (n) => {
    zombies.length = 0
    for (let i = 0; i <= n; i++) {
      const [x, z] =
        i < n ? [player.x + ((i % 5) - 2) * 0.4, player.z + 3 + Math.floor(i / 5) * 0.4] : [player.x, player.z + 11]
      zombies.push({ ...template, id: -1 - i, x, z, size: 1, speed: 0, health: 1, attack: 0, hit: 0, fall: 0 })
    }
  }
  let refillInBoost = false
  game.fire(sky)
  // Wave 1 alone cannot supply three level-ups, so each volley places its own pack.
  for (const n of [0, 0, 1, 0, 0, 10, 0, 0, 10, 0, 0, 0]) {
    const { grade, grenades, kills, boost } = state
    pack(n)
    game.fire(n ? aim(player.x, player.z) : floor)
    assert.equal(state.kills - kills, n)
    assert.equal(state.grenades, state.grade > grade ? full : grenades - 1)
    assert.ok(state.grenadeChange.spent)
    assert.equal(grenades - 1 + state.grenadeChange.added, state.grenades)
    refillInBoost ||= boost > 0 && state.grade > grade
    step(game, blastTime)
  }
  assert.ok(refillInBoost)
  assert.equal(state.grenades, 0)
  assert.equal(state.weapon, pistol)
})

test('pause freezes movement, pending attacks, stock, blast, bonus and timers without catching up on resume', () => {
  const game = launch(pointsPerGrade)
  const { state } = game
  const [, enemy] = crowd(game, [1, -17], [1, -9])
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  enemy.attack = attackTime / 2
  state.boost = 2
  game.togglePause()
  assert.ok(state.paused)
  const frozen = JSON.stringify(state)
  game.fire(sky)
  game.fire(aim(player.x, player.z))
  assert.equal(game.tick(player, 80, -1), false)
  assert.equal(JSON.stringify(state), frozen)
  const left = state.blast.time
  game.togglePause()
  game.tick(player, 1 / 60)
  assert.ok(!state.paused && state.blast.time > 0 && state.blast.time < left)
  assert.equal(state.over, 0)
})

// Empty the first two crowds and let the game handle the intermissions and reinforcements.
function thirdWave(bank = 0) {
  const game = launch(bank)
  const { state } = game
  for (let i = 0; i < 2; i++) {
    assert.ok(!state.zombies.some((z) => z.kind === 'armored' || z.kind === 'dasher'))
    state.zombies.length = 0
    step(game, 1 / 60)
    step(game, state.intermission + 0.1)
  }
  state.intro = 0
  return game
}

test('from wave three the dasher covers twice the distance of the runner pack, allowing for individual speeds', () => {
  const game = thirdWave()
  const { zombies } = game.state
  const dasher = zombies.find((z) => z.kind === 'dasher')
  const runners = zombies.filter((z) => z.kind === 'runner')
  assert.ok(dasher && runners.length)
  function travel(z) {
    zombies.splice(0, zombies.length, z)
    z.x = player.x
    z.z = player.z + 8
    const start = z.z
    step(game, 0.5)
    return start - z.z
  }
  const runs = runners.map(travel)
  const dash = travel(dasher)
  assert.ok(dash > 0 && dash / 2 >= Math.min(...runs) && dash / 2 <= Math.max(...runs))
})

test('the armored enemy locks from five times walking reach, loses sight behind cover and strikes sooner', () => {
  const game = thirdWave()
  const { state } = game
  const armored = state.zombies.find((z) => z.kind === 'armored')
  const walker = state.zombies.find((z) => z.kind === 'walker')
  assert.ok(armored && walker)
  function reach(z) {
    state.zombies.splice(0, state.zombies.length, z)
    Object.assign(z, { x: player.x, z: player.z + 8, speed: 0 })
    while (!z.attack && z.z > player.z) {
      z.z -= 0.05
      game.tick(player, 1 / 60)
    }
    assert.ok(z.attack)
    return z.z - player.z
  }
  const near = reach(walker)
  const far = reach(armored)
  assert.ok(Math.abs(far - near * 5) < 0.25)
  const [x, , z] = kiosks.adNorth
  Object.assign(armored, { x, z: z + 1 })
  step(game, attackTime, { x, y: 0, z: z - 2 })
  assert.equal(armored.attack, 0)
  Object.assign(armored, { x: player.x, z: player.z + far })
  step(game, attackTime - 0.1)
  assert.ok(state.over)
})

test('a full-health armored enemy needs two ordinary blade hits even after leveling up mid-wave', () => {
  const game = thirdWave(pointsPerGrade * 4)
  const { state } = game
  const armored = state.zombies.find((z) => z.kind === 'armored')
  assert.ok(armored)
  state.zombies.splice(0, state.zombies.length, armored)
  Object.assign(armored, { x: player.x, z: player.z + 2 })
  state.bank += pointsPerGrade * 10
  state.weapon = 'blade'
  step(game, 0.1)
  assert.ok(armored.attack)
  game.fire(aim(player.x, player.z))
  assert.ok(!armored.attack && armored.health > 0 && armored.health < armored.maxHealth)
  assert.equal(state.kills, 0)
  step(game, slashTime)
  game.fire(aim(player.x, player.z))
  assert.ok(armored.fall)
  assert.equal(state.kills, 1)
})

test('on the next wave titans tower over brutes, survive a blast and only award a point on defeat', () => {
  const game = launch(pointsPerGrade * 2 - 1)
  const { state } = game
  assert.ok(!state.zombies.some((z) => z.kind === 'titan'))
  crowd(game, [player.x, player.z + 3])
  game.fire(aim(player.x, player.z))
  step(game, 4)
  const titan = state.zombies.find((z) => z.kind === 'titan')
  const brute = state.zombies.find((z) => z.kind === 'brute')
  assert.ok(titan && brute && titan.size > brute.size && titan.health > brute.health)
  state.zombies.splice(0, state.zombies.length, titan)
  Object.assign(titan, { x: player.x, z: player.z + 4, speed: 0 })
  const before = state.bank
  game.fire(sky)
  const shot = aim(player.x, player.z)
  game.fire(shot)
  assert.ok(titan.health > 0 && titan.health < titan.maxHealth && !titan.fall)
  assert.equal(state.bank, before)
  for (let i = 0; i < 2 && !titan.fall; i++) {
    step(game, blastTime)
    game.fire(shot)
  }
  assert.ok(titan.fall)
  assert.equal(state.bank, before + 1)
})
