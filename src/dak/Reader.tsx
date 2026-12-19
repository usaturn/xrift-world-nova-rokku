import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Interactable } from '@xrift/world-components'
import { CanvasTexture, Matrix4, SRGBColorSpace, type Mesh } from 'three'
import { drawPage, readerSize } from './art'
import type { Page } from './programme'

interface ReaderProps {
  page: Page
  atlas: HTMLImageElement
  plate: HTMLImageElement
  close: () => void
}

export function Reader({ page, atlas, plate, close }: ReaderProps) {
  const size = useThree((state) => state.size)
  const xr = useThree((state) => state.gl.xr.isPresenting)
  const aspect = xr ? 1 : size.width / Math.max(1, size.height)
  const { w, h } = readerSize(aspect)
  const panel = useRef<Mesh>(null)
  const elapsed = useRef(0)
  const inverse = useMemo(() => new Matrix4(), [])
  const material = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    drawPage(canvas.getContext('2d')!, page, atlas, { w, h, plate })
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    return { uniforms: { paper: { value: map }, opening: { value: 0 } } }
  }, [w, h, page, atlas, plate])
  useEffect(() => () => material.uniforms.paper.value.dispose(), [material])

  useFrame(({ camera, gl }, dt) => {
    const mesh = panel.current
    if (!mesh?.parent) return
    const stereo = gl.xr.isPresenting
    const distance = stereo ? 1.4 : 0.32
    const view = camera.projectionMatrix.elements
    const scale = stereo ? 1.45 / Math.max(w, h) : 1.85 * distance / Math.max(w * view[0], h * view[5])
    elapsed.current += dt
    const t = 1 - (1 - Math.min(1, elapsed.current / 0.38)) ** 3
    material.uniforms.opening.value = t
    // Work in the viewer's coordinates, including when the world itself is transformed.
    camera.updateWorldMatrix(true, false)
    mesh.parent.updateWorldMatrix(true, false)
    mesh.matrix.makeScale(w * scale * (0.13 + 0.87 * t), h * scale * (0.64 + 0.36 * t), 1)
    mesh.matrix.setPosition(0, 0, -distance)
    mesh.matrix.premultiply(camera.matrixWorld)
    mesh.matrix.premultiply(inverse.copy(mesh.parent.matrixWorld).invert())
    mesh.updateMatrixWorld(true)
  })

  return (
    <group renderOrder={1200}>
      <Interactable id="rokku-dak-close" interactionText="記事を閉じる" onInteract={close}>
        <mesh ref={panel} matrixAutoUpdate={false} renderOrder={1200} frustumCulled={false}>
          <planeGeometry />
          <shaderMaterial
            args={[material]}
            transparent
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
            vertexShader={`
              varying vec2 st;
              void main(){
                st = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
              }`}
            fragmentShader={`
              uniform sampler2D paper;
              uniform float opening;
              varying vec2 st;
              void main(){
                vec2 p = min(st, 1. - st);
                float edge = min(p.x, p.y);
                vec3 brass = vec3(.79, .55, .27);
                vec3 color = texture2D(paper, st).rgb;
                float corners = 1. - step(.047, max(p.x, p.y));
                float rim = 1. - smoothstep(.0006, .002 + .003 * corners, edge);
                float scan = exp(-52. * abs(st.y - 1.13 + opening * 1.26));
                color = mix(color, brass, rim) + brass * .09 * exp(-130. * edge);
                color += vec3(.45, .9, 1.) * scan;
                gl_FragColor = vec4(color, opening);
                #include <colorspace_fragment>
              }`}
          />
        </mesh>
      </Interactable>
    </group>
  )
}
