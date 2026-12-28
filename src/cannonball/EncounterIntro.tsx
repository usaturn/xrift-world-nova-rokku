// Each encounter uses its own tracking camera. The player's camera (especially the headset) never moves.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import * as T from 'three'
import { course } from './course'
import { courseAtmosphere, skyMaterial, sunBearing, updateSky } from './CourseSky'
import { escapeEnding, trueEnding } from './dialogue'
import { useFesslerCrest } from './FesslerCrest'
import { introVehicles } from './introVehicles'
import { useBody, type Model } from './models'
import type { IntroKind, Run } from './run'
import { useModels, type PropModel } from './Props'
import { blakkHound, cockpit, darkTumbler } from './types'

const cut = 0.59

const titles = {
  hound: { unit: '交通機動隊   /   追撃開始', heading: blakkHound, caption: 'ブラックハウンド', accent: '#6ebaff' },
  limits: { unit: 'ストリートギャング連合   /   後方から接近', heading: 'LIMITS', caption: '金の目のヘッド', accent: '#b6ff1f' },
  shinsei: { unit: '暴走族連合   /   全車線封鎖', heading: '新星狂走會', caption: '総長　鬼道“鬼の”真也', accent: '#ff526b' },
  guard: { unit: 'フェスラー公国   /   追撃開始', heading: 'BORDER GUARD', caption: 'フェスラー国境警備隊', accent: '#ff81bd' },
  tumbler: { unit: 'N◎VA軍   /   試作高速装甲車', heading: 'DARK TUMBLER', caption: darkTumbler, accent: '#ffb52c' },
} satisfies Record<IntroKind, Plate>

type Plate = { unit: string; heading: string; caption: string; accent: string }

