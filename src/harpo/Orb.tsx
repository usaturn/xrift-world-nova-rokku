import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  OctahedronGeometry,
  PlaneGeometry,
  TorusGeometry,
} from 'three'
import { blastTime, grenadeCapacity, type Night } from './night'

const motes = 16

// Parts the shaders tell apart.
const core = 0,
  inner = 1,
  outer = 2,
  shard = 3
const halo = 0,
  mote = 1

type Piece = [shape: BufferGeometry, part: number, seed: number]
// Flattens the shapes into one geometry, so each layer of the orb is a single draw call.
function gather(pieces: Piece[]) {
  const pos: number[] = []
  const tag: number[] = []
  for (const [shape, part, seed] of pieces) {
    const flat = shape.index ? shape.toNonIndexed() : shape
    const p = flat.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      tag.push(part, seed)
    }
    if (flat !== shape) flat.dispose()
    shape.dispose()
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('tag', new Float32BufferAttribute(tag, 2))
  return geo
}

// Faceted core, two rune rings and one crystal shard per grenade, all centred on the origin.
function solid() {
  return gather([
    [new IcosahedronGeometry(0.016, 1), core, 0],
    [new TorusGeometry(0.031, 0.0015, 5, 56), inner, 0],
    [new TorusGeometry(0.047, 0.0012, 5, 72), outer, 0],
    ...Array.from({ length: grenadeCapacity }, (_, i): Piece => [
      new OctahedronGeometry(1).scale(0.0032, 0.008, 0.0032),
      shard,
      i,
    ]),
  ])
}
// Screen-facing quads: the halo behind the core and the motes drifting off it.
function glow() {
  return gather([
    [new PlaneGeometry(2, 2), halo, 0],
    ...Array.from({ length: motes }, (_, i): Piece => [new PlaneGeometry(2, 2), mote, i]),
  ])
}

function uniforms() {
  return {
    time: { value: 0 },
    // 0 when just selected, easing to 1 as the orb rises into place.
    shown: { value: 0 },
    // Accumulated turn of the rings, so a throw speeds them up without a jump.
    spin: { value: 0 },
    // 1 right after a throw, falling to 0.
    burst: { value: 0 },
    charges: { value: 0 },
    // The core dims as the player spends charges.
    glow: { value: 1 },
  }
}

const head = `
  attribute vec2 tag;
  uniform float time;
  uniform float shown;
  uniform float spin;
  uniform float burst;
  uniform float charges;
  uniform float glow;
  mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
  // A slow bob, then tipped so the rings are seen from a little above.
  vec3 hold(vec3 p){
    p.y+=.004*sin(time*1.6);
    p.yz=turn(.38)*p.yz;
    p.xz=turn(-.3)*p.xz;
    return p;
  }
  // Pins the orb low on the right of the screen, clear of the crosshair and the bottom HUD,
  // just past the near plane like the pistol. It rises into place when selected.
  vec4 place(vec3 p, out vec3 view){
    float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
    float rise=1.-pow(1.-shown,3.);
    float scale=.8*min(1.,aspect)*(.7+.3*rise);
    view=p*scale+vec3(.6*aspect*.35/1.5,(-.5-.25*(1.-rise))*.35/1.5,-.35);
    float d=-view.z;
    return vec4(view.x*1.5/aspect,view.y*1.5,(.01*d-1.)*d,d);
  }`

