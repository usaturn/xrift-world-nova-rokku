import test from 'node:test'
import assert from 'node:assert/strict'
import { openCareer } from '../src/cannonball/careerStorage.ts'
import { jobIds } from '../src/cannonball/jobs.ts'
import { discoveries } from '../src/cannonball/discoveries.ts'
import { baseSetup, freshProfile, readProfile, selectJob, selectStyle, settle, stealthTitle, thresholds } from '../src/cannonball/records.ts'

function memory(value) {
  return {
    value,
    async get() { return this.value },
    async set(_, next) { this.value = structuredClone(next) },
  }
}

const race = (ms, gate) => ({
  earned: 120,
  race: { divisions: ['ANY%'], times: { total: ms, gates: [gate], sectors: [gate, ms - gate] } },
})
const entry = { name: 'driver', id: 'me', category: 'ANY%', ms: 9400 }
const offline = async () => { throw new Error('offline') }

test('successive retries while loading keep old rewards, new achievements and independent sector improvements', async () => {
  const deferred = Promise.withResolvers()
  const player = memory()
  player.get = () => deferred.promise
  let local
  const session = openCareer(player, memory(), entry.id, 1, current => { local = current })
  const first = { ...race(9400, 4800), completed: 'eco' }
  const second = { ...race(9500, 4600), completed: 'chain' }
  const old = { ...race(9800, 5400), earned: 510, completed: 'quiet' }
  const a = session.record(first, [entry])
  const b = session.record(second, [{ ...entry, ms: second.race.times.total }])
  assert.deepEqual(local.jobs, [first.completed, second.completed])
  const stored = settle(freshProfile(), old)
  deferred.resolve(stored)
  await Promise.all([a, b])
  const { unread, ...saved } = player.value
  assert.deepEqual(saved, settle(settle(stored, first), second))
  assert.deepEqual(local, saved)
  assert.deepEqual(new Set(unread), discoveries(stored, local).marks)
})

test('an unread profile stays untouched, and a missed ranking retries even on a non-finish', async () => {
  const old = settle(freshProfile(), { earned: 500 })
  const player = memory(old)
  const shared = memory()
  const read = player.get, publish = shared.set
  player.get = offline
  shared.set = offline
  const session = openCareer(player, shared, entry.id, 1, () => {})
  await session.record(race(entry.ms, 3600), [entry])
  assert.equal(player.value, old)
  player.get = read
  await session.record({ earned: 60, completed: 'gold' }, [])
  assert.equal(player.value.high, old.high)
  assert.equal(player.value.best[entry.category].total, entry.ms)
  assert.ok(player.value.jobs.includes('gold'))
  shared.set = publish
  player.set = offline
  await session.record({ earned: 710 }, [])
  assert.deepEqual(shared.value, [entry])
  player.set = memory().set
  await session.record({ earned: 0 }, [])
  assert.ok(player.value.high > old.high)
})

test('a page acknowledged during the initial read stays read when the saved career arrives', async () => {
  const deferred = Promise.withResolvers()
  const player = memory()
  player.get = () => deferred.promise
  let badges
  const visit = openCareer(player, memory(), entry.id, 1, (_, __, marks) => { badges = marks })
  const save = visit.record({ earned: thresholds.B, escapedTumbler: true }, [])
  visit.read('modes')
  const before = badges
  assert.ok(before.size > 0)
  deferred.resolve(freshProfile())
  await save
  assert.deepEqual(badges, before)
  assert.deepEqual(new Set(player.value.unread), before)
})

test('guest progress is usable locally without reading or writing another player’s save', async () => {
  const old = settle(freshProfile(), { earned: 470 })
  const player = memory(old), shared = memory()
  let local
  const guest = openCareer(player, shared, undefined, 1, current => { local = current })
  const finish = race(entry.ms, 3400)
  await guest.record(finish, [entry])
  assert.equal(local.high, finish.earned)
  assert.equal(player.value, old)
  assert.equal(shared.value, undefined)
})

