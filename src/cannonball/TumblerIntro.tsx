// A tracking camera for the army handover. It runs in its own scene: no scenery can
// obscure the car, and the player's camera (especially the headset) never moves.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import * as T from 'three'
import { glowTexture, loadedModel, type Model } from './models'
import type { Run } from './run'
import { useModels, type PropModel } from './Props'
import { useBody } from './models'
import { cockpit, darkTumbler } from './types'

const cut = 0.59

// Intersect the view ray with a wet road and two banks of passing lights.
// The camera tracks the car, so the road and its reflections flow towards +Z.
function underpass() {
  return new T.ShaderMaterial({
    uniforms: { travel: { value: 0 } },
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.) * mat3(viewMatrix);
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform float travel;
      varying vec3 ray;
      float strip(float d, float w) { return 1. - smoothstep(w, w + max(.002, fwidth(d)), abs(d)); }
      void main() {
        vec3 dir = normalize(ray);
        float wall = (7. - sign(dir.x) * cameraPosition.x) / max(abs(dir.x), .0001);
        float road = cameraPosition.y / max(-dir.y, .0001);
        vec3 p = cameraPosition + dir * min(road, wall);
        float z = p.z - travel;
        vec3 blue = vec3(.035, .46, 1.);
        vec3 gold = vec3(1., .29, .025);
        vec3 light = p.x > 0. ? blue : gold;
        float dash = smoothstep(.1, .27, fract(z / 12.)) * (1. - smoothstep(.87, 1., fract(z / 12.)));
        vec3 c = vec3(.005, .011, .026);
        if (road < wall) {
          float grain = .35 + .3 * fract(sin(dot(floor(vec2(p.x * 70., z * 1.5)), vec2(14.1, 3.4))) * 4537.);
          float x = abs(p.x);
          c += (.25 + .75 * grain) * (.045 + .17 * dash) * light * smoothstep(.3, 4., x);
          c += strip(x - 2.5, .055) * (.14 + .39 * dash) * vec3(.6, .72, 1.);
          c += strip(x - 4.9, .07) * gold;
          c += exp(-1.6 * abs(x - .57)) * exp(-.75 * abs(p.z + 3.1)) * vec3(.4, .68, 1.) * (.2 + .4 * grain);
          c += gold * exp(-x - abs(p.z - 3.)) * (.25 + .3 * grain);
          c *= smoothstep(.45, 1.15, length(p.xz / vec2(1.4, 2.75)));
          c *= smoothstep(.18, .52, length(vec2(abs(p.x) - .93, abs(p.z + .25) - 1.37)));
        } else {
          float y = p.y;
          float seam = abs(fract(z / 5.) - .5);
          c += vec3(.015, .035, .065) * (1. - smoothstep(0., 5., y)) * smoothstep(.01, .16, seam);
          c += light * (.25 * exp(-2. * abs(y - 1.)) + strip(y - .42, .024) + strip(y - .56, .009));
          c += dash * (light * (.4 * exp(-4. * abs(y - 2.6)) + strip(y - 2.6, .08)) + strip(y - 2.6, .025) * .65);
          c += blue * strip(y - 4.5, .05) * smoothstep(.1, .25, seam);
        }
        gl_FragColor = vec4(mix(c, vec3(.045, .085, .16), smoothstep(8., 52., abs(p.z))), 1.);
      }`,
  })
}

function nameplate(duel: boolean, ending?: string, finale = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 1152
  canvas.height = 240
  const pen = canvas.getContext('2d')!
  pen.setTransform(1, 0, -0.2, 1, 54, 0)
  pen.fillStyle = '#ffb52c'
  for (let i = 0; i < 3; i++) pen.fillRect(i * 21, 12, 13, 29)
  pen.font = 'bold 30px sans-serif'
  pen.fillText(finale ? 'ミロワール   /   公国からの通信' : ending ? 'アフター・ピリオド   /   滑走路より' : 'N◎VA軍   /   試作高速装甲車', 80, 39)
  pen.font = '900 132px sans-serif'
  pen.fillStyle = '#ffffff'
  pen.strokeStyle = '#ffffff'
  pen.lineWidth = 3
  const heading = finale ? 'TRUE END' : ending ? 'KAZE' : duel ? 'NARUKAMI' : 'DARK TUMBLER'
  pen.fillText(heading, 0, 162, 1080)
  pen.strokeText(heading, 0, 162, 1080)
  pen.fillStyle = '#ffb52c'
  pen.font = 'bold 42px sans-serif'
  pen.fillText(ending ?? (duel ? '鳴雷' : darkTumbler), 4, 222, 1080)
  if (!ending) pen.fillRect(373, 202, 707, 5)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// A full-screen insert on flat screens, a fixed widescreen board ahead of the seat in VR.
function composite(picture: T.Texture, title: T.Texture) {
  return new T.ShaderMaterial({
    uniforms: {
      picture: { value: picture },
      title: { value: title },
      vr: { value: false },
      aspect: { value: 1 },
      time: { value: 0 },
      cut: { value: cut },
    },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 st;
      uniform bool vr;
      void main() {
        st = uv;
        gl_Position = vr ? projectionMatrix * modelViewMatrix * vec4(position, 1.) : vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D picture, title;
      uniform float time, aspect, cut;
      varying vec2 st;
      void main() {
        vec3 color = texture2D(picture, st).rgb;
        float edge = min(st.y, 1. - st.y);
        color *= 1. - .62 * smoothstep(.18, .46, dot(st - .5, st - .5));
        float slide = smoothstep(.08, .2, time);
        float width = min(.9, .93 / aspect);
        vec2 pos = vec2(.047 - .22 * (1. - slide), max(.073, .35 - aspect * .24));
        vec2 label = (st - pos) / vec2(width, width * aspect * 240. / 1152.);
        color *= .05 + .95 * smoothstep(pos.y, pos.y + .25, st.y);
        vec4 ink = texture2D(title, label);
        color = mix(color, ink.rgb, ink.a * slide);
        color += vec3(.55, .24, .06) * (1. - smoothstep(0., .035, abs(time - cut)));
        if (edge < .047) color = vec3(.001);
        float opacity = smoothstep(0., .042, time) * (1. - smoothstep(.919, 1., time));
        gl_FragColor = vec4(color, opacity);
        #include <colorspace_fragment>
      }`,
  })
}

