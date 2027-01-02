import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { arrival, clothingShop, kiosks, machines, poles, shopCenter, stationEntrance, walls } from '../src/layout.ts'
import { duration, score } from '../src/music.ts'
import { createNight } from '../src/harpo/night.ts'
import { pointsPerGrade } from '../src/harpo/grades.ts'
import { currentLine, firstVisit, stories, talk } from '../src/rumors/dialogue.ts'
import { people } from '../src/rumors/people.ts'

test('each passerby alternates independently on contact, never on a speech timeout', () => {
  let visit = firstVisit
  const openings = new Map()
  for (const person of Object.keys(people)) {
    visit = talk(visit, person)
    openings.set(person, currentLine(visit.page)[1])
    visit = talk(visit, 'next')
    assert.equal(visit.page, null)
  }
  for (const [person, first] of openings) {
    visit = talk(visit, person)
    assert.notEqual(currentLine(visit.page)[1], first)
    assert.equal(currentLine(talk(firstVisit, person).page)[1], first)
    visit = talk(visit, person)
    assert.equal(currentLine(visit.page)[1], first)
    visit = talk(visit, 'close')
  }
})

test('street conversations unlock for one visit, replay and leave the ordering cycle available', () => {
  let visit = firstVisit
  const act = (action) => {
    visit = talk(visit, action)
    return visit.page
  }
  assert.equal(act('baker'), null)
  for (let i = 0; i < 3; i++) assert.equal(act('order'), null)
  assert.equal(act('baker'), null)
  const first = act('order')
  assert.ok(first)
  assert.notDeepEqual(act('baker'), first)
  act('close')
  assert.equal(act('order'), null)
  assert.deepEqual(act('baker'), first)
  const automaticReply = act('exchange')
  const conversation = act('exchange')
  assert.notDeepEqual(automaticReply, conversation)
  assert.ok(conversation)
  act('close')
  assert.deepEqual(act('exchange'), conversation)
  act('close')
  assert.equal(act('eye'), null)
  act('examined')
  const record = act('eye')
  assert.ok(record)
  for (const _ of stories.eye) act('next')
  assert.equal(visit.page, null)
  assert.deepEqual(act('eye'), record)
  assert.equal(talk(firstVisit, 'eye').page, null)
})

test('walk from spawn to the lookouts, terminals, club, passage and shops without falling', () => {
  const floors = walls.filter((w) => w[1] < 0),
    obstacles = walls.filter((w) => w[1] >= 0 && w[1] - w[4] / 2 < 2)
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
  // Keep the last stretch of pavement to both ticket gates clear. The steps themselves are closed.
  const [cx, , cz, width, , depth] = stationEntrance
  const reach = width / 2 - radius
  const gate = cz + depth / 2
  for (let x = Math.ceil((cx - reach) * 5); x <= (cx + reach) * 5; x++) {
    for (let z = Math.ceil((gate + radius) * 5); z <= (gate + 2.5) * 5; z++) {
      const key = x + ',' + z
      assert.ok(reached.has(key), 'blocked approach to ticket gate at ' + key)
    }
  }
  // Walk through the doorway to within arm’s length of the calibration lens.
  assert.ok(reached.has([-6.6 * 5, -20 * 5].join(',')), 'blocked optical workshop')
  assert.ok(reached.has([6.6 * 5, 10 * 5].join(',')), 'blocked guitar shop')
  assert.ok(reached.has([4.8 * 5, 7.6 * 5].join(',')), 'blocked pavement beside the guitar display')
  for (const [x, z] of machines) {
    // Stand square to the cabinet at arm's length and approach either side of the display.
    for (const offset of [-0.55, 0, 0.55]) {
      const key = Math.round((x - Math.sign(x) * 1.5) * 5) + ',' + Math.round((z + offset) * 5)
      assert.ok(reached.has(key), 'blocked vending machine at ' + key)
    }
  }
  for (const [x, , z] of [
    ...Object.values(kiosks),
    [-8, 0, 15],
    [8, 0, 15],
    [-9, 0, -2],
    [9, 0, -2],
    [11.5, 0, -2],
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

test('rock loops are distinct, stereo, and leave headroom for the live guitar', () => {
  const rate = 16000
  const { backing, lead, arcade } = score(rate)
  for (const track of [backing, lead, arcade]) {
    assert.equal(track.length, 2 * rate * duration)
    assert.ok(track.every(Number.isFinite))
  }
  let energy = 0,
    peak = 0,
    difference = 0
  for (let i = 0; i < backing.length; i++) {
    const mixed = backing[i] + (lead[i] * 0.82) / 0.59
    peak = Math.max(peak, Math.abs(mixed), Math.abs(arcade[i]))
    energy += lead[i] ** 2
    difference += (arcade[i] - backing[i]) ** 2
  }
  assert.ok(difference / backing.length > 0.001)
  assert.ok(energy / backing.length > 0.0001)
  assert.ok(peak > 0 && peak < 1)
  for (const part of ['street', 'lead', 'arcade']) assert.ok(readFileSync('dist/band/' + part + '.mp3').length > 100000)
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

async function worldServer(local = {}, options = {}) {
  const { createServer } = await import('vite')
  return createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    define: { __ROKKU_MEDIA__: JSON.stringify(local), __STREAM_MUSIC__: '{}' },
    ...options,
  })
}

test('each Ghost Gate grants enough time to cruise to the next gate or the finish', async (t) => {
  const vite = await worldServer()
  t.after(() => vite.close())
  const { createRun, tuning } = await vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course } = await vite.ssrLoadModule('/src/cannonball/course.ts')
  for (const [i, gate] of course.checkpoints.entries()) {
    const run = createRun(course, 0, undefined, () => {}, { from: gate.s - 20, random: () => 0.5 })
    run.begin()
    const { view } = run
    const before = view.clock
    for (let tick = 0; tick < (before + tuning.countdown) / 0.05 && view.next === i && run.ended < 0; tick++) {
      run.tick(0.05, { forward: 0, right: 0, nitro: false, look: null })
    }
    assert.equal(view.next, i + 1)
    const awarded = view.clock + view.elapsed - before
    const to = course.checkpoints[i + 1]?.s ?? course.length
    assert.ok(awarded * tuning.cruise >= to - gate.s, `Ghost Gate at ${gate.s} leaves a shortfall before ${to}`)
  }
})

test('a full nitro tank powers sixteen separate boosts and refuses the next tap', async (t) => {
  const vite = await worldServer()
  t.after(() => vite.close())
  const { createRun, refillNitro } = await vite.ssrLoadModule('/src/cannonball/run.ts')
  const { nitroLook } = await vite.ssrLoadModule('/src/cannonball/hudArt.ts')
  const { course } = await vite.ssrLoadModule('/src/cannonball/course.ts')
  // Keep the tank free of gate rewards, slipstream and near misses between taps.
  const road = { ...course, checkpoints: [], events: [], cuts: [], startClock: 120 }
  const run = createRun(road, 0, undefined, () => {}, { random: () => 0.5 })
  const { view } = run
  function tick() {
    for (const car of run.cars) car.active = false
    run.tick(0.05, { forward: 1, right: 0, nitro: false, look: null })
  }
  run.begin()
  for (let frame = 0; frame < 100 && view.phase === 'countdown'; frame++) tick()
  refillNitro(view, 1, '満タン')
  for (let i = 0; i < 16; i++) {
    assert.equal(nitroLook(view, run.t).shots, 16 - i)
    run.action()
    assert.ok(view.boosting, `tap ${i + 1} did not ignite`)
    for (let frame = 0; frame < 100 && view.boosting; frame++) tick()
    assert.ok(!view.boosting)
  }
  assert.equal(view.phase, 'race')
  assert.equal(view.nitro, 0)
  run.action()
  assert.ok(!view.boosting)
})

async function cabinet(t, search) {
  const { createElement: h, Children } = await import('react')
  const { createRoot, flushSync } = await import('@react-three/fiber')
  const vite = await worldServerWithSdk()
  const root = createRoot({})
  const previous = globalThis.window
  t.after(async () => {
    root.unmount()
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
    await vite.close()
  })
  const sdk = await vite.ssrLoadModule('@xrift/world-components')
  const { useHarpo } = await vite.ssrLoadModule('/src/harpo/Harpo.tsx')
  const xr = { isPresenting: false, addEventListener() {}, removeEventListener() {} }
  await root.configure({ frameloop: 'never', gl: { render() {}, setSize() {}, setPixelRatio() {}, xr } })
  globalThis.window = { location: new URL('http://localhost/' + search) }
  let controls, updateStars
  function Cabinet() {
    const { arcade, updateStars: light } = useHarpo(false, [0, 0, 0], 1)
    updateStars = light
    controls = Children.toArray(arcade.props.children).find(({ props }) => props.start || props.finish).props
    return null
  }
  let tree = h(sdk.UsersProvider, { value: {} }, h(Cabinet))
  for (const service of ['InstanceEvent', 'WorldStorage', 'ServerClock'])
    tree = h(sdk[service + 'Provider'], { value: sdk['createDefault' + service + 'Implementation']() }, tree)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  root.render(h(sdk.TeleportProvider, { value: { teleport() {} } }, tree))
  return {
    vite,
    get controls() { return controls },
    light: (...steps) => flushSync(() => {
      for (const indices of steps) updateStars(new Set(indices))
    }),
    act: fn => flushSync(() => fn(controls)),
  }
}

test('ordinary steps leave the cabinet alone, but switching games picks up the lit stars', async (t) => {
  const shop = await cabinet(t, '')
  const { stars } = await shop.vite.ssrLoadModule('/src/stars.ts')
  shop.act(() => {}) // Flush the initial score and career loads before stepping.
  const { games, index } = shop.controls
  const other = games.findIndex((_, i) => i !== index)
  const indices = stars.flatMap((star, i) => star.name === games[other].guard.artist ? [i] : [])
  const before = shop.controls
  shop.light(indices.slice(0, 1))
  assert.ok(shop.controls === before, 'an ordinary step re-rendered the cabinet')
  shop.light(indices)
  shop.act(c => c.choose(other))
  const mode = shop.controls.mode
  assert.ok(mode)
  shop.act(c => c.start())
  shop.light([])
  assert.equal(shop.controls.mode, mode)
  shop.act(c => c.finish(0))
  assert.equal(shop.controls.mode, undefined)
  shop.light(indices, [])
  assert.equal(shop.controls.mode, undefined, 'the last change before the next frame must win')
})

const airportRace = { divisions: ['ANY%'], times: { total: 9000, gates: [], sectors: [9000] } }

test('the first finish changes the opening on retry until the player chooses another track', async (t) => {
  const shop = await cabinet(t, '?harpo=kaze')
  const { paintMenu } = await shop.vite.ssrLoadModule('/src/harpo/menu.ts')
  const { createRun } = await shop.vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course } = await shop.vite.ssrLoadModule('/src/cannonball/course.ts')
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  const music = () => paintMenu({ ...shop.controls.career, page: 'garage' }).buttons.find(b => b.id === 'music')
  function remix() {
    const { bank, profile, setup } = shop.controls
    return createRun(course, bank, undefined, () => {}, { profile, setup }).view.setup.remix
  }
  shop.act(c => c.start())
  shop.act(c => c.report({ earned: 120, reason: 'timeup' }, false))
  assert.equal(music(), undefined)
  shop.act(c => c.start())
  shop.act(c => c.report({ earned: 40, reason: 'goal', race: airportRace }, true))
  assert.ok(remix())
  shop.act(c => c.report({ earned: 0, reason: 'quit' }, false))
  shop.act(() => music().act())
  shop.act(c => c.start())
  assert.ok(!remix())
})

test('the star mode stays on the storefront after a finish, even with no matching stars', async (t) => {
  const shop = await cabinet(t, '?harpo=kaze')
  const { paintPoster } = await shop.vite.ssrLoadModule('/src/harpo/poster.ts')
  const { posterLayout } = await shop.vite.ssrLoadModule('/src/harpo/howto.ts')
  const { cannonballModeInfo } = await shop.vite.ssrLoadModule('/src/stars.ts')
  shop.act(c => c.start())
  shop.act(c => c.report({ earned: 100, race: airportRace }, false))
  const { games, index, career, scores, bank } = shop.controls
  const game = games[index]
  const art = createCanvas(1, 1)
  const previous = globalThis.document
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  for (const portrait of [false, true]) {
    const layout = posterLayout(portrait, career.profile.played)
    assert.ok(layout.menu)
    const { band } = layout
    for (const r of [layout.strip, layout.start, ...Object.values(layout.menu)]) {
      assert.ok(r.x + r.w <= band.x || band.x + band.w <= r.x || r.y + r.h <= band.y || band.y + band.h <= r.y)
    }
    function labels(mode) {
      const canvas = createCanvas(1, 1)
      globalThis.document = { createElement: () => canvas }
      const pen = canvas.getContext('2d')
      const lines = []
      pen.fillText = (label, x, y) => {
        const point = pen.getTransform().transformPoint({ x, y })
        if (point.x >= band.x && point.x < band.x + band.w && point.y >= band.y && point.y < band.y + band.h)
          lines.push(label)
      }
      paintPoster(game, art, undefined, scores, bank, portrait, layout, mode, games, [], index, career.setup, career.profile)
      return lines
    }
    const [mode, info] = Object.entries(cannonballModeInfo)[0]
    const active = labels(mode)
    const idle = labels(undefined)
    assert.ok(active.includes(info.name))
    assert.ok(idle.some(label => active.includes(label)))
    assert.ok(idle.some(label => !active.includes(label)))
    assert.ok(!idle.includes(info.name))
  }
})

test('Cannonball keeps the requested preview mode when restarting from the cabinet', async (t) => {
  const shop = await cabinet(t, '?cannonball=tumbler&mode=invincible')
  shop.act(c => c.start())
  shop.act(c => c.finish(0))
  // Leaving a manual launch before the delayed auto-start must keep us at the cabinet.
  shop.act(() => t.mock.timers.tick(3000))
  assert.ok(shop.controls.start)
  const { index, games } = shop.controls
  shop.act(c => c.choose(games.findIndex((game) => game.id !== 'cannonball')))
  assert.equal(shop.controls.mode, undefined, 'the preview must not affect another game')
  shop.act(c => c.choose(index))
  const advertised = shop.controls.mode
  shop.act(c => c.start())
  assert.equal(shop.controls.mode, window.location.searchParams.get('mode'))
  assert.equal(shop.controls.mode, advertised)
  const { bank } = shop.controls
  const result = { earned: 500, escapedTumbler: true }
  shop.act(c => c.report(result, false))
  assert.equal(shop.controls.bank, bank + result.earned)
  assert.ok(shop.controls.career.profile.escapedTumbler)
  assert.ok(shop.controls.career.unread.size > 0)
})

test('a route preview stays with Cannonball across retries, cabinet restarts and game switches', async (t) => {
  const shop = await cabinet(t, '?cannonball=fessler')
  const { bank, career, scores } = shop.controls
  const result = { earned: 500, ending: 'true', completed: 'eco' }
  shop.act(() => t.mock.timers.tick(3000))
  const route = window.location.searchParams.get('cannonball')
  assert.equal(shop.controls.previewStyle, route)
  shop.act(c => c.report(result, true))
  assert.equal(shop.controls.previewStyle, route)
  shop.act(c => c.report(result, false))
  shop.act(c => c.start())
  assert.equal(shop.controls.previewStyle, route)
  shop.act(c => c.report(result, false))
  assert.equal(shop.controls.bank, bank)
  assert.deepEqual(shop.controls.scores, scores)
  assert.deepEqual(shop.controls.career.profile, career.profile)
  assert.deepEqual(shop.controls.career.unread, career.unread)

  const { index, games } = shop.controls
  shop.act(c => c.choose(games.findIndex(game => game.id !== 'cannonball')))
  shop.act(c => c.start())
  assert.equal(shop.controls.previewStyle, undefined)
  shop.act(c => c.finish(12))
  assert.equal(shop.controls.bank, bank + 12)
  shop.act(c => c.choose(index))
  shop.act(c => c.start())
  assert.equal(shop.controls.previewStyle, route)
  shop.act(c => c.finish(0))
  assert.deepEqual(shop.controls.scores, scores)
})

test('the Hound preview starts a real pursuit with its intro and leaves the driver record untouched', async (t) => {
  const shop = await cabinet(t, '?cannonball=hound&seed=1')
  const { devOptions } = await shop.vite.ssrLoadModule('/src/cannonball/Cannonball.tsx')
  const { createRun, pursuingHound } = await shop.vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course } = await shop.vite.ssrLoadModule('/src/cannonball/course.ts')
  const { bank, career } = shop.controls
  shop.act(() => t.mock.timers.tick(3000))
  const run = createRun(course, bank, undefined, () => {}, devOptions(shop.controls.previewStyle))
  run.begin()
  for (let i = 0; i < 200 && !run.intro; i++) {
    run.tick(0.05, { forward: 0, right: 0, look: null, nitro: false })
  }
  assert.ok(run.cars.some(pursuingHound))
  assert.equal(run.intro?.kind, 'hound')
  assert.ok(run.view.feed.some(line => line.side === 'hound' && line.voice))
  shop.act(c => c.report({ earned: 100 }, false))
  assert.equal(shop.controls.bank, bank)
  assert.deepEqual(shop.controls.career.profile, career.profile)
})

test('a development job preview starts with the requested job accepted', async (t) => {
  const shop = await cabinet(t, '?cannonball=15600&job=clean&heat=1.5')
  const { devOptions } = await shop.vite.ssrLoadModule('/src/cannonball/Cannonball.tsx')
  const { createRun } = await shop.vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course } = await shop.vite.ssrLoadModule('/src/cannonball/course.ts')
  shop.act(() => t.mock.timers.tick(3000))
  const run = createRun(course, 0, undefined, () => {}, devOptions(shop.controls.previewStyle))
  run.begin()
  assert.equal(run.view.setup.job, 'clean')
  assert.equal(run.view.s, 15600)
})

