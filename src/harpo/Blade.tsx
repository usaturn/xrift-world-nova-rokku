import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  OctahedronGeometry,
  TorusGeometry,
} from 'three'
import { slashTime, type Night } from './night'

// A wrapped indigo grip, a gilt open guard and a faceted emitter, batched into one mesh.
function hilt() {
  const points: number[] = [],
    normals: number[] = [],
    finishes: number[] = []
  const lacquer = 0,
    brass = 1,
    silk = 2,
    light = 3
  function add(shape: BufferGeometry, finish: number) {
    const p = shape.getAttribute('position')
    const n = shape.getAttribute('normal')
    const index = shape.index
    for (let i = 0; i < (index?.count ?? p.count); i++) {
      const j = index ? index.getX(i) : i
      points.push(p.getX(j), p.getY(j), p.getZ(j))
      normals.push(n.getX(j), n.getY(j), n.getZ(j))
      finishes.push(finish)
    }
    shape.dispose()
  }
  function band(y: number, radius: number, height: number, finish: number, taper = 1) {
    add(new CylinderGeometry(radius * taper, radius, height, 16).translate(0, y, 0), finish)
  }
  band(-0.22, 0.049, 0.42, lacquer)
  for (let i = 0; i < 7; i++) {
    const y = -0.077 - i * 0.05
    for (const sign of [-1, 1]) {
      add(new CylinderGeometry(0.052, 0.052, 0.019, 16).rotateZ(sign * 0.48).translate(0, y, 0), silk)
    }
    add(new OctahedronGeometry(0.015).scale(0.74, 1, 0.48).translate(0, y, 0.054), i % 2 ? brass : light)
  }
  for (const y of [-0.426, -0.405, -0.05, -0.026]) band(y, 0.056, 0.014, brass)
  band(0, 0.077, 0.038, lacquer)
  band(0.02, 0.073, 0.009, light)
  for (const sign of [-1, 1]) {
    add(
      new TorusGeometry(0.078, 0.011, 6, 32)
        .rotateX(Math.PI / 2)
        .scale(1, 0.92, 0.78)
        .translate(sign * 0.084, 0, 0),
      brass,
    )
    add(new BoxGeometry(0.16, 0.027, 0.034).rotateZ(sign * 0.2).translate(sign * 0.095, 0.004, 0), lacquer)
    add(new BoxGeometry(0.13, 0.007, 0.037).rotateZ(sign * 0.2).translate(sign * 0.103, 0.006, 0), light)
    add(new OctahedronGeometry(0.024).scale(1.25, 1, 1).translate(sign * 0.177, 0.023, 0), brass)
  }
  band(0.05, 0.068, 0.051, brass, 0.76)
  band(0.098, 0.053, 0.056, lacquer, 0.85)
  band(0.127, 0.047, 0.012, light)
  band(0.14, 0.052, 0.013, brass)
  for (const [r, finish] of [
    [0.039, brass],
    [0.027, light],
  ]) {
    add(new OctahedronGeometry(r).scale(1, 1.64, 1).translate(0, 0.052, finish === light ? 0.083 : 0.064), finish)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  geometry.setAttribute('finish', new Float32BufferAttribute(finishes, 1))
  return geometry
}

// All layers share the same motion. Sampling earlier poses along the width of the
// ribbon keeps the trail on the cutting edge even at low frame rates.
const motion = `
  uniform float time;
  uniform float swing;
  uniform float rising;
  uniform float level;
  mat2 turn(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
  vec4 pose(vec3 p,float t, out mat3 basis) {
    float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
    float scale=min(1.,aspect*1.35);
    float strike=smoothstep(.08,.54,t);
    float back=smoothstep(.55,1.,t);
    float lift=smoothstep(0.,.12,t)*(1.-smoothstep(.12,.32,t));
    float crossBody=strike*(1.-back);
    float roll=.39+.013*sin(time*1.73)-.69*lift+1.46*crossBody;
    float tilt=-.31+.12*lift+.22*crossBody;
    float twist=.23+.36*crossBody+.04*sin(time*1.35);
    basis=mat3(1.);
    for(int i=0;i<3;i++){
      basis[i].xz=turn(twist)*basis[i].xz;
      basis[i].yz=turn(tilt)*basis[i].yz;
      basis[i].xy=turn(roll)*basis[i].xy;
    }
    vec3 local=basis*p*scale;
    float x=.69+.07*(1.-scale)-.98*crossBody+.032*lift;
    float y=-.64+.42*(1.-scale)+.012*sin(2.*time)-.07*lift+crossBody*(.36+.32*rising);
    float d=1.-.31*local.z;
    return vec4(x*d+local.x/aspect,y*d+local.y,(-.998+.0009*d)*d,d);
  }
  float spine(float h) { return .057*h*h; }
`

export function Blade({ state }: { state: Night }) {
  const root = useRef<Group>(null)
  const handle = useMemo(hilt, [])
  useEffect(() => () => handle.dispose(), [handle])
  const parameters = useMemo(
    () => ({
      uniforms: {
        time: { value: 0 },
        swing: { value: 1 },
        rising: { value: 0 },
        level: { value: 0 },
      },
    }),
    [],
  )
  useFrame(() => {
    if (!root.current) return
    root.current.visible = state.weapon === 'blade'
    if (!root.current.visible) return
    const u = parameters.uniforms
    u.time.value = state.elapsed
    u.swing.value = 1 - state.slash / slashTime
    u.rising.value = state.swings % 2 === 0 ? 1 : 0
    u.level.value = 1 - 1 / state.grade
  })
  return (
    <group ref={root}>
      <mesh geometry={handle} frustumCulled={false} raycast={() => {}}>
        <shaderMaterial
          args={[parameters]}
          toneMapped={false}
          vertexShader={`${motion}
          attribute float finish;
          varying vec3 tint;
          void main(){
            mat3 basis;
            gl_Position=pose(position,swing,basis);
            vec3 n=normalize(basis*normal);
            vec3 key=normalize(vec3(-.6,.72,.52));
            float diffuse=.3+.67*max(0.,dot(n,key));
            float glint=pow(max(0.,dot(n,normalize(key+vec3(0.,0.,1.)))),18.);
            vec3 base=finish<.5?vec3(.026,.032,.074):finish<1.5?vec3(.98,.48,.09):vec3(.06,.14,.27);
            tint=base*diffuse+glint*vec3(1.,.88,.67)+vec3(.04,.32,.45)*max(0.,n.y);
            if(finish>2.5) tint=mix(vec3(.03,.83,1.),vec3(.66,1.,1.),.48+.38*sin(time*6.));
          }`}
          fragmentShader={`
          varying vec3 tint;
          void main(){
            gl_FragColor=vec4(tint,1.);
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <mesh frustumCulled={false} raycast={() => {}} renderOrder={2}>
        <planeGeometry args={[1, 1, 1, 32]} />
        <shaderMaterial
          args={[parameters]}
          transparent
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
          vertexShader={`${motion}
          varying vec2 st;
          void main(){
            st=uv;
            float h=.13+uv.y*1.29;
            mat3 basis;
            gl_Position=pose(vec3(spine(h)+position.x*.32,h,0.),swing,basis);
          }`}
          fragmentShader={`
          varying vec2 st;
          uniform float time;
          uniform float level;
          void main(){
            float h=st.y;
            float x=(st.x-.5)*4.;
            float taper=smoothstep(.85,1.,h);
            float edge=abs(x-.26*taper)-(.45-.14*h)*(1.-taper);
            float core=1.-smoothstep(-.02,.025,edge);
            float energy=.55+.45*sin(70.*h-5.*time+6.*x);
            vec3 ice=mix(vec3(.016,.5,1.),vec3(.12,1.,1.),energy);
            vec3 col=mix(ice,vec3(.87,1.,1.),1.-smoothstep(-.19,-.03,edge));
            col=mix(col,vec3(.008,.14,.6),.8*(1.-smoothstep(.034,.065,abs(x+.23-.09*h)))*(1.-taper));
            float glow=exp(-max(0.,edge)*(3.9-1.4*level));
            float fade=1.-smoothstep(.968,1.,h);
            float a=max(core,glow*fade)*smoothstep(0.,.012,h);
            gl_FragColor=vec4(mix(vec3(.008,.45,1.),col,core),a);
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <mesh frustumCulled={false} raycast={() => {}} renderOrder={1}>
        <planeGeometry args={[1, 1, 28, 8]} />
        <shaderMaterial
          args={[parameters]}
          transparent
          depthWrite={false}
          side={DoubleSide}
          toneMapped={false}
          blending={AdditiveBlending}
          vertexShader={`${motion}
          varying vec2 st;
          void main(){
            st=uv;
            float h=.14+1.26*uv.y;
            mat3 basis;
            gl_Position=pose(vec3(spine(h),h,0.),max(0.,swing-.31*uv.x),basis);
          }`}
          fragmentShader={`
          varying vec2 st;
          uniform float swing;
          uniform float level;
          void main(){
            float fade=smoothstep(.09,.26,swing)*(1.-smoothstep(.52,.83,swing));
            float h=st.y;
            float lines=pow(.5+.5*cos(h*125.),10.);
            float edge=exp(-abs(h-.97)*97.)+.36*exp(-abs(h-.85)*164.);
            float glow=(.55+.21*lines+.24*level)*pow(h,1.6)+edge;
            gl_FragColor=vec4(mix(vec3(.025,.53,1.),vec3(.64,1.,1.),edge),glow*fade*(1.-st.x));
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
    </group>
  )
}
