// Vehicles in the tracking shot, facing -Z. Keep the traffic models, glow and crest shared.
import * as T from 'three'
import { acid, gild } from './limitsArt'
import { gangLooks, glowTexture, loadedModel, type Model } from './models'
import type { IntroKind } from './run'
import { crimson, noboriText, paintNobori, violet } from './shinseiArt'

const lead = { tumbler: 'dark-tumbler', hound: 'police', limits: 'limits-head', shinsei: 'sedan', guard: 'fessler-guard' } as const
const sides = [-1, 1]
const additive = { blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }

// The traffic GLB is a single indexed mesh. Separate the tires at the hubs on a
// local copy, so the camera can follow the rotating tread without changing Traffic.
function rollingCar({ geometry, material }: Model, kind: 'hound' | 'tumbler') {
  // The Tumbler's two front hubs are at slightly different heights.
  const police = kind === 'hound'
  const part = (y: number, z: number) => ({ y, z, indices: [] as number[] })
  const body = part(0, 0)
  const left = police ? part(0.38, -1.36) : part(0.433, -1.63)
  const right = police ? left : part(0.506, -1.59)
  const rear = police ? part(0.38, 1.5) : part(0.445, 1.12)
  const radius = police ? 0.395 : 0.52
  const inside = police ? 0.73 : 0.745
  const position = geometry.getAttribute('position')
  const index = geometry.index
  const vertex = (i: number) => (index ? index.getX(i) : i)
  const tire = (i: number, hub: typeof left) =>
    Math.abs(position.getX(i)) > inside && Math.hypot(position.getY(i) - hub.y, position.getZ(i) - hub.z) < radius
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = vertex(i)
    const b = vertex(i + 1)
    const c = vertex(i + 2)
    const hub = position.getZ(a) > 0 ? rear : position.getX(a) < 0 ? left : right
    const mesh = tire(a, hub) && tire(b, hub) && tire(c, hub) ? hub : body
    mesh.indices.push(a, b, c)
  }
  const parts = police ? [body, left, rear] : [body, left, right, rear]
  return parts.map(({ indices, y, z }) => {
    const mesh = new T.Mesh(geometry.clone().setIndex(indices), material)
    mesh.position.set(0, y, z)
    mesh.geometry.translate(0, -y, -z)
    return mesh
  })
}