test('previewing locked drives and jobs keeps the current selection intact', () => {
  const rookie = freshProfile()
  assert.equal(selectJob(rookie, baseSetup, 'eco'), baseSetup)
  const qualified = settle(rookie, { earned: thresholds.A })
  const order = selectJob(qualified, baseSetup, 'eco')
  assert.ok(order.job)
  assert.equal(selectJob(qualified, order, 'army'), order)
  assert.equal(selectStyle(qualified, order, 'duel'), order)
  const veteran = settle(qualified, { earned: thresholds.NEURO })
  assert.equal(selectStyle(veteran, order, 'reverse'), order)
  assert.equal(selectStyle(veteran, order, 'fessler'), order)
})

test('switching drives keeps compatible orders and accepting one from pursuit selects the right car', () => {
  const profile = { ...freshProfile(), escapedTumbler: true, high: thresholds.NEURO, jobs: jobIds, titles: ['雷鳴を超えし者'] }
  const setup = { ...baseSetup, paint: 1, remix: true }
  const order = selectJob(profile, setup, 'eco')
  const duel = selectStyle(profile, order, 'duel')
  const city = selectStyle(profile, duel, 'fessler')
  assert.equal(city.job, order.job)
  assert.deepEqual(selectStyle(profile, city, 'normal'), order)
  const pursuit = selectStyle(profile, city, 'reverse')
  assert.equal(pursuit.job, undefined)
  assert.deepEqual(selectJob(profile, pursuit, order.job), order)
  assert.equal(selectJob(profile, pursuit), pursuit)
  const army = selectJob(profile, pursuit, 'army')
  assert.equal(army.style, duel.style)
  assert.ok(army.job)
  assert.deepEqual(selectStyle(profile, army, 'duel'), army)
  assert.deepEqual(selectStyle(profile, army, 'normal'), { ...setup, job: undefined })
  assert.deepEqual(selectJob(profile, army), { ...duel, job: undefined })
})

test('a first zero-copper settlement unlocks the menu for this player across visits only', async () => {
  const player = memory(), shared = memory()
  let local
  const first = openCareer(player, shared, entry.id, 1, profile => { local = profile })
  assert.equal(local.played, false)
  await first.record({ earned: 0 }, [])
  assert.equal(local.played, true)
  first.close()

  const returning = openCareer(player, shared, entry.id, 1, profile => { local = profile })
  let other
  const newcomer = openCareer(memory(), shared, 'another player', 1, profile => { other = profile })
  await Promise.resolve()
  assert.equal(local.played, true)
  assert.equal(other.played, false)
  returning.close()
  newcomer.close()
})

test('a shorter streak on a later visit preserves the stealth title and best consecutive gates', async () => {
  const previous = { high: thresholds.A, jobs: ['eco'] }
  const player = memory(previous)
  const run = { earned: 30, stealthBest: 4, titles: [stealthTitle] }
  const visit = () => openCareer(player, memory(), entry.id, run.stealthBest, () => {})
  const first = visit()
  await first.record(run, [])
  first.close()
  const next = visit()
  await next.record({ earned: 50, stealthBest: run.stealthBest - 1 }, [])
  next.close()
  const saved = readProfile(player.value, run.stealthBest)
  assert.equal(saved.stealthBest, run.stealthBest)
  assert.deepEqual(saved.titles, run.titles)
  assert.deepEqual(saved.jobs, previous.jobs)
})

test('legacy settlements include complete zero-copper saves but exclude empty and corrupt records', () => {
  function legacy(result) {
    const { played, escapedTumbler, trueEnding, ...old } = settle(freshProfile(), result)
    return old
  }
  const zero = legacy({ earned: 0 })
  assert.ok(readProfile(zero, 1).played)
  assert.ok(readProfile(legacy(race(9600, 3900)), 1).played)
  assert.equal(readProfile(freshProfile(), 1).played, false)
  assert.equal(readProfile({}, 1).played, false)
  assert.equal(readProfile({ ...zero, best: { 'ANY%': { total: -1 } } }, 1).played, false)
})

