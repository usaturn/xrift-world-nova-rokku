import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as T from 'three'
import { random } from './build'
const vertexShader = `
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`

const streetShader = `
varying vec3 world;
uniform sampler2D mirror;
uniform mat4 projection;
uniform float clock;
uniform bool river;
float hash(vec2 p){
  vec3 p3=fract(p.xyx*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}
void main(){
 vec2 p=world.xz;
 if(!river && abs(p.x+4.27)<1.015 && abs(p.y-3.55)<2.47) discard;
 float grain=hash(floor(p*260.));
 float n=noise(p*vec2(7.,43.)+vec2(0.,clock*.25));
 float wet=smoothstep(.23,.67,noise(p*1.9)+.17*n);
 float grit=noise(p*vec2(39.,115.));
 float rough=river?.07:.004+.018*(1.-wet);
 vec4 q=projection*vec4(world,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 float wave=noise(p*vec2(.85,6.)+vec2(0.,clock*1.27));
 uv.y+=rough*(n+grit+wave-1.5);
 uv.x+=rough*.45*(grit+grain-1.);
 vec3 ref=texture2D(mirror,clamp(uv,.002,.998)).rgb;
 float edge=abs(p.x);
 vec3 col=vec3(.008,.012,.03);
 if(river){
    col=vec3(.002,.018,.035)+ref*(.18+.45*wave)+vec3(.018,.105,.12)*smoothstep(.74,1.,wave)*n;
 }else{
   float road=1.-smoothstep(1.49,1.505,edge);
   vec2 joint=abs(fract(p*vec2(1.4,1.25))-.5);
   float tile=1.-smoothstep(.476,.499,max(joint.x,joint.y));
   col=mix(vec3(.016,.028,.058)*(.3+.7*tile),col,road);
   if(abs(edge-1.55)<.031 || (abs(edge-1.65)<.022 && fract(p.y*1.57)<.68))col=vec3(.54,.24,.038);
   if(abs(p.y-11.)<.88 && fract(p.x*1.37)<.58 && edge<4.9)col=vec3(.29,.34,.4);
   if(abs(edge-2.95)<.12)col=fract(p.y*9.)>.6?vec3(.07,.084,.11):vec3(.002);
   col*=.35+grain*.64+grit*.44;
   float fresnel=1.-normalize(cameraPosition-world).y;
   col+=ref*(.07+.45*fresnel)*(.27+wet*.84)*(.41+.39*grain+.48*n);
   col+=vec3(.054,.008,.005)*exp(-abs(p.y+4.98)*.7);
   vec2 cell=floor(p*2.);
   float t=fract(clock*1.21+hash(cell)*12.);
   float d=length(fract(p*2.)-.18-.64*vec2(hash(cell),hash(cell+23.)));
   float ring=(1.-smoothstep(.0,.025,abs(d-.27*t)))*(1.-t);
   if(p.x<5.55&&p.x>-5.55)col+=ring*wet*vec3(.034,.052,.084);
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`

// One small reflection pass containing only static architecture. Keep XR render
// state, the host scene and other visitors out of this offscreen scene.
export function Pavement({ source, online }: { source: RefObject<T.Group | null>; online: boolean }) {
  const target = useMemo(() => new T.WebGLRenderTarget(576, 324, { type: T.UnsignedByteType }), [])
  const view = useMemo(() => new T.Scene(), [])
  const mirror = useMemo(() => new T.Group(), [])
  const uniforms = useMemo(
    () => ({
      mirror: { value: target.texture },
      projection: { value: new T.Matrix4() },
      clock: { value: 0 },
      river: { value: false },
    }),
    [target],
  )
  const water = useMemo(() => ({ ...uniforms, river: { value: true } }), [uniforms])
  const last = useRef(-1)
  const prev = useRef(new T.Matrix4())
  useEffect(() => () => target.dispose(), [target])
  useEffect(() => {
    if (!source.current) return
    view.background = new T.Color('#182948')
    view.fog = new T.FogExp2('#294578', 0.012)
    mirror.clear()
    mirror.add(source.current.clone())
    mirror.scale.y = -1
    view.add(mirror)
    prev.current.identity()
    last.current = -1
    return () => {
      mirror.clear()
      view.clear()
    }
  }, [mirror, source, view, online])
  useFrame(({ gl, camera, clock }) => {
    uniforms.clock.value = clock.elapsedTime
    if (!source.current || !mirror.children.length) return
    if (clock.elapsedTime - last.current < 1 / 24) return
    const matrix = uniforms.projection.value
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (matrix.elements.every((v, i) => Math.abs(v - prev.current.elements[i]) < 0.0002)) return
    prev.current.copy(matrix)
    last.current = clock.elapsedTime
    const old = gl.getRenderTarget(),
      xr = gl.xr.enabled
    try {
      gl.xr.enabled = false
      gl.setRenderTarget(target)
      gl.render(view, camera)
    } finally {
      gl.setRenderTarget(old)
      gl.xr.enabled = xr
    }
  })
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -17]}>
        <planeGeometry args={[116, 68]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={streetShader} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1, 31]}>
        <planeGeometry args={[151, 29]} />
        <shaderMaterial uniforms={water} vertexShader={vertexShader} fragmentShader={streetShader} />
      </mesh>
    </>
  )
}

export function Weather() {
  const rain = useMemo(() => {
    const rng = random(77),
      points = []
    for (let i = 0; i < 3400; i++) {
      const x = rng() * 13 - 6.5,
        y = rng() * 15,
        z = rng() * 48 - 29
      points.push(x, y, z, x + 0.022, y + 0.11 + rng() * 0.21, z)
    }
    return new Float32Array(points)
  }, [])
  const time = useMemo(() => ({ t: { value: 0 } }), [])
  useFrame(({ clock }) => {
    time.t.value = clock.elapsedTime
  })
  return (
    <>
      <mesh>
        <sphereGeometry args={[340, 32, 16]} />
        <shaderMaterial
          side={T.BackSide}
          depthWrite={false}
          vertexShader={vertexShader}
          fragmentShader={`varying vec3 world;
      void main(){
       vec3 dir=normalize(world-cameraPosition);
       vec3 c=mix(vec3(.058,.16,.29),vec3(.004,.006,.044),smoothstep(-.1,.64,dir.y));
       c+=vec3(.22,.032,.09)*pow(max(0.,dot(dir,normalize(vec3(-.6,.17,-1.)))),6.);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
      }`}
        />
      </mesh>
      <lineSegments frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[rain, 3]} />
        </bufferGeometry>
        <shaderMaterial
          uniforms={time}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          vertexShader={`uniform float t; varying float a;
       void main(){
        vec3 p=position;
        float h=p.y-t*8.;
        p.y=mod(h,15.);
        p.x+=p.y*.071;
        vec4 v=modelViewMatrix*vec4(p,1.);
        a=smoothstep(.3,2.,-v.z)*(1.-smoothstep(5.,23.,-v.z));
        if(abs(p.x)>5.3||p.y>14.6||(abs(p.x)>3.&&abs(p.z-3.7)<2.5&&p.y<3.))a=0.;
        gl_Position=projectionMatrix*v;
       }`}
          fragmentShader={`varying float a;void main(){gl_FragColor=vec4(.49,.81,1.,a*.21);}`}
        />
      </lineSegments>
    </>
  )
}
