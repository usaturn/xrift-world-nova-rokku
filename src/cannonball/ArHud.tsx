// Full-screen AR HUD for Cannonball. hudArt paints into a CanvasTexture at 15 Hz (30 Hz while a banner,
// the countdown or a flash is moving); the shader adds scanlines, flicker, a boot sweep and glitches every
// frame. The quad covers the viewport in clip space wherever this component is mounted. In VR it renders
// nothing: ArDash shows the same information on boards attached to the car.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, LinearFilter, SRGBColorSpace, type BufferGeometry, type Mesh, type ShaderMaterial, type Texture } from 'three'
import { course as defaultCourse } from './course'
import { canvasSize, createMemo, glitchLevel, paintHud, repaintGap, screenLayout } from './hudArt'
import type { Course, RunView } from './types'

/** `course` falls back to the shipped course, so call sites written before it was added keep compiling */
export type HudProps = { view: RunView; course?: Course }

export function ArHud({ view, course = defaultCourse }: HudProps): ReactElement | null {
  const { width, height } = useThree((root) => root.size)
  const [vr, setVr] = useState(false)
  const memo = useMemo(createMemo, [])
  const born = useRef(-1)
  // Initial values only: the material receives a copy, so per-frame updates go through the mesh's material.
  const uniforms = useMemo(
    () => ({
      panel: { value: null as Texture | null },
      time: { value: 0 },
      glitch: { value: 0 },
      boot: { value: 0 },
      lines: { value: 300 },
      dawn: { value: 0 },
    }),
    [],
  )
  const hud = useMemo(() => {
    const [cw, ch] = canvasSize(Math.max(1, width), Math.max(1, height))
    const canvas = document.createElement('canvas')
    canvas.width = cw
    canvas.height = ch
    const pen = canvas.getContext('2d')!
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = LinearFilter
    return { pen, map, layout: screenLayout(cw, ch), lines: ch / 3, last: -1 }
  }, [width, height])
  useEffect(() => () => hud.map.dispose(), [hud])

  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null)

  useFrame(({ clock, gl }) => {
    const presenting = gl.xr.isPresenting
    if (presenting !== vr) setVr(presenting)
    if (!mesh.current || presenting) return
    const t = clock.elapsedTime
    if (born.current < 0) born.current = t
    const u = mesh.current.material.uniforms
    u.panel.value = hud.map
    u.lines.value = hud.lines
    u.dawn.value = view.dawn ?? 0
    u.time.value = t
    u.boot.value = Math.min(1, (t - born.current) / 0.9)
    u.glitch.value = glitchLevel(view, memo, t)
    if (t - hud.last < repaintGap(view, memo, t)) return
    hud.last = t
    paintHud(hud.pen, view, course, hud.layout, t, memo)
    hud.map.needsUpdate = true
  })

  if (vr) return null
  return (
    <mesh ref={mesh} frustumCulled={false} raycast={() => {}} renderOrder={1200}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={`varying vec2 st;
          void main(){
            st=uv;
            gl_Position = vec4(position.xy,0.,1.);
          }`}
        fragmentShader={`uniform sampler2D panel;
          uniform float time, glitch, boot, lines, dawn;
          varying vec2 st;
          float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){
            float edge = 1. - boot * 1.12;
            if (st.y < edge) discard;
            vec2 uv = st;
            float band = floor(uv.y * 46.);
            float tick = floor(time * 18.);
            float n = rnd(vec2(band, tick));
            uv.x += glitch * step(1. - glitch * .5, n) * (rnd(vec2(tick, band)) - .5) * .07;
            vec4 c = texture2D(panel, uv);
            if (glitch > .02) {
              float split = .0015 + glitch * .007;
              vec4 l = texture2D(panel, uv + vec2(split, 0.));
              vec4 r = texture2D(panel, uv - vec2(split, 0.));
              float a = max(c.a, max(l.a, r.a) * .85);
              vec3 rgb = vec3(l.r * l.a, c.g * c.a, r.b * r.a) / max(a, .001);
              c = vec4(rgb, a);
            }
            if (c.a < .004 && st.y > edge + .03) discard;
            float gap = (fract(time * .11) * 1.4 - .2 - st.y) * 28.;
            float sweep = exp(-gap * gap) * .22;
            // Keep fine text readable against the brightening sky.
            float scan = 1. - .85 * smoothstep(0., .4, dawn);
            c.rgb += sweep * c.a * scan;
            float rim = 1. - smoothstep(0., .03, st.y - edge);
            c.rgb = mix(c.rgb, vec3(.5, 1., 1.), rim * (1. - boot));
            c.a = max(c.a, rim * .5 * (1. - boot));
            c.a *= mix(1., (.86 + .14 * sin(st.y * lines * 3.14159)) * (.96 + .04 * sin(time * 47.)), scan);
            gl_FragColor = c;
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  )
}