// The traffic GLB is a single indexed mesh. Separate the tires at the hubs on a
// local copy, so the camera can follow the rotating tread without changing Traffic.
function rollingCar({ geometry, material }: Model) {
  // The two front hubs are at slightly different heights on this model.
  const part = (y: number, z: number) => ({ y, z, indices: [] as number[] })
  const body = part(0, 0)
  const left = part(0.433, -1.63)
  const right = part(0.506, -1.59)
  const rear = part(0.445, 1.12)
  const position = geometry.getAttribute('position')
  const index = geometry.index
  const vertex = (i: number) => (index ? index.getX(i) : i)
  const tire = (i: number, hub: typeof left) =>
    Math.abs(position.getX(i)) > 0.745 && Math.hypot(position.getY(i) - hub.y, position.getZ(i) - hub.z) < 0.52
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = vertex(i)
    const b = vertex(i + 1)
    const c = vertex(i + 2)
    const hub = position.getZ(a) > 0 ? rear : position.getX(a) < 0 ? left : right
    const mesh = tire(a, hub) && tire(b, hub) && tire(c, hub) ? hub : body
    mesh.indices.push(a, b, c)
  }
  return [body, left, right, rear].map(({ indices, y, z }) => {
    const mesh = new T.Mesh(geometry.clone().setIndex(indices), material)
    mesh.position.set(0, y, z)
    mesh.geometry.translate(0, -y, -z)
    return mesh
  })
}

const cargoModel = ['cargo']