test('the chorus preview triggers the warning without music and never banks its preview funds', async (t) => {
  const shop = await cabinet(t, '?cannonball=chorus')
  const { createRun } = await shop.vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course, marks } = await shop.vite.ssrLoadModule('/src/cannonball/course.ts')
  const { radioVoice } = await shop.vite.ssrLoadModule('/src/cannonball/dialogue.ts')
  shop.act(() => t.mock.timers.tick(3000))
  const { bank, previewStyle } = shop.controls
  const run = createRun(course, bank, undefined, () => {}, { previewStyle, from: marks.undersea[0], random: () => 0.4 })
  run.begin()
  const warning = radioVoice('armyRadio', 0, false)
  const { view } = run
  for (let i = 0; i < 1000 && view.s < marks.base[0] && !view.feed.some(line => line.voice === warning); i++) {
    for (const car of run.cars) car.active = false
    run.tick(0.05, { forward: 1, right: 0, look: null, nitro: false })
  }
  assert.ok(view.feed.some(line => line.voice === warning))
  assert.ok(view.s > marks.undersea[1] && view.s < marks.base[0])
  run.quit()
  assert.ok(view.result.earned > 0)
  shop.act(c => c.report(view.result, false))
  assert.equal(shop.controls.bank, bank)
})

async function carTags(t, kind = 'convoy') {
  const { createElement: h } = await import('react')
  const { createRoot, extend } = await import('@react-three/fiber')
  extend(await import('three'))
  const vite = await worldServerWithSdk()
  const root = createRoot({})
  const previous = globalThis.document
  t.after(async () => {
    root.unmount()
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
    await vite.close()
  })
  const { ArTags } = await vite.ssrLoadModule('/src/cannonball/ArTags.tsx')
  const { arLayer, roadPoint } = await vite.ssrLoadModule('/src/cannonball/types.ts')
  const { createRun } = await vite.ssrLoadModule('/src/cannonball/run.ts')
  const { course } = await vite.ssrLoadModule('/src/cannonball/course.ts')
  const from = course.events.find((event) => event.kind === kind).start
  const run = createRun(course, 0, undefined, () => {}, { from, random: () => 0.5 })
  run.begin()
  for (let i = 0; i < 100 && run.view.phase === 'countdown'; i++)
    run.tick(0.05, { forward: 1, right: 0, look: null, nitro: false })
  const guard = run.cars.find((car) => car.active && car.role === 'escort')
  const transport = guard && run.cars[guard.ward]
  const xr = { isPresenting: false, addEventListener() {}, removeEventListener() {} }
  await root.configure({
    size: { width: 1280, height: 720, top: 0, left: 0 },
    frameloop: 'never',
    gl: { render() {}, setSize() {}, setPixelRatio() {}, xr },
  })
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  const render = (view) => {
    const { scene, camera, advance } = root.render(h(ArTags, { view })).getState()
    function labels(at) {
      const frame = {}
      roadPoint(course, view.s, view.x, 1.2, frame, camera.position)
      camera.rotation.y = frame.yaw
      camera.updateMatrixWorld()
      advance(at)
      const tags = []
      scene.traverseVisible((node) => {
        if (node.material?.map?.isCanvasTexture) tags.push(node)
      })
      return tags
    }
    return { scene, camera, advance, labels }
  }
  return { run, guard, transport, arLayer, render }
}

test('Cannonball marks the gold truck before scanning and keeps its tag larger than ordinary traffic on approach', async (t) => {
  const { run, render } = await carTags(t, 'goldTruck')
  const truck = run.cars.find((car) => car.active && car.role === 'gold')
  assert.ok(truck.scan < 1)
  const view = { ...run.view, cars: [truck] }
  const { camera, labels } = render(view)
  const [tag] = labels(0)
  assert.ok(tag, 'the truck should be marked as soon as the race starts')
  const { x, y, z } = tag.position.clone().project(camera)
  assert.ok(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1)

  // Compare both trucks at the same spot, first at the event distance and then up close.
  view.cars = [{ ...truck, role: 'traffic', paint: 'plain' }]
  assert.equal(labels(0.2).length, 0)
  view.s = truck.s - 60
  const ordinaryWidth = labels(0.4)[0].scale.x
  view.cars = [truck]
  assert.ok(labels(0.6)[0].scale.x > ordinaryWidth)
  truck.scan = 1
  truck.cash = 0
  assert.equal(labels(0.8)[0].scale.x, ordinaryWidth)
})

test('Cannonball lifts a loaded transport tag clear of the escort on approach and drops the emphasis when empty', async (t) => {
  const { run, guard, transport, render } = await carTags(t)
  const view = { ...run.view, s: transport.s - 100, cars: [guard, transport] }
  const { camera, advance, labels } = render(view)
  const tags = labels(0)
  assert.equal(tags.length, view.cars.length)
  // The escort trails the transport. Compare their projected edges in the driver's view.
  const distance = (tag) => camera.position.distanceTo(tag.position)
  const [near, far] = tags.sort((a, b) => distance(a) - distance(b))
  const edge = (tag, side) => tag.position.clone().setY(tag.position.y + side * tag.scale.y / 2).project(camera).y
  assert.ok(edge(far, -1) > edge(near, 1) && edge(far, 1) < 1)
  const loadedWidth = far.scale.x
  transport.cash = 0
  advance(0.2)
  assert.ok(far.scale.x < loadedWidth)
})

test('Cannonball keeps an empty escort visible and changes its AR color when the transport is tethered', async (t) => {
  const { run, guard, transport, arLayer, render } = await carTags(t)
  Object.assign(run.view, { s: transport.s - 24, x: guard.x, target: transport.id })
  guard.scan = 1
  // Compare with an ordinary sedan at the same distance after both scans finish.
  const empty = { ...guard, id: run.cars.length, role: 'traffic', paint: 'plain', x: transport.x }
  const view = { ...run.view, cars: [guard, empty] }
  const { scene, advance } = render(view)
  function frames(at) {
    advance(at)
    const colors = []
    scene.traverseVisible((node) => {
      const uniforms = node.material?.uniforms
      if (uniforms?.box) colors.push(uniforms.color.value.getHex())
    })
    return colors
  }
  assert.equal(frames(0).length, 2)
  const guarding = frames(2)
  assert.equal(guarding.length, 1)
  arLayer.value = 0
  assert.equal(frames(2.5).length, 0, 'the tunnel still hides the escort')
  arLayer.value = 1
  run.action()
  assert.equal(guard.role, 'pursuit')
  assert.equal(run.intro, null, 'an escort is not a police pursuit')
  guard.s = view.s + 5
  const chasing = frames(3)
  assert.equal(chasing.length, 1)
  assert.notEqual(chasing[0], guarding[0])
  guard.active = false
  assert.equal(frames(4).length, 0)
})

test('the first Hound shot shows a car with flashing lights while its GLB is unavailable', async (t) => {
  const vite = await worldServerWithSdk()
  t.after(() => vite.close())
  const { introVehicles } = await vite.ssrLoadModule('/src/cannonball/introVehicles.ts')
  const previous = globalThis.document
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const shot = introVehicles('hound', '/', false)
  assert.ok(shot)
  t.after(() => shot.dispose())
  const meshes = []
  const lights = []
  shot.group.traverseVisible(node => {
    if (node.isMesh) meshes.push(node)
    if (node.isPointLight) lights.push(node)
  })
  assert.ok(meshes.some(mesh => mesh.geometry.attributes.position.count > 0))
  shot.animate(0.1, 0, 0)
  const before = lights.map(light => light.intensity)
  shot.animate(0.15, 0, 1)
  assert.notDeepEqual(lights.map(light => light.intensity), before)
})

