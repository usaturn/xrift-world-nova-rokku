import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, Vector2, type ShaderMaterial } from 'three'
import { aqua, ice, rose, surface, type Pen } from './art'
import type { Track } from './deck'
import { lyricPosition, lyricRows, visibleLines, type LyricLayout } from './lyrics'

// Paint a flat strip only when the words or highlight change. The vertex shader
// bends and rotates it around a horizontal axis without uploading a texture per frame.
const rowHeight = 1.65
function paint(c: Pen, track: Track, layout: LyricLayout, center: number, active: number) {
  const { width, size } = layout
  const step = size * rowHeight
  c.clearRect(0, 0, width, visibleLines * step)
  c.textBaseline = 'middle'
  c.textAlign = 'center'
  c.lineJoin = 'round'
  c.strokeStyle = '#020710ef'
  c.shadowColor = '#000'
  c.shadowOffsetY = 1
  const rows = lyricRows(track.lyrics, center)
  rows.forEach((cue, i) => {
    if (!cue) return
    const on = cue === track.lyrics[active]
    const y = step * (i + 0.5)
    const font = on ? size * 1.12 : size
    c.font = 'bold ' + font + 'px Arial, "Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif'
    const maxWidth = width - 2 * size
    c.lineWidth = Math.max(3, font * 0.21)
    c.shadowBlur = 5
    c.strokeText(cue.text, width / 2, y, maxWidth)
    c.shadowBlur = 0
    c.fillStyle = on ? aqua : ice
    c.fillText(cue.text, width / 2, y, maxWidth)
    if (on) {
      const offset = Math.min(c.measureText(cue.text).width, maxWidth) / 2 + size * 0.53
      c.fillStyle = rose
      c.lineWidth = 2
      for (const sign of [-1, 1]) {
        const x = width / 2 + sign * offset
        c.beginPath()
        c.moveTo(x - sign * size * 0.16, y)
        c.lineTo(x + sign * size * 0.16, y - size * 0.22)
        c.lineTo(x + sign * size * 0.16, y + size * 0.22)
        c.closePath()
        c.stroke()
        c.fill()
      }
    }
  })
}

// A viewport-aligned transparent surface within the world. No interaction rays.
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
  const material = useRef<ShaderMaterial>(null)
  const hud = useMemo(() => {
    const { width, height, left, top, size } = layout
    const pen = surface(width * 2, Math.ceil(size * rowHeight * visibleLines * 2))
    pen.scale(2, 2)
    const map = new CanvasTexture(pen.canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = 4
    return {
      pen,
      map,
      center: -1,
      active: -1,
      uniforms: {
        image: { value: map },
        offset: { value: 0 },
        extent: { value: new Vector2(width / w, height / h) },
        origin: { value: new Vector2((2 * left + width) / w - 1, 1 - (2 * top + height) / h) },
      },
    }
  }, [layout, w, h])
  useEffect(() => () => hud.map.dispose(), [hud])
  useFrame(() => {
    if (!material.current) return
    const { line, active } = lyricPosition(track.lyrics, audio.currentTime, manualLine)
    const center = Math.round(line)
    if (hud.center !== center || hud.active !== active) {
      paint(hud.pen, track, layout, center, active)
      hud.map.needsUpdate = true
      hud.center = center
      hud.active = active
    }
    material.current.uniforms.offset.value = line - center
  })
  return (
    <group renderOrder={1000}>
      <mesh name="stream-lyrics" frustumCulled={false} raycast={() => {}} renderOrder={1000}>
        <planeGeometry args={[2, visibleLines, 1, visibleLines * 8]} />
        <shaderMaterial
          ref={material}
          uniforms={hud.uniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          vertexShader={`uniform vec2 origin, extent;
        uniform float offset;
        varying vec2 st;
        varying float fade;
        void main(){
          st=uv;
          float row=position.y+offset;
          float angle=row*0.30;
          float depth=1.-cos(angle);
          vec2 drum=vec2(position.x/(1.+0.43*depth),sin(angle)*1.08);
          fade=(1.-0.95*depth)*(1.-smoothstep(3.05,3.55,abs(row)));
          gl_Position=vec4(origin+extent*drum,0.,1.);
        }`}
          fragmentShader={`uniform sampler2D image;
        varying vec2 st;
        varying float fade;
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
