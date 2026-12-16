import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { AdditiveBlending, DoubleSide } from 'three'
import { wheel, wheelGeometry } from './wheel'

// The body and halo use exactly the same kinematics. Only the suspension point
// moves around the axle. Windows and door frames stay vertical under gravity.
const vertex = `
  uniform float rotation, seconds;
  attribute vec2 part;
  varying vec2 st;
  varying vec3 p, tint, eye;
  varying float kind, cabin;
  void main(){
    p=position;
    st=uv;
    kind=part.y;
    cabin=part.x;
    tint=color;
    if(part.x>1.5){
      float a=(part.x-2.)*(6.28318530718 / ${wheel.cabins.toFixed(1)})+rotation;
      p.xy+=vec2(cos(a),sin(a))*${wheel.radius.toFixed(3)};
    }else if(part.x>.5){
      float c=cos(rotation),s=sin(rotation);
      p.xy=mat2(c,s,-s,c)*p.xy;
    }
    if(part.y>2.5 && part.y<3.5){
      float d=length(position.xy);
      float wave=d>8.5?dot(normalize(position.xy),vec2(cos(seconds*.52),sin(seconds*.52))):cos(d*1.32-seconds*1.68);
      float flare=pow(.5+.5*wave,d>8.5?6.:3.);
      tint=mix(d>8.5?vec3(1.,.34,.065):vec3(.61,.016,.058),vec3(.24,1.,.99),flare);
    }
    vec3 view=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
    eye=normalize(view*mat3(modelMatrix))*length(view);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const surface = `
  varying vec2 st;
  varying vec3 p,tint,eye;
  varying float kind, cabin;

  // Five cleft petals and a brass centre on the stationary bearing cover.
  vec3 blossom(vec2 q){
    float a=atan(q.x,q.y);
    float r=length(q);
    float sector=mod(a+.6283185,1.256637)-.6283185;
    vec2 petal=vec2(sin(sector),cos(sector))*r;
    float d=length((petal-vec2(0.,.50))*vec2(1.48,1.));
    d=max(d,.43+petal.y-.8-abs(petal.x)*1.25);
    float aa=clamp(fwidth(r),.003,.06);
    float edge=1.-smoothstep(.387-aa,.387+aa,d);
    vec3 fill=mix(vec3(1.,.067,.23),vec3(1.,.56,.35),r);
    vec3 c=mix(vec3(.097,.004,.035),fill,edge);
    c+=vec3(1.,.68,.24)*(1.-smoothstep(.015,.015+aa,abs(r-.935)));
    c+=vec3(1.,.63,.17)*(1.-smoothstep(.12,.12+aa,r));
    c+=vec3(.93,.55,.18)*(1.-smoothstep(.035,.035+aa,length(petal-vec2(0.,.236))));
    return c;
  }

  void main(){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 v=normalize(eye);
    if(dot(n,v)<0.)n=-n;
    vec3 light=normalize(vec3(-.6,.74,.47));
    vec3 c=tint*(.21+.56*max(dot(n,light),0.));
    float rim=pow(1.-abs(dot(n,v)),3.);
    float edge=pow(max(dot(n,normalize(light+v)),0.),25.);
    float radial=length(p.xy);
    vec3 spill=mix(vec3(.93,.125,.085),vec3(.13,.55,1.),.5+.44*n.x);
    c+=spill*(.029+.092*rim+.104*exp(-abs(radial-8.7)*1.7))+.32*edge;
    if(kind>3.5){
      vec2 q=st*2.-1.;
      if(dot(q,q)>1.)discard;
      c=blossom(q);
    }else if(kind>1.5&&kind<2.5){
      // Tinted glass, seat backs, overhead light and a moving highlight at grazing angles.
      float strip=smoothstep(.77,.96,st.y);
      float seat=1.-smoothstep(.17,.27,st.y);
      float mullion=smoothstep(.407,.48,abs(st.x-.5));
      float glint=pow(max(0.,cos((st.x+st.y*.44+n.x+v.x)*5.7)),14.);
      vec2 seatView=st+vec2(.18*v.x-.09*sin(3.*cabin),.09*v.y);
      float head=length((seatView-vec2(.5,.44))*vec2(.82,1.));
      float shoulders=length((seatView-vec2(.5,.1))*vec2(.67,1.));
      float rider=(1.-smoothstep(.128,.165,min(head,shoulders-.103)))*step(.18,sin(cabin*1.5+n.x*3.));
      c=tint*(.18+.53*st.y+strip*.44)*(1.-.81*max(seat,.83*rider))*(1.-mullion*.78);
      c+=vec3(.11,.22,.31)*(rim+glint*.82)+vec3(.12,.35,.44)*smoothstep(.947,.96,st.y);
    }else if(kind>.5){
      c=tint*1.16;
    }
    float range=length(eye);
    gl_FragColor=vec4(mix(c,vec3(.027,.06,.104),1.-exp(-range*range*.00015)),1.);
    #include <colorspace_fragment>
  }
`
const glow = `
  varying vec2 st;
  varying vec3 tint;
  void main(){
    vec2 q=st*2.-1.;
    float a=max(0.,1.-dot(q,q));
    gl_FragColor=vec4(tint,.26*a*a*a);
    #include <colorspace_fragment>
  }
`
export function FerrisWheel() {
  const geometry = useMemo(wheelGeometry, [])
  useEffect(
    () => () => {
      geometry.body.dispose()
      geometry.lights.dispose()
    },
    [geometry],
  )
  // R3F copies the uniforms prop. Constructor parameters keep one clock shared
  // by the body and halo materials.
  const parameters = useMemo(() => ({ uniforms: { seconds: { value: 0 }, rotation: { value: 0 } } }), [])
  useFrame(({ clock }) => {
    const { uniforms } = parameters
    uniforms.seconds.value = clock.elapsedTime
    uniforms.rotation.value = (-(clock.elapsedTime % wheel.period) * 2 * Math.PI) / wheel.period
  })
  return (
    <group name="Hanayashiki" position={wheel.center} rotation-y={wheel.yaw}>
      <mesh geometry={geometry.body}>
        <shaderMaterial
          vertexColors
          args={[parameters]}
          side={DoubleSide}
          vertexShader={vertex}
          fragmentShader={surface}
        />
      </mesh>
      <mesh geometry={geometry.lights}>
        <shaderMaterial
          vertexColors
          args={[parameters]}
          vertexShader={vertex}
          fragmentShader={glow}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
