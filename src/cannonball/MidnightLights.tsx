// Beyond the Midnight at the west portal. One draw call for both wings and the sparks.
// The strips live in road space, so the cockpit, traffic and scenery can obscure them in either eye.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, DoubleSide, type InstancedMesh, type ShaderMaterial } from 'three'
import { midnightLightBeats, type Course, type RunView } from './types'

const vertex = /* glsl */ `
uniform float beat;
varying vec2 strip;
varying vec3 tint;
varying float light;

void main() {
  // Mirror each strip about the carriageway. The first eight pairs trace long, swept feathers.
  float i = floor(float(gl_InstanceID) * .5);
  float side = mod(float(gl_InstanceID), 2.) * 2. - 1.;
  float seed = fract(i * .618034);
  float u = uv.y;
  float crossway = uv.x * 2. - 1.;
  float kick = max(0., beat);
  float lift = smoothstep(-2.3, 0., beat);
  float open = smoothstep(-.08, .85, beat);
  float pulse = exp(-3. * mod(kick, 2.));
  vec3 ice = vec3(.015, .82, 1.);
  vec3 pink = vec3(1., .015, .35);
  vec3 p;
  if (i < 8.) {
    float row = i / 7.;
    // A low line draws in on each side during the pickup, then fans out above the guardrails.
    float wave = fract(.5 * kick - .35 * row + u);
    float flare = exp(-12. * wave);
    float arc = sin(u * 3.14159);
    float height = .65 + row * (1. + open * (4. + 12. * arc));
    float x = 8.6 + row * 1.6 + arc * open * (1.5 + row * 6. + pulse);
    float width = (.38 + .6 * row + .52 * flare) * (.18 + .82 * open);
    p = vec3(side * x, height + width * crossway, -2. - 96. * u);
    tint = mix(ice, pink, smoothstep(.22, .8, row));
    light = (.38 + .42 * pulse + .85 * flare) * lift;
  } else {
    // Trails fly past in waves every two beats. Keep the whole driving lane clear.
    float age = fract(kick * .5 + seed);
    float angle = fract(i * .27183) * 1.48;
    vec2 dir = vec2(cos(angle), sin(angle));
    float trail = 4. + 24. * fract(i * .418);
    float radius = 10. + 13. * seed + 6. * age;
    vec2 xy = dir * radius + vec2(-dir.y, dir.x) * crossway * (.09 + seed * .33);
    p = vec3(side * xy.x, 1. + xy.y, -110. + 145. * age - trail * u);
    tint = i < 23. ? vec3(1., .55, .12) : (seed > .5 ? pink : ice);
    light = smoothstep(0., .15, age) * smoothstep(-.06, .08, beat) * (.55 + pulse);
  }
  light *= 1. - smoothstep(20., 24., beat);
  strip = vec2(crossway, u);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`

const fragment = /* glsl */ `
varying vec2 strip;
varying vec3 tint;
varying float light;
void main() {
  float d = abs(strip.x);
  float core = 1. - smoothstep(.025, .16, d);
  float glow = (1. - d) * (1. - d);
  float ends = smoothstep(0., .08, strip.y) * (1. - smoothstep(.52, 1., strip.y));
  gl_FragColor = vec4(mix(tint, vec3(1.), core * .65), light * ends * (.65 * glow + .45 * core));
  #include <colorspace_fragment>
}`

export function MidnightLights({ view, course }: { view: RunView; course: Course }) {
  const mesh = useRef<InstancedMesh>(null)
  const uniforms = useMemo(() => ({ beat: { value: 0 } }), [])
  const frame = useMemo(() => ({ x: 0, y: 0, z: 0, yaw: 0 }), [])
  useFrame(() => {
    const lights = mesh.current
    if (!lights) return
    const beat = view.midnightBeat
    if (beat === undefined || beat >= midnightLightBeats || view.phase !== 'race' || view.paused || view.cut) {
      lights.visible = false
      return
    }
    lights.visible = true
    course.sample(view.s, frame)
    lights.position.set(frame.x, frame.y, frame.z)
    lights.rotation.y = frame.yaw
    ;(lights.material as ShaderMaterial).uniforms.beat.value = beat
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, 144]} visible={false} frustumCulled={false} raycast={() => {}}>
      <planeGeometry args={[1, 1, 1, 16]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        blending={AdditiveBlending}
        depthWrite={false}
        side={DoubleSide}
        forceSinglePass
        toneMapped={false}
      />
    </instancedMesh>
  )
}
