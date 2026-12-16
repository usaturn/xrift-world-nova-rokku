import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import * as T from 'three'
import { field } from './Surfaces'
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
uniform sampler2D rain;
uniform sampler2D asphalt;
${field}
void main(){
 vec2 p=world.xz;
 if(!river && abs(p.x+4.27)<1.015 && abs(p.y-3.55)<2.47) discard;
 vec2 folded=abs(fract((p+vec2(.28,.67))*.213)-.5)*2.;
 vec3 stone=texture2D(rain,vec2(.679,.343)+.31*folded).rgb;
 // Linear packed material: tangent normal XY, roughness, base intensity.
 vec4 surface=texture2D(asphalt,vec2(p.x,-p.y)*.38);
 float lane=(1.-smoothstep(1.47,1.53,abs(p.x)))*(river?0.:1.);
 vec2 bumps=(surface.rg-.5)*2.;
 float coarse=clamp(.52+(surface.b-.6)*3.8,.07,1.);
 float relief=smoothstep(.005,.22,stone.g);
 float grain=mix(hash(floor(p*179.)),.43,smoothstep(.48,2.,length(fwidth(p))*106.));
 float n=noise(p*vec2(7.,43.)+vec2(0.,clock*.25));
 float wet=smoothstep(.29,.72,noise(p*.97)+.18*n+.12*relief);
 wet=mix(wet,smoothstep(.31,.8,noise(p*.77)+.22*(1.-coarse)+.08*n),lane);
 float grit=noise(p*vec2(39.,115.));
 float rough=river?.068:.003+.024*(1.-wet);
 vec4 q=projection*vec4(world,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 float wave=noise(p*vec2(.85,6.)+vec2(0.,clock*1.27));
 uv.y+=rough*(.81*n+grit+wave-1.45+relief);
 uv.x+=rough*.48*(relief-.2);
 uv.x+=rough*.45*(grit+grain-1.);
 uv+=bumps*vec2(.021,.065)*lane*coarse*(1.-.84*wet);
 vec3 ref=texture2D(mirror,clamp(uv,.002,.998)).rgb;
 float edge=abs(p.x);
 vec3 col=vec3(.004,.005,.008);
 if(river){
    col=vec3(.002,.018,.035)+ref*(.18+.45*wave)+vec3(.018,.105,.12)*smoothstep(.74,1.,wave)*n;
 }else{
   float road=1.-smoothstep(1.49,1.505,edge);
   vec2 joint=abs(fract(p*vec2(1.4,1.25))-.5);
   float tile=1.-smoothstep(.476,.499,max(joint.x,joint.y));
   col=mix(vec3(.016,.019,.024)*(.22+.78*tile),col,road);
   if(abs(edge-1.55)<.031 || (abs(edge-1.65)<.022 && fract(p.y*1.57)<.68))col=vec3(.28,.134,.027)*smoothstep(.08,.41,grit);
   if(abs(p.y-11.)<.88 && fract(p.x*1.37)<.58 && edge<4.9)col=vec3(.29,.34,.4);
   if(abs(edge-2.95)<.12)col=fract(p.y*9.)>.6?vec3(.07,.084,.11):vec3(.002);
   col*=.25+grain*.53+grit*.54;
   col*=mix(1.,clamp(1.+(surface.a-.25)*6.,.3,1.65),lane);
   vec3 pool=mix(vec3(.19,.74,.99),vec3(1.,.42,.106),smoothstep(-1.,1.,p.x));
   float station=exp(-.63*length(vec2(edge-3.48,(p.y-5.1)*.62)));
   float alley=exp(-abs(edge-3.6)*.9)*(.51+.44*sin(p.y*1.9));
   float scatter=station+.33*alley;
   col+=pool*scatter*(.048+stone.r*.86+relief*.11);
   col+=stone*vec3(.86,1.17,1.34)*(.085+.28*n);
   float fresnel=1.-normalize(cameraPosition-world).y;
   float facing=mix(.11,.74,fresnel);
   float film=mix(1.,mix(1.04-.8*coarse,1.14,wet),lane);
   col+=ref*facing*(.48+wet*.63)*(.39+.19*grain+.48*n+.55*relief)*film;
   col+=pool*lane*pow(max(0.,dot(bumps,vec2(.5,.86))),2.)*.46*(1.-wet);
   col*=.46+.54*smoothstep(-.23,.44,min(abs(edge-3.87)+max(0.,abs(p.y-3.6)-2.2)-.73,5.58-edge+max(.0,abs(p.x)-5.53)));
   if(p.x>5.39&&abs(p.y+2.)<2.75)col*=.53;
   col+=vec3(.054,.008,.005)*exp(-abs(p.y+4.98)*.7);
   vec2 cell=floor(p*2.);
   float t=fract(clock*1.21+hash(cell)*12.);
   float d=length(fract(p*2.)-.18-.64*vec2(hash(cell),hash(cell+23.)));
   float ring=(1.-smoothstep(.0,.025,abs(d-.27*t)))*(1.-t);
   if(p.x<5.55&&p.x>-5.55)col+=ring*wet*(pool*.062+ref*.48);
 }
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`

// One small reflection pass containing only static architecture. Keep XR render
// state, the host scene and other visitors out of this offscreen scene.
export function Pavement({
  source,
  playing,
  online,
  rain,
  asphalt,
}: {
  rain: T.Texture
  asphalt: T.Texture
  playing: boolean
  source: RefObject<T.Group | null>
  online: boolean
}) {
  const target = useMemo(() => new T.WebGLRenderTarget(576, 324, { type: T.UnsignedByteType }), [])
  const view = useMemo(() => new T.Scene(), [])
  const mirror = useMemo(() => new T.Group(), [])
  const { street, water } = useMemo(() => {
    // Both materials share the clock and reflection, even between mirror passes.
    const shared = {
      mirror: { value: target.texture },
      rain: { value: rain },
      asphalt: { value: asphalt },
      projection: { value: new T.Matrix4() },
      clock: { value: 0 },
    }
    return {
      street: { uniforms: { ...shared, river: { value: false } } },
      water: { uniforms: { ...shared, river: { value: true } } },
    }
  }, [target, rain, asphalt])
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
    view.add(new T.HemisphereLight('#7695ca', '#ffd8c5', 1.6))
    prev.current.identity()
    last.current = -1
    return () => {
      mirror.clear()
      view.clear()
    }
  }, [mirror, source, view, online, playing])
  useFrame(({ gl, camera, clock }) => {
    const { uniforms } = street
    uniforms.clock.value = clock.elapsedTime
    if (!source.current || !mirror.children.length) return
    if (clock.elapsedTime >= last.current && clock.elapsedTime - last.current < 1 / 25) return
    const matrix = uniforms.projection.value
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    // Even when the viewer stops, the ads continue to change in the puddles.
    if (
      clock.elapsedTime - last.current < 1 / 10 &&
      matrix.elements.every((v, i) => Math.abs(v - prev.current.elements[i]) < 0.0002)
    )
      return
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
        <shaderMaterial args={[street]} vertexShader={vertexShader} fragmentShader={streetShader} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, -1, 31]}>
        <planeGeometry args={[151, 29]} />
        <shaderMaterial args={[water]} vertexShader={vertexShader} fragmentShader={streetShader} />
      </mesh>
    </>
  )
}

export function Weather() {
  const rain = useMemo(() => {
    const rng = random(77),
      points = [],
      tails = []
    for (let i = 0; i < 3400; i++) {
      const x = rng() * 13 - 6.5,
        y = rng() * 15,
        z = rng() * 48 - 29
      // Wrap both ends at the same height so a drop never spans the whole sky.
      points.push(x, y, z, x + 0.012, y, z)
      tails.push(0, 0.09 + rng() * 0.126)
    }
    return { points: new Float32Array(points), tails: new Float32Array(tails) }
  }, [])
  const parameters = useMemo(() => ({ uniforms: { t: { value: 0 } } }), [])
  useFrame(({ clock }) => {
    parameters.uniforms.t.value = clock.elapsedTime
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
      ${field}
      void main(){
       vec3 dir=normalize(world-cameraPosition);
       vec3 c=mix(vec3(.053,.106,.156),vec3(.002,.006,.016),smoothstep(-.1,.64,dir.y));
       vec2 q=dir.xz/(.22+max(-.07,dir.y));
       float clouds=noise(q*3.)*.54+noise(q*7.)*.30+.16*noise(q*21.);
       c*=.43+clouds*1.22;
       c+=vec3(.044,.067,.095)*smoothstep(.38,.86,clouds);
       c+=vec3(.066,.035,.019)*pow(max(0.,dot(dir,normalize(vec3(-.6,.17,-1.)))),6.);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
      }`}
        />
      </mesh>
      <lineSegments frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[rain.points, 3]} />
          <bufferAttribute attach="attributes-tail" args={[rain.tails, 1]} />
        </bufferGeometry>
        <shaderMaterial
          args={[parameters]}
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          vertexShader={`uniform float t; attribute float tail; varying float a;
       void main(){
        vec3 p=position;
        float h=p.y-t*8.;
        p.y=mod(h,15.)+tail;
        p.x+=p.y*.071;
        vec4 v=modelViewMatrix*vec4(p,1.);
        a=smoothstep(.3,2.,-v.z)*(1.-smoothstep(5.,23.,-v.z));
        if(abs(p.x)>5.3||p.y>14.6||(abs(p.x)>3.&&abs(p.z-3.7)<2.5&&p.y<3.))a=0.;
        gl_Position=projectionMatrix*v;
       }`}
          fragmentShader={`varying float a;void main(){gl_FragColor=vec4(.49,.81,1.,a*.24);}`}
        />
      </lineSegments>
    </>
  )
}