test('Dark Tumbler checks run earnings and HEAT at the military checkpoint and takes over only once', async (t) => {
  const vite = await worldServerWithSdk()
  t.after(() => vite.close())
  const { trafficModel } = await vite.ssrLoadModule('/src/cannonball/models.ts')
  const { createRun } = await vite.ssrLoadModule('/src/cannonball/run.ts')
  const { tumbler } = await vite.ssrLoadModule('/src/cannonball/tumbler.ts')
  const { course, marks } = await vite.ssrLoadModule('/src/cannonball/course.ts')
  const base = course.sections.find((section) => section.id === 'base')
  const checkpoint = course.events.find((event) => event.kind === 'roadblock' && event.start >= base.start)
  const cut = course.cuts.find((c) => c.at === marks.plantJunction)
  function driveToHandover({ cash = tumbler.minCash, heat = 5, neuro = 0, clear = true, expect = true } = {}) {
    let seed = 2
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const cues = []
    const from = checkpoint.end - 300
    const run = createRun(course, 1200, undefined, (cue) => cues.push(cue), { from, random })
    const { view } = run
    const tick = () => {
      if (view.s < checkpoint.end) {
        view.heat = heat
        view.cash = cash
        view.sent = 600 // Already included in cash. Neither this nor the arcade balance should be added again.
        view.stats.neuro = neuro
        if (view.roadblock && checkpoint.end - view.s < 40) {
          view.x = course.laneX((view.roadblock.lane + (clear ? 0 : 1)) % course.lanes)
          run.car.lat = 0
        }
      } else view.heat = 5 // Cannot qualify retroactively.
      run.tick(0.05, { forward: 1, right: 0, look: null, nitro: false })
    }
    const pursuers = () => run.cars.filter((car) => car.active && car.role === 'pursuit')
    run.begin()
    for (let i = 0; i < 1200 && run.ended < 0; i++) {
      const hounds = pursuers()
      // A crash slows the car enough for the police to catch it before the dispatch check.
      if (!expect) for (const car of hounds) car.threat = 0
      if (run.intro) assert.equal(run.intro.kind, 'hound')
      tick()
      const army = pursuers().find((car) => car.tier === 2)
      if (!expect && view.s > cut.s + 450 && !army) return
      if (!army) continue
      assert.ok(expect && view.s > cut.s && !view.cut, 'dispatch only after qualifying and leaving the transition')
      assert.equal(pursuers().length, 1)
      assert.equal(run.view.drone, null)
      // The reveal starts on deployment, and only its camera advances until control returns.
      view.nitro = 1
      const snapshot = () => [view.clock, view.s, army.s, view.nitro, view.stats.tethers, view.popups.length, run.t]
      const before = snapshot()
      assert.equal(run.intro?.kind, 'tumbler')
      const start = run.intro.progress
      run.action()
      tick()
      assert.ok(run.intro.progress > start)
      run.togglePause()
      const paused = run.intro.progress
      tick()
      assert.equal(run.intro.progress, paused)
      run.action()
      for (let j = 0; j < 200 && run.intro; j++) tick()
      assert.equal(run.intro, null)
      assert.deepEqual(snapshot(), before)
      function jam() {
        Object.assign(army, { s: view.s - 6, x: view.x, speed: view.speed + 1, threat: 0.8 })
        view.target = -1 // A tetherable car would take priority over jamming.
        view.nitro = 1
        run.action()
        assert.ok(army.jammed > 0)
        assert.equal(army.threat, 0.4)
      }
      return { run, tick, army, hounds, cues, jam }
    }
    assert.fail(`unexpected end before handover at ${view.s} (${view.phase})`)
  }

  // Neither the checkpoint payout nor the HEAT from hitting a barricade can qualify the run.
  driveToHandover({ cash: tumbler.minCash - 1, neuro: 2, expect: false })
  driveToHandover({ heat: 4.5, clear: false, expect: false })
  const blocked = driveToHandover({ cash: tumbler.minCash + 1, clear: false })
  assert.ok(blocked.run.view.damage > 0, 'hitting the barricade still damages the car')
  const { run, tick, army, hounds } = driveToHandover()
  assert.ok(hounds.length > 0, 'the open lane leaves pursuers for the army to replace')
  // The army must have its own renderable body.
  const model = trafficModel(army)
  for (const hound of hounds) assert.notEqual(trafficModel(hound), model)
  const file = readFileSync(`dist/cannonball/${model}.glb`)
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  // The instancer draws just the first mesh with one material.
  assert.equal(gltf.meshes.length, 1)
  assert.equal(gltf.meshes[0].primitives.length, 1)
  assert.ok(gltf.images.every((image) => image.bufferView !== undefined))
  const position = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION]
  assert.ok(Math.abs(position.max[0] - position.min[0] - army.width) < 0.01)
  assert.ok(Math.abs(position.max[2] - position.min[2] - army.length) < 0.01)
  assert.ok(hounds.every(car => !car.active && !car.withdrawing), 'no patrol cars remain visible at handover')
  army.s = run.view.s - 220
  tick()
  assert.ok(army.active, 'the army stays in pursuit beyond the police escape distance')
  const messages = new Set(run.view.feed)
  army.s = run.view.s - 310
  for (let i = 0; i < 240; i++) {
    tick()
    assert.equal(run.intro, null)
    assert.ok(!run.cars.some((car) => car.active && (car.role === 'pursuit' || car.role === 'patrol')))
    assert.ok(!run.view.feed.some((line) => line.side === 'army' && !messages.has(line)), 'no new pursuit orders after escape')
    assert.equal(run.view.bust, 0)
  }
  assert.equal(run.view.phase, 'race')

  function finish(run, unit) {
    const { view } = run
    for (const car of run.cars) if (car !== unit) car.active = false
    Object.assign(view, { s: course.length - 1, speed: 60, x: 0, damage: 0 })
    if (unit) unit.s = view.s - 60
    for (let i = 0; i < 100 && !view.result; i++) run.tick(0.05, { forward: 1, right: 0, look: null, nitro: false })
    const result = view.result
    assert.equal(result.reason, 'goal')
    assert.equal(result.earned, result.sent + result.held + result.bonus)
    return { ...result, ordinary: result.bonus - result.armyBonus - Math.floor(view.clock) }
  }
  const escaped = finish(run)

  await t.test('jet announces each burst, cools down and can be interrupted by a jam', () => {
    const { run, tick, army, cues, jam } = driveToHandover()
    const { view } = run
    function advance() {
      for (const car of run.cars) if (car !== army) car.active = false
      army.s = view.s - 110
      tick()
    }
    advance()
    assert.equal(army.jet.phase, 'warning')
    const warned = run.t
    const start = army.speed
    for (let i = 0; i < 40 && army.jet.phase === 'warning'; i++) advance()
    assert.ok(Math.abs(run.t - warned - tumbler.warning) <= 0.051)
    assert.equal(army.jet.phase, 'firing')
    for (let i = 0; i < 30; i++) advance()
    assert.ok(army.speed > start)
    const boosted = army.speed
    for (let i = 0; i < 300 && army.jet.phase !== 'warning'; i++) advance()
    assert.ok(army.speed < boosted)
    assert.equal(army.jet.phase, 'warning')
    assert.equal(cues.filter((cue) => cue === 'jet').length, 2)
    assert.ok(Math.abs(run.t - warned - tumbler.interval) <= 0.051)
    jam()
    assert.equal(army.jet.phase, 'idle')
  })

  await t.test('armor shrugs off light vehicles and a jam turns a heavy collision into a takedown', async () => {
    const { carSize } = await vite.ssrLoadModule('/src/cannonball/types.ts')
    const { run, army, tick, jam } = driveToHandover()
    const { view } = run
    function ram(kind) {
      for (const car of run.cars) if (car !== army) car.active = false
      Object.assign(army, { s: view.s - 60, speed: 80 })
      const car = run.cars.find((c) => !c.active && !c.withdrawing)
      Object.assign(car, carSize[kind], { active: true, kind, role: 'traffic', s: army.s + 4, x: army.x, speed: 20 })
      tick()
      return car
    }
    const before = view.stats.takedowns
    assert.equal(ram('sedan').role, 'down')
    const light = army.speed
    ram('truck')
    const truck = army.speed
    ram('armored')
    assert.ok(army.speed < truck && truck < light)
    assert.equal(army.role, 'pursuit')
    assert.equal(view.stats.takedowns, before)
    const afterImpact = army.speed
    tick()
    assert.ok(army.speed <= afterImpact, 'a heavy hit prevents an immediate return to full throttle')
    jam()
    ram('armored')
    assert.equal(army.role, 'down')
    assert.equal(view.stats.takedowns, before + 1)
    const down = finish(run)
    const pursuit = driveToHandover()
    const chasing = finish(pursuit.run, pursuit.army)
    const results = [chasing, escaped, down]
    const { freshProfile, settle, availableStyles } = await vite.ssrLoadModule('/src/cannonball/records.ts')
    const unlocksDuel = (result) => availableStyles(settle(freshProfile(), result)).includes('duel')
    assert.deepEqual(results.filter(unlocksDuel), [escaped])
    assert.ok(chasing.armyBonus > 0 && chasing.armyBonus < escaped.armyBonus && escaped.armyBonus < down.armyBonus)
    assert.equal(new Set(results.map((r) => r.title)).size, results.length)
    assert.equal(new Set(results.map((r) => r.ordinary)).size, 1, 'only the final outcome pays on top of the ordinary bonus')
  })

  // A new run can deploy its own unit, and only that unit can make the arrest.
  const next = driveToHandover()
  assert.ok(next.army.s > checkpoint.end, 'do not dispatch behind a checkpoint the player already passed')
  const { view } = next.run
  next.jam()
  const jam = view.feed.at(-1)
  next.army.threat = 0.99
  next.tick()
  assert.equal(view.phase, 'busted')
  assert.equal(view.result.capturedBy, 'army')
  assert.ok(!view.result.armyBonus)
  assert.equal(jam.side, view.result.capturedBy)
  assert.equal(view.feed.at(-1).side, view.result.capturedBy)
  assert.notEqual(jam.text, view.radio.text)
  assert.ok(!view.feed.some((line) => line.side === 'hound' && line.age === 0))
})

async function dialoguePlayer() {
  const { createDialogue } = await import('../src/cannonball/dialogue.ts')
  const starts = []
  const ctx = {
    state: 'running', currentTime: 0,
    createGain: () => ({ gain: {}, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      connect() {}, disconnect() {},
      start(at, offset) { starts.push({ source: this, at, offset }) },
      stop() { this.stopped = true },
    }),
  }
  const loading = new Map()
  const dialogue = createDialogue(ctx, {}, { setTargetAtTime() {} }, file => {
    const { promise, resolve } = Promise.withResolvers()
    loading.set(file, () => resolve({ file, duration: 4 }))
    return promise
  })
  const view = { feed: [] }
  const tick = (tunnel = false) => dialogue.update(view, tunnel, view.result ? 0 : -1)
  async function play() {
    tick()
    for (const resolve of loading.values()) resolve()
    await Promise.resolve()
    tick()
  }
  return { dialogue, view, ctx, loading, tick, play, starts }
}

test('Cannonball plays aired messages once, resumes mid-line and drops late radio at the tunnel and finish', async () => {
  const { dialogue, view, ctx, loading, tick, play, starts } = await dialoguePlayer()
  view.feed.push({ voice: 'order', age: 0, urgent: true }, { age: 0, urgent: true })
  tick()
  dialogue.hold(true)
  loading.get('voices/order.mp3')()
  await Promise.resolve()
  tick()
  assert.equal(starts.length, 0)
  dialogue.hold(false)
  tick()
  tick()
  assert.equal(starts.length, 1)
  ctx.currentTime += 0.75
  dialogue.hold(true)
  assert.ok(starts[0].source.stopped)
  ctx.currentTime += 10
  dialogue.hold(false)
  assert.equal(starts[1].offset, 0.75)
  assert.equal(starts[1].source.buffer, starts[0].source.buffer)
  view.feed.push({ voice: 'traffic', age: 0 })
  tick()
  tick(true)
  assert.ok(starts[1].source.stopped)
  loading.get('voices/traffic.mp3')()
  await Promise.resolve()
  tick()
  assert.equal(starts.length, 2)

  view.feed.push({ voice: 'finish', age: 0, urgent: true })
  view.result = { reason: 'goal', ending: 'true' }
  await play()
  assert.equal(starts.length, 3)
  const ending = starts.at(-1).source
  assert.ok(readFileSync('public/cannonball/' + ending.buffer.file).length)
  ending.onended()
  tick()
  assert.equal(starts.length, 3)
  dialogue.dispose()
})

test('driving advice waits for live speech, precedes chatter and yields to an emergency without repeating', async () => {
  const { dialogue, view, ctx, tick, play, starts } = await dialoguePlayer()
  const { voiceFile } = await import('../src/cannonball/dialogue.ts')
  view.feed.push({ voice: 'speaking', age: 0 })
  await play()
  const tip = 'advice.example'
  view.adviceVoice = tip
  view.feed.push({ voice: 'chatter', age: 0 })
  await play()
  assert.equal(starts.length, 1)
  assert.ok(!starts[0].source.stopped)
  starts[0].source.onended()
  tick()
  assert.equal(starts[1].source.buffer.file, voiceFile(tip))
  ctx.currentTime += 0.5
  dialogue.hold(true)
  assert.ok(starts[1].source.stopped)
  dialogue.hold(false)
  assert.equal(starts[2].offset, 0.5)
  const order = { voice: 'urgent', age: 0, urgent: true }
  view.feed.push(order)
  await play()
  assert.ok(starts[2].source.stopped)
  assert.equal(starts[3].source.buffer.file, voiceFile(order.voice))
  starts[3].source.onended()
  view.adviceVoice = undefined
  tick()
  view.adviceVoice = tip
  await play()
  assert.equal(starts.length, 4)
  dialogue.dispose()
})

