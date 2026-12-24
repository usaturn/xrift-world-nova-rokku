// Vehicle models for Cannonball. GLBs load without suspending; until one arrives (or if it is missing)
// a box-built body of the same size stands in, so the game runs with any subset of the files.
import { useXRift } from '@xrift/world-components'
import { paints } from './records'
import { useEffect, useMemo, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Batch } from '../build'
import type { Vehicle } from './run'
import { carSize, type CarKind } from './types'

/** Props from public/cannonball/props/ used by the game itself (not the scenery) */
export type Prop = 'blackcar' | 'apc' | 'cash' | 'case' | 'drone' | 'jeep'
/** The street gang LIMITS' vehicles (added by limits): two member cars, the head's car and the bike */
export type GangModel = 'limits' | 'limits-b' | 'limits-head' | 'limits-bike'
/**
 * Phase 8: a truck dressed as another vehicle (public/cannonball/<skin>.glb): the hydrogen tanker, the army truck and
 * the airport bus. Size, collisions and traffic rules stay the truck's
 */
export type Skin = 'tanker' | 'mtruck' | 'bus'
type Body = CarKind | 'dark-tumbler' | GangModel | Skin
type VehicleModel = Body | 'player' | 'fessler-guard'
export type ModelName = VehicleModel | Prop

/** The army shares police handling and collision dimensions, but keeps its own body even during a spin. */
export function trafficModel(car: Vehicle): Body | 'blackcar' {
  if (car.kind === 'police' && car.tier === 2) return 'dark-tumbler'
  if (car.gang) return gangModel(car)
  if (car.paint === 'escort') return 'blackcar'
  return car.skin ?? car.kind
}

/** Which LIMITS model a gang car uses: members alternate the coupe and the pickup */
export function gangModel(car: { kind: CarKind; gang?: 'member' | 'head'; id: number }): GangModel {
  if (car.kind === 'bike') return 'limits-bike'
  if (car.gang === 'head') return 'limits-head'
  return car.id % 2 ? 'limits-b' : 'limits'
}

/**
 * Where things sit on each LIMITS model (car group coordinates, -Z forward, meters; see the meshy2 report):
 * body height, head- and tail-lamp spots [x, y, z], the flat spot for the LIMITS plate [y, z], half the body width
 */
export const gangLooks: Record<
  GangModel,
  { length: number; height: number; head: [number, number, number][]; tail: [number, number, number][]; plate: [number, number]; half: number }
> = {
  limits: {
    length: 4.9,
    height: 2.1,
    head: [[-0.5, 0.55, -2.25], [0.5, 0.55, -2.25]],
    tail: [[-0.86, 0.85, 2.15], [0.86, 0.85, 2.15]],
    plate: [1.0, 2.2],
    half: 1.0,
  },
  'limits-b': {
    length: 5.0,
    height: 2.6,
    head: [[-0.6, 0.65, -2.4], [0.6, 0.65, -2.4]],
    tail: [[-0.62, 1.0, 1.52], [0.62, 1.0, 1.52]],
    plate: [0.9, 1.53],
    half: 1.0,
  },
  'limits-head': {
    length: 5.8,
    height: 2.3,
    head: [[-0.55, 0.55, -2.75], [0.55, 0.55, -2.75]],
    tail: [[-0.7, 0.8, 2.3], [0.7, 0.8, 2.3]],
    plate: [1.0, 2.3],
    half: 1.0,
  },
  'limits-bike': {
    length: 2.5,
    height: 1.43,
    head: [[0, 0.68, -1.05]],
    tail: [[0.12, 0.72, 1.0]],
    plate: [0.55, 1.05],
    half: 0.28,
  },
}

/**
 * Where the lamps sit on each skin (car group coordinates, -Z forward, meters; measured on the GLBs, see the meshy3
 * report): head- and tail-lamp spots and the roof lamps — the tanker's amber warning lamp, the army truck's dark red
 * marker lamps, the bus's cyan destination band
 */