// The jet and AX5 are already in memory for the airfield. Shoot the rendezvous from a tracking camera.
function pickup(car: Model, cargo: PropModel, finale: boolean) {
  const scene = new T.Scene()
  scene.background = new T.Color(finale ? '#144a72' : '#392342')
  scene.fog = new T.FogExp2(finale ? '#ffd494' : '#e3776b', 0.011)
  const camera = new T.PerspectiveCamera(48, 1, 0.05, 240)
  const target = new T.WebGLRenderTarget()
  const quad = new T.PlaneGeometry(2, 2)
  const title = nameplate(false, finale ? '正門は開けておくわ。次は、夜明けの街を走りましょう。' : '雷より速い奴がいるとはな。今夜からお前が、カゼだ', finale)
  const screen = new T.Mesh(quad, composite(target.texture, title))
  screen.frustumCulled = false
  screen.renderOrder = 1250
  screen.raycast = () => {}
  screen.scale.set(3.2, 1.8, 1)
  const plane = new T.Group()
  for (const part of cargo.parts) plane.add(new T.Mesh(part.geometry, part.material))
  const ax5 = new T.Mesh(car.geometry, car.material)
  const asphalt = new T.MeshBasicMaterial({ color: '#191725' })
  const stripe = new T.MeshBasicMaterial({ color: '#ffd18e' })
  const runway = new T.Mesh(quad, asphalt)
  runway.rotation.x = -Math.PI / 2
  runway.scale.set(85, 120, 1)
  const lights = new T.Group()
  for (let i = -12; i <= 12; i++) {
    for (const x of [-12, 0, 12]) {
      const line = new T.Mesh(quad, stripe)
      line.rotation.x = -Math.PI / 2
      line.scale.set(0.18, x ? 0.55 : 2, 1)
      line.position.set(x, 0.025, i * 10)
      lights.add(line)
    }
  }
  const ramp = new T.Mesh(quad, asphalt)
  ramp.rotation.x = -Math.PI / 2 - 0.22
  ramp.scale.set(2.4, 5, 1)
  ramp.position.set(0, 1.15, 15)
  plane.add(ramp)
  const sun = new T.DirectionalLight('#ffcc99', 5)
  sun.position.set(-10, 7, 2)
  scene.add(runway, plane, ax5, lights, sun, new T.HemisphereLight('#ffded2', '#805491', 2))
  return {
    screen,
    draw(gl: T.WebGLRenderer, time: number) {
      const vr = gl.xr.isPresenting
      const aspect = vr ? 16 / 9 : gl.domElement.width / Math.max(1, gl.domElement.height)
      const h = Math.min(900, 1600 / aspect)
      target.setSize(Math.round(h * aspect), Math.round(h))
      const { uniforms } = screen.material
      uniforms.vr.value = vr
      uniforms.time.value = time
      uniforms.aspect.value = aspect
      screen.position.set(cockpit.eye[0], cockpit.eye[1], cockpit.eye[2] - 5)
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      const climb = T.MathUtils.smoothstep(time, 0.62, 1)
      const boarding = T.MathUtils.smoothstep(time, 0, 0.72)
      plane.position.set(0, climb * 13, -31 - 40 * climb)
      plane.rotation.x = climb * 0.16
      ax5.position.set(0, Math.max(0, (boarding * 22 - 11) * 0.22), 0.5 - boarding * 22)
      ax5.visible = boarding < 0.97
      lights.position.z = (time * 370) % 10
      if (finale) camera.position.set(-9 - time * 21, 18 - time * 14, -15 + time * 58)
      else camera.position.set(5 + 16 * time, 1.65 + 6 * time, 6 - 16 * time)
      camera.lookAt(0, 1.6 + 12 * climb, ax5.position.z - 5 - 32 * climb)
      renderShot(gl, target, scene, camera)
    },
    dispose() {
      screen.removeFromParent()
      for (const resource of [target, screen.material, title, quad, asphalt, stripe]) resource.dispose()
    },
  }
}

function renderShot(gl: T.WebGLRenderer, target: T.WebGLRenderTarget, scene: T.Scene, camera: T.Camera) {
  const previous = gl.getRenderTarget()
  const xr = gl.xr.enabled
  try {
    gl.xr.enabled = false
    gl.setRenderTarget(target)
    if (!gl.autoClear) gl.clear()
    gl.render(scene, camera)
  } finally {
    gl.setRenderTarget(previous)
    gl.xr.enabled = xr
  }
}

