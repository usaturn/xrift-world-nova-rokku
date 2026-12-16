import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { Color } from 'three'
import { type City, side, type XYZ } from './build'
import { field } from './Surfaces'
import sheet from './vending.json'

type Label = keyof typeof sheet.rects
const steel = '#435169',
  edge = '#798aa3',
  carbon = '#12182a',
  black = '#050918',
  silver = '#bacbd7',
  cyan = '#53ffe9',
  hot = '#ff6347'
const themes = [
  { trim: '#ab2832', accent: '#ff5c2b', head: 'head0', poster: 'side0' },
  { trim: '#065973', accent: '#16eeff', head: 'head1', poster: 'side1' },
  { trim: '#73264c', accent: '#ff2477', head: 'head2', poster: 'side2' },
] as const

// Work in a local frame with +u to the shopper's right and +d towards the street.
// All cabinets and cans share the street's existing metal, print and glass batches.
export function vending(c: City, x: number, z: number, index: number) {
  const dir = -Math.sign(x),
    yaw = dir * side
  const { trim, accent, head, poster } = themes[index]
  const b = c.solid
  const p = (u: number, h: number, d: number): XYZ => [x + dir * d, h, z - dir * u]
  const box = (u: number, h: number, d: number, w: number, height: number, depth: number, col: string) =>
    b.box(...p(u, h, d), w, height, depth, col, yaw)
  function wrap(id: Label, left = 0, right = 1) {
    const [a, v, w, h] = sheet.rects[id]
    c.labels.region(
      (a + 1 + (w - 2) * left) / sheet.width,
      1 - (v + h - 1) / sheet.height,
      (a + 1 + (w - 2) * right) / sheet.width,
      1 - (v + 1) / sheet.height,
    )
  }
  function label(id: Label, u: number, h: number, d: number, w: number, height: number, angle = yaw) {
    c.labels.card(...p(u, h, d), w, height, angle)
    wrap(id)
  }
  const button = (u: number, h: number, d: number, r: number, col: string) =>
    b.rod(p(u, h, d), p(u, h, d + 0.009), r, col, 10)

  // Folded casing, plinth, stainless corner guards and back-lit side wraps.
  box(0, 0.087, 0, 1.55, 0.146, 0.84, black)
  box(0, 1.1, -0.117, 1.57, 1.94, 0.676, carbon)
  box(0, 2.058, -0.007, 1.58, 0.083, 0.892, steel)
  for (const k of [-1, 1]) {
    const u = k * 0.776
    box(u, 1.1, -0.016, 0.083, 1.925, 0.879, trim)
    box(u, 1.096, 0.427, 0.068, 1.914, 0.04, steel)
    box(u, 1.39, 0.452, 0.016, 1.166, 0.016, accent)
    b.rod(p(k * 0.744, 0.129, 0.432), p(k * 0.744, 2.054, 0.432), 0.024, edge, 8)
    for (const h of [0.175, 0.72, 1.835, 2]) button(u, h, 0.448, 0.011, silver)
    // Rear surface and poster face have a small physical spacing between them.
    const angle = yaw + k * side
    label(poster, k * 0.82, 1.241, -0.017, 0.736, 1.54, angle)
    c.rain.panel('grille', ...p(k * 0.821, 0.29, -0.016), 0.666, 0.227, angle, '#737990')
    for (const h of [0.425, 2.028]) box(k * 0.821, h, -0.016, 0.02, 0.021, 0.789, accent)
    for (const d of [-0.419, 0.393]) box(k * 0.822, 1.23, d, 0.026, 1.585, 0.018, black)
  }
  box(0, 1.92, 0.34, 1.505, 0.244, 0.223, black)
  label(head, 0, 1.923, 0.457, 1.454, 0.194)
  box(0, 2.042, 0.416, 1.61, 0.032, 0.106, trim)
  box(0, 1.805, 0.415, 1.485, 0.018, 0.07, '#b4ffff')

  // Sealed cold well. Labels bend around the front half of each stepped aluminium can.
  const white = new Color()
  const can = (u: number, h: number, brand: number) => {
    const radius = 0.065,
      d = 0.338
    const shell = (lo: number, hi: number, r0: number, r1: number, col: string, caps = false) =>
      b.rod(p(u, h + lo, d), p(u, h + hi, d), r0, col, 12, r1, caps)
    shell(-0.104, -0.09, 0.053, radius, edge)
    shell(-0.09, 0.09, radius, radius, steel)
    shell(0.09, 0.102, radius, 0.055, silver)
    shell(0.102, 0.109, 0.057, 0.057, edge, true)
    const rim = (fraction: number, v: number) => {
      const angle = (fraction - 0.5) * Math.PI
      return p(u + 0.067 * Math.sin(angle), h + v, d + 0.067 * Math.cos(angle))
    }
    for (let j = 0; j < 8; j++) {
      const l = j / 8,
        r = (j + 1) / 8
      c.labels.quad(rim(l, -0.09), rim(r, -0.09), rim(r, 0.09), rim(l, 0.09), white)
      wrap(('can' + brand) as Label, l, r)
    }
  }
  box(-0.192, 1.278, 0.242, 1.11, 1.066, 0.035, '#235374')
  c.rain.panel('grille', ...p(-0.192, 1.28, 0.264), 1.09, 1.04, yaw, '#395d85')
  for (const u of [-0.722, 0.338]) {
    box(u, 1.276, 0.356, 0.03, 1.046, 0.208, edge)
    box(u, 1.276, 0.432, 0.016, 1.022, 0.025, '#abffff')
  }
  for (let row = 0; row < 3; row++) {
    const y = 0.958 + row * 0.335
    box(-0.192, y - 0.145, 0.35, 1.057, 0.075, 0.221, black)
    box(-0.192, y - 0.187, 0.45, 1.058, 0.014, 0.016, steel)
    box(-0.192, y + 0.134, 0.348, 1.042, 0.013, 0.103, row === 0 ? '#ffae84' : '#c2faff')
    for (let slot = 0; slot < 5; slot++) {
      const u = -0.192 + 0.2 * (slot - 2)
      const brand =
        row === 2 && slot === 2
          ? index
          : ([6, 2, 10, 6, 4, 3, 5, 7, 8, 11, 0, 1, 2, 9, 0][row * 5 + slot] + index * 3) % 12
      can(u, y, brand)
      const sold = slot === index + 1 && row === 1
      label(sold ? 'out' : row === 0 ? 'hot' : 'cold', u, y - 0.134, 0.462, 0.171, 0.036)
      box(u, y - 0.168, 0.46, 0.126, 0.022, 0.029, steel)
      box(u, y - 0.168, 0.477, 0.094, 0.009, 0.007, sold ? '#350d1d' : row === 0 ? hot : cyan)
    }
  }
  c.glass.card(...p(-0.192, 1.277, 0.482), 1.042, 1.013, yaw, undefined, accent)

  // Payment column with card slot, illuminated reader and a recessed return lever.
  box(0.548, 1.04, 0.336, 0.372, 1.515, 0.205, steel)
  c.rain.panel('scanner', ...p(0.548, 1.04, 0.442), 0.355, 1.476, yaw, '#535773')
  box(0.547, 1.492, 0.455, 0.338, 0.504, 0.038, carbon)
  label('terminal', 0.547, 1.49, 0.477, 0.307, 0.467)
  box(0.547, 1.174, 0.448, 0.293, 0.077, 0.04, black)
  box(0.547, 1.178, 0.474, 0.234, 0.013, 0.018, cyan)
  button(0.609, 0.994, 0.454, 0.086, edge)
  button(0.609, 0.994, 0.465, 0.065, black)
  box(0.609, 0.994, 0.473, 0.013, 0.086, 0.006, silver)
  button(0.455, 0.997, 0.452, 0.053, edge)
  button(0.455, 0.997, 0.462, 0.044, black)
  button(0.455, 0.997, 0.472, 0.032, hot)
  box(0.455, 0.997, 0.481, 0.04, 0.008, 0.004, silver)
  c.lamp(...p(0.547, 1.177, 0.492), 0.51, 0.078, cyan, yaw)
  c.lamp(...p(-0.192, 0.536, 0.45), 1.27, 0.125, accent, yaw)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) {
      box(0.473 + j * 0.074, 0.721 + 0.061 * i, 0.46, 0.056, 0.046, 0.034, carbon)
      box(0.473 + j * 0.074, 0.721 + 0.061 * i, 0.481, 0.023, 0.008, 0.006, i === 0 && j === 2 ? accent : silver)
    }
  label('serial', 0.55, 0.456, 0.452, 0.242, 0.119)
  // Recessed collection flap, hazard stripe and intake slats.
  box(-0.192, 0.445, 0.304, 1.075, 0.574, 0.152, trim)
  box(-0.192, 0.434, 0.383, 0.93, 0.267, 0.054, black)
  box(-0.192, 0.464, 0.413, 0.837, 0.134, 0.008, '#25304a')
  box(-0.192, 0.537, 0.431, 0.844, 0.013, 0.019, accent)
  box(-0.192, 0.329, 0.428, 0.884, 0.032, 0.082, edge)
  label('pickup', -0.192, 0.645, 0.393, 0.74, 0.098)
  label('notice', 0.12, 0.217, 0.397, 0.235, 0.074)
  for (let i = 0; i < 4; i++) box(-0.383, 0.185 + i * 0.024, 0.386, 0.529, 0.012, 0.026, black)
  box(0.545, 0.216, 0.36, 0.371, 0.159, 0.135, black)
  for (let i = 0; i < 5; i++) box(0.545, 0.154 + i * 0.027, 0.434, 0.319, 0.012, 0.031, steel)
  c.lamp(...p(0, 1.97, 0.502), 2.18, 0.75, accent, yaw)
  c.lamp(...p(-0.192, 1.27, 0.51), 1.97, 1.91, '#38b9e0', yaw)
}

