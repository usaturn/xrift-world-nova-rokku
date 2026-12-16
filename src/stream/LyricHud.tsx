import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, LinearFilter, SRGBColorSpace, Vector2, type ShaderMaterial } from 'three'
import { aqua, ice, rose, surface, type Pen } from './art'
import type { Track } from './deck'
import { lyricFont, lyricPosition, type LyricLayout } from './lyrics'

function paint(c: Pen, track: Track, layout: LyricLayout, page: number, active: number) {
  const { width, height, header, size, step, gutter, textWidth, pages } = layout
  c.clearRect(0, 0, width, height)
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.strokeStyle = '#020710ef'
  c.shadowColor = '#000'
  c.shadowOffsetY = 1
  function label(text: string, x: number, y: number, font: number, color: string, maxWidth: number) {
    c.font = lyricFont(font)
    c.lineWidth = Math.max(3, font * 0.21)
    c.shadowBlur = 5
    c.strokeText(text, x, y, maxWidth)
    c.shadowBlur = 0
    c.fillStyle = color
    c.fillText(text, x, y, maxWidth)
  }
  const tagSize = Math.max(11, Math.round(size * 0.76))
  const count = String(page + 1).padStart(2, '0') + ' / ' + String(pages.length).padStart(2, '0')
  label(track.title, gutter, header * 0.26, Math.min(header * 0.36, size * 1.35), aqua, width - gutter - 5)
  label(track.artist, gutter, header * 0.66, Math.min(size, header * 0.3), rose, width - gutter - tagSize * 5)
  c.textAlign = 'right'
  label(count, width - 5, header * 0.66, tagSize, ice, tagSize * 4.6)
  c.textAlign = 'left'
  for (const block of pages[page]) {
    const on = block.index === active
    const center = block.y + step / 2
    if (on) label('▶', block.x - gutter, center, gutter * 0.78, rose, gutter * 0.88)
    block.rows.forEach((row, i) => label(row, block.x, center + i * step, size, on ? aqua : ice, textWidth))
  }
}

// A viewport-aligned transparent quad within the world. It never receives interaction rays.
export function LyricHud({
  track,
  audio,
  layout,
  manualLine,
}: {
  track: Track
  audio: HTMLAudioElement
  layout: LyricLayout
  manualLine: number
}) {
  const { width: w, height: h } = useThree((state) => state.size)
  const { width, height, left, top } = layout
  const material = useRef<ShaderMaterial>(null)
  const hud = useMemo(() => {
    // Bound texture memory on very high DPI displays.
    const scale = Math.min(2, 2048 / width, 2048 / height)
    const pen = surface(Math.ceil(width * scale), Math.ceil(height * scale))
    pen.scale(scale, scale)
    const map = new CanvasTexture(pen.canvas)
    map.colorSpace = SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = LinearFilter
    const center = new Vector2((2 * left + width) / w - 1, 1 - (2 * top + height) / h)
    return {
      pen,
      map,
      page: -1,
      active: -1,
      uniforms: { image: { value: map }, fade: { value: 0 }, center: { value: center } },
    }
  }, [layout, w, h])
  useEffect(() => () => hud.map.dispose(), [hud])
  useFrame((_, delta) => {
    if (!material.current) return
    const fade = material.current.uniforms.fade
    const { line, active } = lyricPosition(track.lyrics, Math.round(audio.currentTime * 1000) / 1000, manualLine)
    const page = layout.pages.findIndex((blocks) => blocks[blocks.length - 1].index >= line)
    if (hud.page !== page || hud.active !== active) {
      if (hud.page !== page && hud.page >= 0) fade.value = 0.55
      paint(hud.pen, track, layout, page, active)
      hud.map.needsUpdate = true
      hud.page = page
      hud.active = active
    }
    fade.value = Math.min(1, fade.value + delta * 5)
  })
  return (
    <group renderOrder={1000}>
      <mesh name="stream-lyrics" frustumCulled={false} raycast={() => {}} renderOrder={1000}>
        <planeGeometry args={[(2 * width) / w, (2 * height) / h]} />
        <shaderMaterial
          ref={material}
          uniforms={hud.uniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          vertexShader={`uniform vec2 center;
        varying vec2 st;
        void main(){
          st=uv;
          gl_Position=vec4(position.xy+center,0.,1.);
        }`}
          fragmentShader={`uniform sampler2D image;
        uniform float fade;
        varying vec2 st;
        void main(){
          gl_FragColor=texture2D(image,st);
          gl_FragColor.a*=fade;
          #include <colorspace_fragment>
        }`}
        />
      </mesh>
    </group>
  )
}