test('escaping the Dark Tumbler persists independently of rank and the army job also requires A', async () => {
  const player = memory()
  const first = openCareer(player, memory(), entry.id, 1, () => {})
  await first.record({ earned: thresholds.A - 1, escapedTumbler: true }, [])
  await first.record({ earned: 0 }, [])
  first.close()
  const driver = readProfile(player.value, 1)
  assert.equal(selectStyle(driver, baseSetup, 'duel').style, 'duel')
  assert.equal(selectJob(driver, baseSetup, 'army'), baseSetup)
  const qualified = settle(driver, { earned: thresholds.A })
  assert.equal(selectJob(qualified, baseSetup, 'army').style, 'duel')
})

test('prior ranks and Narukami achievements keep their own rewards without unlocking the duel', () => {
  const old = { high: thresholds.S, titles: ['雷鳴を超えし者'], jobs: ['army'] }
  const other = readProfile(old, 1)
  assert.equal(selectStyle(other, baseSetup, 'duel'), baseSetup)
  assert.equal(selectJob(other, baseSetup, 'army'), baseSetup)
  assert.equal(selectStyle(other, baseSetup, 'reverse').style, 'reverse')
  assert.deepEqual(other.jobs, old.jobs)
  const corrupt = readProfile({ ...old, escapedTumbler: 'true' }, 1)
  assert.equal(selectStyle(corrupt, baseSetup, 'duel'), baseSetup)
})

test('the principality finale survives later drives independently of the Narukami ending and the time board', () => {
  const escape = settle(freshProfile(), { ...race(9200, 3600), ending: 'escape' })
  assert.equal(escape.trueEnding, false)
  const finale = settle(escape, { earned: 120, ending: 'true' })
  const later = settle(finale, race(9500, 3200))
  assert.ok(readProfile(structuredClone(later), 1).trueEnding)
})

test('legacy finale progress migrates only from valid true-ending splits', () => {
  const { times } = race(9600, 3800).race
  const old = { best: { 'TRUE END RTA': times } }
  assert.ok(readProfile(old, 1).trueEnding)
  assert.equal(readProfile(old, 2).trueEnding, false)
})

test('the last order and the high score can open the gate together or in either order, once', () => {
  const partial = { ...freshProfile(), high: thresholds.A, jobs: jobIds.slice(1), escapedTumbler: true }
  const order = { completed: jobIds[0], earned: 0 }
  const rank = { earned: thresholds.NEURO }
  const both = { ...order, ...rank }
  for (const [first, last] of [[order, rank], [rank, order], [{ earned: 0 }, both]]) {
    const before = settle(partial, first)
    const after = settle(before, last)
    assert.ok(!discoveries(partial, before).gate)
    const changes = discoveries(before, after)
    assert.ok(changes.gate)
    assert.equal(changes.marks.has('orders/' + order.completed), !!last.completed)
    assert.ok(changes.notices.length > 1)
    const again = discoveries(after, settle(after, both))
    assert.equal(again.notices.length, 0)
    assert.equal(again.marks.size, 0)
  }
})

test('new badges survive a visit, clearing one page leaves others, and repeats do not restore them', async () => {
  const player = memory(settle(freshProfile(), { earned: thresholds.C }))
  let unread
  const visit = () => openCareer(player, memory(), entry.id, 1, (_, __, marks) => { unread = marks })
  const first = visit()
  const result = { ...race(entry.ms, 3800), earned: thresholds.A, escapedTumbler: true }
  await first.record(result, [])
  assert.ok(unread.has('modes/duel'))
  assert.ok(!unread.has('garage/paint'))
  await first.read('modes')
  first.close()
  const second = visit()
  await second.record(result, [])
  assert.ok(!unread.has('modes/duel'))
  assert.ok(unread.has('garage/music'))
  assert.ok(unread.has('orders/army'))
  await second.read('orders')
  await second.record({ earned: 0, completed: 'army' }, [])
  assert.ok(unread.has('orders/army'))
})
