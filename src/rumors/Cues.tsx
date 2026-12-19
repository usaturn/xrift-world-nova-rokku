import { useFrame } from '@react-three/fiber'
import { useWorldAudio } from '@xrift/world-components'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, SRGBColorSpace, type Mesh, type PlaneGeometry, type ShaderMaterial } from 'three'
import { side } from '../build'
import { guitarOrigin } from '../guitars'
import { eyeShop, shopCenter } from '../layout'
import { surface, text } from '../stream/art'
import type { Story } from './dialogue'

// A short pick attack with a bend, then the octave feeds back over the sustained string.
function sustain(t: number) {
  const attack = Math.exp(-t * 36)
  const phase = 2 * Math.PI * 293.66 * (t + 0.009 * Math.exp(-t * 11)) + 0.24 * Math.sin(t * 34)
  const string = Math.sin(phase) + 0.37 * Math.sin(phase * 2) + 0.22 * Math.sin(phase * 3) + attack * (Math.random() - 0.5)
  const feedback = Math.sin(phase * 2.001) * (1 - Math.exp(-t * 0.55))
  return Math.tanh(2.4 * string + feedback) * Math.min(1, t * 300, (5 - t) * 0.65) * 0.074
}

export function useShopSound(story: Story | undefined, sound: boolean) {
  const { getContext, getDestination } = useWorldAudio()
  useEffect(() => {
    if (!sound || (story !== 'guitar' && story !== 'exchange')) return
    const context = getContext()
    const guitar = story === 'guitar'
    const rate = 22050
    const buffer = context.createBuffer(1, guitar ? rate * 5 : rate, rate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      const t = i / rate
      data[i] = guitar ? sustain(t) : (Math.random() - 0.5) * 0.11 * Math.exp(-6 * ((t * 18) % 1))
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = !guitar
    source.connect(getDestination())
    source.start()
    return () => {
      source.stop()
      source.disconnect()
    }
  }, [getContext, getDestination, story, sound])
}

export function PedalLight({ active }: { active: boolean }) {
  const lamp = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (lamp.current) lamp.current.visible = active || Math.sin(clock.elapsedTime * 4) > -0.1
  })
  return (
    <mesh ref={lamp} position={[guitarOrigin[0] + 1.822, 0.909, guitarOrigin[2] + 0.195]}>
      <sphereGeometry args={[0.014, 10, 6]} />
      <meshBasicMaterial color="#74ff9c" toneMapped={false} />
    </mesh>
  )
}

export function PinkEyes() {
  return [-1, 1].map((s) => (
    <mesh key={s} position={[4.4, 1.895, 3.65 - 0.513 + s * 0.104]}>
      <boxGeometry args={[0.014, 0.099, 0.048]} />
      <meshBasicMaterial color="#ff46b1" toneMapped={false} />
    </mesh>
  ))
}

export function CashCounter() {
  const z = shopCenter(4) - 0.597
  const notes = useRef<Mesh>(null)
  const fed = useRef(0)
  const pen = useMemo(() => surface(320, 64), [])
  const digits = useMemo(() => {
    const map = new CanvasTexture(pen.canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [pen])
  useEffect(() => () => digits.dispose(), [digits])
  useFrame((_, dt) => {
    if (!notes.current) return
    const before = Math.floor(fed.current)
    fed.current += dt * 18
    const progress = fed.current % 1
    notes.current.position.x = 5.79 - 0.21 * progress
    notes.current.rotation.z = 0.32 * Math.sin(Math.PI * progress)
    if (before === Math.floor(fed.current) && before !== 0) return
    pen.fillStyle = '#07111b'
    pen.fillRect(0, 0, 320, 64)
    text(pen, 'COUNT', 15, 34, 29, '#ffdb76')
    text(pen, String(128 + Math.floor(fed.current)).padStart(6, '0'), 147, 34, 42, '#63ffcf')
    digits.needsUpdate = true
  })
  return (
    <group position-z={z}>
      <mesh ref={notes} position={[5.79, 1.244, 0]}>
        <boxGeometry args={[0.15, 0.008, 0.344]} />
        <meshBasicMaterial color="#e9efbe" toneMapped={false} />
      </mesh>
      <mesh position={[5.646, 1.092, 0]} rotation-y={-side}>
        <planeGeometry args={[0.412, 0.078]} />
        <meshBasicMaterial map={digits} toneMapped={false} />
      </mesh>
    </group>
  )
}

// Blue-violet interference on the focus monitor. During playback the noise
// recedes and the four six-pointed Blueberry stars come into focus.
export function EyeMonitor({ active }: { active: boolean }) {
  const screen = useRef<Mesh<PlaneGeometry, ShaderMaterial>>(null)
  useFrame(({ clock }) => {
    if (screen.current) screen.current.material.uniforms.time.value = clock.elapsedTime
  })
  return (
    <mesh ref={screen} position={[-5.944, 1.163, shopCenter(eyeShop.bay) - 1.884]} rotation-y={side}>
      <planeGeometry args={[0.594, 0.28]} />
      <shaderMaterial
        uniforms={{ time: { value: 0 }, playing: { value: active } }}
        vertexShader={`
          varying vec2 st;
          void main(){ st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
        `}
        fragmentShader={`
          varying vec2 st;
          uniform float time;
          uniform bool playing;
          void main(){
            float row=floor(st.y*90.);
            float noise=fract(sin(row*43.1+floor(time*20.))*4375.5);
            float glow=exp(-24.*abs(st.y-fract(time*.6)));
            vec3 c=vec3(.12,.09,.55)*(noise+glow)*(playing?.25:1.);
            vec2 p=vec2(fract(st.x*4.)-.5,(st.y-.5)*1.89);
            float h=abs(p.y);
            if(playing && (h<.45-abs(p.x)*1.73 || (h<.225 && abs(p.x)<(.45+h)/1.73))) c=vec3(.52,.45,1.);
            gl_FragColor=vec4(c,1.);
            #include <colorspace_fragment>
          }
        `}
      />
    </mesh>
  )
}
