import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { DoubleSide, Vector3, type Texture } from 'three'
import { clothingShop, shopCenter } from './layout'

const vertex = `
  attribute float finishId;
  uniform float time;
  uniform vec3 rail;
  varying vec3 p, base, eye;
  varying vec2 st;
  varying float mode, bay;
  void main() {
    p = position;
    base = color;
    st = uv;
    mode = finishId;
    // Express the viewer in street coordinates, also in the reflected copy.
    vec3 delta = cameraPosition - modelMatrix[3].xyz;
    eye = delta * mat3(modelMatrix) / dot(modelMatrix[0].xyz, modelMatrix[0].xyz);
    float along = (rail.y - p.z) / rail.z;
    bay = sign(along) * step(.59, abs(along));
    if (mode < 1.5) {
      // Sway around the hanger, so even wide sleeves stay within the case.
      vec2 axis = vec2(rail.x, rail.y - bay * rail.z);
      vec2 toViewer = eye.xz - axis;
      float approach = 1. - smoothstep(1.4, 3.6, length(toViewer));
      float turn = clamp(atan(-toViewer.y, max(.1, toViewer.x)), -.6, .6);
      float angle = mix(.21 * sin(time * .65 + bay * 1.8) - .19 * bay, turn, approach);
      float s = sin(angle), c = cos(angle);
      p.xz = axis + mat2(c, -s, s, c) * (p.xz - axis);
      p.y += .017 * sin(time * 1.3 + bay);
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
  }`

const fragment = `
  varying vec3 p, base, eye;
  varying vec2 st;
  varying float mode, bay;
  uniform float time;
  uniform vec3 rail;
  uniform sampler2D map;
  // A segmented ring around the projection lens. Fade the ticks as
  // the top and bottom discs become edge-on from the pavement.
  vec3 projector(vec2 q) {
    float r = length(q);
    float blur = max(.003, fwidth(r));
    float angle = atan(q.y, q.x) + .32 * time;
    float ticks = smoothstep(.0, .4, sin(angle*36.)) * (1. - smoothstep(.012,.04,blur));
    float rim = 1. - smoothstep(.012, .012+blur, abs(r-.35));
    float arc = 1. - smoothstep(.004, .004+blur, abs(r-.29));
    float pulse = pow(.5+.5*cos(3.*angle),4.);
    float core = 1. - smoothstep(.04,.32,r);
    return base * (.05 + .26*core + .95*rim*ticks + arc*(.18+.95*pulse))
      + vec3(.32,.31,.35) * (core*core + .4*rim*ticks);
  }
  void main() {
    vec3 n = normalize(cross(dFdx(p),dFdy(p)));
    vec3 view = normalize(eye - p);
    n *= dot(n,view) < 0. ? -1. : 1.;
    float rim = pow(1. - clamp(dot(n,view),0.,1.), 3.);
    vec3 light = normalize(vec3(.55,.82,.51));
    vec3 edge = bay < -.5 ? vec3(.04,.93,1.) : bay > .5 ? vec3(.58,.23,1.) : vec3(1.,.26,.12);
    vec3 c = base;
    if (mode < 1.5) {
      if (mode > .5) c *= texture2D(map,st).rgb;
      float shine = pow(max(0.,dot(n,normalize(light + view))),18.);
      float thread = 1. - smoothstep(.001,.005, fwidth(p.y));
      c *= .42 + 1.06 * max(0.,dot(n,light)) + .046 * thread * sin(1530.*p.y);
      c += vec3(1.,.91,.83) * shine * .21 + edge * (.35*rim + .065*max(0.,-n.z));
      // A thin scanner travels up the weave between long pauses.
      float d = abs(p.y + .8 - 5. * fract(.156*time + .14*bay));
      c += edge * (.38*exp(-d*135.) + .08*exp(-d*10.));
    } else if (mode < 2.5) {
      c = texture2D(map,st).rgb * (base + .08);
    } else if (mode < 3.5) {
      vec3 ray = reflect(-view, n);
      float glint = pow(abs(sin(ray.z*4. + ray.y*6.)),15.);
      c *= .71 + max(0.,dot(n,light)) + .43*glint;
      c += edge * (.08*rim + .09*glint) * smoothstep(.1,.98,abs(n.y) + rim);
    } else if (mode < 4.5) {
      c *= 1.3 + .32 * cos(5.*p.z + 1.5*time);
    } else {
      c = projector(p.xz - vec2(rail.x, rail.y - bay * rail.z));
    }
    float fog = 1. - exp(-.000112*dot(eye-p,eye-p));
    gl_FragColor = vec4(mix(c, vec3(.033,.063,.094), fog), 1.);
    #include <colorspace_fragment>
  }`

export function BoutiqueSurface({ map }: { map: Texture }) {
  const parameters = useMemo(
    () => ({
      uniforms: {
        time: { value: 0 },
        map: { value: map },
        rail: { value: new Vector3(clothingShop.railX, shopCenter(clothingShop.bay), clothingShop.spacing) },
      },
    }),
    [map],
  )
  useFrame(({ clock }) => {
    parameters.uniforms.time.value = clock.elapsedTime
  })
  return (
    <shaderMaterial
      args={[parameters]}
      vertexShader={vertex}
      fragmentShader={fragment}
      vertexColors
      side={DoubleSide}
    />
  )
}
