import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import { DoubleSide, Vector4, type BufferGeometry, type Texture } from 'three'
import { fixtureKeys } from './build'
import { bounds } from './fixtures'
import { field } from './Surfaces'

const vertex = `
 attribute float finishId;
 varying vec3 p,base;
 varying vec2 st;
 varying float mode;
 void main(){
   p=position;
   base=color;
   st=uv;
   mode=finishId;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragment = `
 varying vec3 p,base;
 varying vec2 st;
 varying float mode;
 uniform float t,live;
 uniform sampler2D atlas,optics,signs;
 uniform vec4 metal;
 ${field}
 const vec3 cyan=vec3(.033,.85,1.);
 const vec3 gold=vec3(1.,.43,.061);
 const vec3 pink=vec3(1.,.018,.223);
 float box(vec2 q,vec2 r){
   return 1.-smoothstep(.0,.012,max(abs(q.x)-r.x,abs(q.y)-r.y));
 }
 // Each attract screen has an independent, looping programme.
 vec3 arcade(vec2 uv,float id){
   vec2 q=floor(uv*vec2(192.,144.))/vec2(192.,144.);
   vec2 a=q-.5;
   float clock=t+id*1.63;
   vec3 c=vec3(.007,.004,.044);
   float stars=step(.975,hash(floor(vec2(q.x,q.y+clock*.12)*41.)));
   c+=stars*.45*step(.97,fract((q.y+clock*.12)*41.));
   if(id<4.5){
     float sun=1.-smoothstep(.177,.187,length((a-vec2(0.,.122))*vec2(1.33,1.)));
     c+=mix(pink,gold,smoothstep(.47,.79,q.y))*sun*step(.26,fract(q.y*24.));
     float h=.53-q.y;
     if(h>0.){
       float x=a.x-.29*sin(clock*.92)*(1.-h*1.75);
       vec2 lanes=fract(vec2(x*2.,.26)/(h+.025)+vec2(.5,t*1.9));
       float road=1.-smoothstep(.38,.418,abs(x)/h);
       c=mix(vec3(.05,.002,.12)+cyan*.58*step(.929,max(lanes.x,lanes.y)),vec3(.04,.009,.06),road);
       c+=pink*step(abs(abs(x)-h*.423),.012);
       c+=gold*step(abs(x),.009)*step(.6,lanes.y)*road;
     }
     vec2 car=a-vec2(.062*sin(2.*clock),-.312);
     c+=cyan*box(car,vec2(.087,.043))+pink*box(car-vec2(0.,.052),vec2(.052,.024));
     c+=vec3(1.,.39,.14)*box(abs(car)-vec2(.056,.012),vec2(.023,.014));
   }else if(id<5.5){
     float lane=floor(q.x*6.);
     vec3 accent=mix(cyan,pink,mod(lane,2.));
     c+=accent*(.102*step(.95,fract(q.x*6.))+.15*step(abs(q.y-.142),.012));
     vec2 key=vec2(fract(q.x*6.)-.5,fract(q.y*2.4+t*1.78+hash(vec2(lane,4.))*5.)-.5);
     c+=accent*box(key,vec2(.358,.058));
     c+=gold*step(q.y,.139)*box(vec2(key.x,0.),vec2(.394,1.))*step(.32,abs(key.y));
   }else if(id<6.5){
     vec2 orb=vec2(.235,.7)-q;
     c+=mix(gold,pink,step(.5,fract(q.y*28.)))*step(length(orb*vec2(1.3,1.)),.17);
     vec2 ship=a-vec2(.24*sin(t*1.58),-.28);
     c+=cyan*box(ship,vec2(.018,.085))+cyan*box(ship+vec2(0.,.02),vec2(.078,.022));
     c+=pink*box(vec2(ship.x,fract(q.y*3.-t*2.)-.5),vec2(.007,.056))*step(.23,q.y);
     vec2 rock=fract(vec2(q.x*5.+.2*sin(clock),q.y*4.+clock*.63))-.5;
     c+=gold*.68*step(.48,q.y)*box(rock,vec2(.127,.082));
   }else{
     vec2 r=a*vec2(1.35,1.);
     float phase=atan(r.y,r.x)+clock;
     c+=mix(cyan,pink,step(.0,sin(phase*4.)))*(.153+.84*step(.89,fract(length(r)*8.-clock*1.27+phase*.48)));
     c+=gold*step(length(r),.052);
   }
   return c*(.83+.17*cos(q.y*423.))*(1.-smoothstep(.40,.53,max(abs(a.x),abs(a.y))));
 }
 // The recessed iris sits behind a convex cover. Shift its reflection
 // with the viewer and soften the radial detail at street distances.
 vec3 lens(vec2 q,vec3 view){
   float r=length(q);
   float detail=1.-smoothstep(.012,.06,fwidth(r));
   if(r>1.) discard;
   float phase=t*1.7+p.z*2.;
   float focus=1.-smoothstep(.7,2.5,length(cameraPosition-p));
   float pupil=.37-.13*focus+.055*sin(phase)+.015*sin(phase*2.3);
   float a=atan(q.y,q.x);
   float fibres=.6+.22*sin(49.*a+6.*r)+.24*cos(87.*a-5.*r);
   fibres*=.7+.5*hash(vec2(floor(a*38.),.1));
   vec3 c=base*mix(.55,fibres,detail)*(.57+.43*cos(10.*r));
   c+=base*(1.-smoothstep(.0,.038,abs(r-.76)));
   c*=1.-smoothstep(.78,.97,r);
   c+=vec3(1.,.57,.18)*(1.-smoothstep(.0,.025,abs(r-pupil)));
   c=mix(vec3(.002,.006,.019),c,smoothstep(pupil-.02,pupil,r));
   c+=base*.69*step(.86,r)*step(r,.94)*step(.25,fract(12.*a/6.283+.06*t));
   c+=base*.34*pow(max(0.,cos(a-1.4*t)),10.)*smoothstep(.44,.73,r);
   vec2 glint=q+vec2(-view.z,view.y)*.32;
   float streak=length((glint-vec2(-.29,.36))*vec2(.55,1.5));
   c+=vec3(.86,.99,1.)*(1.-smoothstep(.06,.13,streak));
   c+=vec3(.45,.87,1.)*(1.-smoothstep(.04,.086,length(glint-vec2(.33,-.28))));
   return c+vec3(.025,.044,.068)*(.8+q.y);
 }
 void main(){
   vec3 n=normalize(cross(dFdx(p),dFdy(p)));
   vec3 view=normalize(cameraPosition-p);
   n*=dot(n,view)<0.?-1.:1.;
   vec3 ray=reflect(-view,n);
   vec2 coord=abs(n.y)>.65?p.xz:vec2(p.x*.69+p.z,p.y);
   vec2 uv=abs(fract(coord*vec2(.81,.65))-.5)*2.;
   vec3 grain=texture2D(atlas,mix(metal.xy,metal.zw,uv)).rgb;
   float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
   vec3 c=base;
   if(mode<.5){
     float strips=pow(abs(sin(ray.x*5.+ray.z*4.+.3)),12.);
     float light=.78+.36*n.y+.14*n.z+.19*sin(p.z*2.+p.y);
     float bevel=1.-smoothstep(0.,.027,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
     float metalFactor=clamp(c.b*2.+.09,.0,1.);
     vec3 hue=mix(pink,cyan,.5+.46*sin(p.z*.88+p.x*.32));
     c*=.65*light+1.23*grain;
     c+=hue*(.19*rim+.05*bevel+metalFactor*.33*strips)*(.52+grain);
     c+=gold*pow(max(0.,ray.y),9.)*metalFactor*.34;
     c*=.51+.49*smoothstep(-.01,.67,p.y);
     c+=base*.59*smoothstep(.38,.88,max(max(base.r,base.b),base.g));
   }else if(mode<2.5){
     c*=texture2D(atlas,st).rgb;
     if(mode<1.5) c*=.74+.18*max(n.y,0.)+.115*sin(p.y*2.+p.z*.48);
     else c*=1.17;
     c+=cyan*.024*rim;
   }else if(mode<3.5){
     vec2 q=st*2.-1.;
     float r=length(q);
     if(r>1.) discard;
     float a=atan(q.y,q.x)+t*3.49;
     float gloss=pow(abs(cos(a-t*3.49+ray.x)),10.);
     c=vec3(.008,.011,.018)+vec3(.04,.071,.1)*gloss*(1.1+.31*cos(180.*r));
     if(r<.327)c=base*(.65+.35*sin(a*3.))+vec3(.05,.02,.01);
     if(r<.061)c=vec3(.6,.67,.68);
   }else if(mode<7.5)c=arcade(st,mode);
   else if(mode<8.5){
     float b=floor(st.x*21.);
     float wave=.5+.28*cos(7.2*t+b*3.7)+.16*sin(12.56*t+2.*b);
     c=(.08+step(st.y,.1+wave*(.27+.73*live)))*mix(cyan,pink,smoothstep(.55,.8,st.y))*step(.13,fract(st.x*21.))*step(.18,fract(st.y*10.));
   }else if(mode<9.5){
     float flare=pow(.5+.5*cos(p.z*3.7+p.x*2.6-t*4.1),4.);
     c=base*(.83+flare*1.74);
   }else if(mode<10.5)c=lens(st*2.-1.,view);
   else if(mode<11.5)c=base*texture2D(optics,st).rgb;
   else c=base*texture2D(signs,st).rgb;
   float fog=1.-exp(-.000112*dot(cameraPosition-p,cameraPosition-p));
   gl_FragColor=vec4(mix(c,vec3(.033,.063,.094),fog),1.);
   #include <colorspace_fragment>
 }`

export function FixtureSurfaces({
  city,
  map,
  optics,
  signs,
  live,
}: {
  city: Record<string, BufferGeometry>
  map: Texture
  optics: Texture
  signs: Texture
  live: boolean
}) {
  const parameters = useMemo(
    () => ({
      uniforms: {
        t: { value: 0 },
        live: { value: 0 },
        atlas: { value: map },
        optics: { value: optics },
        signs: { value: signs },
        metal: { value: new Vector4(...bounds('metal')) },
      },
    }),
    [map, optics, signs],
  )
  useFrame(({ clock }) => {
    const { uniforms } = parameters
    uniforms.t.value = clock.elapsedTime
    uniforms.live.value = live ? 1 : 0
  })
  return (
    <>
      {fixtureKeys.map((key) => (
        <mesh key={key} geometry={city[key]}>
          <shaderMaterial
            vertexColors
            side={DoubleSide}
            args={[parameters]}
            vertexShader={vertex}
            fragmentShader={fragment}
          />
        </mesh>
      ))}
    </>
  )
}