export const skinLooks: Record<Skin, { head: [number, number, number][]; tail: [number, number, number][]; beacon: [number, number, number][] }> = {
  tanker: { head: [[-1.0, 0.8, -4.45], [1.0, 0.8, -4.45]], tail: [[-0.75, 1.05, 4.3], [0.75, 1.05, 4.3]], beacon: [[0, 3.15, -3.58]] },
  mtruck: { head: [[-0.96, 1.6, -4.38], [0.96, 1.6, -4.38]], tail: [[-1.27, 2.03, 4.38], [1.27, 2.03, 4.38]], beacon: [[-0.9, 3.33, -3.67], [0.9, 3.33, -3.67]] },
  bus: { head: [[-0.95, 0.65, -4.47], [0.95, 0.65, -4.47]], tail: [[-1.22, 0.95, 4.36], [1.22, 0.95, 4.36]], beacon: [[0, 2.5, -4.4]] },
}

/** First mesh of the GLB (baked), and the whole scene for single-instance props with several parts */
export type Model = { geometry: T.BufferGeometry; material: T.Material; loaded: boolean; scene: T.Object3D | null }

const props: Record<Prop, { size: [number, number, number]; color: string }> = {
  blackcar: { size: [2.5, 1.5, 5.2], color: '#0c0d12' },
  apc: { size: [3.6, 3.6, 7], color: '#3c4044' },
  cash: { size: [0.17, 0.07, 0.09], color: '#4f7a46' },
  case: { size: [0.46, 0.4, 0.12], color: '#b8bec6' },
  drone: { size: [1.5, 0.45, 1.68], color: '#15161a' },
  /** Phase 8: the garrison's checkpoint car (props/jeep.glb) */
  jeep: { size: [2.5, 2.4, 5.2], color: '#2e3430' },
}
const isProp = (name: ModelName): name is Prop => name in props

type Look = { length: number; width: number; height: number; paint: string; glass: string; cabin: [number, number] }
// Cabin = [start, end] as fractions of the length from the front.
const looks: Record<VehicleModel, Look> = {
  player: { length: 4.3, width: 1.95, height: 1.07, paint: '#15161d', glass: '#ff5a2a', cabin: [0.42, 0.62] },
  compact: { length: 3.4, width: 1.8, height: 1.7, paint: '#d8c7a6', glass: '#24323e', cabin: [0.2, 0.85] },
  sedan: { length: 4.8, width: 2.0, height: 1.3, paint: '#c9cdd6', glass: '#1d2b3a', cabin: [0.3, 0.78] },
  limo: { length: 7.2, width: 2.1, height: 1.4, paint: '#121318', glass: '#0d1420', cabin: [0.18, 0.86] },
  truck: { length: 9, width: 2.8, height: 3.6, paint: '#4a4f58', glass: '#1b2733', cabin: [0, 0.22] },
  armored: { length: 5.6, width: 2.3, height: 2.5, paint: '#545a60', glass: '#1a2026', cabin: [0.1, 0.4] },
  bike: { length: 2.3, width: 0.7, height: 1.2, paint: '#e6edf2', glass: '#3fd2ff', cabin: [0.3, 0.55] },
  police: { length: 4.9, width: 2.2, height: 1.6, paint: '#16171c', glass: '#1a2230', cabin: [0.3, 0.75] },
  'dark-tumbler': { ...carSize.police, paint: '#242833', glass: '#110f0b', cabin: [0.32, 0.65] },
  'fessler-guard': { ...carSize.police, paint: '#fff1d0', glass: '#172340', cabin: [0.34, 0.7] },
  limits: { length: 4.9, width: 2.2, height: 1.5, paint: '#101208', glass: '#9dff1a', cabin: [0.45, 0.7] },
  'limits-b': { length: 5.0, width: 2.2, height: 1.8, paint: '#101208', glass: '#9dff1a', cabin: [0.3, 0.55] },
  'limits-head': { length: 5.8, width: 2.3, height: 1.5, paint: '#14110a', glass: '#ffc83a', cabin: [0.45, 0.7] },
  'limits-bike': { length: 2.5, width: 0.7, height: 1.2, paint: '#101208', glass: '#9dff1a', cabin: [0.3, 0.55] },
  // Phase 8 skins (truck size): stand-ins until the GLBs arrive
  tanker: { length: 9, width: 2.8, height: 3.6, paint: '#d8dde2', glass: '#1b2733', cabin: [0, 0.22] },
  mtruck: { length: 9, width: 2.8, height: 3.6, paint: '#3e4636', glass: '#1a2018', cabin: [0, 0.25] },
  bus: { length: 9, width: 2.8, height: 3.4, paint: '#e8eef4', glass: '#5fd4ff', cabin: [0.05, 0.95] },
}