export function Orb({ state }: { state: Night }) {
  const shapes = useMemo(() => ({ solid: solid(), glow: glow() }), [])
  useEffect(
    () => () => {
      shapes.solid.dispose()
      shapes.glow.dispose()
    },
    [shapes],
  )
  const u = useMemo(uniforms, [])
  // Both materials read the same uniforms.
  const parameters = useMemo(() => ({ uniforms: u }), [u])
  const orb = useRef<Group>(null)
  useFrame((_, delta) => {
    if (state.paused) return
    const active = state.weapon === 'grenade'
    if (orb.current) orb.current.visible = active
    const intensity = 0.5 + (0.5 * state.grenades) / grenadeCapacity
    if (!active) {
      u.shown.value = 0
      u.charges.value = state.grenades
      u.glow.value = intensity
      return
    }
    const step = Math.min(delta, 0.1)
    u.time.value = state.elapsed
    u.shown.value = Math.min(1, u.shown.value + step / 0.24)
    u.burst.value = Math.min(1, Math.max(0, state.blast.time / blastTime))
    u.spin.value += step * (1.6 + 6 * u.burst.value)
    u.charges.value += (state.grenades - u.charges.value) * Math.min(1, step * 10)
    u.glow.value += (intensity - u.glow.value) * Math.min(1, step * 6)
  })
  return (
    <group ref={orb}>
      <mesh geometry={shapes.solid} frustumCulled={false} raycast={() => {}}>
        <shaderMaterial
          args={[parameters]}
          toneMapped={false}
          side={DoubleSide}
          vertexShader={`${head}
            varying vec3 vp;
            varying vec3 lp;
            varying float part;
            void main(){
              part=tag.x;
              lp=position;
              vec3 p=position;
              float kick=burst*burst;
              if(tag.x<.5){
                // The core breathes, collapses as it is thrown and swells back.
                p*=(1.+.07*sin(time*3.3))*(1.-.7*kick)*(.75+.25*glow);
              } else if(tag.x<2.5){
                // The rings turn about their own axes in opposite senses and flare out on a throw.
                bool first=tag.x<1.5;
                p.xy=turn(spin*(first?1.:-1.4))*p.xy;
                p*=1.+.45*kick;
                if(first){ p.yz=turn(1.22)*p.yz; p.xy=turn(.28)*p.xy; }
                else { p.yz=turn(.3)*p.yz; p.xz=turn(1.05)*p.xz; }
              } else {
                // One shard per grenade left circles the core; a spent one shrinks away.
                p.xz=turn(time*2.6+tag.y)*p.xz;
                p*=clamp(charges-tag.y,0.,1.);
                float a=spin*.7+tag.y*6.283185/${grenadeCapacity.toFixed(1)};
                p+=vec3(cos(a),.12*sin(time*2.4+tag.y*2.1),sin(a))*.039*(1.+.6*kick);
                p.xy=turn(-.32)*p.xy;
              }
              gl_Position=place(hold(p),vp);
            }`}
          fragmentShader={`
            uniform float time;
            uniform float burst;
            uniform float glow;
            varying vec3 vp;
            varying vec3 lp;
            varying float part;
            void main(){
              vec3 n=normalize(cross(dFdx(vp),dFdy(vp)));
              float nv=min(1.,abs(dot(n,normalize(-vp))));
              float rim=pow(1.-nv,2.);
              vec3 gold=vec3(1.,.6,.14);
              vec3 ember=vec3(.95,.24,.03);
              vec3 pale=vec3(1.,.93,.72);
              vec3 c;
              if(part<.5){
                // Molten gold swirls inside the facets; the centre burns white and the rim glows.
                float swirl=.5+.5*sin(lp.y*380.+time*2.6+2.*sin(lp.x*300.-time*1.9));
                c=mix(ember,gold,swirl)*(.9+1.2*nv)+pale*pow(nv,5.)*1.6+gold*rim*1.2;
                c*=(.1+.9*glow)*(1.+.15*sin(time*4.3))*(1.+2.*burst*burst);
              } else if(part<1.5){
                // Inner ring: warm gold with light running round it.
                c=mix(gold,pale,.5+.5*sin(atan(lp.y,lp.x)*3.-time*4.))*(1.1+.6*rim);
              } else if(part<2.5){
                // Outer ring: teal rune dashes that twinkle one by one.
                float a=atan(lp.y,lp.x)/6.2832*24.;
                if(fract(a)>.68) discard;
                c=vec3(.2,1.,.85)*(.9+.5*rim)*(.8+.4*sin(floor(a)*1.7+time*3.));
              } else {
                // Crystal shards, lit from within and brightest along their edges.
                c=mix(gold,pale,rim)*(1.1+.9*rim);
              }
              if(part>.5) c*=.45+.55*glow;
              gl_FragColor=vec4(c,1.);
              #include <colorspace_fragment>
            }`}
        />
      </mesh>
      <mesh geometry={shapes.glow} frustumCulled={false} raycast={() => {}}>
        <shaderMaterial
          args={[parameters]}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
          toneMapped={false}
          side={DoubleSide}
          vertexShader={`${head}
            varying vec2 corner;
            varying float part;
            varying float fade;
            void main(){
              part=tag.x;
              corner=position.xy;
              vec3 at;
              float size;
              if(tag.x<.5){
                at=vec3(0.,0.,-.012);
                size=.052*(1.+.06*sin(time*3.3))*(1.+.6*burst);
                fade=(.12+.88*glow)*(1.+burst);
              } else {
                // Motes spiral up out of the core and fade; a throw blows them outwards.
                float life=fract(time*.45+tag.y*.618);
                float a=tag.y*2.39996+life*2.8+spin*.3;
                at=vec3(cos(a),0.,sin(a))*mix(.012,.052,life)*(1.+1.5*burst);
                at.y=mix(-.02,.05,life);
                size=.0045*sin(3.1416*life)*(1.+burst);
                fade=glow*(.65+.35*sin(time*11.+tag.y*5.));
              }
              vec3 view;
              gl_Position=place(hold(at)+vec3(position.xy*size,0.),view);
            }`}
          fragmentShader={`
            varying vec2 corner;
            varying float part;
            varying float fade;
            void main(){
              float r=length(corner);
              if(r>1.) discard;
              vec3 c;
              if(part<.5) c=vec3(1.,.5,.12)*(exp(-r*r*6.)*.5+exp(-pow(abs(r-.55)*7.,2.))*.12);
              else c=mix(vec3(1.,.66,.25),vec3(1.,.97,.85),exp(-r*r*16.))*exp(-r*r*5.)*1.4;
              gl_FragColor=vec4(c*fade*(1.-smoothstep(.7,1.,r)),1.);
              #include <colorspace_fragment>
            }`}
        />
      </mesh>
    </group>
  )
}
