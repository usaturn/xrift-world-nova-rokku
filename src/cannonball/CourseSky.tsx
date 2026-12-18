// Night sky and sea that follow the camera: stars, the moon, distant city glow on the horizon,
// and a rippling sea with the moon's path of light on it.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { SEA, course } from './course'
import { underseaCut } from './scenery'

/** Toward the moon, course-local. Ahead and to the right along the coast, straight ahead at the port. */
export const moonDir = new T.Vector3(-0.88, 0.17, 0.25).normalize()

/** Camera position in the parent's space (course-local when the parent is the course group) */
export function cameraLocal(obj: T.Object3D | null, camera: T.Camera, out: T.Vector3) {
  camera.getWorldPosition(out)
  if (obj?.parent) obj.parent.worldToLocal(out)
  return out
}

/** Shared between the course parts: where the camera is, and whether it is near the course at all */
export type Tracker = { cam: T.Vector3; active: boolean }

/**
 * The sea is cut over the undersea tunnel only while the camera is within this reach of it (along its axis beyond
 * the portals, and across): from there one can look into the tubes. From further away the deep roof stays under water
 */
const CUT_REACH = { along: 350, across: 80 }
const cutAxis = new T.Vector2(...underseaCut.axis)
/** Whether course-local (x, z) is within the tunnel's rectangle grown by `along` and `across` */
function nearTunnel(x: number, z: number, along: number, across: number) {
  const dx = x - underseaCut.centre[0],
    dz = z - underseaCut.centre[1]
  return Math.abs(dx * cutAxis.x + dz * cutAxis.y) < underseaCut.half[0] + along && Math.abs(-dx * cutAxis.y + dz * cutAxis.x) < underseaCut.half[1] + across
}

const skyVertex = /* glsl */ `
varying vec3 dir;
void main() {
  dir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const skyFragment = /* glsl */ `
