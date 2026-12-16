import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DoubleSide, InstancedMesh, Object3D, ShaderMaterial } from 'three'
import { Batch } from '../build'
import { attackTime, capacity, dissolve, type Night } from './night'

const skin = '#9ce5b0',
  rot = '#388a7a',
  ink = '#100e21',
  cloth = '#314161',
  bone = '#ffefc2'
const hot = '#ff2854',
  mint = '#3dffe6'

function skull() {
  const b = new Batch()
  b.rod([0, -0.082, 0], [0, 0.12, 0], 0.144, skin, 9, 0.17)
  b.rod([0, 0.11, 0], [-0.02, 0.192, -0.026], 0.177, ink, 9, 0.119)
  b.box(0, -0.1, 0.066, 0.186, 0.123, 0.155, rot)
  b.box(0, -0.1, 0.15, 0.157, 0.098, 0.025, ink)
  for (const s of [-1, 1]) {
    b.box(0.15 * s, 0.003, -0.012, 0.045, 0.08, 0.043, rot)
    b.box(0.069 * s, 0.028, 0.139, 0.12, 0.087, 0.034, ink, s * 0.32)
    b.box(0.065 * s, 0.026, 0.16, 0.086, s > 0 ? 0.035 : 0.055, 0.019, hot, s * 0.28)
    b.box(0.061 * s, 0.027, 0.174, 0.025, 0.032, 0.009, bone)
    b.rod([s * 0.015, 0.062, 0.17], [s * 0.138, 0.104, 0.09], 0.023, rot, 4)
    b.rod([s * 0.083, -0.15, 0.14], [s * 0.126, -0.02, 0.086], 0.021, skin, 5)
  }
  b.rod([0, 0, 0.15], [0, -0.034, 0.195], 0.028, rot, 4, 0.016)
  for (let i = -3; i <= 3; i++) {
    const length = i === 1 ? 0.008 : i % 2 ? 0.037 : 0.024
    b.box(i * 0.021, -0.048 - length / 2, 0.169, 0.018, length, 0.012, bone)
    if (i % 2) b.box(i * 0.021, -0.138, 0.166, 0.018, 0.024, 0.013, bone)
    b.rod([i * 0.037, 0.15, 0], [i * 0.044 - 0.04, 0.195 + 0.036 * Math.cos(i * 2), -0.088], 0.047, cloth, 4, 0.005)
  }
  return b.finish()
}

function coat() {
  const b = new Batch()
  b.rod([0, 0.36, 0], [0, 0.605, 0.098], 0.098, rot)
  b.rod([0, -0.074, 0], [0, 0.41, 0.025], 0.168, cloth, 8, 0.221)
  b.box(0, 0.23, 0.188, 0.165, 0.387, 0.081, '#cfdbcb')
  b.box(0, 0.345, 0.24, 0.044, 0.172, 0.021, hot)
  for (const s of [-1, 1]) {
    b.rod([s * 0.117, -0.148, -0.02], [s * 0.173, 0.403, 0.042], 0.11, cloth, 6, 0.135)
    b.rod([s * 0.07, 0.158, 0.214], [s * 0.156, 0.467, 0.094], 0.035, '#6391ad', 4, 0.083)
    b.rod([s * 0.142, 0.445, 0.154], [s * 0.255, 0.44, 0.079], 0.018, mint, 4)
  }
  for (let i = 0; i < 4; i++) b.box(-0.026 + i * 0.018, 0.125 + i * 0.041, 0.236, 0.12, 0.018, 0.009, ink)
  return b.finish()
}

// Limb origins are the shoulder, hip and knee pivots.
function arm() {
  const b = new Batch()
  b.rod([0, 0.05, 0], [0, -0.31, 0], 0.114, cloth, 6, 0.073)
  b.rod([0, -0.2, 0], [0, -0.237, 0], 0.1, mint, 6)
  b.rod([0, -0.28, 0], [0, -0.55, 0.092], 0.073, skin, 6, 0.036)
  b.box(0, -0.585, 0.091, 0.102, 0.116, 0.069, rot)
  for (let i = 0; i < 4; i++) {
    const x = 0.028 * (i - 1.5)
    b.rod([x, -0.617, 0.093], [x * 1.7, -0.712 + Math.abs(x), 0.042], 0.015, skin, 4, 0.01)
  }
  return b.finish()
}

