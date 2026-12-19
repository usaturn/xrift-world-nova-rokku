import * as T from 'three'
import atlas from './signs.json'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { ghostSeats } from './layout'

export function RainPanels({ map, ink }: { map: T.Texture; ink: T.Texture }) {
  const uniforms = useMemo(
    () => ({ ...T.UniformsUtils.clone(T.UniformsLib.fog), wall: { value: map }, paint: { value: ink } }),
    [map, ink],
  )
  return (
    <shaderMaterial
      uniforms={uniforms}
      fog
      side={T.DoubleSide}
      vertexColors
      toneMapped={false}
      vertexShader={`
        #include <fog_pars_vertex>
        attribute vec2 ink;
        varying vec2 wallUV, inkUV;
        varying vec3 tint;
        void main(){
          wallUV=uv;
          inkUV=ink;
          tint=color;
          vec4 mvPosition=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mvPosition;
          #include <fog_vertex>
        }`}
      fragmentShader={`
        #include <fog_pars_fragment>
        uniform sampler2D wall, paint;
        varying vec2 wallUV, inkUV;
        varying vec3 tint;
        void main(){
          vec4 base=texture2D(wall,wallUV);
          base.rgb*=tint;
          if(inkUV.x>=0.){
            vec4 mark=texture2D(paint,inkUV);
            // Scratches and water stains show through the pigment.
            float grain=smoothstep(.005,.16,dot(base.rgb,vec3(.21,.72,.07)));
            vec3 dye=mark.rgb*mix(vec3(1.),tint,.28);
            base.rgb=mix(base.rgb,dye,mark.a*(.65+.31*grain));
          }
          gl_FragColor=base;
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`}
    />
  )
}

// Shade in local metres so the mirrored copy sees the same light sources.
// The receiver is kept separate from signage, which emits its own light.
const vertex = `
 uniform float gust;
 varying vec2 st;
 varying vec3 p, pigment;
 #ifdef GUESTS
   uniform vec2 seatA, seatB;
   uniform float noticed;
   void turnHead(vec2 seat, float angle){
     vec2 d=p.xz-seat;
     if(dot(d,d)>.1) return;
     float a=angle*smoothstep(1.1,1.23,p.y);
     p.xz=seat+mat2(cos(a),-sin(a),sin(a),cos(a))*d;
   }
 #endif
 void main(){
   st=uv; pigment=color; p=position;
   #ifdef GUESTS
     // A leans over to the next seat. B looks back at the eavesdropper.
     turnHead(seatA,.83*smoothstep(.45,.9,sin(gust*1.18)));
     vec2 toVisitor=cameraPosition.xz-seatB;
     float yaw=atan(toVisitor.x,toVisitor.y)-${ghostSeats[1].yaw};
     turnHead(seatB,clamp(atan(sin(yaw),cos(yaw)),-1.55,1.55)*noticed);
   #endif
   #ifdef VIRTUAL
     p.x+=.019*p.y*sin(gust*1.82+p.z*1.35);
     p.y+=.01*smoothstep(.81,1.61,p.y)*sin(2.08*gust+p.x);
   #endif
   #ifdef PLANT
     p.x+=max(.0,p.y)*.029*sin(gust*.87+p.z*.26+.19*p.x);
     p.z+=max(.0,p.y)*.012*cos(gust*1.21+p.x*.44);
   #endif
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`
export const field = `
float hash(vec2 p){
   vec3 q=fract(p.xyx*.1031);
   q+=dot(q,q.yzx+33.33);
   return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);
 u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}`