test('driving advice follows the visible tip even if a download finishes late or the signal cuts out', async () => {
  const { dialogue, view, loading, tick, play, starts } = await dialoguePlayer()
  const { voiceFile } = await import('../src/cannonball/dialogue.ts')
  view.adviceVoice = 'advice.old'
  tick()
  assert.ok(loading.has(voiceFile(view.adviceVoice)))
  view.adviceVoice = undefined
  await play()
  assert.equal(starts.length, 0)
  // A download can also arrive with the hint still visible, but too late to finish before the gate.
  view.adviceVoice = 'advice.gate'
  view.adviceRemaining = 0.2
  await play()
  assert.equal(starts.length, 0)
  view.adviceRemaining = undefined
  view.adviceVoice = 'advice.current'
  view.cut = {}
  await play()
  view.cut = null
  view.midnightBeat = 1
  await play()
  assert.equal(starts.length, 0)
  view.midnightBeat = undefined
  const order = { voice: 'urgent', age: 0, urgent: true }
  view.feed.push(order)
  await play()
  assert.equal(starts[0].source.buffer.file, voiceFile(order.voice))
  starts[0].source.onended()
  tick()
  assert.equal(starts[1].source.buffer.file, voiceFile(view.adviceVoice))
  view.adviceVoice = 'advice.next'
  await play()
  assert.ok(starts[1].source.stopped)
  assert.equal(starts[2].source.buffer.file, voiceFile(view.adviceVoice))
  tick(true)
  assert.ok(starts[2].source.stopped)
  view.adviceVoice = 'advice.last'
  tick()
  view.result = { reason: 'quit' }
  await play()
  assert.equal(starts.length, 3)
  dialogue.dispose()
})

test('a takedown call must finish loading within the time left when its subtitle appeared', async () => {
  const { radioVoice } = await import('../src/cannonball/dialogue.ts')
  const voice = radioVoice('reiTakedown', 0, false)
  for (const voiceWindow of [0.75, 0.25]) {
    const { dialogue, view, tick, play, starts } = await dialoguePlayer()
    const line = { voice, age: 0, voiceWindow }
    view.feed.push(line)
    tick()
    line.age = 0.5
    await play()
    assert.equal(starts.length, line.age < voiceWindow ? 1 : 0)
    dialogue.dispose()
  }
})

test('simultaneous orders play in sequence, but a new emergency cuts off stale instructions', async () => {
  const { dialogue, view, play, starts } = await dialoguePlayer()
  const { voiceFile } = await import('../src/cannonball/dialogue.ts')
  const orders = ['first', 'reply', 'last'].map(voice => ({ voice, age: 0, urgent: true }))
  view.feed = [...orders]
  await play()
  assert.equal(starts[0].source.buffer.file, voiceFile(orders[0].voice))
  for (const line of orders) line.age += starts[0].source.buffer.duration
  view.feed.push({ voice: 'chatter', age: 0 })
  starts[0].source.onended()
  await play()
  assert.equal(starts[1].source.buffer.file, voiceFile(orders[1].voice))
  const emergency = { voice: 'emergency', age: 0, urgent: true }
  view.feed.push(emergency)
  await play()
  assert.ok(starts[1].source.stopped)
  assert.equal(starts[2].source.buffer.file, voiceFile(emergency.voice))
  starts[2].source.onended()
  await play()
  assert.equal(starts.length, 3)
  dialogue.dispose()
})

test('an expired order cannot give the next ordinary call permission to interrupt', async () => {
  const { dialogue, view, tick, play, starts } = await dialoguePlayer()
  view.feed.push({ voice: 'speaking', age: 0 })
  await play()
  const delayed = { voice: 'late', age: 0, urgent: true }
  view.feed.push(delayed)
  tick()
  delayed.age = 3
  view.feed.push({ voice: 'ordinary', age: 0 })
  await play()
  assert.equal(starts.length, 1)
  assert.ok(!starts[0].source.stopped)
  starts[0].source.onended()
  tick()
  assert.equal(starts.length, 2)
  dialogue.dispose()
})

test('the finish plays the matching call or cinematic, never an old chase message', async () => {
  const { escapeEnding, voiceFile } = await import('../src/cannonball/dialogue.ts')
  for (const reason of ['goal', 'busted', 'escape', 'chase']) {
    const { dialogue, view, play, starts } = await dialoguePlayer()
    view.feed.push({ voice: 'earlier', age: 1, urgent: true })
    view.chase = reason === 'chase' ? {} : undefined
    view.result = { reason: reason === 'busted' ? 'busted' : 'goal', ending: reason === 'escape' ? 'escape' : undefined }
    const line = { voice: 'closing', age: 0, urgent: true }
    if (!view.chase) view.feed.push(line)
    await play()
    const expected = reason === 'escape' ? escapeEnding.voice : line.voice
    assert.deepEqual(starts.map(s => s.source.buffer.file), view.chase ? [] : [voiceFile(expected)])
    dialogue.dispose()
  }
})

test('Cannonball advances each encounter once and holds the tunnel chorus until the exit', async (t) => {
  const vite = await worldServer()
  t.after(() => vite.close())
  const { createSoundtrack, dawnProgress } = await vite.ssrLoadModule('/src/cannonball/soundtrack.ts')
  const { course, marks } = await vite.ssrLoadModule('/src/cannonball/course.ts')
  const { boostTop } = await vite.ssrLoadModule('/src/cannonball/run.ts')
  const starts = []
  const ctx = {
    currentTime: 0,
    createGain: () => ({
      connect() {}, disconnect() {},
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} },
    }),
    createBufferSource: () => ({
      connect: (node) => node,
      disconnect() {},
      start(at, offset, duration) {
        starts.push({ source: this, at, offset, duration })
      },
      stop(at) {
        this.stopAt = at ?? ctx.currentTime
      },
    }),
  }
  const buffers = new Map()
  const load = async (file) => {
    if (!buffers.has(file)) buffers.set(file, { duration: 240, file })
    return buffers.get(file)
  }
  const music = createSoundtrack(ctx, {}, load)
  const [entrance, exit] = marks.undersea
  const view = { phase: 'countdown', elapsed: 0, s: 0, cars: [], heat: 0 }
  async function step(changes = {}) {
    Object.assign(view, changes)
    view.section = course.sectionAt(view.s)
    music.update(view)
    await Promise.resolve()
    music.update(view)
    return starts.at(-1)
  }
  await step()
  assert.equal(starts.length, 0)
  assert.equal(music.title, undefined)
  const launch = await step({ phase: 'race' })
  const openingTitle = music.title
  assert.ok(openingTitle)
  ctx.currentTime += 10
  view.shinsei = { phase: 'approach' }
  music.update(view)
  assert.equal(music.title, openingTitle, 'keep the audible title while the next song loads')
  const crew = await step({ shinsei: null }) // The encounter may disappear before decoding finishes.
  const crewTitle = music.title
  assert.ok(crewTitle && crewTitle !== openingTitle)
  launch.source.onended()
  assert.equal(music.title, crewTitle, 'a fading source ending does not clear its successor')
  assert.notEqual(crew.source.buffer, launch.source.buffer)
  assert.equal(await step({ shinsei: { phase: 'rolling' } }), crew, 'the wall does not seek within the song')
  assert.equal(await step({ shinsei: { phase: 'breach' } }), crew)
  assert.equal(await step({ shinsei: null }), crew, 'clearing the riders does not bring back the opening')
  assert.equal(music.title, crewTitle)
  const gang = await step({ limits: { phase: 'approach' } })
  const gangTitle = music.title
  assert.ok(gangTitle && gangTitle !== crewTitle)
  assert.equal(await step({ limits: { phase: 'harass' } }), gang)
  assert.equal(await step({ limits: { phase: 'toll' } }), gang)
  assert.equal(await step({ limits: null }), gang, 'keep playing even if LIMITS leaves before the tunnel')
  const lead = await step({ s: entrance })
  const leadTitle = music.title
  assert.ok(leadTitle && leadTitle !== gangTitle)
  assert.equal(music.midnightBeat, undefined, 'the lead-in uses the same recording without the exit lights')
  assert.ok(lead.duration > 0 && lead.duration < (exit - entrance) / boostTop('escape'), 'even a nitro run has a quiet stretch')
  assert.equal(await step({ s: entrance - 1 }), lead, 'a nudge out of the tunnel does not rewind the music')
  ctx.currentTime += 2
  music.hold(true)
  assert.equal(music.title, undefined)
  ctx.currentTime += 30
  assert.equal(await step({ s: entrance + 100 }), lead)
  music.hold(false)
  const resumed = await step()
  assert.equal(music.title, leadTitle)
  assert.equal(resumed.source.buffer, lead.source.buffer)
  assert.equal(resumed.offset, lead.offset + 2)
  assert.equal(resumed.offset + resumed.duration, lead.offset + lead.duration)
  ctx.currentTime += resumed.duration
  resumed.source.onended()
  assert.equal(music.title, undefined, 'the stereo hides its title during silence')
  music.hold(true)
  music.hold(false)
  ctx.currentTime += 20
  assert.equal(await step({ s: exit - 1 }), resumed, 'neither waiting nor resuming can start the chorus')
  assert.equal(music.title, undefined)
  const theme = await step({ s: exit, heat: 5, limits: { phase: 'toll' } })
  const themeTitle = music.title
  assert.equal(themeTitle, leadTitle)
  assert.ok(music.midnightBeat < 0, 'the lights build up before the first downbeat')
  assert.equal(theme.source.buffer, lead.source.buffer, 'both parts are from the same recording')
  assert.ok(theme.offset >= lead.offset + lead.duration && theme.duration === undefined)
  assert.equal(await step({ s: exit - 1, limits: null }), theme, 'being pushed back across the portal cannot rewind the score')
  assert.equal(await step({ s: exit }), theme)
  const car = { active: true, role: 'pursuit', tier: 1 }
  assert.equal(await step({ cars: [car] }), theme)
  const airport = course.sections.find((section) => section.id === 'airport')
  assert.equal(await step({ s: airport.start }), theme, 'entering the airport keeps the same source playing')
  ctx.currentTime += 1
  const beat = music.midnightBeat
  assert.ok(beat > 0, 'the audio clock drives the light show even when the car stands still')
  music.hold(true)
  ctx.currentTime += 30
  assert.equal(music.midnightBeat, undefined)
  music.hold(false)
  assert.ok(Math.abs(music.midnightBeat - beat) < 1e-6, 'pause must not restart or skip the light show')
  ctx.currentTime += 6
  car.tier = 2
  const pursuit = await step()
  assert.equal(music.midnightBeat, undefined, 'the light show ends on a cue change')
  const pursuitTitle = music.title
  assert.ok(pursuitTitle && pursuitTitle !== themeTitle)
  assert.notEqual(pursuit.source.buffer, theme.source.buffer)
  car.active = false
  assert.equal(await step(), pursuit)
  ctx.currentTime += 12
  view.elapsed += 12
  assert.equal(await step(), pursuit, 'the finale continues after the army leaves')
  car.active = true
  assert.equal(await step(), pursuit, 'the warning plays once per run')
  car.active = false
  const beforeGoal = starts.length
  const goal = await step({ phase: 'goal', result: { grade: 'S' } })
  assert.ok(music.title && music.title !== pursuitTitle)
  assert.equal(starts.length, beforeGoal + 1, 'go directly to the finish song')
  assert.ok(pursuit.source.stopAt > goal.at, 'fade out the finale as the finish song starts')
  assert.equal(new Set([launch, crew, gang, theme, pursuit, goal].map((s) => s.source.buffer)).size, 6)
  assert.equal(dawnProgress(view, 0, music), 0, 'starting at the chorus still starts in darkness')
  ctx.currentTime += 3
  const sky = dawnProgress(view, 0, music)
  assert.ok(sky > 0 && sky < 1, 'the sky follows the audio clock while the car stands still')
  ctx.currentTime = goal.at + goal.source.buffer.duration - goal.offset
  goal.source.onended()
  assert.equal(await step(), goal, 'the ending is not replayed while the result stays open')
  assert.equal(music.title, undefined)
  assert.equal(dawnProgress(view, 0, music), 1, 'the result stays in daylight after the song ends')
  music.dispose()

  // A delayed load may finish during a pause or after the driver leaves.
  const late = createSoundtrack(ctx, {}, async () => ({ duration: 240 }))
  view.phase = 'race'
  late.update(view)
  late.hold(true)
  await Promise.resolve()
  late.update(view)
  late.hold(false)
  late.update({ ...view, phase: 'busted' })
  late.dispose()
  assert.equal(starts.at(-1), goal)

  // The recording arrives after the lead-in would have ended. Wait for the exit, then use it immediately.
  const delayed = createSoundtrack(ctx, {}, async () => ({ duration: 240 }))
  const inside = { ...view, s: entrance, elapsed: 0, cars: [], heat: 0 }
  delayed.update(inside)
  ctx.currentTime += lead.duration + 1
  await Promise.resolve()
  delayed.update({ ...inside, s: exit - 1, elapsed: lead.duration + 1 })
  assert.equal(starts.at(-1), goal, 'a late download cannot break the silence')
  assert.equal(delayed.title, undefined)
  assert.equal(delayed.midnightBeat, undefined)
  delayed.update({ ...inside, s: exit, elapsed: lead.duration + 2 })
  assert.equal(starts.at(-1).offset, theme.offset)
  assert.equal(delayed.title, themeTitle)
  assert.ok(delayed.midnightBeat < 0)
  delayed.dispose()

  // The unlocked opening is preloaded during countdown, audible on GO, and replaced by the same crew cue.
  const alt = createSoundtrack(ctx, {}, load)
  const replay = { phase: 'countdown', elapsed: 0, s: 0, cars: [], heat: 0, setup: { remix: true } }
  alt.update(replay)
  await Promise.resolve()
  replay.phase = 'race'
  alt.update(replay)
  const alternate = starts.at(-1)
  assert.notEqual(alternate.source.buffer, launch.source.buffer)
  const { tracks } = await vite.ssrLoadModule('/src/stream/tracks.ts')
  const { lockHint, isFresh, syncIgnition, openVisit } = await vite.ssrLoadModule('/src/unlocks.ts')
  const { readProfile, thresholds } = await vite.ssrLoadModule('/src/cannonball/records.ts')
  const leave = openVisit()
  const listed = (start) => tracks.find(track => track.path.endsWith('/' + start.source.buffer.file))
  assert.equal(listed(launch).title, openingTitle)
  assert.equal(lockHint(openingTitle), undefined)
  assert.equal(listed(alternate).title, alt.title)
  assert.ok(lockHint(alt.title))
  const finisher = readProfile({ best: { 'ANY%': airportRace.times } }, 0)
  syncIgnition(finisher)
  assert.equal(lockHint(alt.title), undefined)
  assert.ok(isFresh(alt.title))
  syncIgnition(readProfile({ high: thresholds.B }, 0))
  assert.ok(lockHint(alt.title))
  assert.ok(!isFresh(alt.title))
  syncIgnition(finisher)
  leave()
  assert.ok(lockHint(alt.title))
  replay.shinsei = { phase: 'approach' }
  alt.update(replay)
  await Promise.resolve()
  alt.update(replay)
  assert.equal(starts.at(-1).source.buffer, crew.source.buffer)
  Object.assign(replay, { phase: 'goal', result: { grade: 'B' } })
  alt.update(replay)
  ctx.currentTime += 5
  assert.equal(dawnProgress(replay, 5, alt), 0, 'wait for a late recording')
  await Promise.resolve()
  alt.update(replay)
  assert.ok(starts.at(-1).offset < goal.offset)
  ctx.currentTime += 3
  replay.dawn = dawnProgress(replay, 8, alt)
  assert.ok(Math.abs(replay.dawn - sky) < 1e-6, 'the intro and chorus bring up the sun at the same pace')
  assert.equal(dawnProgress(replay, 1), replay.dawn, 'losing sound cannot turn the clock back')
  assert.ok(dawnProgress(replay, 8) > replay.dawn, 'silent play advances on the result clock')
  assert.equal(dawnProgress({ phase: 'timeup' }, 8), undefined)
  alt.dispose()
})

