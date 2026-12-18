// Shaders of the storefront cabinet: the poster (scanlines, a light sweep, START blinking and glowing, DEAD SIGNAL's
// flicker and tearing, the planes' lights in CANNONBALL's sky) and the logo plane (fade in, glitch).
// The poster canvas is painted only when its contents change; everything that moves each frame lives here.
import { Color, type Texture } from 'three'
import type { Rect } from './howto'
import { posterSize } from './howto'
import type { Theme } from './theme'

const vertex = `varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`

const posterFragment = `uniform sampler2D map;
uniform float time, scan, flicker, tear, strobe, period, glitch;
uniform vec4 startRect;
uniform vec3 accent2, sweep;
varying vec2 vUv;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lamp(vec2 px, vec2 at, float r){ vec2 d = px - at; return exp(-dot(d, d) / (r * r)); }
void main(){
  vec2 size = vec2(${posterSize.width}., ${posterSize.height}.);
  vec2 uv = vUv;
  // Tearing: for 0.4 s in every 6.3 s (and while a switch glitches), shift a few horizontal bands.
  float tearing = max(tear * step(mod(time, 6.3), .4), glitch);
  if (tearing > 0.) {
    float band = floor(uv.y * 46.);
    float tick = floor(time * 18.);
    uv.x += tearing * step(1. - tearing * .5, rnd(vec2(band, tick))) * (rnd(vec2(tick, band)) - .5) * .05;
  }
  vec3 c = texture2D(map, uv).rgb;
  vec2 px = vec2(vUv.x, 1. - vUv.y) * size;
  // START: brighter on the beat, with a glow of about 12 px around it.
  float pulse = .5 + .5 * sin(time * 6.);
  vec2 lo = startRect.xy, hi = startRect.zw;
  vec2 out2 = max(max(lo - px, px - hi), 0.);
  float inside = step(length(out2), 0.);
  c *= 1. + .22 * pulse * inside;
  c += accent2 * (1. - inside) * exp(-length(out2) / 6.) * (.35 + .5 * pulse);
  // The light sweep: a slanted band crossing left to right once per period.
  float x = vUv.x + (vUv.y - .5) * .35 * size.y / size.x;
  float g = (x - (fract(time / period) * 1.6 - .3)) * 14.;
  c += sweep * exp(-g * g) * .12;
  // Scanlines and flicker.
  c *= 1. - scan * (.5 + .5 * sin(vUv.y * 440. * 3.14159));
  c *= 1. - flicker * 5. * step(.9, rnd(vec2(floor(time * 15.), 3.7)));
  // Two airliners' anti-collision lights descending over the sea: red at 1 Hz, white double flashes.
  if (strobe > 0.) {
    for (int i = 0; i < 2; i++) {
      float k = fract((time + float(i) * 8.) / 16.);
      vec2 at = mix(vec2(1630., 226. + float(i) * 22.), vec2(990. + float(i) * 70., 300. + float(i) * 18.), k);
      float red = step(fract(time + float(i) * .37), .12);
      float f = fract(time * .8 + float(i) * .5);
      float white = step(f, .05) + step(abs(f - .14), .025);
      c += strobe * (vec3(1., .12, .1) * red * lamp(px, at, 4.5) + vec3(1.) * white * lamp(px, at + vec2(8., 1.), 3.5));
    }
  }
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`

const logoFragment = `uniform sampler2D map;
uniform float time, opacity, glitch;
varying vec2 vUv;
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv;
  float band = floor(uv.y * 24.);
  float tick = floor(time * 24.);
  uv.x += glitch * step(.55, rnd(vec2(band, tick))) * (rnd(vec2(tick, band)) - .5) * .12;
  vec4 c = texture2D(map, uv);
  if (glitch > .02) {
    float split = glitch * .012;
    vec4 l = texture2D(map, uv + vec2(split, 0.));
    vec4 r = texture2D(map, uv - vec2(split, 0.));
    c = vec4(l.r, c.g, r.b, max(c.a, max(l.a, r.a)));
  }
  c.a *= opacity;
  if (c.a < .003) discard;
  gl_FragColor = c;
  #include <colorspace_fragment>
}`

/** Uniforms of the poster's shader. Launcher updates `time`, `glitch` and the theme's values */
export function posterUniforms(map: Texture) {
  return {
    map: { value: map },
    time: { value: 0 },
    glitch: { value: 0 },
    scan: { value: 0 },
    flicker: { value: 0 },
    tear: { value: 0 },
    strobe: { value: 0 },
    period: { value: 4.5 },
    startRect: { value: [0, 0, 0, 0] as [number, number, number, number] },
    accent2: { value: new Color() },
    sweep: { value: new Color() },
  }
}
export type PosterUniforms = ReturnType<typeof posterUniforms>

/** Apply the selected game's look. The START rect comes from howto.ts, like its click target */
export function themePoster(u: PosterUniforms, theme: Theme, start: Rect, portrait: boolean) {
  u.scan.value = theme.fx.scan
  u.flicker.value = theme.fx.flicker
  u.tear.value = theme.fx.tear
  // The sky behind the planes is only in view on the landscape poster.
  u.strobe.value = portrait ? 0 : theme.fx.strobe
  u.period.value = theme.fx.period
  u.accent2.value.set(theme.accent2)
  u.sweep.value.set(theme.fx.sweep)
  u.startRect.value = [start.x, start.y, start.x + start.w, start.y + start.h]
}

export function logoUniforms(map: Texture) {
  return { map: { value: map }, time: { value: 0 }, opacity: { value: 1 }, glitch: { value: 0 } }
}
export type LogoUniforms = ReturnType<typeof logoUniforms>

export const posterShader = { vertexShader: vertex, fragmentShader: posterFragment }
export const logoShader = { vertexShader: vertex, fragmentShader: logoFragment }
