import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Vector2 } from 'three'
import { Batch } from '../build'
import { reloadTime, shotTime, type Night } from './night'

// Oversized arcade sidearm with a luminous spine. Model points away along -Z.
function model() {
  const b = new Batch()
  const black = '#0d1529',
    silver = '#b9d8ec',
    blue = '#344875',
    coral = '#fe3e62',
    glow = '#50ffe6'
  b.box(0, -0.1, 0.012, 0.056, 0.157, 0.074, black)
  b.box(0, -0.042, -0.067, 0.068, 0.054, 0.227, blue)
  b.box(0, 0, -0.064, 0.078, 0.07, 0.253, silver)
  b.box(0, 0, -0.192, 0.086, 0.084, 0.046, black)
  b.box(0, 0.04, -0.073, 0.041, 0.014, 0.208, black)
  b.box(0, 0.048, -0.073, 0.009, 0.003, 0.171, glow)
  b.box(0, 0.05, -0.192, 0.012, 0.024, 0.011, coral)
  b.box(0, 0.005, 0.069, 0.07, 0.058, 0.018, black)
  b.box(0, 0.005, 0.079, 0.041, 0.008, 0.005, glow)
  for (const s of [-1, 1]) {
    b.box(s * 0.027, 0.045, 0.038, 0.022, 0.028, 0.025, black)
    b.box(s * 0.025, 0.052, 0.052, 0.009, 0.008, 0.003, glow)
    b.box(s * 0.04, -0.005, -0.106, 0.006, 0.039, 0.134, blue)
    b.box(s * 0.044, 0.003, -0.106, 0.004, 0.008, 0.114, glow)
    for (let j = 0; j < 4; j++) b.box(s * 0.04, 0, 0.047 - j * 0.018, 0.006, 0.056, 0.009, coral)
  }
  b.rod([0.03, -0.09, 0.067], [0.179, -0.216, 0.257], 0.053, '#22213f', 8, 0.08)
  b.rod([0.056, -0.112, 0.099], [0.065, -0.12, 0.11], 0.064, coral, 8)
  for (let j = 0; j < 3; j++) b.box(-0.011, -0.081 - j * 0.023, 0.034, 0.084, 0.021, 0.075, '#493859')
  return b.finish()
}

export function Pistol({ state }: { state: Night }) {
  const geometry = useMemo(model, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const parameters = useMemo(() => ({ uniforms: { motion: { value: new Vector2() }, power: { value: 0 } } }), [])
  useFrame(() => {
    const kick = state.flash / shotTime
    const reload = Math.sin((Math.PI * state.reload) / reloadTime)
    parameters.uniforms.motion.value.set(kick, reload)
    parameters.uniforms.power.value = state.boost > 0 ? 1 : 0
  })
  return (
    <mesh geometry={geometry} frustumCulled={false} raycast={() => {}}>
      <shaderMaterial
        args={[parameters]}
        vertexColors
        toneMapped={false}
        side={DoubleSide}
        vertexShader={`
          uniform vec2 motion;
          varying vec3 rgb;
          void main(){
            rgb=color;
            vec3 p=position;
            float angle=.24+.45*motion.x-.92*motion.y;
            p.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p.yz;
            p.xz=mat2(.95,-.31,.31,.95)*p.xz;
            float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
            float scale=.80*min(1.,aspect);
            p.xy*=scale;
            p.z*=.72;
            p+=vec3(.221*scale,-.177-.21*motion.y+.018*motion.x,-.35+.031*motion.x);
            gl_Position=vec4(p.x*1.5/aspect,p.y*1.5,.00025+p.z,-p.z);
          }`}
        fragmentShader={`
          varying vec3 rgb;
          uniform float power;
          void main(){
            vec3 c=rgb;
            if(rgb.g>.85 && rgb.r<.2) c=mix(rgb,vec3(1.,.32,.04),power);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