function worldServerWithSdk() {
  return worldServer({}, {
    ssr: { noExternal: ['@xrift/world-components'] },
    logLevel: 'error', // The SDK ships sourcemaps without the original TypeScript files.
  })
}

test('street and STREAM buttons are reachable past their own housing but not through walls', async () => {
  const { createElement: h, Suspense, useEffect } = await import('react')
  const { createRoot, extend } = await import('@react-three/fiber')
  const { Physics, useRapier } = await import('@react-three/rapier')
  const { createDeck } = await import('../src/stream/deck.ts')
  const { drawPanel, width, height } = await import('../src/stream/panel.ts')
  const three = await import('three')
  extend(three)
  const vite = await worldServerWithSdk()
  const root = createRoot({})
  try {
    const { XRiftContext, LAYERS } = await vite.ssrLoadModule('@xrift/world-components')
    const { StreetPhysics } = await vite.ssrLoadModule('/src/Colliders.tsx')
    const { StreetTerminals } = await vite.ssrLoadModule('/src/World.tsx')
    const { CyberEye } = await vite.ssrLoadModule('/src/CyberEye.tsx')
    const { StreetRumors } = await vite.ssrLoadModule('/src/rumors/StreetRumors.tsx')
    const { streetCast } = await vite.ssrLoadModule('/src/performers.ts')
    const { StreetCast } = await vite.ssrLoadModule('/src/StreetCast.tsx')
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    // Exercise the packaged rigs and their real interaction targets without decoding images in Node.
    const loader = new GLTFLoader().register(() => ({ name: 'headless', loadTexture: async () => new three.Texture() }))
    const models = await Promise.all(streetCast.map(({ model }) => {
      const file = readFileSync('dist/people/' + model + '.glb')
      return loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
    }))
    const { Stream } = await vite.ssrLoadModule('/src/stream/Stream.tsx')
    const { tracks } = await vite.ssrLoadModule('/src/stream/tracks.ts')
    const deck = createDeck(tracks, '/', {}, () => {})
    const { keys } = drawPanel(tracks, deck, true, createCanvas(width, height).getContext('2d'))
    const map = new three.Texture()
    const face = { map, levels: map, outgoing: new three.MeshBasicMaterial(), keys, press: (key) => key.press() }
    const targets = new Set()
    const context = {
      registerInteractable: (o) => targets.add(o),
      unregisterInteractable: (o) => targets.delete(o),
    }
    const ready = Promise.withResolvers()
    function Probe() {
      const physics = useRapier()
      useEffect(() => ready.resolve(physics), [physics])
      return null
    }
    const xr = { isPresenting: false, addEventListener() {}, removeEventListener() {} }
    await root.configure({ frameloop: 'never', gl: { render() {}, setSize() {}, setPixelRatio() {}, xr } })
    const terminals = h(StreetTerminals, { atlas: map, online: true, sound: true, toggleAds() {}, toggleSound() {} })
    let visit = { ...firstVisit, orders: 4, examined: true }
    function dispatch(action) {
      visit = talk(visit, action)
    }
    const rumors = h(StreetRumors, { visit, dispatch, online: true, sound: false, playing: false })
    const cast = h(StreetCast, { models, page: null, dispatch, reading: false })
    let examined = false
    const eye = h(CyberEye, {
      enabled: true,
      onFinish() {
        examined = true
      },
    })
    const street = h(StreetPhysics, null, terminals, h(Stream, { face }), rumors, cast, eye, h(Probe))
    const physics = h(Physics, null, street)
    const store = root.render(h(XRiftContext.Provider, { value: context }, h(Suspense, null, physics)))
    const { scene, advance, camera } = store.getState()
    const { world, rapier, rigidBodyStates } = await ready.promise
    world.step()
    scene.updateMatrixWorld()

    // The published XRift client ignores the target's own fixed body when testing for obstructions.
    function click(id, x, z, hasHousing = true) {
      const target = [...targets].find((o) => o.userData.id === id)
      assert.ok(target?.userData.onInteract, id)
      const eye = new three.Vector3(x, 1.44, z)
      const center = new three.Box3().setFromObject(target).getCenter(new three.Vector3())
      const direction = center.sub(eye).normalize()
      const ray = new three.Raycaster(eye, direction, 0, 3.5)
      ray.layers.set(LAYERS.INTERACTABLE)
      const hit = ray.intersectObjects([...targets])[0]
      assert.ok(hit && target.getObjectById(hit.object.id), id)
      const sight = new rapier.Ray(eye, direction)
      const flags = rapier.QueryFilterFlags.EXCLUDE_SENSORS
      if (hasHousing) assert.ok(world.castRay(sight, hit.distance, false, flags), 'missing physical obstacle at ' + id)
      const otherBody = (c) => !rigidBodyStates.get(c.parent().handle).object.getObjectById(target.id)
      const wall = world.castRay(sight, hit.distance, false, flags, undefined, undefined, undefined, otherBody)
      if (wall && wall.timeOfImpact < hit.distance - 0.1) return false
      target.userData.onInteract()
      return true
    }

    assert.ok(click('rokku-ad', -0.6, 6.4))
    assert.ok(click('rokku-audio', -0.6, 6.4))
    assert.ok(click('rokku-adWest', -2.55, -5.75))
    assert.ok(click('rokku-adNorth', -2.05, -21))
    const volume = deck.state.volume
    assert.ok(click('stream-door-quieter', 4.43, -2))
    assert.ok(click('stream-stage-quieter', 9.02, -1.46))
    assert.ok(deck.state.volume < volume)
    assert.ok(!click('rokku-ad', -4, 6.8), 'the station entrance must still block the ray')

    // The solid cart, workbench, seat shells and shop windows must not swallow the ray.
    assert.ok(click('rokku-pedal', 6.6, 10))
    assert.ok(click('rokku-baker', 2.4, 4.8))
    assert.ok(click('rokku-guest-0', 7.5, -2, false))
    assert.ok(click('rokku-call', 4.1, -14.5, false))
    assert.ok(click('rokku-record', -4.2, -21.1))
    assert.ok(click('rokku-monitor', -4.2, -21.5))

    // Aim from the roadway. Moving on to another speaker should interrupt the previous story.
    const voices = new Set()
    for (const { x, z, person } of streetCast) {
      camera.position.set(x - Math.sign(x) * 1.5, 1.44, z)
      camera.lookAt(x, 1, z)
      advance(0)
      scene.updateMatrixWorld()
      const speak = () => click('rokku-person-' + person, x - Math.sign(x) * 1.5, z, false)
      assert.ok(speak(), person)
      const opening = currentLine(visit.page)
      assert.ok(!voices.has(opening[0]), person)
      voices.add(opening[0])
      assert.ok(speak())
      assert.equal(currentLine(visit.page)[0], opening[0])
      assert.notEqual(currentLine(visit.page)[1], opening[1])
    }
    assert.equal(voices.size, Object.keys(people).length)

    // Use the actual interaction surface: the larger spinning lens must stay clickable, then settle.
    const lens = [...targets].find((o) => o.userData.id === 'rokku-cyber-eye')
    const diameter = () => new three.Box3().setFromObject(lens).getSize(new three.Vector3()).y
    const rest = diameter()
    const { power, gaze } = lens.getObjectByProperty('isMesh', true).material.uniforms
    advance(0)
    assert.ok(click(lens.userData.id, -4.4, -20, false))
    advance(0.6)
    scene.updateMatrixWorld()
    assert.ok(diameter() > rest * 2 && power.value > 0)
    const first = gaze.value.clone()
    advance(0.85)
    assert.ok(Math.abs(first.cross(gaze.value)) > 0)
    assert.ok(click(lens.userData.id, -4.4, -20, false))
    advance(4.1)
    assert.ok(!examined, 'restarting the lens must delay playback until it settles')
    advance(6)
    assert.ok(examined)
    scene.updateMatrixWorld()
    assert.equal(diameter(), rest)
    assert.equal(power.value, 0)
  } finally {
    root.unmount()
    await vite.close()
  }
})

test('speech stays open for a click but closes on input or a change in viewpoint', async () => {
  const { createElement: h } = await import('react')
  const { createRoot, extend } = await import('@react-three/fiber')
  const three = await import('three')
  extend(three)
  const vite = await worldServer()
  const root = createRoot({})
  const previous = { window: globalThis.window, document: globalThis.document }
  try {
    const { Speech, SpeechInput } = await vite.ssrLoadModule('/src/rumors/Speech.tsx')
    const xr = { isPresenting: false, addEventListener() {}, removeEventListener() {} }
    await root.configure({
      size: { width: 800, height: 600, top: 0, left: 0 },
      frameloop: 'never',
      gl: { render() {}, setSize() {}, setPixelRatio() {}, xr },
    })
    globalThis.window = new EventTarget()
    globalThis.document = { createElement: () => createCanvas(1, 1) }
    const page = talk(firstVisit, Object.keys(people)[0]).page
    let closed = 0
    const props = { page, origin: [0, 1, 0], close: () => closed++, next: () => assert.fail('unexpected page turn') }
    const { advance, camera } = root.render(h(SpeechInput, null, h(Speech, props))).getState()
    camera.position.set(0, 1.5, 2)
    camera.updateMatrixWorld()
    advance(0)
    const mouse = (type, clientX, clientY, movementX = 0, movementY = 0) =>
      window.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, movementX, movementY }))
    for (const type of ['mousedown', 'mouseup', 'click']) mouse(type, 400, 300)
    // With pointer lock the cursor may be reset to the origin while clientX/Y stay fixed.
    globalThis.document.pointerLockElement = {}
    mouse('mousemove', 400, 300, -400, -300)
    advance(0.01)
    assert.equal(closed, 0)
    camera.rotateY(0.02)
    camera.updateMatrixWorld()
    advance(0.02)
    assert.equal(closed, 1)
    camera.rotateY(-0.02)
    camera.position.x += 0.05
    camera.updateMatrixWorld()
    advance(0.03)
    assert.equal(closed, 2)
    mouse('mousemove', 400, 300, 1, 0)
    assert.equal(closed, 3)
    for (const type of ['keydown', 'wheel', 'touchmove']) {
      const event = new Event(type, { cancelable: true })
      const before = closed
      assert.ok(window.dispatchEvent(event))
      assert.equal(closed, before + 1)
    }
  } finally {
    root.unmount()
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
    await vite.close()
  }
})

test('the walk cursor lets the center ray through and hides only while in VR', async () => {
  const { createElement: h } = await import('react')
  const { createRoot, extend } = await import('@react-three/fiber')
  const three = await import('three')
  extend(three)
  const vite = await worldServer()
  const root = createRoot({})
  const xr = { isPresenting: false, addEventListener() {}, removeEventListener() {} }
  try {
    const { WalkCursor } = await vite.ssrLoadModule('/src/WalkCursor.tsx')
    await root.configure({
      size: { width: 800, height: 600, top: 0, left: 0 },
      frameloop: 'never',
      gl: { render() {}, setSize() {}, setPixelRatio() {}, xr },
    })
    const { scene, advance } = root.render(h(WalkCursor)).getState()
    const cursor = scene.getObjectByProperty('isMesh', true)
    advance(0)
    assert.ok(cursor.visible)
    const ray = new three.Raycaster(new three.Vector3(0, 0, 1), new three.Vector3(0, 0, -1))
    assert.equal(ray.intersectObject(scene).length, 0)
    xr.isPresenting = true
    advance(1)
    assert.ok(!cursor.visible)
    xr.isPresenting = false
    advance(2)
    assert.ok(cursor.visible)
  } finally {
    root.unmount()
    await vite.close()
  }
})