const finish = `
 varying vec2 st;
 varying vec3 p,pigment;
 uniform sampler2D textures;
 uniform float gust;
 ${field}
 vec3 light(vec3 ray, vec3 rgb, vec3 n, vec3 v){
    float d=dot(ray,ray);
    vec3 l=ray*inversesqrt(.001+d);
    float diff=max(.0,dot(n,l));
    float spec=pow(max(0.,dot(normalize(l+v),n)),22.);
    return rgb*(.18+diff+spec*3.2)/(1.+d);
 }
 void main(){
    vec3 view=normalize(cameraPosition-p);
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    n*=dot(n,view)<0.?-1.:1.;
    float dist=length(cameraPosition-p);
    vec3 rgb=pigment;
    #ifdef PLANT
     vec2 coord=vec2(.509,.01)+abs(fract(p.xy*.143)-.5)*.94;
     vec3 detail=texture2D(textures,st-vec2(2.,.0)).rgb;
     vec3 bark=texture2D(textures,coord).rgb;

     vec3 c=rgb;
     if(st.x>1.5){
       c=detail*rgb;
       c*=.72+.43*max(n.y,0.);
       c+=vec3(.002,.012,.023);
     }else if(rgb.r<.36 && rgb.g<.32){
       c*=.54;
       c+=bark*vec3(.22,.49,.7);
     }
     c*=.27+.87*smoothstep(-1.,9.,p.y);
     c+=vec3(.04,.18,.139)*pow(1.-min(1.,abs(dot(view,n))),4.)*(.33+noise(p.xy*3.));
     c+=vec3(.004,.045,.073)*(1.-smoothstep(.0,4.,p.y));
    #else
    // Project a patch of worn steel onto each face at a consistent scale.
    vec2 q=abs(n.y)>.69?p.xz:vec2(abs(n.x)>.68?p.z:p.x,p.y);
    vec2 metalUV=fract(q*vec2(.39,.295));
    metalUV=abs(metalUV-.5)*2.;
    vec3 paint=texture2D(textures,vec2(.68,.012)+.30*metalUV).rgb;
    float scuff=clamp(dot(paint,vec3(.9,1.1,.95)),.02,1.2);
    float salt=hash(floor(q*435.));
    float stains=noise(q*vec2(26.,1.45)+1.7*scuff);
     float emit=smoothstep(.32,.79,max(max(rgb.r,rgb.g),rgb.b));
     vec3 c=rgb*(.42+.38*max(n.y,0.)+.41*scuff+.29*stains+.095*salt);
     float edge=1.-min(min(st.x,st.y),min(1.-st.x,1.-st.y))*2.;
     float wear=smoothstep(.938,1.,edge)*(.13+.87*stains);
     float x=abs(p.x);
     float side=sign(p.x);
     float aisle=floor((p.z+5.)/6.);
     vec3 rose=vec3(1.,.075,.054), ice=vec3(.05,.72,1.);
     vec3 window=mod(aisle+step(0.,p.x),2.)<1.?ice:rose;
     vec3 rays=light(vec3(side*4.54,2.72,6.*aisle-2.)-p,window*2.,n,view);
     rays+=light(vec3(-3.38,2.34,6.42)-p,ice*3.3,n,view);
     rays+=light(vec3(3.02,1.94,5.27)-p,vec3(4.6,1.29,.17),n,view);
     rays+=light(vec3(3.09,1.81,2.25)-p,vec3(3.9,.72,.088),n,view);
     rays+=light(vec3(side*2.8,4.,-4.39)-p,rose*3.8,n,view);
     rays+=light(vec3(side*3.62,6.,6.*aisle-4.2)-p,mix(rose,ice,step(0.,p.x))*4.5,n,view);
     if(p.x>5. && abs(p.z+2.)<3.2){
        rays+=light(vec3(11.5,3.22,-.3)-p,ice*4.,n,view);
        rays+=light(vec3(11.5,3.22,-3.7)-p,vec3(4.,.094,.55),n,view);
     }
     if(p.x< -5. && abs(p.z+2.)<3.2){
        rays+=light(vec3(-8.1,2.5,-2.+sign(p.z+2.)*1.79)-p,vec3(3.2,.47,.12),n,view);
     }
     float grazing=pow(1.-abs(dot(n,view)),3.);
     float anodized=pow(clamp(scuff,.0,1.),2.);
     float ao=.34+.66*smoothstep(.0,.53,abs(p.y));
     c*=ao*mix(.44,1.0,smoothstep(.0,.88,st.y));
     c+=(vec3(.13,.21,.31)*(.68*wear+.27*grazing+.45*anodized)+rays*(.215+.48*wear+.18*anodized))*(sqrt(rgb)+.045)*ao;
     c=mix(c,rgb*(1.+.14*stains),emit);
     #ifdef VIRTUAL
       float scan=sin(p.y*265.)*.5+.5;
       vec3 wetCloth=texture2D(textures,vec2(.349,.012)+metalUV*.30).rgb;
       c*=.58+.76*wetCloth;
       c+=wetCloth*(.29+.47*grazing+.33*rays);
       c+=vec3(.004,.024,.029)*(.24+scan*.51+grazing*2.);
       c+=rgb*(.11+.49*grazing);
       // The club's seated projections are made of light, with gaps between scan lines.
       if(p.x>6.){
         float sweep=fract(p.y*.85-gust*.24);
         if(scan<.16) discard;
         c=rgb*(.29+.51*scan+grazing+.44*smoothstep(.92,1.,sweep));
       }
     #endif
    #endif
    float fog=1.-exp(-dist*dist*.000113);
    gl_FragColor=vec4(mix(c,vec3(.033,.063,.094),fog),1.);
    #include <colorspace_fragment>
 }`
