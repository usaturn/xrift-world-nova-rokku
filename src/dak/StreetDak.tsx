import { useEffect, useMemo, useState } from 'react'
import { Interactable, useXRift } from '@xrift/world-components'
import { useFrame, useLoader } from '@react-three/fiber'
import { CanvasTexture, ImageLoader, SRGBColorSpace, type BufferGeometry } from 'three'
import { drawPage, plateHeight, width, height, glassFraction } from './art'
import { Reader } from './Reader'
import { screenControl } from './tower'
import { pageAt, pageSeconds, type Page } from './programme'

export function useStreetDak(geometry: BufferGeometry, buildings: BufferGeometry, enabled: boolean) {
  const { baseUrl } = useXRift()
  const [atlas, plate] = useLoader(ImageLoader, [baseUrl + 'neuro.webp', baseUrl + 'dak-plate.webp'])
  const [reading, setReading] = useState<Page | null>(null)
  const pick = useMemo(() => screenControl(buildings), [buildings])
  const display = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')!
    context.drawImage(plate, 0, height - plateHeight, width, plateHeight)
    const current = pageAt(0)
    drawPage(context, current, atlas)
    const picture = new CanvasTexture(canvas)
    picture.colorSpace = SRGBColorSpace
    picture.anisotropy = 4
    const material = { uniforms: { picture: { value: picture }, progress: { value: 0 } } }
    return { context, current, picture, material }
  }, [atlas, plate])
  useEffect(() => () => display.picture.dispose(), [display])

  // Update the shared picture before the pavement mirror samples it.
  useFrame(({ clock }) => {
    const page = pageAt(clock.elapsedTime)
    if (page !== display.current) {
      display.current = page
      drawPage(display.context, page, atlas)
      display.picture.needsUpdate = true
    }
    display.material.uniforms.progress.value = (clock.elapsedTime % pageSeconds) / pageSeconds
  }, -1)

  const control = !enabled ? null : reading ? (
    <Reader page={reading} atlas={atlas} plate={plate} close={() => setReading(null)} />
  ) : (
    <Interactable id="rokku-dak" interactionText="街頭 DAK の記事を拡大" onInteract={() => setReading(display.current)}>
      <mesh geometry={geometry} raycast={pick}>
        <meshBasicMaterial visible={false} />
      </mesh>
    </Interactable>
  )
  const screen = (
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
  return { screen, control, reading: enabled && !!reading }
}
