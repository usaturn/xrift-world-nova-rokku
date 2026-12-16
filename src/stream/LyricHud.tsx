import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace, Vector2, type Group, type ShaderMaterial } from 'three'
import { aqua, rose, surface, type Pen } from './art'
import type { Track } from './deck'
import type { SongLayer } from './fade'
import { lyricPosition, lyricRows, songOverlay, visibleLines, type LyricLayout, type LyricPosition } from './lyrics'
import { drawNotes, hudText, sans, serif } from './notes'

const rowHeight = 1.65

function layer(width: number, height: number) {
  const pen = surface(width * 2, Math.ceil(height * 2))
  pen.scale(2, 2)
  pen.textBaseline = 'middle'
  pen.textAlign = 'center'
  pen.lineJoin = 'round'
  pen.strokeStyle = '#090824'
  pen.shadowColor = '#030415'
  pen.shadowOffsetY = 1
  const map = new CanvasTexture(pen.canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return { pen, map }
}

// Slant the entire line, including Japanese glyphs without an italic face.
function lettering(
  c: Pen,
  text: string,
  x: number,
  y: number,
  width: number,
  color: string | CanvasGradient,
  opacity = 1,
) {
  c.save()
  c.globalAlpha = opacity
  c.translate(x, y)
  c.transform(1, 0, -0.19, 1, 0, 0)
  c.fillStyle = color
  hudText(c, text, 0, 0, width)
  c.restore()
}

function heading(c: Pen, track: Track, { width, size, stacked, header }: LyricLayout) {
  const middle = width / 2
  const y = header * (stacked ? 0.22 : 0.43)
  const artistSize = Math.max(11, size * 0.84)
  const titleSize = size * 1.08
  c.lineWidth = Math.max(2.5, size * 0.16)
  c.font = '800 ' + artistSize + 'px ' + sans
  const artistWidth = c.measureText(track.artist).width
  c.font = 'bold ' + titleSize + 'px ' + serif
  const titleWidth = c.measureText(track.title).width
  // Share the available line in proportion to the actual glyph widths.
  const scale = Math.min(1, (width - 3.4 * size) / (artistWidth + titleWidth))
  const artist = stacked ? Math.min(artistWidth, width - size) : artistWidth * scale
  const title = stacked ? Math.min(titleWidth, width - size) : titleWidth * scale
  const left = middle - (artist + (stacked ? 0 : title + size * 1.4)) / 2
  const titleX = stacked ? middle : left + artist + size * 1.4 + title / 2
  const titleY = stacked ? header * 0.65 : y
  lettering(c, track.title, titleX, titleY, title, '#fff8ef')
  c.font = '800 ' + artistSize + 'px ' + sans
  lettering(c, track.artist, left + artist / 2, y, artist, '#66ffed')
  if (!stacked) lettering(c, '/', left + artist + size * 0.7, y, size * 0.7, '#ff6698')
  const line = c.createLinearGradient(0, 0, width, 0)
  line.addColorStop(0, '#50ffe000')
  line.addColorStop(0.3, aqua)
  line.addColorStop(0.68, rose)
  line.addColorStop(1, '#ff467900')
  c.fillStyle = line
  c.fillRect(0, header - 3, width, 1.5)
}

// Only upload new text when a word or its highlight changes. The shader
// rotates the strip independently of the fixed artist and title.
function paint(c: Pen, track: Track, layout: LyricLayout, position: LyricPosition) {
  const { width, size } = layout
  const step = size * rowHeight
  c.clearRect(0, 0, width, visibleLines * step)
  const light = c.createLinearGradient(0, -size / 2, 0, size / 2)
  light.addColorStop(0, '#fffbe1')
  light.addColorStop(0.48, '#ffe888')
  light.addColorStop(1, '#ff9979')
  const colors = { active: light, past: '#bcbcbc', upcoming: '#82edff' }
  lyricRows(track.lyrics, position).forEach((row, i) => {
    if (!row) return
    const { cue, state } = row
    const on = state === 'active'
    const y = step * (i + 0.5)
    const font = on ? size * 1.17 : size
    c.font = 'bold ' + font + 'px ' + serif
    const maxWidth = width - 2 * size
    c.lineWidth = Math.max(3, font * 0.18)
    lettering(c, cue.text, width / 2, y, maxWidth, colors[state], state === 'past' ? 0.65 : 1)
    if (on) {
      const offset = Math.min(c.measureText(cue.text).width, maxWidth) / 2 + size * 0.58
      for (const sign of [-1, 1]) {
        c.save()
        c.translate(width / 2 + sign * offset, y)
        c.transform(1, 0, -0.32, 1, 0, 0)
        c.fillStyle = '#ff588c'
        c.shadowBlur = 3
        c.fillRect(-size * 0.2, -size * 0.28, size * 0.14, size * 0.56)
        c.fillStyle = aqua
        c.fillRect(size * 0.06, -size * 0.28, size * 0.1, size * 0.56)
        c.restore()
      }
    }
  })
}

// A viewport-aligned transparent surface within the world. No interaction rays.
export function LyricHud({
  tracks,
  song,
  layout,
}: {
  tracks: Track[]
  song: SongLayer
  layout: LyricLayout
}) {
  const { width: w, height: h } = useThree((state) => state.size)
  const group = useRef<Group>(null)
  const material = useRef<ShaderMaterial>(null)
  const notes = useRef<ShaderMaterial>(null)
  const hud = useMemo(() => {
    const { width, height, drum, header, left, top, size } = layout
    const { pen, map } = layer(width, size * rowHeight * visibleLines)
    const label = layer(width, height)
    const x = (2 * left + width) / w - 1
    return {
      pen,
      map,
      label,
      track: null as Track | null,
      overlay: null as 'intro' | 'credits' | null,
      titleUniforms: {
        image: { value: label.map },
        origin: { value: new Vector2(x, 1 - (2 * top + height) / h) },
        boundary: { value: drum / height },
        songOpacity: { value: 1 },
        opacity: { value: 0 },
      },
      center: -1,
      active: -1,
      finished: 0,
      uniforms: {
        image: { value: map },
        offset: { value: 0 },
        opacity: { value: 1 },
        extent: { value: new Vector2(width / w, drum / h) },
        origin: { value: new Vector2(x, 1 - (2 * (top + header) + drum) / h) },
      },
    }
  }, [layout, w, h])
  useEffect(
    () => () => {
      hud.map.dispose()
      hud.label.map.dispose()
    },
    [hud],
  )
  useFrame(() => {
    if (!group.current || !material.current || !notes.current) return
    const { state, seconds: time } = song
    const track = state?.current != null && state.lyricsVisible ? tracks[state.current] : null
    group.current.visible = !!track?.lyrics.length && song.opacity > 0
    if (!state || !track || !group.current.visible) return
    if (track !== hud.track) {
      hud.track = track
      hud.overlay = null
      hud.center = -1
      hud.label.pen.clearRect(0, 0, layout.width, layout.height)
      heading(hud.label.pen, track, layout)
      hud.label.map.needsUpdate = true
    }
    const overlay = songOverlay(track.lyrics, time)
    if (overlay && overlay.kind !== hud.overlay) {
      drawNotes(hud.label.pen, track, layout, overlay.kind)
      hud.label.map.needsUpdate = true
      hud.overlay = overlay.kind
    }
    const opacity = overlay?.opacity ?? 0
    notes.current.uniforms.songOpacity.value = song.opacity
    notes.current.uniforms.opacity.value = opacity
    material.current.uniforms.opacity.value = (1 - opacity) * song.opacity
    if (opacity === 1) return
    const position = lyricPosition(track.lyrics, time, state.manualLine)
    const { line, active, finished } = position
    const center = Math.round(line)
    if (hud.center !== center || hud.active !== active || hud.finished !== finished) {
      paint(hud.pen, track, layout, position)
      hud.map.needsUpdate = true
      hud.center = center
      hud.active = active
      hud.finished = finished
    }
    material.current.uniforms.offset.value = line - center
  })
  return (
    <group ref={group} renderOrder={1000}>
      <mesh name="stream-song" frustumCulled={false} raycast={() => {}} renderOrder={1001}>
        <planeGeometry args={[(2 * layout.width) / w, (2 * layout.height) / h]} />
        <shaderMaterial
          ref={notes}
          uniforms={hud.titleUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          vertexShader={`uniform vec2 origin;
          varying vec2 st;
          void main(){
            st=uv;
            gl_Position=vec4(origin+position.xy,0.,1.);
          }`}
          fragmentShader={`uniform sampler2D image;
          uniform float boundary, opacity, songOpacity;
          varying vec2 st;
          void main(){
            gl_FragColor=texture2D(image,st);
            gl_FragColor.a*=songOpacity;
            if(st.y < boundary) gl_FragColor.a*=opacity;
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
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
        uniform float opacity;
        varying vec2 st;
        varying float fade;
        void main(){
          gl_FragColor=texture2D(image,st);
          gl_FragColor.a*=fade*opacity;
          #include <colorspace_fragment>
        }`}
        />
      </mesh>
    </group>
  )
}