uniform vec3 moon, horizon, zenith;
uniform float time;
varying vec3 dir;
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float lobe(float az, float center, float width) {
  return pow(max(cos(az - center), 0.0), width);
}
void main() {
  vec3 d = normalize(dir);
  float h = d.y;
  vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.42));
  if (h < 0.0) col = horizon * (1.0 + h * 1.5);
  // Glow of towns below the horizon: Kisara behind (NE), the Boso hills (E), Fesslar and the bay (NW), Tateyama (SW)
  float az = atan(d.x, -d.z);
  float band = exp(-max(h, 0.0) * 16.0);
  col += vec3(0.16, 0.03, 0.13) * band * lobe(az, 0.75, 6.0);
  col += vec3(0.05, 0.04, 0.10) * band * lobe(az, 1.8, 4.0);
  col += vec3(0.17, 0.11, 0.03) * band * lobe(az, -0.9, 5.0);
  col += vec3(0.04, 0.10, 0.14) * band * lobe(az, -2.4, 6.0);
  // Far lights strung along the horizon
  if (h > -0.012 && h < 0.03) {
    vec2 g = vec2(az * 520.0, h * 900.0);
    vec2 c = floor(g);
    float r = hash(vec3(c, 3.0));
    float w = lobe(az, 0.75, 2.0) + lobe(az, -0.9, 2.0) + 0.6 * lobe(az, -2.4, 3.0) + 0.3;
    if (r > 1.0 - 0.06 * w) {
      float k = smoothstep(0.42, 0.0, length(g - c - 0.5));
      vec3 tint = mix(vec3(1.0, 0.75, 0.45), vec3(0.6, 0.85, 1.0), hash(vec3(c, 9.0)));
      col += tint * k * (0.5 + 0.5 * sin(time * (1.0 + r * 3.0) + r * 40.0)) * 0.9;
    }
  }
  // Stars
  vec3 q = d * 260.0;
  vec3 cell = floor(q);
  float r = hash(cell);
  if (r > 0.982 && h > 0.02) {
    vec3 at = cell + 0.5 + (vec3(hash(cell + 1.0), hash(cell + 2.0), hash(cell + 3.0)) - 0.5) * 0.5;
    float k = smoothstep(0.55, 0.0, length(q - at));
    float twinkle = 0.65 + 0.35 * sin(time * (2.0 + r * 5.0) + r * 91.0);
    col += vec3(0.75, 0.82, 1.0) * k * twinkle * (0.35 + 0.9 * hash(cell + 7.0)) * smoothstep(0.02, 0.22, h);
  }
  // The moon with a soft halo and a few darker seas on its face
  float m = dot(d, moon);
  float disc = smoothstep(0.99978, 0.99985, m);
  vec3 side = normalize(cross(moon, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, moon);
  vec2 f = vec2(dot(d, side), dot(d, up)) / 0.0175;
  float maria = smoothstep(0.35, 0.0, length(f - vec2(0.25, 0.2))) * 0.25 + smoothstep(0.3, 0.0, length(f - vec2(-0.3, -0.15))) * 0.2;
  col += vec3(1.0, 0.98, 0.92) * disc * (1.25 - maria);
  col += vec3(0.30, 0.36, 0.55) * pow(max(m, 0.0), 900.0) * 0.6 + vec3(0.06, 0.08, 0.14) * pow(max(m, 0.0), 30.0);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

const seaVertex = /* glsl */ `
uniform vec2 origin;
varying vec3 wp;
varying vec2 lp;
#include <fog_pars_vertex>
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  wp = w.xyz;
  // Course-local xz: the plane is centred on the camera and turned -90 degrees about x (its +y is course -z)
  lp = vec2(origin.x + position.x, origin.y - position.y);
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const seaFragment = /* glsl */ `
uniform vec3 moon, deep, sky;
uniform float time;
uniform vec2 cutC, cutAxis, cutHalf;
uniform float cutOn;
varying vec3 wp;
varying vec2 lp;
#include <fog_pars_fragment>
void main() {
  // No sea over the undersea tunnel while the camera is near it (it would show inside the tubes)
  if (cutOn > 0.5) {
    vec2 d = lp - cutC;
    if (abs(dot(d, cutAxis)) < cutHalf.x && abs(dot(d, vec2(-cutAxis.y, cutAxis.x))) < cutHalf.y) discard;
  }
  vec3 v = normalize(wp - cameraPosition);
  vec2 p = wp.xz;
  float t = time;
  vec2 g = vec2(cos(p.x * 0.21 + t * 1.3), cos(p.y * 0.17 - t * 1.1)) * 0.07;
  g += vec2(cos(p.x * 0.53 - p.y * 0.31 + t * 2.1), cos(p.y * 0.61 + p.x * 0.27 + t * 1.7)) * 0.05;
  g += vec2(cos(p.x * 1.37 + p.y * 0.9 + t * 3.3), cos(p.y * 1.21 - p.x * 1.1 + t * 2.9)) * 0.035;
  g += vec2(cos(p.x * 3.1 - p.y * 2.3 + t * 5.0), cos(p.y * 2.7 + p.x * 1.9 + t * 4.4)) * 0.02;
  vec3 n = normalize(vec3(g.x, 1.0, g.y));
  vec3 r = reflect(v, n);
  float fres = pow(1.0 - max(dot(-v, n), 0.0), 5.0);
  vec3 col = mix(deep, sky, fres);
  float a = max(dot(r, moon), 0.0);
  float glint = pow(a, 260.0) * 7.0 + pow(a, 40.0) * 0.22;
  // A shimmering path toward the moon: bright where the view lines up with its bearing
  vec2 hv = normalize(v.xz), hm = normalize(moon.xz);
  float bearing = 1.0 - dot(hv, hm);
  float path = exp(-bearing * 900.0) * (0.6 + 0.4 * sin(p.x * 2.3 + p.y * 1.7 + t * 4.0) * sin(p.y * 3.1 - t * 3.0));
  float sparkle = step(0.86, fract(sin(dot(floor(p * 1.7), vec2(12.9898, 78.233)) + floor(t * 6.0)) * 43758.5453));
  glint += path * (0.5 + sparkle * 1.6) * smoothstep(0.0, -0.05, v.y);
  vec3 light = vec3(0.85, 0.9, 1.0) * glint;
  float fogFactor = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    col = mix(col, fogColor, fogFactor);
  #endif
  // The moon's path stays visible a little further than the water itself
  gl_FragColor = vec4(col + light * (1.0 - fogFactor * 0.6), 1.0);
  #include <colorspace_fragment>
}`

export function CourseSky({ track }: { track: Tracker }) {
  const dome = useRef<T.Mesh>(null)
  const sea = useRef<T.Mesh>(null)
  const sky = useMemo(
    () =>
      new T.ShaderMaterial({
        uniforms: {
          moon: { value: moonDir },
          horizon: { value: new T.Color(course.atmosphere.fog) },
          zenith: { value: new T.Color('#010208') },
          time: { value: 0 },
        },
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: T.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      }),
    [],
  )
  const water = useMemo(
    () =>
      new T.ShaderMaterial({
        uniforms: T.UniformsUtils.merge([
          T.UniformsLib.fog,
          {
            moon: { value: moonDir },
            deep: { value: new T.Color('#050a17') },
            sky: { value: new T.Color(course.atmosphere.fog).multiplyScalar(1.4) },
            time: { value: 0 },
            origin: { value: new T.Vector2() },
            cutC: { value: new T.Vector2(...underseaCut.centre) },
            cutAxis: { value: cutAxis.clone() },
            cutHalf: { value: new T.Vector2(...underseaCut.half) },
            cutOn: { value: 0 },
          },
        ]),
        vertexShader: seaVertex,
        fragmentShader: seaFragment,
        fog: true,
        toneMapped: false,
      }),
    [],
  )
  useEffect(
    () => () => {
      sky.dispose()
      water.dispose()
    },
    [sky, water],
  )
  useFrame(({ clock, scene }) => {
    const t = clock.elapsedTime
    // The horizon takes the fog colour so the far scenery melts into the sky (core blends it per section)
    if (scene.fog instanceof T.FogExp2) {
      sky.uniforms.horizon.value.copy(scene.fog.color)
      water.uniforms.sky.value.copy(scene.fog.color).multiplyScalar(1.4)
    }
    sky.uniforms.time.value = t
    water.uniforms.time.value = t
    const { cam, active } = track
    if (dome.current) {
      dome.current.visible = active
      dome.current.position.copy(cam)
    }
    if (sea.current) {
      sea.current.visible = active
      sea.current.position.set(cam.x, SEA, cam.z)
      water.uniforms.origin.value.set(cam.x, cam.z)
      water.uniforms.cutOn.value = nearTunnel(cam.x, cam.z, CUT_REACH.along, CUT_REACH.across) ? 1 : 0
    }
  })
  return (
    <group>
      <mesh ref={dome} material={sky} renderOrder={-1000} frustumCulled={false}>
        <sphereGeometry args={[480, 48, 24]} />
      </mesh>
      <mesh ref={sea} material={water} rotation-x={-Math.PI / 2} frustumCulled={false}>
        <planeGeometry args={[1500, 1500]} />
      </mesh>
    </group>
  )
}