test('weather, clothing, shop and arcade shaders update between frames without a React re-render', async () => {
  const { createElement: h, Fragment } = await import('react')
  const { createRoot, extend } = await import('@react-three/fiber')
  const three = await import('three')
  extend(three)
  const vite = await worldServerWithSdk()
  const root = createRoot({})
  const texture = new three.Texture()
  try {
    const { Pistol } = await vite.ssrLoadModule('/src/harpo/Pistol.tsx')
    const { state } = createNight(0, () => {})
    const { Weather } = await vite.ssrLoadModule('/src/Weather.tsx')
    const { Surface } = await vite.ssrLoadModule('/src/Surfaces.tsx')
    const { BoutiqueSurface } = await vite.ssrLoadModule('/src/BoutiqueSurface.tsx')
    const { ControlGlow } = await vite.ssrLoadModule('/src/rumors/Cues.tsx')
    // Mount real R3F materials and run useFrame, skipping only the GPU draw.
    await root.configure({
      frameloop: 'never',
      gl: { render() {}, setSize() {}, setPixelRatio() {} },
    })
    const store = root.render(
      h(
        Fragment,
        null,
        h(Weather),
        h('mesh', { name: 'grove' }, h(Surface, { textures: texture, kind: 'leaves' })),
        h('mesh', { name: 'boutique' }, h(BoutiqueSurface, { map: texture })),
        h('group', { name: 'idle' }, h(ControlGlow, { color: 'cyan', size: 1, active: false })),
        h('group', { name: 'talking' }, h(ControlGlow, { color: 'cyan', size: 1, active: true })),
        h('group', { name: 'arcade' }, h(Pistol, { state })),
      ),
    )
    const { scene, advance } = store.getState()
    const rain = scene.getObjectByProperty('isLineSegments', true).material
    const grove = scene.getObjectByName('grove').material
    const boutique = scene.getObjectByName('boutique').material
    const pistol = scene.getObjectByName('arcade').children[0].material
    const glow = (name) => scene.getObjectByName(name).children[0].material.uniforms.pulse.value
    const sample = (seconds) => {
      advance(seconds)
      return {
        rain: rain.uniforms.t.value,
        grove: grove.uniforms.gust.value,
        boutique: boutique.uniforms.time.value,
        boost: pistol.uniforms.power.value,
        idle: glow('idle'),
        talking: glow('talking'),
      }
    }
    const start = sample(0.2)
    const initial = pistol.uniforms.accent.value.clone()
    state.bank += pointsPerGrade
    const middle = sample(0.8)
    assert.notEqual(middle.idle, start.idle)
    assert.equal(middle.talking, start.talking)
    assert.ok(!initial.equals(pistol.uniforms.accent.value), 'arcade finish did not change on upgrade')
    state.boost = 3
    const end = sample(1.6)
    assert.ok(end.boost > start.boost, 'arcade boost did not light up')
    assert.ok(end.rain > start.rain, 'rain stopped')
    assert.ok(end.grove > start.grove, 'plant sway stopped')
    assert.ok(end.boutique > start.boutique, 'clothing projection stopped')
  } finally {
    root.unmount()
    texture.dispose()
    await vite.close()
  }
})

test('a single replacement loop plays at the arcade without the house band', async () => {
  const vite = await worldServer({ street: 'loop.mp3' })
  try {
    const { media } = await vite.ssrLoadModule('/src/assets.ts')
    assert.ok(media.street)
    assert.equal(media.arcade, media.street)
    assert.ok(!media.lead)
  } finally {
    await vite.close()
  }
})

test('DAK prepares the next page across frames and catches up after a skipped issue', async (t) => {
  const vite = await worldServerWithSdk()
  t.after(() => vite.close())
  const { createDisplay } = await vite.ssrLoadModule('/src/dak/StreetDak.tsx')
  const { broadcastAt, pageSeconds, fadeSeconds } = await vite.ssrLoadModule('/src/dak/programme.ts')
  const atlas = await loadImage('public/neuro.webp')
  const plate = await loadImage('public/dak-plate.webp')
  const previous = globalThis.document
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  const display = createDisplay(atlas, plate)
  t.after(() => display.dispose())
  const { picture, following, fade } = display.material.uniforms
  const version = () => picture.value.version + following.value.version
  display.update(0)
  const first = picture.value
  const start = version()
  const lead = pageSeconds - fadeSeconds
  for (let frame = 1; frame < 60; frame++) display.update(lead * frame / 60)
  assert.ok(version() > start, 'the full next page was drawn in the first frame')
  const ready = following.value
  const printed = version()
  display.update(pageSeconds)
  assert.equal(picture.value, ready)
  assert.equal(following.value, first)
  assert.equal(version(), printed, 'page turnover caused another full upload')
  const late = 4 * pageSeconds - fadeSeconds / 4
  const versions = [first.version, ready.version]
  display.update(late)
  assert.ok(fade.value > 0.5)
  assert.equal(display.selected, broadcastAt(late).next)
  assert.ok(first.version > versions[0] && ready.version > versions[1], 'both pages must be ready mid-fade')
})

test('each DAK slot shows one complete illustrated article on the street and in both reader layouts', async () => {
  const vite = await worldServer()
  try {
    const { broadcastAt, pageSeconds, fadeSeconds } = await vite.ssrLoadModule('/src/dak/programme.ts')
    const { drawPage, readerSize, width } = await vite.ssrLoadModule('/src/dak/art.ts')
    const articles = JSON.parse(readFileSync('src/dak/articles.json', 'utf8'))
    const atlas = await loadImage('public/neuro.webp')
    const plate = await loadImage('public/dak-plate.webp')
    const used = new Set()
    const c = createCanvas(1, 1).getContext('2d')
    // Record actual typesetting and source rectangles without rasterising hundreds of large pages.
    const text = []
    const images = []
    let logo
    c.fillText = (line, x, y) => text.push({ line, x, y, align: c.textAlign })
    c.drawImage = (source, ...rect) => {
      if (source === atlas) images.push(rect)
      if (source === plate) logo = rect
    }
    let time = 0
    for (const article of articles) {
      const page = broadcastAt(time).current
      assert.equal(broadcastAt(time + pageSeconds - 0.01).current, page)
      let picture
      for (const layout of [undefined, readerSize(16 / 9), readerSize(9 / 19)]) {
        text.length = images.length = 0
        logo = undefined
        drawPage(c, page, atlas, layout && { ...layout, plate })
        const lines = text.filter((t) => t.align === 'left')
        if (layout && layout.w > layout.h) {
          const [x, y, w, h] = logo
          assert.ok(Math.abs(w - h * plate.width / plate.height) < 1, 'stretched sponsor logo')
          assert.ok(x >= 0 && x + w < lines[0].x && y + h <= layout.h)
          assert.ok(text.filter((t) => t.x < lines[0].x).every((t) => t.y < y))
        }
        assert.equal(lines.map((t) => t.line).join(''), article.body.replaceAll('\n', ''))
        assert.ok(lines.every((t, i) => t.y > (lines[i - 1]?.y ?? 0) && t.y < (layout?.h ?? width)))
        const captions = text.filter((t) => t.align !== 'left').map((t) => t.line)
        assert.ok(captions.join('').includes(article.title.split('\n').map((s) => s.trim()).join('')))
        assert.ok(captions.includes(article.via))
        assert.equal(images.length, 1)
        const [[x, y, w, h]] = images
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= atlas.width && y + h <= atlas.height)
        // The wide reader crops the picture around the same horizontal centre.
        const key = Math.round(x + w / 2) + ',' + y
        picture ??= key
        assert.equal(key, picture)
      }
      assert.ok(!used.has(picture), 'reused illustration for article ' + page.issue)
      used.add(picture)
      time += pageSeconds
    }
    // Crossfade back to the first article. A click opens the more visible one.
    const start = time - fadeSeconds
    const early = broadcastAt(start + fadeSeconds * 0.25)
    const late = broadcastAt(start + fadeSeconds * 0.75)
    const restart = broadcastAt(time)
    assert.equal(restart.current, broadcastAt(0).current)
    assert.equal(restart.fade, 0)
    assert.ok(early.fade > 0 && early.fade < 0.5 && late.fade > 0.5 && late.fade < 1)
    assert.notEqual(early.current, restart.current)
    assert.equal(early.selected, early.current)
    assert.equal(early.next, restart.current)
    assert.equal(late.selected, restart.current)
  } finally {
    await vite.close()
  }
})