function createShot(model: Model, duel: boolean) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(38, 1, 0.05, 30)
  const target = new T.WebGLRenderTarget(1, 1, { samples: 2 })
  const quad = new T.PlaneGeometry(2, 2)
  const road = new T.Mesh(quad, underpass())
  road.frustumCulled = false
  road.renderOrder = -1
  const title = nameplate(duel)
  const screen = new T.Mesh(quad, composite(target.texture, title))
  screen.renderOrder = 1250
  screen.frustumCulled = false
  screen.raycast = () => {}
  screen.scale.set(3.2, 1.8, 1)
  const key = new T.DirectionalLight(0xd2eaff, 4)
  key.position.set(-3, 5, -2)
  const rim = new T.DirectionalLight(duel ? 0x8261ff : 0xffa143, 7)
  rim.position.set(2, 1.5, 2)
  const [body, ...wheels] = rollingCar(model)
  scene.add(road, body, ...wheels, key, rim, new T.HemisphereLight(0xc6ddff, 0x735745, 1.35))

  const lamps: T.Sprite[] = []
  function glow(x: number, y: number, z: number, color: number, w: number, h = w) {
    const lamp = new T.Sprite(new T.SpriteMaterial({ color, map: glowTexture(), blending: T.AdditiveBlending, depthWrite: false }))
    lamp.position.set(x, y, z)
    lamp.scale.set(w, h, 1)
    scene.add(lamp)
    lamps.push(lamp)
    return lamp
  }
  for (const side of [-1, 1]) {
    glow(side * 0.56, 0.73, -2.29, 0x8acbff, 0.7)
    glow(side * 0.56, 0.73, -2.3, 0xe2fcff, 1.8, 0.045)
    glow(side * 0.48, 0.77, 1.79, 0xff3300, 0.56)
  }
  const turbine = duel ? 0x21ccff : 0xff630c
  const flare = glow(0, 1.24, 2.5, turbine, 2)
  const jet = Array.from({ length: 12 }, (_, i) => glow(0, 1.24, 2.5, duel ? (i < 4 ? 0xeeffff : turbine) : (i < 4 ? 0xffedbc : 0xff640a), 1))
  const exhaust = new T.PointLight(turbine, 0, 4)
  exhaust.position.set(0, 1.24, 2.95)
  scene.add(exhaust)

  function draw(gl: T.WebGLRenderer, time: number) {
    const vr = gl.xr.isPresenting
    const aspect = vr ? 16 / 9 : Math.max(1, gl.domElement.width) / Math.max(1, gl.domElement.height)
    const height = Math.min(vr ? 720 : gl.domElement.height, 1080, 1600 / aspect)
    target.setSize(Math.max(1, Math.round(height * aspect)), Math.max(1, Math.round(height)))
    const u = screen.material.uniforms
    u.time.value = time
    u.vr.value = vr
    u.aspect.value = aspect
    screen.position.set(cockpit.eye[0], cockpit.eye[1], cockpit.eye[2] - 5)
    camera.aspect = aspect
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.34 * Math.max(1, 1.75 / aspect)))
    camera.updateProjectionMatrix()

    // Pull out from the nose to a low three-quarter view, then cut to the turbine.
    // The final acceleration leaves the camera behind as the insert fades.
    const front = Math.min(1, time / cut)
    const rear = Math.max(0, (time - cut) / (1 - cut))
    const sweep = 1 - (1 - front) ** 2
    const ignition = T.MathUtils.smoothstep(rear, 0.18, 0.45)
    const launch = T.MathUtils.smoothstep(rear, 0.66, 1)
    if (time < cut) {
      camera.position.set(-0.6 - 3.6 * sweep, 0.43 + 0.91 * front, -3.75 - 0.12 * sweep)
      camera.lookAt(0, 0.43, -1.25 + 0.95 * sweep)
    } else {
      camera.position.set(-3.8 + 1.85 * rear, 1.88 - 1.12 * rear, 3.6 + 2.8 * rear + 7 * launch)
      camera.lookAt(0, 0.5, 0.7 - 0.7 * rear)
    }
    camera.rotateZ(time < cut ? 0.07 - 0.1 * front : -0.08 + 0.1 * rear)
    const travel = time * 43 + launch * 12
    road.material.uniforms.travel.value = travel
    for (const wheel of wheels) wheel.rotation.x = -travel / wheel.position.y
    key.intensity = 3.8 + Math.sin(time * 34)
    flare.material.opacity = rear > 0 ? 0.35 + ignition * 0.65 : 0
    exhaust.intensity = ignition * 10
    jet.forEach((lamp, i) => {
      const t = i / jet.length
      lamp.position.z = 2.5 + ignition * t * (2.6 + 0.2 * Math.sin(time * 95))
      lamp.scale.setScalar((0.72 - t * 0.55) * ignition)
      lamp.material.opacity = ignition * (1 - t)
    })

    renderShot(gl, target, scene, camera)
  }

  function dispose() {
    screen.removeFromParent()
    target.dispose()
    screen.material.dispose()
    title.dispose()
    quad.dispose()
    road.material.dispose()
    for (const lamp of lamps) lamp.material.dispose()
    for (const part of [body, ...wheels]) part.geometry.dispose()
    // The paint and glow map are shared with Traffic.
  }
  return { screen, draw, dispose }
}

export function TumblerIntro({ run }: { run: Run }) {
  const { baseUrl } = useXRift()
  const cargo = useModels(cargoModel).cargo
  const ax5 = useBody(run.view.setup?.paint)
  const anchor = useRef<T.Group>(null)
  const shot = useRef<ReturnType<typeof createShot> | null>(null)
  useEffect(() => () => {
    shot.current?.dispose()
    shot.current = null
  }, [])
  useFrame(({ gl }) => {
    if (!anchor.current) return
    if (run.view.result?.ending && run.ended < 6 && cargo) {
      if (!shot.current) {
        shot.current = pickup(ax5, cargo, run.view.result.ending === 'true')
        anchor.current.add(shot.current.screen)
      }
      shot.current.draw(gl, run.ended / 6)
      return
    }
    if (run.tumblerIntro === null) {
      shot.current?.dispose()
      shot.current = null
      return
    }
    if (!shot.current) {
      const model = loadedModel(baseUrl, 'dark-tumbler')
      if (!model) {
        // Missing GLB: keep driving instead of stopping for the stand-in box.
        run.tumblerIntro = null
        return
      }
      shot.current = createShot(model, run.view.setup?.style === 'duel')
      anchor.current.add(shot.current.screen)
    }
    shot.current.screen.visible = !run.paused
    if (!run.paused) shot.current.draw(gl, run.tumblerIntro)
  })
  return <group ref={anchor} />
}