export function introVehicles(kind: IntroKind, baseUrl: string, duel: boolean, crest?: T.Texture) {
  const model = loadedModel(baseUrl, lead[kind])
  if (!model) return null
  const group = new T.Group()
  const motions: ((time: number, rear: number, travel: number) => void)[] = []
  const resources: { dispose(): void }[] = []
  function own<R extends { dispose(): void }>(resource: R) {
    resources.push(resource)
    return resource
  }
  const plane = own(new T.PlaneGeometry())

  function vehicle(body: Model, tint?: string) {
    const material = tint ? own(body.material.clone()) : body.material
    if (tint && (material instanceof T.MeshStandardMaterial || material instanceof T.MeshBasicMaterial)) {
      material.color.set(tint).multiplyScalar(1.25)
    }
    const car = new T.Mesh(body.geometry, material)
    group.add(car)
    return car
  }

  function glow(car: T.Object3D, x: number, y: number, z: number, color: T.ColorRepresentation, size: number) {
    const lamp = new T.Sprite(own(new T.SpriteMaterial({ ...additive, map: glowTexture(), color })))
    lamp.position.set(x, y, z)
    lamp.scale.setScalar(size)
    car.add(lamp)
    return lamp
  }

  function underglow(car: T.Object3D, color: string) {
    const pool = new T.Mesh(plane, own(new T.MeshBasicMaterial({ ...additive, map: glowTexture(), color })))
    pool.rotation.x = -Math.PI / 2
    pool.scale.set(4.8, 7, 1)
    pool.position.y = 0.03
    car.add(pool)
  }

  if (kind === 'hound' || kind === 'tumbler') {
    const [body, ...wheels] = rollingCar(model, kind)
    group.add(body, ...wheels)
    for (const part of [body, ...wheels]) own(part.geometry)
    motions.push((_, __, travel) => {
      for (const wheel of wheels) wheel.rotation.x = -travel / wheel.position.y
    })
  }
  if (kind === 'tumbler') {
    for (const side of sides) {
      glow(group, side * 0.56, 0.73, -2.29, 0x8acbff, 0.7)
      glow(group, side * 0.56, 0.73, -2.3, 0xe2fcff, 1.8).scale.y = 0.045
      glow(group, side * 0.48, 0.77, 1.79, 0xff3300, 0.56)
    }
    const turbine = duel ? 0x21ccff : 0xff630c
    const flare = glow(group, 0, 1.24, 2.5, turbine, 2)
    const jet = Array.from({ length: 12 }, (_, i) => glow(group, 0, 1.24, 2.5, duel ? (i < 4 ? 0xeeffff : turbine) : (i < 4 ? 0xffedbc : 0xff640a), 1))
    const exhaust = new T.PointLight(turbine, 0, 4)
    exhaust.position.set(0, 1.24, 2.95)
    group.add(exhaust)
    motions.push((time, rear) => {
      const ignition = T.MathUtils.smoothstep(rear, 0.18, 0.45)
      flare.material.opacity = rear > 0 ? 0.35 + ignition * 0.65 : 0
      exhaust.intensity = ignition * 10
      jet.forEach((lamp, i) => {
        const t = i / jet.length
        lamp.position.z = 2.5 + ignition * t * (2.6 + 0.2 * Math.sin(time * 95))
        lamp.scale.setScalar((0.72 - t * 0.55) * ignition)
        lamp.material.opacity = ignition * (1 - t)
      })
    })
  } else if (kind === 'hound') {
    for (const side of sides) {
      const head = glow(group, side * 0.67, 0.81, -2.17, 0xe2faff, 0.8)
      const tail = glow(group, side * 0.59, 1, 2.29, 0xff1825, 0.68)
      const color = side < 0 ? 0xff1030 : 0x2a60ff
      const beacon = glow(group, side * 0.35, 1.66, 0.2, color, 2.3)
      const light = new T.PointLight(color, 0, 3)
      light.position.set(side * 0.7, 1.86, 0.2)
      group.add(light)
      motions.push((t, rear) => {
        head.visible = rear === 0
        tail.visible = rear > 0
        if (side > 0) head.material.opacity = 1 - T.MathUtils.smoothstep(t, 0.05, 0.25)
        const flash = T.MathUtils.smoothstep(side * Math.sin(64 * t), -0.35, 0.35)
        beacon.material.opacity = 0.12 + 0.88 * flash
        light.intensity = 8 * flash
      })
    }
  } else if (kind === 'limits') {
    for (const side of [0, -1, 1]) {
      const name = side === 0 ? 'limits-head' : side < 0 ? 'limits' : 'limits-b'
      const body = side === 0 ? model : loadedModel(baseUrl, name)
      if (!body) continue
      const car = vehicle(body)
      const look = gangLooks[name]
      for (const [x, y, z] of look.head) glow(car, x, y, z - 0.08, acid, 1.1)
      for (const [x, y, z] of look.tail) glow(car, x, y, z + 0.08, 0xff3210, 0.85)
      underglow(car, acid)
      if (side === 0) {
        const eye = glow(car, 0, 0.5, -look.length / 2, gild, 1.6)
        motions.push(t => { eye.material.opacity = 0.72 + 0.28 * Math.sin(t * 25) })
      } else {
        motions.push(t => { car.position.set(side * 2.9, 0, 1.65 + side * 0.35 * Math.cos(t * 8)) })
      }
    }
  } else if (kind === 'shinsei') {
    const car = vehicle(model, violet)
    underglow(car, violet)
    const bike = loadedModel(baseUrl, 'bike')
    const pole = own(new T.CylinderGeometry(0.02, 0.02, 1.8, 6))
    const chrome = own(new T.MeshBasicMaterial({ color: 0xc9ccd8 }))
    for (const side of sides) {
      const canvas = document.createElement('canvas')
      canvas.width = 128
      canvas.height = 448
      paintNobori(canvas.getContext('2d')!, noboriText('wall', side > 0), violet)
      const map = own(new T.CanvasTexture(canvas))
      map.colorSpace = T.SRGBColorSpace
      const flag = new T.Mesh(plane, own(new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.5 })))
      flag.scale.set(0.5, 1.75, 1)
      flag.position.set(side * 0.25, 0, 0)
      const mast = new T.Mesh(pole, chrome)
      mast.position.set(side * 0.8, 1.75, 2.05)
      mast.add(flag)
      car.add(mast)
      glow(car, side * 0.76, 0.62, -2.42, 0xfff3d6, 0.8)
      glow(car, side * 0.76, 0.62, 2.42, crimson, 0.8)
      const beacon = glow(car, side * 0.32, 1.35, 0.1, violet, 1.2)
      motions.push((t, rear) => {
        // Keep the lettering readable when the camera cuts to the other side.
        flag.scale.x = rear > 0 ? 0.5 : -0.5
        mast.rotation.y = -side * (0.48 + 0.23 * Math.sin(30 * t + side) + 0.09 * Math.sin(64 * t))
        beacon.material.color.set(side * Math.sin(44 * t) > 0 ? crimson : violet)
      })
      if (!bike) continue
      const rider = vehicle(bike, side < 0 ? crimson : violet)
      glow(rider, 0, 0.68, -1.17, violet, 1)
      glow(rider, 0, 1.15, 1, crimson, 1)
      motions.push(t => {
        rider.position.set(side * 2.35, 0, 0.95 + side * 0.45 * Math.sin(t * 9))
        rider.rotation.z = 0.12 * Math.sin(t * 12 + side)
      })
    }
  } else {
    const pink = 0xff208e
    const jet = own(new T.ConeGeometry(0.14, 1, 8).translate(0, 0.5, 0))
    const plasma = own(new T.MeshBasicMaterial({ ...additive, color: pink, opacity: 0.65 }))
    const insignia = crest && own(new T.MeshBasicMaterial({ map: crest, transparent: true, depthWrite: false }))
    for (const side of sides) {
      const car = vehicle(model)
      if (crest && insignia) {
        const { width, height } = crest.image as HTMLImageElement
        const badge = new T.Mesh(plane, insignia)
        badge.position.set(0, 1.45, 2.5)
        badge.scale.set(1.2, 1.2 * height / width, 1)
        badge.rotation.x = 0.16
        car.add(badge)
      }
      motions.push(t => {
        car.position.set(side * 1.65, 1.1 + 0.1 * Math.sin(10 * t + side), side * 0.45)
        car.rotation.z = side * (0.045 + 0.035 * Math.cos(t * 12))
      })
      for (const wing of sides) {
        const color = wing < 0 ? pink : 0xffc447
        const lamp = glow(car, wing * 0.6, 0.82, 2.46, color, 1.6)
        glow(car, wing * 0.62, 0, 1.03, pink, 1.35)
        const flame = new T.Mesh(jet, plasma)
        flame.position.set(wing * 0.62, 0, 1.03)
        flame.rotation.x = Math.PI / 2 + 0.25
        car.add(flame)
        motions.push(t => {
          lamp.material.opacity = 0.65 + wing * 0.35 * Math.sin(38 * t + side)
          flame.scale.y = 2.6 + 0.25 * Math.sin(64 * t + wing) + T.MathUtils.smoothstep(t, 0.7, 0.85)
        })
      }
    }
  }

  return {
    group,
    animate(time: number, rear: number, travel: number) {
      for (const motion of motions) motion(time, rear, travel)
    },
    dispose() {
      group.removeFromParent()
      for (const resource of resources) resource.dispose()
    },
  }
}