test('all district meshes have finite coordinates and valid surface indices', async (t) => {
  const vite = await worldServer()
  try {
    const { district } = await vite.ssrLoadModule('/src/street.ts')
    const batches = district()
    const { wheel, wheelGeometry } = await vite.ssrLoadModule('/src/wheel.ts')
    await t.test('the wheel and its light pass carry the same suspended cabins clear of the platform', () => {
      const { body, lights } = wheelGeometry()
      for (const geo of [body, lights]) {
        const { position, part } = geo.attributes
        assert.equal(part.count, position.count)
        assert.ok(position.array.every(Number.isFinite))
        assert.ok(geo.index.array.every((index) => index < position.count))
        const cars = new Set()
        for (let i = 0; i < part.count; i++) {
          const id = part.getX(i)
          if (id < 2) continue
          cars.add(id)
          if (geo === body) {
            const lowest = wheel.center[1] - wheel.radius + position.getY(i)
            assert.ok(lowest > 0.685, 'cabin intersects boarding platform')
          }
        }
        assert.deepEqual(
          [...cars].sort((a, b) => a - b),
          Array.from({ length: wheel.cabins }, (_, i) => i + 2),
        )
        geo.dispose()
      }
    })
    await t.test('the north rail has a clear view of the hub and upper rim at Hanayashiki', async () => {
      const { Mesh, Raycaster, Vector3 } = await import('three')
      const surroundings = [
        batches.solid,
        batches.signs,
        batches.detail,
        batches.rain,
        batches.entrance,
        batches.utilities,
      ].map((geo) => new Mesh(geo))
      const eye = new Vector3(1.24, 1.62, -25.88)
      const center = new Vector3(...wheel.center)
      const targets = [center]
      for (let i = 0; i <= 8; ++i) {
        const angle = (Math.PI * i) / 8
        const offset = new Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(wheel.radius)
        targets.push(offset.applyAxisAngle(new Vector3(0, 1, 0), wheel.yaw).add(center))
      }
      for (const target of targets) {
        const ray = new Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target))
        assert.equal(ray.intersectObjects(surroundings).length, 0, 'blocked wheel at ' + target.toArray())
      }
      for (const mesh of surroundings) mesh.material.dispose()
    })
    const { Vector2, Vector3 } = await import('three')
    await t.test('the pillar and low wall preserve the proportions and handedness of the graffiti', async () => {
      const { position, ink } = batches.rain.attributes
      const sheet = await loadImage('dist/graffiti.webp')
      const size = new Vector2(sheet.width, sheet.height)
      const pixel = (i) => new Vector2().fromBufferAttribute(ink, i).multiply(size)
      const point = (i) => new Vector3().fromBufferAttribute(position, i)
      const shapes = []
      for (let i = 0; i < position.count; i += 4) {
        if (ink.getX(i) < 0) continue
        const right = pixel(i + 1).sub(pixel(i))
        const up = pixel(i + 3).sub(pixel(i))
        const aspect = point(i + 1).distanceTo(point(i)) / point(i + 3).distanceTo(point(i))
        assert.ok(right.cross(up) > 0, 'mirrored lettering')
        assert.ok(Math.abs(right.length() / up.length() / aspect - 1) < 0.01, 'stretched lettering')
        shapes.push(aspect)
      }
      assert.ok(shapes.some((ratio) => ratio < 1), 'missing vertical graffiti')
      assert.ok(shapes.some((ratio) => ratio > 1), 'missing horizontal graffiti')
    })
    await t.test('both DAK screens and their sponsor plates face the street and clear the trim', async () => {
      const { Mesh, Raycaster, DoubleSide, MeshBasicMaterial } = await import('three')
      const plate = await loadImage('public/dak-plate.webp')
      const screen = new Mesh(batches.dak)
      const material = new MeshBasicMaterial({ side: DoubleSide })
      const obstacles = ['solid', 'entrance', 'screens', 'signs', 'detail'].map((key) => new Mesh(batches[key], material))
      const { position, uv } = batches.dak.attributes
      const clear = (eye, target) => {
        const ray = new Raycaster(eye, target.clone().sub(eye).normalize())
        const hit = ray.intersectObjects([screen, ...obstacles])[0]
        assert.ok(
          hit?.object === screen && Math.abs(hit.distance - eye.distanceTo(target)) < 0.001,
          'blocked DAK at ' + target.toArray() + ' from ' + eye.toArray(),
        )
      }
      const eye = new Vector3(-3, 1.62, -27)
      const south = []
      const west = []
      for (let i = 0; i < position.count; i += 4) {
        const corner = (j) => new Vector3().fromBufferAttribute(position, i + j)
        const centre = corner(0).lerp(corner(2), 0.5)
        // Only the sponsor quads sample the bottom of the shared texture.
        if (uv.getY(i) === 0) {
          const aspect = corner(0).distanceTo(corner(1)) / corner(0).distanceTo(corner(3))
          assert.ok(Math.abs(aspect - plate.width / plate.height) < 0.001)
        }
        const normal = corner(1).sub(corner(0)).cross(corner(3).sub(corner(0))).normalize()
        for (let j = 0; j < 4; j++) clear(eye, corner(j).lerp(centre, 0.08))
        if (normal.x < -0.9) west.push(centre)
        if (normal.z > 0.9) {
          south.push(centre)
          // Narrow lamp posts can obscure a line of text without blocking any of the corners.
          const street = new Vector3(0, 1.62, -25)
          for (let j = 1; j < 32; j++) clear(street, corner(0).lerp(corner(1), j / 32).lerp(centre, 0.1))
        }
      }
      const { screenControl } = await vite.ssrLoadModule('/src/dak/tower.ts')
      const pick = new Mesh(batches.dak, screen.material)
      pick.raycast = screenControl(batches.solid)
      for (const face of [south, west]) {
        assert.equal(face.length, 2)
        assert.notEqual(face[0].y, face[1].y)
        const aim = face[0].clone().sub(eye).normalize()
        const ray = new Raycaster(eye, aim, 0, 3.5)
        assert.equal(ray.intersectObject(screen).length, 0)
        const [hit] = ray.intersectObject(pick)
        assert.ok(hit && hit.distance <= ray.far && ray.ray.distanceToPoint(hit.point) < 0.0001)
        ray.ray.direction.set(0, -1, 0)
        assert.equal(ray.intersectObject(pick).length, 0)
      }
      material.dispose()
      screen.material.dispose()
    })
    const { rects, width, height } = JSON.parse(readFileSync('src/signs.json', 'utf8'))
    function signCorners(geometry, name) {
      const [left, top, w, h] = rects[name]
      const { position, uv } = geometry.attributes
      const corners = []
      for (let i = 0; i < uv.count; i++) {
        const x = uv.getX(i) * width - left
        const y = (1 - uv.getY(i)) * height - top
        if (x > 0 && x < w && y > 0 && y < h) corners.push(new Vector3().fromBufferAttribute(position, i))
      }
      assert.equal(corners.length, 4, name)
      return corners
    }
    await t.test('the gate and subway signs read the same from both directions', async () => {
      const { Mesh, MeshBasicMaterial, Raycaster } = await import('three')
      const material = new MeshBasicMaterial()
      const signs = new Mesh(batches.signs, material)
      const objects = [signs, new Mesh(batches.solid, material)]
      for (const [x, y, z] of [
        [-3.47, 2.65, -5],
        [3.47, 2.65, -5],
        [-4.06, 2.28, 6.4],
      ]) {
        // Sample off centre, over the gate posts, to catch occluded or mirrored lettering.
        const read = (side, offset) => {
          const eye = new Vector3(x + side * offset, y, z + side * 1.5)
          const hit = new Raycaster(eye, new Vector3(0, 0, -side), 0, 2).intersectObjects(objects)[0]
          assert.ok(hit?.object === signs, 'blank sign from ' + eye.toArray())
          return hit.uv
        }
        for (const offset of [-0.32, 0.32]) {
          assert.ok(read(1, offset).distanceTo(read(-1, offset)) < 1e-6, 'mismatched faces at ' + [x, y, z])
        }
      }
      material.dispose()
    })
    await t.test('each musician has a visible inlay on both pavements', async () => {
      const { DoubleSide, Mesh, MeshBasicMaterial, Raycaster } = await import('three')
      const mat = new MeshBasicMaterial({ side: DoubleSide })
      const signs = new Mesh(batches.signs, mat)
      const objects = [signs, ...[batches.solid, batches.screens, batches.dining].map((geo) => new Mesh(geo, mat))]
      const { position, uv } = batches.signs.attributes
      const down = new Vector3(0, -1, 0)
      for (const [key, [x, y, w, h]] of Object.entries(rects)) {
        if (!/^star\d+$/.test(key)) continue
        const sides = new Set()
        for (let i = 0; i < uv.count; i += 4) {
          const u = uv.getX(i) * width - x
          const v = (1 - uv.getY(i)) * height - y
          if (u <= 0 || u >= w || v <= 0 || v >= h) continue
          const eye = new Vector3().fromBufferAttribute(position, i)
          eye.lerp(new Vector3().fromBufferAttribute(position, i + 2), 0.5).setY(1.6)
          const hit = new Raycaster(eye, down).intersectObjects(objects)[0]
          if (hit?.object === signs && hit.face.a === i) sides.add(Math.sign(eye.x))
        }
        assert.ok(sides.has(-1) && sides.has(1), 'missing or obscured ' + key)
      }
      mat.dispose()
    })
    await t.test('the virtual clothing sign clears the wall fittings and ads', async () => {
      const { Mesh, Raycaster } = await import('three')
      const sign = new Mesh(batches.ads)
      const surfaces = [sign, ...[batches.rain, batches.solid, batches.ar].map((geo) => new Mesh(geo))]
      const corners = signCorners(batches.ads, 'shop')
      const center = corners.reduce((sum, point) => sum.add(point), new Vector3()).multiplyScalar(0.25)
      const views = [-5.7, -8, -10.8].map((z) => new Vector3(0, 1.6, z))
      for (const eye of [...views, new Vector3(-1.4, 1.44, center.z)]) {
        for (const corner of [...corners, center]) {
          const direction = center.clone().lerp(corner, 0.6).sub(eye).normalize()
          const hit = new Raycaster(eye, direction).intersectObjects(surfaces)[0]
          assert.ok(hit?.object === sign, 'blocked shop sign from ' + eye.toArray())
        }
      }
      for (const mesh of surfaces) mesh.material.dispose()
    })
    await t.test('the flying billboard and club poster clear the gate on the approach from the river', async () => {
      const { Group, Mesh, Raycaster, DoubleSide } = await import('three')
      const { flightBoard, positionDrone } = await vite.ssrLoadModule('/src/flight.ts')
      const { frame, faces } = flightBoard()
      const flight = new Group()
      const poster = new Mesh(batches.posters)
      poster.material.side = DoubleSide
      const gate = signCorners(batches.signs, 'gate')
      const eye = new Vector3(0, 1.65, 16)
      for (const corner of gate) {
        const ray = new Raycaster(eye, corner.clone().sub(eye).normalize(), 0, eye.distanceTo(corner))
        assert.equal(ray.intersectObject(poster).length, 0)
      }
      // Project the moving board onto the plane of the gate for a full turnaround.
      const { position } = faces.attributes
      const top = gate[2]
      for (let t = 0; t < 24; t += 0.1) {
        positionDrone(flight, t)
        flight.updateMatrixWorld()
        for (let i = 0; i < position.count; i++) {
          const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(flight.matrixWorld)
          const y = eye.y + ((p.y - eye.y) * (top.z - eye.z)) / (p.z - eye.z)
          assert.ok(y > top.y, 'ad overlaps gate at ' + t)
        }
      }
      poster.material.dispose()
      frame.dispose()
      faces.dispose()
    })
    await t.test('cables and balcony trim do not run through the animated signs', async () => {
      const { Box3, Triangle } = await import('three')
      const { position } = batches.screens.attributes
      const panels = []
      for (let i = 0; i < position.count; i += 4) {
        const panel = new Box3()
        for (let j = 0; j < 4; j++) panel.expandByPoint(new Vector3().fromBufferAttribute(position, i + j))
        panels.push(panel.expandByScalar(0.001))
      }
      const tri = new Triangle()
      const { index, attributes } = batches.solid
      for (let i = 0; i < index.count; i += 3) {
        tri.a.fromBufferAttribute(attributes.position, index.getX(i))
        tri.b.fromBufferAttribute(attributes.position, index.getX(i + 1))
        tri.c.fromBufferAttribute(attributes.position, index.getX(i + 2))
        for (const panel of panels) {
          if (panel.intersectsTriangle(tri))
            assert.fail('obstructed screen at ' + panel.getCenter(new Vector3()).toArray())
        }
      }
    })
    await t.test('the kitchen and a serving are visible from each food counter', async () => {
      const { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } = await import('three')
      const { width, height, rects } = JSON.parse(readFileSync('src/dining.json', 'utf8'))
      const material = new MeshBasicMaterial({ side: DoubleSide })
      const dining = new Mesh(batches.dining, material)
      const objects = [
        dining,
        ...[batches.solid, batches.detail, batches.rain, batches.signs, batches.screens, batches.labels].map(
          (geo) => new Mesh(geo, material),
        ),
      ]
      function visible(eye, target, key) {
        const ray = new Raycaster(eye, target.clone().sub(eye).normalize())
        const hit = ray.intersectObjects(objects)[0]
        if (hit?.object !== dining || !hit.uv) return false
        const [x, y, w, h] = rects[key]
        const u = (hit.uv.x - 2) * width - x,
          v = (1 - hit.uv.y) * height - y
        return u >= 0 && u <= w && v >= 0 && v <= h
      }
      // Look over the serving ledge from the street, then down at the meal from up close.
      for (const [s, z, shop, food] of [
        [-1, 10, 'cafe', 'latte'],
        [1, -26, 'udo', 'latte'],
        [-1, -14, 'ramen', 'noodles'],
        [-1, -26, 'soup', 'stew'],
        [1, 3.65, 'stall', 'cake'],
      ]) {
        const cart = shop === 'stall'
        const back = new Vector3(s * (cart ? 5.1 : 7.8), 1.8, z)
        const eye = new Vector3(s * (cart ? 1 : 2.55), 1.62, z)
        assert.ok(visible(eye, back, shop), 'blocked kitchen at ' + back.toArray())
        const { position, uv } = batches.dining.attributes
        const [x, y, w, h] = rects[food]
        const targets = new Map()
        for (let i = 0; i < uv.count; i++) {
          if (
            Math.abs((uv.getX(i) - 2) * width - x - w / 2) > 0.01 ||
            Math.abs((1 - uv.getY(i)) * height - y - h / 2) > 0.01
          )
            continue
          const p = new Vector3().fromBufferAttribute(position, i)
          if (Math.sign(p.x) === s && Math.abs(p.z - z) < 2.4) targets.set(p.toArray().join(), p)
        }
        assert.ok(
          [...targets.values()].some((p) => visible(new Vector3(s * (cart ? 2.47 : 4.16), 1.65, p.z), p, food)),
          'no visible serving at ' + z,
        )
      }
      material.dispose()
    })
    const { fixtureKeys } = await vite.ssrLoadModule('/src/build.ts')
    const { art, bounds } = await vite.ssrLoadModule('/src/fixtures.ts')
    await t.test('each pole has a continuous concrete surface with no gaps between collars', () => {
      const { position, uv } = batches.utilities.attributes
      const [l, b, r, t] = bounds('concrete')
      for (const [x, z] of poles.flat()) {
        // Follow each vertical seam of the generated jacket from bottom to top.
        // A box or wire in front of a hole must not mask a missing section.
        const seams = new Map()
        for (let i = 0; i < uv.count; i += 4) {
          if (uv.getX(i) < l - 1e-6 || uv.getX(i) > r + 1e-6 || uv.getY(i) < b - 1e-6 || uv.getY(i) > t + 1e-6) continue
          if (Math.hypot(position.getX(i) - x, position.getZ(i) - z) > 1) continue
          const angle = uv.getX(i)
          if (!seams.has(angle)) seams.set(angle, [])
          seams.get(angle).push([i, i + 3])
        }
        assert.ok(seams.size > 0, 'missing shaft at ' + [x, z])
        for (const spans of seams.values()) {
          spans.sort(([a], [b]) => position.getY(a) - position.getY(b))
          for (let j = 1; j < spans.length; j++) {
            const from = spans[j - 1][1],
              to = spans[j][0]
            const gap = Math.hypot(
              position.getX(from) - position.getX(to),
              position.getY(from) - position.getY(to),
              position.getZ(from) - position.getZ(to),
            )
            assert.ok(gap < 1e-5, 'pole at ' + [x, z] + ' has a gap or overlap of ' + gap + ' m')
          }
        }
      }
    })
    await t.test('both ticket windows, shop displays and seat numbers are legible along the street', async () => {
      const { Mesh, MeshBasicMaterial, DoubleSide, Raycaster, Vector3 } = await import('three')
      const mat = new MeshBasicMaterial({ side: DoubleSide })
      const objects = [...fixtureKeys, 'solid', 'signs', 'ads', 'rain', 'detail', 'screens', 'posters'].map(
        (name) => new Mesh(batches[name], mat),
      )
      // Identify the actual printed quads. A ray must hit the same UV region
      // first, even when occluders and the sign share a single draw call.
      function check(batch, key, observer, expected = 1) {
        const eye = new Vector3(...observer)
        const [l, b, r, t] = bounds(key)
        const inside = (x, y) => x >= l - 0.000001 && x <= r + 0.000001 && y >= b - 0.000001 && y <= t + 0.000001
        const geo = batches[batch],
          { position, uv, finishId } = geo.attributes
        // The two atlases can have overlapping UVs in the same fixture batch.
        const onSheet = (i) => (finishId.getX(i) === art.optics) === (batch === 'optics')
        let count = 0
        for (let i = 0; i < uv.count; i += 4) {
          if (!onSheet(i) || !inside(uv.getX(i), uv.getY(i))) continue
          const from = (j) => new Vector3().fromBufferAttribute(position, i + j)
          const center = from(0).lerp(from(2), 0.5)
          for (let j = 0; j < 4; j++) {
            const target = center.clone().lerp(from(j), 0.65)
            const hit = new Raycaster(eye, target.sub(eye).normalize()).intersectObjects(objects)[0]
            assert.ok(
              hit?.object.geometry === geo && onSheet(hit.face.a) && inside(hit.uv.x, hit.uv.y),
              'blocked ' + key + ' corner ' + j + ' at ' + center.toArray(),
            )
          }
          count++
        }
        assert.equal(count, expected, key)
      }
      const eye = [1.24, 1.62, -25.88]
      check('entrance', 'hanayashiki', eye)
      check('entrance', 'ticket', eye, 2)
      check('retail', 'rates', [3.99, 1.65, -15.5])
      check('retail', 'listen', [4.12, 1.43, -8])
      check('optics', 'samples', [-3.77, 1.58, -18.65])
      check('optics', 'chart', [-4.16, 1.6, -21.95])
      check('optics', 'focus', [-4.16, 1.6, -21.95])
      for (let j = 0; j < 4; j++) check('auditorium', 'link' + j, [8.2, 1.6, -2])
      mat.dispose()
    })
    await t.test('the central iris is visible through the doorway with advertising enabled', async () => {
      const { Mesh, MeshBasicMaterial, DoubleSide, Raycaster } = await import('three')
      const { wallLens } = await vite.ssrLoadModule('/src/optics.ts')
      const mat = new MeshBasicMaterial({ side: DoubleSide })
      const shop = new Mesh(batches.optics, mat)
      const scene = [
        shop,
        ...['solid', 'screens', 'ar', 'ads', 'web'].map((key) => new Mesh(batches[key], mat)),
      ]
      const center = new Vector3(...wallLens.center)
      for (const x of [-1, -4.2]) {
        const eye = new Vector3(x, 1.6, -20)
        const ray = new Raycaster(eye, center.clone().sub(eye).normalize(), 0, center.distanceTo(eye))
        assert.equal(ray.intersectObjects(scene).length, 0, 'entrance blocked from ' + eye.toArray())
      }
      mat.dispose()
    })
    await t.test('the controls leave the turntables visible from the pavement', async () => {
      const { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import('three')
      const material = new MeshBasicMaterial({ side: DoubleSide })
      const retail = new Mesh(batches.retail, material)
      const objects = [retail, new Mesh(batches.screens, material), new Mesh(batches.solid, material)]
      const { finishId, position } = batches.retail.attributes
      const displays = new Set([art.disc])
      const seen = new Set()
      for (let i = 0; i < finishId.count; i += 4) {
        const mode = finishId.getX(i)
        if (!displays.has(mode)) continue
        const from = (j) => new Vector3().fromBufferAttribute(position, i + j)
        const center = from(0).lerp(from(2), 0.5)
        const eye = new Vector3(4.15, 1.63, center.z)
        for (const k of [0, 1, 2, 3]) {
          const target = center.clone().lerp(from(k), 0.54)
          const hit = new Raycaster(eye, target.sub(eye).normalize()).intersectObjects(objects)[0]
          assert.ok(
            hit?.object === retail && hit.face.a >= i && hit.face.a < i + 4,
            'obscured animation at ' + center.toArray(),
          )
        }
        seen.add(mode)
      }
      assert.deepEqual(seen, displays)
      material.dispose()
    })
    await t.test('the boutique crossfades trios and their reflections without overlapping the nameplates', async () => {
      const { createElement } = await import('react')
      const { createRoot, extend } = await import('@react-three/fiber')
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const three = await import('three')
      extend(three)
      const { BoxGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Texture } = three
      const { Outfits } = await vite.ssrLoadModule('/src/Outfits.tsx')
      // Parse the real packaged meshes in Node, skipping only browser image decoding.
      const loader = new GLTFLoader().register(() => ({ name: 'headless', loadTexture: async () => new Texture() }))
      const file = readFileSync('dist/outfits.glb')
      const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '')
      const sheet = JSON.parse(readFileSync('src/boutique.json', 'utf8'))
      const atlas = new Texture()
      const root = createRoot({})
      const prepared = new Set()
      await root.configure({
        frameloop: 'never',
        gl: { render() {}, setSize() {}, setPixelRatio() {}, initTexture(texture) { prepared.add(texture) } },
      })
      const store = root.render(createElement(Outfits, { scene, atlas }))
      const { scene: display, advance } = store.getState()
      display.updateMatrixWorld()
      const reflected = display.clone()
      const visible = (group) => {
        const meshes = []
        group.traverseVisible((node) => {
          if (node.isMesh && node.material.visible) meshes.push(node)
        })
        return meshes
      }
      const material = new MeshBasicMaterial({ side: DoubleSide })
      const boutique = new Mesh(batches.boutique, material)
      // The terminal is drawn outside the batches, so its collider stands in for it.
      const collider = walls.find((wall) => wall[0] === kiosks.adWest[0] && wall[2] === kiosks.adWest[2])
      assert.ok(collider, 'missing ad terminal collider')
      const [x, y, z, w, h, d] = collider
      const terminal = new Mesh(new BoxGeometry(w, h, d), material)
      terminal.position.set(x, y, z)
      terminal.updateMatrixWorld()
      const objects = [
        boutique,
        terminal,
        ...[...fixtureKeys, 'solid', 'detail', 'rain', 'signs', 'labels', 'screens', 'posters', 'dining'].map(
          (name) => new Mesh(batches[name], material),
        ),
        // The holographic crowd and ads are shown with the boutique.
        ...['web', 'ads', 'ar'].map((name) => new Mesh(batches[name], material)),
      ]
      const { railX, bay, spacing } = clothingShop
      const eye = new Vector3(-2, 1.55, shopCenter(bay))
      const runs = []
      const opacity = (m) => m.material.uniforms?.opacity?.value ?? m.material.opacity
      const sample = (meshes) => meshes.map((m) => [m.name, opacity(m)])
      let transition = []
      try {
        for (let frame = 0; frame < 600 && runs.length < 3; frame++) {
          const before = prepared.size
          advance(frame / 4)
          assert.ok(prepared.size - before <= 1, 'several outfits uploaded in one frame')
          const shown = visible(display)
          assert.deepEqual(sample(visible(reflected)), sample(shown))
          const plates = shown.filter((m) => m.material.map === atlas)
          const items = shown.filter((m) => m.material.map !== atlas).sort((a, b) => a.position.x - b.position.x)
          if (items.length > 3) {
            assert.equal(items.length, 6)
            const from = items.filter((item) => runs.at(-1).includes(item.name))
            const to = items.filter((item) => !from.includes(item))
            if (runs.length === 1) {
              assert.ok(to.every(item => prepared.has(item.material.uniforms.fabric.value)), 'cold textures at the first fade')
            }
            const weight = opacity(to[0])
            assert.ok(weight > (transition.at(-1) ?? 0) && weight < 1)
            assert.ok(from.every((m) => Math.abs(opacity(m) + weight - 1) < 1e-6))
            assert.ok(to.every((m) => opacity(m) === weight))
            assert.ok(items.every((m) => m.material.transparent && !m.material.depthWrite))
            const sweep = items[0].material.uniforms.sweep.value
            assert.ok(sweep > 0 && sweep < 1 && items.every((m) => m.material.uniforms.sweep.value === sweep))
            assert.equal(plates.length, weight === 0.5 ? 0 : 1)
            if (plates.length) {
              assert.ok(opacity(plates[0]) > 0 && opacity(plates[0]) < 1)
              assert.equal(plates[0].parent, (weight < 0.5 ? from : to)[0].parent)
            }
            transition.push(weight)
            continue
          }
          const names = shown.map((m) => m.name)
          if (runs.at(-1)?.join() === names.join()) continue
          if (runs.length) {
            assert.ok(transition.some((w) => w < 0.5) && transition.some((w) => w > 0.5), 'abrupt change')
            transition = []
          }
          runs.push(names)
          assert.equal(plates.length, 1)
          assert.ok(shown.every((m) => opacity(m) === 1))
          assert.ok(items.every((m) => m.material.depthWrite))
          const { uv, position } = plates[0].geometry.attributes
          const street = new Vector3(-1.4, 1.44, eye.z)
          assert.equal(items.length, 3)
          for (const [i, item] of items.entries()) {
            const target = new Vector3(railX, 1.45, eye.z - (i - 1) * spacing)
            const ray = new Raycaster(eye, target.sub(eye).normalize())
            const hit = ray.intersectObjects([...objects, ...shown])[0]
            assert.ok(hit?.object === item, 'blocked outfit ' + item.name)
            // Sight the lower line of the plate from far enough back to see the whole shop.
            const point = new Vector3().fromBufferAttribute(position, i * 4)
            const opposite = new Vector3().fromBufferAttribute(position, i * 4 + 2)
            point.lerp(opposite, 0.5)
            point.y -= 0.06
            plates[0].localToWorld(point)
            const plateRay = new Raycaster(street, point.sub(street).normalize())
            const label = plateRay.intersectObjects([...objects, ...shown])[0]
            assert.ok(label?.object === plates[0], 'blocked nameplate ' + item.name)
            const [u, v, w, h] = sheet.rects[item.name]
            const x = uv.getX(i * 4) * sheet.width
            const y = (1 - uv.getY(i * 4)) * sheet.height
            assert.ok(x > u && x < u + w && y > v && y < v + h, 'wrong plate for ' + item.name)
          }
        }
        assert.equal(runs.length, 3, 'display did not cycle')
        assert.deepEqual(runs[0], runs[2])
        const products = new Set()
        scene.traverse((node) => {
          if (node.isMesh) products.add(node.name)
        })
        assert.deepEqual(new Set(runs.flat().filter(Boolean)), products)
      } finally {
        root.unmount()
        atlas.dispose()
        terminal.geometry.dispose()
        material.dispose()
      }
    })
    for (const [name, geo] of Object.entries(batches)) {
      const vertices = geo.getAttribute('position').count
      assert.ok(vertices > 0, name)
      const display = name === 'screens' || name === 'ar'
      for (const key of [
        'position',
        'color',
        'uv',
        ...(name === 'rain' ? ['ink'] : []),
        ...(name === 'boutique' || fixtureKeys.includes(name) ? ['finishId'] : []),
        ...(display ? ['second', 'third', 'schedule'] : []),
      ]) {
        const attr = geo.getAttribute(key)
        assert.equal(attr.count, vertices, name)
        assert.ok(attr.array.every(Number.isFinite), name + '/' + key)
      }
      if (display) {
        const timing = geo.getAttribute('schedule')
        const offsets = new Set()
        for (let i = 0; i < vertices; i += 4) {
          const frames = timing.getY(i)
          assert.ok(frames === 2 || frames === 3)
          offsets.add(timing.getX(i))
          const corners = new Set()
          for (const attribute of ['uv', 'second', 'third'].slice(0, frames)) {
            const uv = geo.getAttribute(attribute)
            corners.add([uv.getX(i), uv.getY(i)].join(','))
            for (let k = i; k < i + 4; k++) {
              assert.equal(timing.getY(k), frames)
              assert.equal(timing.getX(k), timing.getX(i))
              assert.ok(uv.getX(k) > 0 && uv.getX(k) < 1 && uv.getY(k) > 0 && uv.getY(k) < 1)
            }
          }
          assert.equal(corners.size, frames)
        }
        assert.ok(offsets.size > 1)
      }
      assert.equal(geo.index.count % 3, 0, name)
      assert.ok(
        geo.index.array.every((index) => index < vertices),
        name,
      )
      geo.dispose()
    }
  } finally {
    await vite.close()
  }
})

