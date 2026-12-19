import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three'
import { drawPage, drawSponsor, width, height, glassFraction } from './art'
import { pageAt, pageSeconds } from './programme'

export function StreetDak({ geometry }: { geometry: BufferGeometry }) {
  const display = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')!
    drawSponsor(context)
    const current = pageAt(0)
    drawPage(context, current)
    const picture = new CanvasTexture(canvas)
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = 4
    const material = { uniforms: { picture: { value: picture }, progress: { value: 0 } } }
    return { context, current, picture, material }
  }, [])
  useEffect(() => () => display.picture.dispose(), [display])

  // Update the shared picture before the pavement mirror samples it.
  useFrame(({ clock }) => {
    const page = pageAt(clock.elapsedTime)
    if (page !== display.current) {
      display.current = page
      drawPage(display.context, page)
      display.picture.needsUpdate = true
    }
    display.material.uniforms.progress.value = (clock.elapsedTime % pageSeconds) / pageSeconds
  }, -1)

  return (
    <mesh geometry={geometry}>
      <shaderMaterial
        args={[display.material]}
        vertexShader={`
          varying vec2 st;
          void main(){
            st = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`}
        fragmentShader={`
          uniform sampler2D picture;
          uniform float progress;
          varying vec2 st;
          void main(){
            vec3 color = texture2D(picture, st).rgb;
            float y = st.y - ${1 - glassFraction};
            if (y > 0.) {
              if (y < .011) color = mix(vec3(.06,.04,.13), vec3(1.,.74,.12), step(st.x,progress));
              float sweep = st.x + .24 * y - 7. * progress + .2;
              color += vec3(.13,.24,.27) * exp(-180. * sweep * sweep);
            }
            gl_FragColor = vec4(color, 1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
