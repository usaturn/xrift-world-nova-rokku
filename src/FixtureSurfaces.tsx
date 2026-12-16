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
   }else if(mode<8.5){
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
