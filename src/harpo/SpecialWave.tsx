import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Mesh, Vector2 } from 'three'
import { danceRadius, specialTime, type Night } from './night'

// The pulse stays on the street at the position and angle of the original attack.
export function SpecialWave({ state }: { state: Night }) {
  const pulse = useRef<Mesh>(null)
  const uniforms = useMemo(
    () => ({
      age: { value: 0 },
      facing: { value: new Vector2() },
      dance: { value: false },
    }),
    [],
  )
  useFrame(() => {
    const mesh = pulse.current
    if (!mesh) return
    const effect = state.special
    mesh.visible = !!effect
    if (!effect) return
    const dance = effect.kind === 'dance'
    mesh.scale.setScalar(dance ? danceRadius : 30)
    mesh.position.set(effect.x, 0.035, effect.z)
    uniforms.age.value = 1 - effect.time / specialTime
    uniforms.facing.value.set(Math.sin(effect.yaw), Math.cos(effect.yaw))
    uniforms.dance.value = dance
  })
  return (
    <mesh ref={pulse} rotation-x={-Math.PI / 2} frustumCulled={false} raycast={() => {}}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        transparent
        depthWrite={false}
        toneMapped={false}
        blending={AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          varying vec2 p;
          void main(){
            p = vec2(position.x,-position.y);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
          }`}
        fragmentShader={`
          varying vec2 p;
          uniform vec2 facing;
          uniform float age;
          uniform bool dance;
          void main(){
            float r = length(p);
            float forward = dot(p,facing) / max(.0001,r);
            if (r > 1. || (!dance && forward < .5)) discard;
            float a = atan(p.y,p.x);
            float front = 1.-pow(1.-min(age*1.5,1.),3.);
            float ring = exp(-abs(r-front)*72.) + .4*exp(-abs(r-front*.88)*110.);
            float glow;
            vec3 color;
            if(dance){
              float spiral = .5+.5*cos(7.*a+12.*r-14.*age);
              color = mix(vec3(.38,.03,1.),vec3(.06,1.,.85),spiral);
              glow = .65*pow(spiral,15.) + .24*pow(1.-spiral,9.);
            } else {
              float rays = pow(.5+.5*cos(60.*a),35.);
              color = mix(vec3(1.,.16,.02),vec3(1.,.85,.2),rays);
              glow = .65*rays+.8*exp(-abs(forward-.5)*100.);
            }
            float fade = 1.-smoothstep(.21,.87,age);
            float light = ring + (glow+.06)*(1.-smoothstep(front,front+.05,r))*(1.-r);
            gl_FragColor = vec4(color, light*fade);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
