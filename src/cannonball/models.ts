// Vehicle models for Cannonball. GLBs load without suspending; until one arrives (or if it is missing)
// a box-built body of the same size stands in, so the game runs with any subset of the files.
import { useXRift } from '@xrift/world-components'
import { useEffect, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Batch } from '../build'
import type { CarKind } from './types'

/** Props from public/cannonball/props/ used by the game itself (not the scenery) */
export type Prop = 'blackcar' | 'apc' | 'cash' | 'case' | 'drone'
export type ModelName = CarKind | 'player' | Prop

/** First mesh of the GLB (baked), and the whole scene for single-instance props with several parts */
export type Model = { geometry: T.BufferGeometry; material: T.Material; loaded: boolean; scene: T.Object3D | null }

const props: Record<Prop, { size: [number, number, number]; color: string }> = {
  blackcar: { size: [2.5, 1.5, 5.2], color: '#0c0d12' },
  apc: { size: [3.6, 3.6, 7], color: '#3c4044' },
  cash: { size: [0.17, 0.07, 0.09], color: '#4f7a46' },
  case: { size: [0.46, 0.4, 0.12], color: '#b8bec6' },
  drone: { size: [1.5, 0.45, 1.68], color: '#15161a' },
}
const isProp = (name: ModelName): name is Prop => name in props

type Look = { length: number; width: number; height: number; paint: string; glass: string; cabin: [number, number] }
// Cabin = [start, end] as fractions of the length from the front.
const looks: Record<CarKind | 'player', Look> = {
  player: { length: 4.3, width: 1.95, height: 1.07, paint: '#15161d', glass: '#ff5a2a', cabin: [0.42, 0.62] },
  compact: { length: 3.4, width: 1.8, height: 1.7, paint: '#d8c7a6', glass: '#24323e', cabin: [0.2, 0.85] },
  sedan: { length: 4.8, width: 2.0, height: 1.3, paint: '#c9cdd6', glass: '#1d2b3a', cabin: [0.3, 0.78] },
  limo: { length: 7.2, width: 2.1, height: 1.4, paint: '#121318', glass: '#0d1420', cabin: [0.18, 0.86] },
  truck: { length: 9, width: 2.8, height: 3.6, paint: '#4a4f58', glass: '#1b2733', cabin: [0, 0.22] },
  armored: { length: 5.6, width: 2.3, height: 2.5, paint: '#545a60', glass: '#1a2026', cabin: [0.1, 0.4] },
  bike: { length: 2.3, width: 0.7, height: 1.2, paint: '#e6edf2', glass: '#3fd2ff', cabin: [0.3, 0.55] },
  police: { length: 4.9, width: 2.2, height: 1.6, paint: '#16171c', glass: '#1a2230', cabin: [0.3, 0.75] },
}

function stand(kind: CarKind | 'player') {
  const { length, width, height, paint, glass, cabin } = looks[kind]
  const b = new Batch()
  const body = kind === 'truck' || kind === 'armored' || kind === 'compact' ? height * 0.75 : height * 0.55
  const lift = kind === 'bike' ? 0.3 : 0.25
  // Front is -Z, rear +Z, ground at y = 0.
  b.box(0, lift + (body - lift) / 2, 0, width, body - lift, length, paint)
  const z0 = -length / 2 + cabin[0] * length,
    z1 = -length / 2 + cabin[1] * length
  b.box(0, body + (height - body) / 2, (z0 + z1) / 2, width * 0.86, height - body, z1 - z0, glass)
  for (const sx of kind === 'bike' ? [0] : [-1, 1])
    for (const sz of [-1, 1])
      b.box(sx * (width / 2 - 0.12), 0.33, sz * length * 0.32, kind === 'bike' ? 0.14 : 0.26, 0.66, 0.66, '#0b0b0e')
  return b.finish()
}

function block(prop: Prop) {
  const { size, color } = props[prop]
  const b = new Batch()
  b.box(0, size[1] / 2, 0, size[0], size[1], size[2], color)
  return b.finish()
}

const cache = new Map<string, Model>()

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
  const url = baseUrl + 'cannonball/' + (isProp(kind) ? 'props/' : '') + kind + '.glb'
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