const defines = { metal: {}, leaves: { PLANT: 1 }, ghost: { VIRTUAL: 1, GUESTS: 1 } }
export function Surface({ textures, kind = 'metal', noticed = false }: { textures: T.Texture; kind?: keyof typeof defines; noticed?: boolean }) {
  const parameters = useMemo(
    () => ({
      uniforms: {
        textures: { value: textures },
        gust: { value: 0 },
        noticed: { value: 0 },
        seatA: { value: new T.Vector2(ghostSeats[0].x, ghostSeats[0].z) },
        seatB: { value: new T.Vector2(ghostSeats[1].x, ghostSeats[1].z) },
      },
    }),
    [textures],
  )
  useFrame(({ clock }, dt) => {
    parameters.uniforms.gust.value = clock.elapsedTime
    if (kind !== 'ghost') return
    const turn = parameters.uniforms.noticed
    turn.value = T.MathUtils.damp(turn.value, noticed ? 1 : 0, 6, dt)
  })
  return (
    <shaderMaterial
      args={[parameters]}
      defines={defines[kind]}
      vertexColors
      side={T.DoubleSide}
      vertexShader={vertex}
      fragmentShader={finish}
    />
  )
}

// Soft plumes over hot plates, ducts and under the stage lights.
export function Vapour() {
  const parameters = useMemo(() => ({ uniforms: { time: { value: 0 } } }), [])
  useFrame(({ clock }) => {
    parameters.uniforms.time.value = clock.elapsedTime
  })
  return (
    <shaderMaterial
      transparent
      depthWrite={false}
      blending={T.AdditiveBlending}
      side={T.DoubleSide}
      vertexColors
      args={[parameters]}
      vertexShader={vertex}
      fragmentShader={`
    uniform float time;
    varying vec2 st;
    varying vec3 p,pigment;
    ${field}
    void main(){
     vec2 u=vec2(st.x*4.+p.z,st.y*4.-time*.69);
     float f=noise(u+noise(u*1.35+time*.17));
     float g=noise(u*2.1+f*2.);
     float a=1.-smoothstep(.06,.49,abs(st.x-.5+.16*(f-.5)));
     a*=smoothstep(.0,.16,st.y)*(1.-smoothstep(.25,1.,st.y));
     a*=.46*smoothstep(.34,1.,.55*g+.63*f);
     gl_FragColor=vec4(pigment,a);
    }`}
    />
  )
}