function leg(lower: boolean) {
  const b = new Batch()
  b.rod([0, 0, 0], [0, -0.379, 0], lower ? 0.086 : 0.116, '#25283f', 7, 0.079)
  if (lower) {
    b.box(0, -0.342, 0.038, 0.164, 0.132, 0.266, ink)
    b.box(0, -0.39, 0.038, 0.169, 0.025, 0.27, '#63869b')
  } else b.box(0, -0.325, 0.06, 0.134, 0.088, 0.083, rot)
  return b.finish()
}

// Per-instance channels carry the variant, attack flash and collapse progress.
function crowd() {
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    toneMapped: false,
    vertexShader: `
      varying vec3 rgb, pos, status;
      void main(){
        status = instanceColor;
        rgb = color;
        vec4 local = instanceMatrix * vec4(position,1.);
        pos = (modelMatrix * local).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `
      varying vec3 rgb, pos, status;
      void main(){
        float noise=fract(sin(dot(floor(pos*24.),vec3(19.1,77.9,16.2)))*3247.3);
        if(noise<status.z) discard;
        vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
        float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pos))),2.);
        vec3 tint=status.x<.5 ? vec3(.05,1.,.78) :
                  status.x<1.5 ? vec3(1.,.17,.43) : vec3(1.,.57,.04);
        vec3 c=rgb*(.83+.42*n.y);
        if(rgb.b>rgb.r*1.4 && rgb.g>rgb.r) c=mix(c,tint,.08);
        if(rgb.g>.76 && rgb.b>.55) c=tint*1.5;
        c+=tint*(.025+.4*rim);
        c+=vec3(1.,.018,.025)*status.y;
        if(status.z>0.) c=mix(c,tint*2.,smoothstep(0.,.4,status.z));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const parts = [coat(), skull(), arm(), arm(), leg(false), leg(false), leg(true), leg(true)].map((geometry) => {
    const mesh = new InstancedMesh(geometry, material, capacity)
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.setColorAt(0, new Color())
    return mesh
  })
  const base = new Object3D(),
    joint = new Object3D(),
    status = new Color()
  function pose(index: number, i: number, x: number, y: number, z: number, pitch: number, roll = 0) {
    joint.position.set(x, y, z)
    joint.rotation.set(pitch, 0, roll)
    joint.updateMatrix()
    parts[index].setMatrixAt(i, joint.matrix.premultiply(base.matrix))
    parts[index].setColorAt(i, status)
  }
  function update({ zombies }: Night) {
    zombies.forEach((z, i) => {
      const fall = z.fall ? 1 - z.fall / dissolve : 0
      const strike = z.attack / attackTime
      const step = Math.sin(z.stride)
      const lift = Math.abs(step) * 0.033
      status.setRGB(z.kind === 'walker' ? 0 : z.kind === 'runner' ? 1 : 2, z.hit ? 1 : strike, fall)
      base.position.set(z.x, (0.78 + lift - fall * 0.65) * z.size, z.z)
      base.rotation.set(-fall * 1.3 - z.hit, z.yaw, step * 0.048, 'YXZ')
      base.scale.set(z.size * (z.kind === 'brute' ? 1.26 : 1), z.size, z.size)
      base.updateMatrix()
      pose(0, i, 0, 0, 0, 0.08 + strike * 0.35)
      pose(1, i, 0, 0.747 - 0.093 * strike, 0.14 + strike * 0.24, -0.04 + step * 0.12, 0.19 * Math.cos(z.id))
      for (let j = 0; j < 2; j++) {
        const s = 2 * j - 1
        const thigh = step * s * 0.43
        const knee = 0.38 * Math.max(0, s * Math.cos(z.stride))
        pose(2 + j, i, s * 0.266, 0.418, 0.077 + strike * 0.15, -1.13 + thigh * 0.76 - strike * 0.64, s * 0.24)
        pose(4 + j, i, s * 0.116, 0, 0, thigh)
        pose(6 + j, i, s * 0.116, -0.374 * Math.cos(thigh), -0.374 * Math.sin(thigh), thigh + knee)
      }
    })
    for (const mesh of parts) {
      mesh.count = zombies.length
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }
  return {
    parts,
    update,
    dispose() {
      for (const part of parts) {
        part.geometry.dispose()
        part.dispose()
      }
      material.dispose()
    },
  }
}

export function Horde({ state }: { state: Night }) {
  const models = useMemo(crowd, [])
  useEffect(() => () => models.dispose(), [models])
  useFrame(() => models.update(state))
  return (
    <>
      {models.parts.map((part) => (
        <primitive key={part.uuid} object={part} />
      ))}
    </>
  )
}
