import { useEffect, useMemo, useState } from 'react'
import { Interactable, useXRift } from '@xrift/world-components'
import { useFrame, useLoader } from '@react-three/fiber'
import { CanvasTexture, ImageLoader, SRGBColorSpace, type BufferGeometry } from 'three'
import { drawPage, plateHeight, width, height, glassFraction } from './art'
import { Reader } from './Reader'
import { screenControl } from './tower'
import { heistEdition, broadcastAt, type Page } from './programme'

function sheet(atlas: HTMLImageElement, plate: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(plate, 0, height - plateHeight, width, plateHeight)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  let printed: Page | undefined
  function print(page: Page) {
    if (printed === page) return
    drawPage(context, page, atlas)
    texture.needsUpdate = true
    printed = page
  }
  return { texture, print }
}

// Reuse the incoming sheet on the next beat. Only the blend changes during a fade.
function createDisplay(atlas: HTMLImageElement, plate: HTMLImageElement, take?: number) {
  const extra = take ? heistEdition(take) : undefined
  let front = sheet(atlas, plate)
  let back = sheet(atlas, plate)
  const uniforms = {
    picture: { value: front.texture },
    following: { value: back.texture },
    fade: { value: 0 },
    progress: { value: 0 },
  }
  let cue = broadcastAt(0)
  front.print(cue.current)
  back.print(cue.next)
  return {
    material: { uniforms },
    get selected() {
      return cue.selected
    },
    update(seconds: number) {
      const frame = broadcastAt(seconds, extra)
      if (frame.current !== cue.current) {
        const previous = front
        front = back
        back = previous
        front.print(frame.current)
        back.print(frame.next)
        uniforms.picture.value = front.texture
        uniforms.following.value = back.texture
      }
      uniforms.progress.value = frame.progress
      uniforms.fade.value = frame.fade
      cue = frame
    },
    dispose() {
      front.texture.dispose()
      back.texture.dispose()
    },
  }
}

export function useStreetDak(geometry: BufferGeometry, buildings: BufferGeometry, enabled: boolean, take?: number) {
  const { baseUrl } = useXRift()
  const [atlas, plate] = useLoader(ImageLoader, [baseUrl + 'neuro.webp', baseUrl + 'dak-plate.webp'])
  const [reading, setReading] = useState<Page | null>(null)
  const pick = useMemo(() => screenControl(buildings), [buildings])
  const display = useMemo(() => createDisplay(atlas, plate, take), [atlas, plate, take])
  useEffect(() => () => display.dispose(), [display])
  // Both facades and their reflection must sample the same frame.
  useFrame(({ clock }) => display.update(clock.elapsedTime), -1)

  const control = !enabled ? null : reading ? (
    <Reader page={reading} atlas={atlas} plate={plate} close={() => setReading(null)} />
  ) : (
    <Interactable id="rokku-dak" interactionText="街頭 DAK の記事を拡大" onInteract={() => setReading(display.selected)}>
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
          uniform sampler2D following;
          uniform float fade;
          uniform float progress;
          varying vec2 st;
          void main(){
            vec3 color = texture2D(picture, st).rgb;
            float y = st.y - ${1 - glassFraction};
            if (y > 0.) {
              if (fade > 0.) color = mix(color, texture2D(following, st).rgb, fade);
              if (y < .005) color = mix(vec3(.02,.04,.05), vec3(.87,.60,.27), step(st.x,progress));
            }
            gl_FragColor = vec4(color, 1.);
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
  return { screen, control, reading: enabled && !!reading }
}