export function VendingGlass() {
  const parameters = useMemo(() => ({ uniforms: { clock: { value: 0 } } }), [])
  useFrame(({ clock }) => {
    parameters.uniforms.clock.value = clock.elapsedTime
  })
  return (
    <shaderMaterial
      transparent
      depthWrite={false}
      vertexColors
      args={[parameters]}
      vertexShader={`
 varying vec2 st;
 varying vec3 eye,tint;
 void main(){
   vec4 wp=modelMatrix*vec4(position,1.);
   eye=cameraPosition-wp.xyz;
   tint=color;
   st=uv;
   gl_Position=projectionMatrix*viewMatrix*wp;
 }`}
      fragmentShader={`
 varying vec2 st;
 varying vec3 eye,tint;
 uniform float clock;
 ${field}
 void main(){
   vec3 v=normalize(eye);
   float rim=pow(1.-abs(v.x),2.);
   float diagonal=st.x+.38*st.y+.38*v.z+.11*v.y;
   float glare=pow(max(0.,cos(diagonal*10.)),28.)*.11;
   float edge=min(min(st.x,1.-st.x),min(st.y,1.-st.y));
   vec2 cell=st*vec2(91.,76.);
   float drop=hash(floor(cell));
   vec2 bead=fract(cell)-.5;
   float dew=(1.-smoothstep(.08,.19,length(bead)))*step(.81,drop);
   float scan=1.-smoothstep(.0,.026,abs(st.y-fract(clock*.21)));
   vec3 col=mix(vec3(.51,.86,1.),tint,.29+.24*rim);
   float opacity=.041+.2*rim+glare+.19*dew+.07*scan+.19*exp(-edge*150.);
   gl_FragColor=vec4(col,opacity);
   #include <colorspace_fragment>
 }`}
    />
  )
}
