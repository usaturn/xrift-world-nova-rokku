import test from 'node:test'
import assert from 'node:assert/strict'
import { arrival, kiosks, walls } from '../src/layout.ts'
import { score } from '../src/music.ts'

test('walk from spawn to both bankside lookouts, each terminal, the club and passage without falling', () => {
  const floors = walls.filter((w) => w[1] < 0),
    obstacles = walls.filter((w) => w[1] >= 0)
  const radius = 0.4
  const inside = ([cx, , cz, w, , d], x, z, r) => Math.abs(x - cx) < w / 2 + r && Math.abs(z - cz) < d / 2 + r
  const reached = new Set()
  const queue = [[arrival[0], arrival[2]]]
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i]
    const key = Math.round(x * 5) + ',' + Math.round(z * 5)
    if (reached.has(key) || obstacles.some((b) => inside(b, x, z, radius))) continue
    assert.ok(
      floors.some((b) => inside(b, x, z, 0.001)),
      'unprotected edge at ' + key,
    )
    reached.add(key)
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      queue.push([x + 0.2 * a, z + 0.2 * b])
  }
  for (const [x, , z] of [
    ...Object.values(kiosks),
    [-8, 0, 15],
    [8, 0, 15],
    [-9, 0, -2],
    [9, 0, -2],
    [0, 0, -26],
  ]) {
    assert.ok(
      [...reached].some((key) => {
        const [a, b] = key.split(',').map(Number)
        return Math.hypot(a / 5 - x, b / 5 - z) < 1.15
      }),
      'inaccessible ' + x + ',' + z,
    )
  }
})

test('the live mix produces an audible change and does not clip', () => {
  const { backing, vocal } = score(22050)
  let energy = 0,
    peak = 0
  for (let i = 0; i < backing.length; i++) {
    const mixed = backing[i] + vocal[i]
    peak = Math.max(peak, Math.abs(mixed))
    energy += vocal[i] ** 2
  }
  assert.ok(energy / backing.length > 0.0001)
  assert.ok(peak > 0 && peak < 1)
})

test('the federated entry can actually resolve the world with host-provided modules', async () => {
  const { get, init } = await import('../dist/remoteEntry.js')
  const shared = {}
  for (const name of [
    'react',
    'react/jsx-runtime',
    'three',
    '@react-three/fiber',
    '@react-three/rapier',
    '@xrift/world-components',
    'three/addons/loaders/GLTFLoader.js',
  ]) {
    shared[name] = {
      '1.0.0': { get: async () => () => (name === '@xrift/world-components' ? {} : import(name)) },
    }
  }
  init(shared)
  const factory = await get('./World')
  assert.equal(typeof factory().World, 'function')
})