function stand(kind: VehicleModel) {
  const { length, width, height, paint, glass, cabin } = looks[kind]
  const b = new Batch()
  const body = kind === 'truck' || kind === 'armored' || kind === 'compact' || kind === 'tanker' || kind === 'mtruck' ? height * 0.75 : height * 0.55
  const lift = kind === 'bike' || kind === 'limits-bike' ? 0.3 : 0.25
  // Front is -Z, rear +Z, ground at y = 0.
  b.box(0, lift + (body - lift) / 2, 0, width, body - lift, length, paint)
  const z0 = -length / 2 + cabin[0] * length,
    z1 = -length / 2 + cabin[1] * length
  b.box(0, body + (height - body) / 2, (z0 + z1) / 2, width * 0.86, height - body, z1 - z0, glass)
  const bike = kind === 'bike' || kind === 'limits-bike'
  for (const sx of bike ? [0] : [-1, 1])
    for (const sz of [-1, 1])
      b.box(sx * (width / 2 - 0.12), 0.33, sz * length * 0.32, bike ? 0.14 : 0.26, 0.66, 0.66, '#0b0b0e')
  return b.finish()
}

function block(prop: Prop) {
  const { size, color } = props[prop]
  const b = new Batch()
  b.box(0, size[1] / 2, 0, size[0], size[1], size[2], color)
  return b.finish()
}

const cache = new Map<string, Model>()

function modelUrl(baseUrl: string, kind: ModelName) {
  return baseUrl + 'cannonball/' + (isProp(kind) ? 'props/' : '') + kind + '.glb'
}

/** For one-off shots that can be skipped if the traffic model hasn't arrived. */
export function loadedModel(baseUrl: string, kind: ModelName) {
  return cache.get(modelUrl(baseUrl, kind))
}

export function fallback(kind: ModelName): Model {
  const key = 'box:' + kind
  let model = cache.get(key)
  if (!model) {
    const geometry = isProp(kind) ? block(kind) : stand(kind)
    model = { geometry, material: new T.MeshBasicMaterial({ vertexColors: true }), loaded: false, scene: null }
    cache.set(key, model)
  }
  return model
}

/** The GLB's first mesh, with its node transform baked in. Shared by every user of the same file */
export function useModel(kind: ModelName): Model {
  const { baseUrl } = useXRift()
  const url = modelUrl(baseUrl, kind)
  const [model, setModel] = useState<Model>(() => cache.get(url) ?? fallback(kind))
  useEffect(() => {
    const ready = cache.get(url)
    if (ready) {
      setModel(ready)
      return
    }
    let active = true
    new GLTFLoader().load(
      url,
      (gltf) => {
        let mesh: T.Mesh | null = null
        gltf.scene.updateMatrixWorld(true)
        gltf.scene.traverse((object) => {
          if (!mesh && (object as T.Mesh).isMesh) mesh = object as T.Mesh
        })
        if (!mesh) return
        const found = mesh as T.Mesh
        const geometry = found.geometry.clone().applyMatrix4(found.matrixWorld)
        const material = Array.isArray(found.material) ? found.material[0] : found.material
        const result = { geometry, material, loaded: true, scene: gltf.scene }
        cache.set(url, result)
        if (active) setModel(result)
      },
      undefined,
      // Missing file: keep the stand-in body.
      () => undefined,
    )
    return () => {
      active = false
    }
  }, [url])
  return model
}

/** The display and garage share a GLB. Tint a private material so showroom changes never leak into traffic. */
export function useBody(paint = 0, reverse = false) {
  const model = useModel(reverse ? 'dark-tumbler' : 'player')
  const material = useMemo(() => {
    const copy = model.material.clone()
    if (copy instanceof T.MeshStandardMaterial || copy instanceof T.MeshBasicMaterial) copy.color.set(paints[paint]?.color ?? '#ffffff')
    return copy
  }, [model.material, paint])
  useEffect(() => () => material.dispose(), [material])
  return { ...model, material }
}

let glow: T.Texture | null = null
/** Soft round sprite for lamps and glows (white, alpha falls off to the edge) */
export function glowTexture() {
  if (glow) return glow
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d')!
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  glow = new T.CanvasTexture(canvas)
  return glow
}
