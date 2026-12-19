import { useFrame, useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { Batch } from './build'
import { umbrella } from './performers'
import { PersonTalk, type Conversation } from './rumors/PersonTalk'
import { Surface } from './Surfaces'
import { riversideBags, riversideCabinet, shelves } from './layout'

type Placement = [x: number, y: number, z: number, angle: number, scale: number]
const east = Math.PI / 2
const [bagX, , bagZ] = riversideBags
const placements: Record<string, Placement[]> = {
  carton: [
    [3.73, 0, 5.94, -0.11, 1.06],
    [4.34, 0, 5.99, 1.3, 1.13],
    [-4.87, 0, 11.56, 1.37, 1.15],
    [-4.86, 0.586, 11.55, 1.62, 0.92],
  ],
  boxes: [
    [3.76, 0.54, 5.94, 0.08, 0.99],
    [4.84, 0, 6.31, 0.54, 1.02],
    [4.99, 0, -10.81, 2.31, 1.06],
  ],
  bag: [
    [bagX - 0.08, 0, bagZ - 0.08, 1.05, 1.16],
    [bagX + 0.28, 0, bagZ + 0.12, -0.2, 0.81],
    [4.8, 0, -13.21, 0.52, 1.17],
  ],
  cabinet: [
    [riversideCabinet[0], 0, riversideCabinet[2], -east, 1.04],
    [-5.11, 0, 12.5, east, 1.04],
    [5.11, 0, -5.747, -east, 1.04],
  ],
  cooler: shelves.map(([s, i]): Placement => [s * 5.65, 4.54, 8.88 - 6 * i, -s * east, 1.23]),
  fern: [
    [-3.7, -0.49, 40.8, 0.46, 4.4],
    [2.45, -0.42, 40.5, 2.6, 4.9],
    [10.2, -0.48, 40.9, 1.9, 5.7],
  ],
}

export function StreetProps() {
  const { baseUrl } = useXRift()
  const files = Object.keys(placements)
  const models = useLoader(
    GLTFLoader,
    files.map((key) => baseUrl + 'valley/' + key + '.glb'),
  )
  // Static clones share the geometry and texture buffers, including in the reflection pass.
  const street = useMemo(() => {
    const group = new T.Group()
    for (const [i, name] of Object.keys(placements).entries()) {
      for (const [x, y, z, yaw, size] of placements[name]) {
        const item = models[i].scene.clone()
        item.position.set(x, y, z)
        item.rotation.y = yaw
        item.scale.setScalar(size)
        group.add(item)
      }
    }
    return group
  }, [models])
  return (
    <>
      <primitive object={street} />
      <pointLight position={[3.1, 2.1, 6.23]} intensity={9} distance={4} color="#ff955b" />
      <pointLight position={[-3.5, 1.84, 10.3]} intensity={7} distance={4} color="#67e2ff" />
    </>
  )
}

function Parasol({ rain }: { rain: T.Texture }) {
  const { ribs, film } = useMemo(() => {
    const frame = new Batch()
    const shade = new Batch()
    umbrella(frame, shade, (x, y, z) => [x - 0.19, y - 1.262, z - 0.211], '#df8592')
    return { ribs: frame.finish(), film: shade.finish() }
  }, [])
  useEffect(
    () => () => {
      ribs.dispose()
      film.dispose()
    },
    [ribs, film],
  )
  return (
    <>
      <mesh geometry={ribs}>
        <meshBasicMaterial vertexColors />
      </mesh>
      <mesh geometry={film}>
        <Surface kind="canopy" textures={rain} />
      </mesh>
    </>
  )
}

// The two performers use a single skinned draw each. The projection fades at both ends
// of its route, so the loop never shows a pedestrian jumping back to the start.
const walkerVertex = `
  #include <skinning_pars_vertex>
  uniform mat4 toLane;
  varying vec3 pigment, localPos, eyeNormal, view, rest;
  void main() {
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    rest = position;
    float jacket = smoothstep(.28,.55,position.z)*(1.-smoothstep(3.58,3.92,position.z));
    jacket *= 1.-smoothstep(1.93,2.13,abs(position.x));
    transformed+=normal*jacket*(.052+.015*sin(43.*position.z+position.x*4.));
    #include <skinning_vertex>
    vec4 p = modelMatrix * vec4(transformed, 1.);
    localPos = (toLane * p).xyz;
    view = -(viewMatrix * p).xyz;
    eyeNormal = normalMatrix * objectNormal;
    pigment = color;
    gl_Position = projectionMatrix * vec4(-view, 1.);
  }`
const walkerFragment = `
  uniform vec3 accent, head;
  uniform float fade;
  uniform sampler2D fabric;
  varying vec3 pigment, localPos, eyeNormal, view, rest;
  void main() {
    vec3 n = normalize(eyeNormal);
    float rim = pow(1. - clamp(dot(n,normalize(view)),0.,1.),2.);
    vec3 light = vec3(.42,.56,.75) + vec3(1.15,.64,.38)*max(dot(n,normalize(vec3(.6,.7,.2))),0.);
    vec3 c = pigment * light + accent * (.009 + rim*.25);
    vec3 d = localPos - head;
    if(d.y<-.078 && localPos.y>.055 && abs(rest.x)<2.06) {
      vec2 st = abs(fract(vec2(rest.x+.38*rest.y+.18*rest.z,rest.z-.28*rest.x)*.33)-.5)*2.;
      vec3 cloth=texture2D(fabric,vec2(.349,.012)+st*.30).rgb;
      float sheen = pow(max(0.,dot(n,normalize(vec3(.54,.75,.52)))),12.);
      c=(.16*min(pigment,vec3(.12))+.005)*light+cloth*(.19+.33*rim);
      c+=vec3(.63,.82,1.)*(sheen*.28+.036*rim)+accent*rim*.22;
      if(abs(abs(rest.x)-1.39)<.043 || abs(rest.z-2.29)<.02) c+=accent*.41;
      if(abs(rest.x)<.024 && rest.y<-.06 && rest.z>2.3) c+=vec3(.16);
    }
    if(d.z>.048 && d.y<.07 && d.y>-.025) {
      c=vec3(.012,.022,.036)*light+accent*(rim*.17+.06*step(.72,sin(d.x*390.)));
    }
    if (d.z > .036 && abs(d.y-.092) < .035) {
      c = vec3(.006,.014,.024) + accent * (1.-smoothstep(.003,.008,abs(d.y-.09)));
    }
    c += accent * .026 * smoothstep(.76,1.,sin(localPos.y*360.));
    gl_FragColor = vec4(c,fade*.97);
    #include <colorspace_fragment>
  }`

type WalkProps = Conversation & { rain: T.Texture }

function Walker({ north, rain, page, dispatch }: WalkProps & { north: boolean }) {
  const { baseUrl } = useXRift()
  const person = north ? 'commuter' : 'scout'
  const talking = page?.story === person
  const progress = useRef<number | null>(null)
  const file = north ? 'visitor' : 'walker'
  const model = useLoader(GLTFLoader, baseUrl + 'valley/' + file + '.glb')
  const root = useRef<T.Group>(null)
  const shadow = useRef<T.MeshBasicMaterial>(null)
  const parasol = useRef<T.Group>(null)
  const actor = useMemo(() => {
    const body = clone(model.scene)
    const mixer = new T.AnimationMixer(body)
    const uniforms = {
      toLane: { value: new T.Matrix4() },
      head: { value: new T.Vector3() },
      fade: { value: 0 },
      fabric: { value: rain },
      accent: { value: new T.Color(north ? '#3ce5ff' : '#ff547d') },
    }
    const material = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexColors: true,
      vertexShader: walkerVertex,
      fragmentShader: walkerFragment,
    })
    body.traverse((object) => {
      if (object instanceof T.SkinnedMesh) {
        object.material = material
        object.frustumCulled = false
      }
    })
    mixer.clipAction(model.animations[0]).play()
    return {
      body,
      mixer,
      uniforms,
      material,
      head: body.getObjectByName('Head')!,
      grip: body.getObjectByName('MiddleHandR')!,
    }
  }, [model, north, rain])
  useEffect(
    () => () => {
      actor.material.dispose()
      actor.body.traverse((object) => {
        if (object instanceof T.SkinnedMesh) object.skeleton.dispose()
      })
    },
    [actor],
  )
  useFrame(({ clock }, dt) => {
    if (!root.current) return
    const { mixer, head, uniforms } = actor
    if (progress.current === null) progress.current = clock.elapsedTime
    else if (!talking) progress.current += dt
    const distance = (progress.current * (north ? 1.32 : 1.19) + (north ? 33.9 : 13.8)) % 38
    const z = north ? 13.7 - distance : distance - 24.3
    const fade = T.MathUtils.smoothstep(Math.min(distance, 38 - distance), 0, 2.8)
    root.current.position.set(north ? -0.81 : 1.17, 0.016, z)
    root.current.updateWorldMatrix(true, false)
    mixer.setTime(distance / (north ? 1.39 : 1.31))
    uniforms.toLane.value.copy(root.current.matrixWorld).invert()
    head.getWorldPosition(uniforms.head.value).applyMatrix4(uniforms.toLane.value)
    if (parasol.current) {
      actor.grip.getWorldPosition(parasol.current.position).applyMatrix4(uniforms.toLane.value)
      parasol.current.visible = fade > 0.01
      parasol.current.scale.setScalar(fade)
    }
    root.current.visible = fade > 0.01
    uniforms.fade.value = fade
    if (shadow.current) shadow.current.opacity = fade * 0.43
  })
  return (
    <group ref={root} rotation-y={north ? Math.PI : 0}>
      <PersonTalk person={person} page={page} dispatch={dispatch} available={() => actor.uniforms.fade.value > 0.25} />
      <primitive object={actor.body} />
      {!north && (
        <group ref={parasol} rotation={[-0.25, 0, -0.11]}>
          <Parasol rain={rain} />
        </group>
      )}
      <mesh rotation-x={-Math.PI / 2} scale={[0.29, 0.47, 1]}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial ref={shadow} color="#050713" transparent depthWrite={false} />
      </mesh>
    </group>
  )
}

export function Passersby(props: WalkProps) {
  return (
    <>
      <Walker north {...props} />
      <Walker north={false} {...props} />
    </>
  )
}
