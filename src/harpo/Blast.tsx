import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { blastRadius, blastTime, type Night } from './night'

const SPARKS = 72
const hash = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// A star burst that hangs just above the impact. It is gone before the ring is half way out.
const flash = {
  vertexShader: `
    uniform float progress, radius;
    varying vec2 q;
    void main(){
      q = position.xy;
      float grow = 1. - pow(1. - min(progress / .22, 1.), 3.);
      vec4 c = modelViewMatrix * vec4(0., .55, 0., 1.);
      c.xy += q * radius * (.18 + .42 * grow);
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: `
    uniform float progress;
    varying vec2 q;
    void main(){
      float r = length(q);
      if(r > 1.) discard;
      float a = atan(q.y, q.x);
      float rays = pow(abs(cos(a * 4. + progress * 1.4)), 40.) * (1. - r);
      float core = exp(-r * r * 22.), halo = exp(-r * 4.5) * (1. - r);
      vec3 c = vec3(1.6, 1.25, .7) * core * 2.5 + vec3(1., .42, .06) * halo * 1.6 + vec3(1., .2, .55) * rays * 1.8;
      gl_FragColor = vec4(c * (1. - smoothstep(.08, .62, progress)), 1.);
      #include <colorspace_fragment>
    }`,
}

// A neon shock ring races over the wet street to the blast radius, trailed by a gold echo.
const ring = {
  vertexShader: `
    uniform float radius;
    varying vec2 q;
    void main(){
      q = position.xz * radius * 1.15;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(q.x, .04, q.y, 1.);
    }`,
  fragmentShader: `
    uniform float progress, radius;
    varying vec2 q;
    void main(){
      float R = radius * (1. - pow(1. - progress, 3.)), d = length(q), w = .1 + .35 * progress;
      float front = exp(-pow(abs(d - R) / w, 2.));
      float echo = exp(-pow(abs(d - R * .7) / (w * .45), 2.)) * .55;
      float dash = .55 + .45 * smoothstep(.2, .5, abs(fract(atan(q.y, q.x) * 3.8197 + progress * .6) - .5));
      float pool = (1. - smoothstep(0., max(R, .001), d)) * (1. - smoothstep(0., .5, progress)) * .5;
      float fade = smoothstep(0., .04, progress) * (1. - smoothstep(.5, 1., progress));
      vec3 c = vec3(1., .16, .5) * front * 2. * dash + vec3(1., .72, .2) * echo * 1.6 + vec3(1., .42, .08) * pool;
      gl_FragColor = vec4(c * fade, 1.);
      #include <colorspace_fragment>
    }`,
}

// A thin dome of light: only its rim glows, so the street stays readable through it.
const shell = {
  vertexShader: `
    uniform float progress, radius;
    varying vec3 n, v;
    void main(){
      float grow = 1. - pow(1. - min(progress / .6, 1.), 2.);
      vec4 w = modelMatrix * vec4(position * radius * (.15 + .6 * grow), 1.);
      n = mat3(modelMatrix) * normal;
      v = cameraPosition - w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform float progress;
    varying vec3 n, v;
    void main(){
      float rim = pow(max(0., 1. - abs(dot(normalize(n), normalize(v)))), 2.2);
      vec3 c = mix(vec3(1., .5, .1), vec3(1., .18, .6), rim) * rim * 1.6;
      gl_FragColor = vec4(c * (1. - smoothstep(.05, .6, progress)), 1.);
      #include <colorspace_fragment>
    }`,
}

// Embers fly out as streaks along their velocity, slow down, drop and burn out at different times.
const embers = {
  vertexShader: `
    uniform float age, radius, span;
    attribute vec2 corner;
    attribute vec4 seed;
    varying vec2 trail;
    varying vec3 tint;
    varying float heat;
    void main(){
      float life = age / (span * (.5 + .5 * seed.w));
      if(life >= 1.){
        gl_Position = vec4(0., 0., 2., 1.);
        return;
      }
      float speed = radius * (1.4 + 1.8 * fract(seed.w * 13.7)), slow = exp(-3.2 * age);
      vec3 p = seed.xyz * speed * (1. - slow) / 3.2 + vec3(0., .25 - 3. * age * age, 0.);
      vec4 c = modelViewMatrix * vec4(p, 1.);
      vec2 dir = (modelViewMatrix * vec4(seed.xyz * speed * slow - vec3(0., 6. * age, 0.), 0.)).xy;
      float l = max(length(dir), 1e-4), width = .045 * (1. - life);
      dir /= l;
      c.xy += vec2(-dir.y, dir.x) * corner.x * width - dir * corner.y * (width + l * .035);
      trail = corner;
      heat = 1. - life;
      float t = fract(seed.w * 5.31);
      tint = t < .4 ? vec3(1., .5, .1) : t < .75 ? vec3(1., .82, .3) : vec3(1., .22, .58);
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: `
    varying vec2 trail;
    varying vec3 tint;
    varying float heat;
    void main(){
      float glow = (1. - abs(trail.x)) * (1. - abs(trail.x)) * (1. - trail.y);
      vec3 c = mix(tint, vec3(1.6, 1.4, 1.1), glow * heat * .6) * glow * (.6 + 2.2 * heat * heat);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
}

function sparks() {
  const corner: number[] = [],
    seed: number[] = [],
    index: number[] = []
  for (let i = 0; i < SPARKS; i++) {
    // Mostly up and out, so the embers arc over the street instead of into it.
    const a = hash(i + 1) * Math.PI * 2,
      up = 0.12 + 0.88 * hash(i + 91),
      flat = Math.sqrt(1 - up * up),
      w = hash(i + 37)
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      corner.push(x, y)
      seed.push(Math.cos(a) * flat, up, Math.sin(a) * flat, w)
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(SPARKS * 12), 3))
  geometry.setAttribute('corner', new Float32BufferAttribute(corner, 2))
  geometry.setAttribute('seed', new Float32BufferAttribute(seed, 4))
  geometry.setIndex(index)
  return geometry
}

// Four additive draws share one set of uniforms; the whole group hides between blasts.
function burst() {
  const uniforms = {
    progress: { value: 0 },
    age: { value: 0 },
    radius: { value: blastRadius },
    span: { value: blastTime },
  }
  const group = new Group()
  group.visible = false
  const parts = [
    [new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ring],
    [new SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell],
    [new PlaneGeometry(2, 2), flash],
    [sparks(), embers],
  ] as const
  const meshes = parts.map(([geometry, shader]) => {
    const material = new ShaderMaterial({
      ...shader,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
    const mesh = new Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.raycast = () => {}
    group.add(mesh)
    return mesh
  })
  function update({ center, time }: Night['blast']) {
    group.visible = time > 0
    if (!group.visible) return
    group.position.copy(center)
    // The burst starts at the hit, but its reflection spreads along the street.
    meshes[0].position.y = -center.y
    uniforms.age.value = Math.max(0, blastTime - time)
    uniforms.progress.value = Math.min(1, uniforms.age.value / blastTime)
  }
  return {
    group,
    update,
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
  }
}

export function Blast({ state }: { state: Night }) {
  const fx = useMemo(burst, [])
  useEffect(() => () => fx.dispose(), [fx])
  useFrame(() => fx.update(state.blast))
  return <primitive object={fx.group} />
}
