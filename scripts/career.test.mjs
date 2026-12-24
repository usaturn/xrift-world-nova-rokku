import test from 'node:test'
import assert from 'node:assert/strict'
import { openCareer } from '../src/cannonball/careerStorage.ts'
import { freshProfile, settle } from '../src/cannonball/records.ts'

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
  assert.deepEqual(player.value, settle(settle(stored, first), second))
  assert.deepEqual(local, player.value)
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