// Intersect the view ray with a wet road and two banks of passing lights.
// The camera tracks the car, so the road and its reflections flow towards +Z.
function underpass(kind: IntroKind) {
  const army = kind === 'tumbler'
  return new T.ShaderMaterial({
    uniforms: {
      travel: { value: 0 },
      hovering: { value: kind === 'guard' },
      axles: { value: kind === 'hound' ? new T.Vector2(0.07, 1.43) : new T.Vector2(-0.25, 1.37) },
      leftLight: { value: army ? new T.Color(1, 0.29, 0.025) : new T.Color(titles[kind].accent) },
      rightLight: { value: new T.Color(0.035, 0.46, 1) },
    },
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
      uniform bool hovering;
      uniform vec2 axles;
      uniform vec3 leftLight, rightLight;
      varying vec3 ray;
      float strip(float d, float w) { return 1. - smoothstep(w, w + max(.002, fwidth(d)), abs(d)); }
      void main() {
        vec3 dir = normalize(ray);
        float wall = (7. - sign(dir.x) * cameraPosition.x) / max(abs(dir.x), .0001);
        float road = cameraPosition.y / max(-dir.y, .0001);
        vec3 p = cameraPosition + dir * min(road, wall);
        float z = p.z - travel;
        vec3 light = p.x > 0. ? rightLight : leftLight;
        float dash = smoothstep(.1, .27, fract(z / 12.)) * (1. - smoothstep(.87, 1., fract(z / 12.)));
        vec3 c = vec3(.005, .011, .026);
        if (road < wall) {
          float grain = .35 + .3 * fract(sin(dot(floor(vec2(p.x * 70., z * 1.5)), vec2(14.1, 3.4))) * 4537.);
          float x = abs(p.x);
          c += (.25 + .75 * grain) * (.045 + .17 * dash) * light * smoothstep(.3, 4., x);
          c += strip(x - 2.5, .055) * (.14 + .39 * dash) * vec3(.6, .72, 1.);
          c += strip(x - 4.9, .07) * leftLight;
          if (hovering) {
            float jet = abs(x - 1.65);
            c += leftLight * exp(-1.8 * jet - .42 * abs(p.z - 3.)) * (.3 + .6 * grain);
          } else {
            c += exp(-1.6 * abs(x - .57)) * exp(-.75 * abs(p.z + 3.1)) * vec3(.4, .68, 1.) * (.2 + .4 * grain);
            c += leftLight * exp(-x - abs(p.z - 3.)) * (.25 + .3 * grain);
            c *= smoothstep(.45, 1.15, length(p.xz / vec2(1.4, 2.75)));
            c *= smoothstep(.18, .52, length(vec2(x - .93, abs(p.z - axles.x) - axles.y)));
          }
        } else {
          float y = p.y;
          float seam = abs(fract(z / 5.) - .5);
          c += vec3(.015, .035, .065) * (1. - smoothstep(0., 5., y)) * smoothstep(.01, .16, seam);
          c += light * (.25 * exp(-2. * abs(y - 1.)) + strip(y - .42, .024) + strip(y - .56, .009));
          c += dash * (light * (.4 * exp(-4. * abs(y - 2.6)) + strip(y - 2.6, .08)) + strip(y - 2.6, .025) * .65);
          c += rightLight * strip(y - 4.5, .05) * smoothstep(.1, .25, seam);
        }
        gl_FragColor = vec4(mix(c, vec3(.045, .085, .16), smoothstep(8., 52., abs(p.z))), 1.);
      }`,
  })
}

function nameplate({ unit, heading, caption, accent }: Plate, ending = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 1152
  canvas.height = 240
  const pen = canvas.getContext('2d')!
  pen.setTransform(1, 0, -0.2, 1, 54, 0)
  pen.fillStyle = accent
  for (let i = 0; i < 3; i++) pen.fillRect(i * 21, 12, 13, 29)
  pen.font = 'bold 30px sans-serif'
  pen.fillText(unit, 80, 39)
  pen.font = '900 132px sans-serif'
  pen.fillStyle = '#ffffff'
  pen.strokeStyle = '#ffffff'
  pen.lineWidth = 3
  pen.fillText(heading, 0, 162, 1080)
  pen.strokeText(heading, 0, 162, 1080)
  pen.fillStyle = accent
  pen.font = 'bold 42px sans-serif'
  pen.fillText(caption, 4, 222, 1080)
  const line = Math.max(373, pen.measureText(caption).width + 34)
  if (!ending && line < 1080) pen.fillRect(line, 202, 1080 - line, 5)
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

const cargoModel = ['cargo']

// The jet and AX5 are already in memory for the airfield. Shoot the rendezvous from a tracking camera.
function pickup(car: Model, cargo: PropModel, finale: boolean) {
  const scene = new T.Scene()
  const look = { ...course.sectionAt(course.length).look, density: 0.011 }
  scene.fog = new T.FogExp2(look.fog, look.density)
  const sky = new T.Mesh(new T.SphereGeometry(160, 48, 24), skyMaterial())
  sky.renderOrder = -1000
  // The runway points along -Z in this shot. Frame the rising sun beside the jet.
  scene.add(sky)
  const camera = new T.PerspectiveCamera(48, 1, 0.05, 240)
  const target = new T.WebGLRenderTarget()
  const quad = new T.PlaneGeometry(2, 2)
  const title = nameplate({
    unit: finale ? 'ミロワール   /   公国正門からの通信' : 'アフター・ピリオド   /   滑走路より',
    heading: finale ? 'TRUE END' : 'KAZE',
    caption: finale ? trueEnding.text : escapeEnding.text,
    accent: '#ffb52c',
  }, true)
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
    kind: 'ending' as const,
    screen,
    draw(gl: T.WebGLRenderer, time: number, dawn = 0) {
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
      courseAtmosphere(scene, look, dawn)
      const bearing = aspect < 1 ? (finale ? -0.17 : 0.32) : 0.05
      sky.rotation.y = bearing - sunBearing
      sky.position.copy(camera.position)
      updateSky(sky.material, scene, time * 6, dawn)
      sun.intensity = 1 + 4 * T.MathUtils.smoothstep(dawn, 0, 0.4)
      renderShot(gl, target, scene, camera)
    },
    dispose() {
      screen.removeFromParent()
      for (const resource of [target, screen.material, title, quad, asphalt, stripe, sky.geometry, sky.material]) resource.dispose()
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

function createShot(kind: IntroKind, baseUrl: string, duel: boolean, crest?: T.Texture) {
  const vehicles = introVehicles(kind, baseUrl, duel, crest)
  if (!vehicles) return null
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(38, 1, 0.05, 30)
  const target = new T.WebGLRenderTarget(1, 1, { samples: 2 })
  const quad = new T.PlaneGeometry(2, 2)
  const road = new T.Mesh(quad, underpass(kind))
  road.frustumCulled = false
  road.renderOrder = -1
  const narukami = kind === 'tumbler' && duel
  const title = nameplate(narukami ? { ...titles.tumbler, heading: 'NARUKAMI', caption: '鳴雷' } : titles[kind])
  const screen = new T.Mesh(quad, composite(target.texture, title))
  screen.renderOrder = 1250
  screen.frustumCulled = false
  screen.raycast = () => {}
  screen.scale.set(3.2, 1.8, 1)
  const key = new T.DirectionalLight(0xd2eaff, 4)
  key.position.set(-3, 5, -2)
  const rim = new T.DirectionalLight(narukami ? 0x8261ff : kind === 'tumbler' ? 0xffa143 : titles[kind].accent, 7)
  rim.position.set(2, 1.5, 2)
  scene.add(road, vehicles.group, key, rim, new T.HemisphereLight(0xc6ddff, 0x735745, 1.35))

  const draw = (gl: T.WebGLRenderer, time: number) => {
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

    // Start at the nose, reveal the formation, then follow it from behind as it pulls away.
    const front = Math.min(1, time / cut)
    const rear = Math.max(0, (time - cut) / (1 - cut))
    const sweep = 1 - (1 - front) ** 2
    const launch = T.MathUtils.smoothstep(rear, 0.66, 1)
    if (kind === 'guard') {
      if (time < cut) {
        camera.position.set(-2.4 + 4.6 * sweep, 1.65 - 0.9 * front, -4.8 - 3.6 * sweep)
        camera.lookAt(-1.5 + 1.5 * sweep, 1.55, -1)
      } else {
        camera.position.set(-1.6 + 3.1 * rear, 3.3 - 2.4 * rear, 9 + 7 * launch)
        camera.lookAt(0, 1.62, 1.3)
      }
    } else if (kind === 'limits' || kind === 'shinsei') {
      const wide = kind === 'limits' ? 1.2 : 1
      if (time < cut) {
        camera.position.set(-0.5 + 2.5 * sweep, 0.45 + 1.2 * front, (-3.8 - 4.3 * sweep) * wide)
        camera.lookAt(0, 0.56 + 0.18 * front, -1.65 + 1.65 * sweep)
      } else {
        camera.position.set(2.3 - 5 * rear, 2.6 - 1.6 * rear, (8.5 + 1.7 * rear) * wide + 7 * launch)
        camera.lookAt(0, 0.85, 1.4)
      }
    } else if (time < cut) {
      camera.position.set(-0.6 - 3.6 * sweep, 0.43 + 0.91 * front, -3.75 - 0.12 * sweep)
      camera.lookAt(0, 0.43, -1.25 + 0.95 * sweep)
    } else {
      camera.position.set(-3.8 + 1.85 * rear, 1.88 - 1.12 * rear, 3.6 + 2.8 * rear + 7 * launch)
      camera.lookAt(0, 0.5, 0.7 - 0.7 * rear)
    }
    camera.rotateZ(time < cut ? 0.07 - 0.1 * front : -0.08 + 0.1 * rear)
    const travel = time * 43 + launch * 12
    road.material.uniforms.travel.value = travel
    key.intensity = 3.8 + Math.sin(time * 34)
    vehicles.animate(time, rear, travel)
    renderShot(gl, target, scene, camera)
  }

  const dispose = () => {
    screen.removeFromParent()
    target.dispose()
    screen.material.dispose()
    title.dispose()
    quad.dispose()
    road.material.dispose()
    vehicles.dispose()
  }
  return { kind, screen, draw, dispose }
}

export function EncounterIntro({ run }: { run: Run }) {
  const { baseUrl } = useXRift()
  const crest = useFesslerCrest(run.view.gateUnlocked)
  const cargo = useModels(cargoModel).cargo
  const ax5 = useBody(run.view.setup?.paint)
  const anchor = useRef<T.Group>(null)
  const shot = useRef<ReturnType<typeof createShot | typeof pickup>>(null)
  useEffect(() => () => {
    shot.current?.dispose()
    shot.current = null
  }, [])
  useFrame(({ gl }) => {
    if (!anchor.current) return
    const intro = run.intro
    const ending = run.ended < 6 && cargo && run.view.result?.ending
    if (shot.current?.kind !== (ending ? 'ending' : intro?.kind)) {
      shot.current?.dispose()
      shot.current = null
    }
    if (!intro && !ending) return
    if (!shot.current) {
      shot.current = intro
        ? createShot(intro.kind, baseUrl, run.view.setup?.style === 'duel', crest)
        : pickup(ax5, cargo, ending === 'true')
      if (!shot.current) {
        // Never hold the race for a missing model. Another queued shot can still play.
        run.finishIntro()
        return
      }
      anchor.current.add(shot.current.screen)
    }
    shot.current.screen.visible = !run.paused
    if (!run.paused) shot.current.draw(gl, intro ? intro.progress : run.ended / 6, run.view.dawn)
  })
  return <group ref={anchor} />
}