// Opaque printed glass covers both physical signs and the addressable panels.
// Derivatives fade diode lines and small water beads before they start to flicker.
export function Lightbox({
  map,
  cycle = false,
  programme,
}: {
  map: T.Texture
  cycle?: boolean
  programme?: T.Texture
}) {
  // R3F copies individual uniform props. Constructor parameters keep the
  // changing clock shared with the material, including its reflected image.
  const parameters = useMemo(() => {
    const [x, y, w, h] = atlas.rects.audition
    return {
      uniforms: {
        art: { value: map },
        seconds: { value: 0 },
        programme: { value: programme },
        audition: {
          value: new T.Vector4(x / atlas.width, 1 - (y + h) / atlas.height, w / atlas.width, h / atlas.height),
        },
      },
    }
  }, [map, programme])
  useFrame(({ clock }) => {
    if (cycle || programme) parameters.uniforms.seconds.value = clock.elapsedTime
  }, -1)
  return (
    <shaderMaterial
      vertexColors
      side={cycle ? T.FrontSide : T.DoubleSide}
      args={[parameters]}
      defines={cycle ? { CAROUSEL: 1 } : programme ? { PROGRAMME: 1 } : {}}
      vertexShader={
        cycle
          ? `
        attribute vec2 second,third,schedule;
        uniform float seconds;
        varying vec2 st,nextFrame;
        varying float blend;
        varying vec3 p,pigment;
        void main(){
          float slot=mod((seconds+schedule.x)/7.2,schedule.y);
          st=slot<1.?uv:(slot<2.?second:third);
          nextFrame=slot<1.?second:(slot<2. && schedule.y>2.?third:uv);
          blend=smoothstep(5.8,7.2,7.2*fract(slot));
          pigment=color;
          vec4 world=modelMatrix*vec4(position,1.);
          p=world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }
      `
          : vertex
      }
      fragmentShader={`
    varying vec2 st;
    varying vec3 p,pigment;
    uniform sampler2D art;
    #ifdef PROGRAMME
      uniform sampler2D programme;
      uniform vec4 audition;
      uniform float seconds;
    #endif
    #ifdef CAROUSEL
      varying vec2 nextFrame;
      varying float blend;
    #endif
    ${field}
    void main(){
      // Pavement inlays have constant Y. Sample across the ground to avoid diagonal streaks.
      bool flatPanel=fwidth(p.y)<.00001;
      vec2 q=flatPanel?p.xz:vec2(p.x+p.z,p.y);
      vec3 ink=texture2D(art,st).rgb*pigment;
      #ifdef PROGRAMME
        float delay=p.x>7.?(p.z>0.?5.:10.):0.;
        float t=mod(seconds+delay,19.2);
        float amount=smoothstep(10.6,12.,t)-smoothstep(17.8,19.2,t);
        ink=mix(ink,texture2D(programme,audition.xy+st*audition.zw).rgb,amount);
      #endif
      #ifdef CAROUSEL
        ink=mix(ink,texture2D(art,nextFrame).rgb*pigment,blend);
      #endif
      float distanceFade=1.-smoothstep(.005,.024,length(fwidth(q)));
      float brights=dot(ink,vec3(.26,.57,.17));
      float line=flatPanel?1.:.93+.07*sin(781.*q.y)*distanceFade;
      float grime=.71+.29*noise(q*vec2(12.,2.))+.13*noise(q*vec2(4.3,2.2));
      float fleck=smoothstep(.64,.94,noise(q*vec2(120.,78.)));
      vec3 col=mix(ink*vec3(.64,.61,.62),ink*vec3(1.03,1.04,1.06),smoothstep(.03,.76,brights))*grime*line;
      col+=vec3(.027,.042,.054)*fleck*distanceFade*(flatPanel?.2:1.);
      float d=length(p-cameraPosition);
      gl_FragColor=vec4(mix(col,vec3(.035,.071,.117),1.-exp(-d*d*.000159)),1.);
      #include <colorspace_fragment>
    }`}
    />
  )
}

export function ContactMaterial() {
  return (
    <shaderMaterial
      depthWrite={false}
      transparent
      vertexShader={`
        varying vec2 st;
        void main(){
          st=uv*2.-1.;
          vec4 p=vec4(position,1.);
          #ifdef USE_INSTANCING
            p=instanceMatrix*p;
          #endif
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }`}
      fragmentShader={`varying vec2 st;void main(){gl_FragColor=vec4(.001,.002,.004,.81*(1.-smoothstep(.05,1.,length(st))));}`}
    />
  )
}

export function Contact({ geometry }: { geometry: T.BufferGeometry }) {
  return (
    <mesh geometry={geometry} renderOrder={-3}>
      <ContactMaterial />
    </mesh>
  )
}
