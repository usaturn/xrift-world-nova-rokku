import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import { City, side, type XYZ } from './build'

const steel = '#546477',
  black = '#151927',
  bronze = '#c68b4c'
export function rig(c: City) {
  const { solid: b, rain: r } = c
  // Ladder trusses, power drops and acoustic panels.
  for (let i = 0; i < 3; i++) {
    const x = 7.15 + 2.13 * i
    for (const dy of [3.49, 3.75]) b.rod([x, dy, -4.57], [x, dy, 0.57], 0.039, steel)
    for (let j = 0; j < 16; j++) {
      const z = -4.57 + j * 0.321
      b.rod([x, j % 2 ? 3.49 : 3.75, z], [x, j % 2 ? 3.75 : 3.49, z + 0.321], 0.017, steel, 4, 0.017, false)
    }
    for (const s of [-1, 1]) {
      const z = -2 + s * 1.71
      b.rod([x, 3.6, z], [x, 3.428, z], 0.047, steel)
      b.rod([x, 3.42, z], [x, 3.15, z], 0.173, black, 12, 0.141)
      b.rod([x, 3.16, z], [x, 3.134, z], 0.126, s === 1 ? '#49f9ff' : '#ff3866', 12)
      c.lamp(x - 0.101, 3.113, z, 1.82, 1.5, s === 1 ? '#69fff8' : '#ff2c57', -side)
    }
  }
  for (const s of [-1, 1]) {
    const z = -2 + s * 1.85
    for (let j = 0; j < 7; j++) {
      const x = 6.52 + j
      const yaw = s === 1 ? Math.PI : 0
      for (const h of [0.97, 2.96]) r.panel('grille', x, h, -2 + s * 2.597, 0.908, 1.93, yaw, '#535373')
      if (j === 0 || j === 4) c.detail.panel('flyers', x, 1.91, -2 + s * 2.558, 0.858, 1.37, yaw, '#f3dcce')
      b.box(x, 0.24, -2 + s * 2.48, 0.962, 0.38, 0.18, black)
      b.box(x, 0.435, -2 + s * 2.43, 0.97, 0.034, 0.067, s === 1 ? '#18f8ff' : '#ff5977')
    }
    b.box(12.23, 0.299, z, 0.41, 0.583, 1.35, black)
    r.panel('grille', 11.999, 0.293, z, 1.285, 0.487, -side, '#9b9c9c')
    for (const h of [0.77, 2.08]) {
      for (const k of [-1, 1]) {
        b.box(12.127, h, z + 0.593 * k, 0.09, 1.266, 0.045, black)
        b.box(12.101, h + 0.621 * k, z, 0.082, 0.053, 1.21, steel)
      }
      for (let j = 0; j < 12; j++) {
        const q = (j * Math.PI) / 6,
          u = ((j + 1) * Math.PI) / 6
        const edge = (a: number): XYZ => [12.163, h + 0.521 * Math.cos(a), z + 0.521 * Math.sin(a)]
        b.rod(edge(q), edge(u), 0.016, steel, 4, 0.016, false)
      }
    }
    for (const j of s > 0 ? [0, 1] : [-1, 0, 1])
      c.rain.panel('riser', 14.17, 2, -2 + s * (j + 1) * 0.94, 0.92, 3.8, -side, '#543364')
    c.air.card(11.37, 1.74, z, 2.67, 3.47, -side, undefined, s === 1 ? '#497888' : '#963e71')
  }
  // Brass cymbals, tension rods, kick drum and stands.
  b.rod([13.61, 1.071, -2], [12.93, 1.071, -2], 0.506, '#891f38', 22)
  b.rod([12.93, 1.071, -2], [12.89, 1.071, -2], 0.51, steel, 24)
  b.rod([12.89, 1.071, -2], [12.86, 1.071, -2], 0.468, black, 24)
  c.signs.card(12.845, 1.074, -2, 0.741, 0.199, -side, 'stream')
  for (const s of [-1, 1]) {
    const z = -2 + s * 0.499
    b.rod([13.25, 0.55, z], [13.25, 1.33, z], 0.023, steel)
    b.rod([13.25, 1.26, z], [13.25, 1.57, z], 0.271, '#6d1b35', 17)
    for (const y of [1.26, 1.56]) b.rod([13.25, y, z], [13.25, y + 0.022, z], 0.281, steel, 17)
    for (let j = 0; j < 8; j++) {
      const a = j * 0.7854,
        x = 13.25 + 0.276 * Math.cos(a),
        zz = z + 0.276 * Math.sin(a)
      b.rod([x, 1.26, zz], [x, 1.57, zz], 0.009, steel)
    }
    const x = 12.87,
      t = z + 0.337 * s,
      y = 1.94 + 0.135 * s
    b.rod([x, 0.55, t], [x, y + 0.12, t], 0.016, steel)
    b.rod([x, y, t], [x, y + 0.076, t], 0.342, bronze, 24, 0.082)
    b.rod([x, y + 0.077, t], [x, y + 0.11, t], 0.086, bronze, 16, 0.026)
    for (let j = 0; j < 3; j++)
      b.rod([x, 0.84, t], [x + 0.28 * Math.cos(j * 2.09), 0.551, t + 0.28 * Math.sin(j * 2.09)], 0.01, steel)
  }
  // A small mixer below the existing listening terminal.
  b.box(10.83, 0.819, -2, 0.22, 0.138, 1, black)
  for (let j = 0; j < 13; j++) {
    const z = -2.443 + j * 0.073
    b.box(10.83, 0.891, z, 0.16, 0.009, 0.023, steel)
    b.box(10.806 + 0.047 * Math.sin(j), 0.906, z, 0.027, 0.03, 0.049, j % 3 === 0 ? '#ff343b' : '#e4d6d1')
  }
}
export function Beams({ live }: { live: boolean }) {
  const beams = useRef<T.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    beams.current?.children.forEach((o, i) => {
      o.rotation.x = (i % 2 ? 1 : -1) * (0.39 + Math.sin(t * (live ? 1.43 : 0.51) + i * 1.7) * 0.28)
      o.rotation.z = 0.18 * Math.sin(t * 0.84 + i)
      o.scale.x = o.scale.z = live ? 1.05 + 0.13 * Math.cos(t * Math.PI * 4) : 0.82
    })
  })
  return (
    <group ref={beams}>
      {[7.15, 9.28, 11.41].flatMap((x) =>
        [-1, 1].map((s) => (
          <group key={x + '-' + s} position={[x, 3.13, -2 + s * 1.71]}>
            <mesh position={[0, -1.86, 0]}>
              <cylinderGeometry args={[0.108, 0.638, 3.72, 16, 1, true]} />
              <shaderMaterial
                transparent
                depthWrite={false}
                blending={T.AdditiveBlending}
                side={T.DoubleSide}
                uniforms={{ tint: { value: new T.Color(s > 0 ? '#48e6fb' : '#fa3561') } }}
                vertexShader={`varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`}
                fragmentShader={`varying float h; uniform vec3 tint; void main(){gl_FragColor=vec4(tint,.11*h*h);}`}
              />
            </mesh>
          </group>
        )),
      )}
    </group>
  )
}
