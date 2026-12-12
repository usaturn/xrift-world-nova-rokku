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

test('all district meshes have finite coordinates and valid surface indices', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    define: { __ROKKU_MEDIA__: '{}' },
  })
  try {
    const { district } = await vite.ssrLoadModule('/src/street.ts')
    const batches = district()
    for (const [name, geo] of Object.entries(batches)) {
      const vertices = geo.getAttribute('position').count
      assert.ok(vertices > 0, name)
      for (const key of ['position', 'color', 'uv']) {
        const attr = geo.getAttribute(key)
        assert.equal(attr.count, vertices, name)
        assert.ok(attr.array.every(Number.isFinite), name + '/' + key)
      }
      assert.equal(geo.index.count % 3, 0, name)
      assert.ok(geo.index.array.every((index) => index < vertices), name)
      geo.dispose()
    }
  } finally {
    await vite.close()
  }
})

test('the grove is culled facing uptown and restored facing the river or entering stereo', async () => {
  const { BoxGeometry, Matrix4, PerspectiveCamera } = await import('three')
  const { visibility } = await import('../src/visibility.ts')
  const grove = new BoxGeometry(115, 30, 52).translate(29, 14, 67)
  const local = new Matrix4()
  const camera = new PerspectiveCamera(65, 1.6, 0.05, 600)
  camera.position.set(...arrival)
  const clip = visibility({ grove })
  function look(z, stereo = false) {
    camera.lookAt(0, 1, z)
    camera.updateMatrixWorld()
    clip(camera.matrixWorldInverse, camera.projectionMatrix, local, stereo)
    return grove.drawRange.count
  }
  assert.equal(look(-20), 0)
  assert.ok(look(50) > 0)
  assert.equal(look(-20), 0)
  assert.ok(look(-20, true) > 0)
  grove.dispose()
})