for (const name of ['signs', 'vending', 'dining', 'frontage', 'optics', 'boutique'])
  test('packaged ' + name + ' graphics have separate sampling regions', async () => {
    const atlas = JSON.parse(readFileSync('src/' + name + '.json', 'utf8'))
    const art = await loadImage('dist/' + name + '.webp')
    assert.equal(art.width, atlas.width)
    assert.equal(art.height, atlas.height)
    const areas = []
    for (const [key, [x, y, w, h]] of Object.entries(atlas.rects)) {
      assert.ok(x > 0 && y > 0 && w > 0 && h > 0 && x + w < art.width && y + h < art.height, key)
      for (const [a, b, c, d] of areas) assert.ok(x + w < a || a + c < x || y + h < b || b + d < y, key)
      areas.push([x, y, w, h])
    }
  })

test('the packaged models are self contained', () => {
  for (const asset of ['sensoji', 'skytree', 'drone', 'instruments', 'outfits']) {
    const file = readFileSync('dist/' + asset + '.glb')
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(8), file.length)
    const doc = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    assert.ok(doc.buffers.concat(doc.images || []).every((resource) => !resource.uri))
    assert.ok(doc.nodes.some((node) => node.name.toLowerCase() === asset))
    if (asset === 'drone') assert.equal(doc.nodes.filter((node) => node.name.startsWith('Rotor')).length, 4)
    if (asset === 'skytree') assert.ok(doc.materials[0].emissiveTexture)
    if (asset === 'sensoji') assert.notEqual(doc.meshes[0].primitives[0].attributes.COLOR_0, undefined)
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
