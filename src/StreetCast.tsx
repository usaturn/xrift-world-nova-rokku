import { useFrame, useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { ContactMaterial } from './Surfaces'
import { streetCast, type Placement } from './performers'
import { PersonTalk, type Conversation } from './rumors/PersonTalk'

const northEnd = -24.3
const southEnd = 13.7
const laneLength = southEnd - northEnd
const { smoothstep, clamp } = T.MathUtils

// Bend both lanes away from the musicians. Distance along the lane drives the
// walk cycle, so slowing down behind a conversation also slows the feet.
function lane({ x, z, yaw, role }: Placement) {
  const north = role === 'north'
  const speed = north ? 1.25 : 1.17
  let distance = north ? southEnd - z : z - northEnd
  const offset = (at: number) => x + (north ? 0.99 : 0.39) * smoothstep(at, -17, -12) * (1 - smoothstep(at, -5, -0.5))
  return {
    get distance() {
      return distance
    },
    advance(dt: number, ahead: number) {
      const gap = (ahead - distance + laneLength) % laneLength
      const pace = speed * clamp(1 + (gap - laneLength / 2) * 0.025, 0.8, 1.2)
      distance = (distance + Math.min(pace * dt, Math.max(0, gap - 1.35))) % laneLength
    },
    place(body: T.Object3D) {
      const at = north ? southEnd - distance : northEnd + distance
      body.position.set(offset(at), 0.005, at)
      body.rotation.y = yaw + Math.atan((offset(at + 0.05) - offset(at - 0.05)) / 0.1)
      return smoothstep(Math.min(distance, laneLength - distance), 0, 2.55)
    },
  }
}

function prepare(asset: GLTF, placement: Placement, phase: number) {
  const { x, z, yaw, role, person } = placement
  const body = clone(asset.scene)
  body.position.set(x, 0.005, z)
  body.rotation.y = yaw
  const route = role === 'north' || role === 'south' ? lane(placement) : null
  const materials = new Map<T.Material, T.Material>()
  const skeletons = new Set<T.Skeleton>()
  const bones = new Map<string, T.Bone>()
  body.traverse((node) => {
    const bone = node as T.Bone
    if (bone.isBone) bones.set(bone.name.replace(/^P\d+_/, ''), bone)
    const mesh = node as T.SkinnedMesh<T.BufferGeometry, T.Material>
    if (!mesh.isSkinnedMesh) return
    // Cull the entire actor together, including the instrument and the hit target.
    mesh.frustumCulled = false
    skeletons.add(mesh.skeleton)
    if (route) {
      const source = mesh.material
      if (!materials.has(source)) materials.set(source, source.clone())
      mesh.material = materials.get(source)!
    }
  })
  const feet = [bones.get('Foot_L')!, bones.get('Foot_R')!]
  const head = bones.get('Head')!, chest = bones.get('Chest')!
  const restHead = head.quaternion.clone(), restChest = chest.quaternion.clone()
  const stride = body.children.find((node) => node.userData.metresPerCycle)?.userData.metresPerCycle
  const mixer = role === 'audience' ? null : new T.AnimationMixer(body)
  mixer?.clipAction(asset.animations[0]).play()
  let opacity = 1
  let last = -Infinity

  function place() {
    if (!route) return
    const next = route.place(body)
    if (next === opacity) return
    opacity = next
    for (const [source, material] of materials) {
      const blend = source.transparent || opacity < 1
      if (material.transparent !== blend) {
        material.transparent = blend
        material.needsUpdate = true
      }
      material.opacity = source.opacity * opacity
    }
  }

  function animate(time: number, distance: number) {
    if (!body.visible) {
      last = -Infinity
      return
    }
    if (time - last < (distance < 8 ? 0 : distance < 16 ? 1 / 24 : 1 / 12)) return
    if (!mixer) {
      head.quaternion.copy(restHead)
      head.rotateX(0.07 + 0.073 * Math.sin(4 * Math.PI * time + phase * 2))
      chest.quaternion.copy(restChest)
      chest.rotateZ(0.033 * Math.sin(Math.PI * time + phase * 2))
    } else {
      mixer.setTime(route ? route.distance / stride + phase * 0.31 : time + phase * 0.029)
    }
    last = time
  }

  function dispose() {
    materials.forEach((material) => material.dispose())
    skeletons.forEach((skeleton) => skeleton.dispose())
  }
  const available = () => body.visible && opacity > 0.25
  return {
    body, person, role, feet, route, place, animate, available, dispose,
    get opacity() {
      return opacity
    },
  }
}

type Props = Conversation & { reading: boolean }

export function StreetCast({ models, page, dispatch, reading }: Props & { models: GLTF[] }) {
  const root = useRef<T.Group>(null)
  const shadows = useRef<T.InstancedMesh>(null)
  const actors = useMemo(() => {
    const cast = streetCast.map((entry, i) => prepare(models[i], entry, i))
    return cast.map((actor) => ({
      actor,
      partner: cast.find((other) => other !== actor && other.role === actor.role)?.route,
    }))
  }, [models])
  useEffect(() => () => actors.forEach(({ actor }) => actor.dispose()), [actors])
  const frame = useMemo(() => {
    const inverse = new T.Matrix4(), view = new T.Frustum(), cameraAt = new T.Vector3()
    const bounds = new T.Sphere(new T.Vector3(), 1.31)
    const stamp = new T.Object3D()
    stamp.rotation.x = -Math.PI / 2
    return { inverse, view, cameraAt, bounds, stamp, time: 0 }
  }, [])

  useFrame(({ camera, gl }, dt) => {
    const group = root.current, shadow = shadows.current
    if (!group || !shadow) return
    const { inverse, view, cameraAt, bounds, stamp } = frame
    const delta = Math.min(dt, 0.12)
    frame.time += delta
    camera.updateMatrixWorld()
    group.updateWorldMatrix(true, false)
    view.setFromProjectionMatrix(inverse.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld))
    inverse.copy(group.matrixWorld).invert()
    cameraAt.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse)
    shadow.count = 0
    for (const { actor, partner } of actors) {
      const { body, route } = actor
      const talking = actor.person === page?.story
      if (route && !talking) route.advance(delta, partner?.distance ?? route.distance + laneLength / 2)
      actor.place()
      bounds.center.copy(body.position)
      bounds.center.y += 0.94
      const distance = cameraAt.distanceTo(bounds.center)
      body.visible = actor.opacity > 0.005 && distance < 32 && (talking || gl.xr.isPresenting || view.intersectsSphere(bounds))
      actor.animate(frame.time, distance)
      if (!body.visible) continue

      // One instanced draw for the two moving contact shadows under each person.
      for (const foot of actor.feet) {
        foot.getWorldPosition(stamp.position).applyMatrix4(inverse)
        const size = actor.opacity * clamp(1 - (stamp.position.y - 0.105) * 3, 0.44, 1)
        stamp.position.y = 0.008
        stamp.scale.set(0.37 * size, 0.46 * size, 1)
        stamp.updateMatrix()
        shadow.setMatrixAt(shadow.count++, stamp.matrix)
      }
    }
    shadow.instanceMatrix.needsUpdate = true
  })

  return (
    <group ref={root} name="street-cast">
      {actors.map(({ actor: { body, person, available } }) => (
        <primitive key={person} object={body}>
          {!reading && <PersonTalk person={person} page={page} dispatch={dispatch} available={available} />}
        </primitive>
      ))}
      <instancedMesh ref={shadows} args={[undefined, undefined, actors.length * 2]} frustumCulled={false} renderOrder={-3}>
        <planeGeometry />
        <ContactMaterial />
      </instancedMesh>
      <pointLight color="#ffdfd2" position={[-1.52, 2.61, -8.35]} intensity={13} distance={6.5} />
      <pointLight color="#acdcff" position={[-2, 2.4, -10.92]} intensity={4.4} distance={4.5} />
    </group>
  )
}

export function Passersby(props: Props) {
  const { baseUrl } = useXRift()
  const models = useLoader(GLTFLoader, streetCast.map(({ model }) => baseUrl + 'people/' + model + '.glb'))
  return <StreetCast {...props} models={models} />
}
