import { DoubleSide, type Texture } from 'three'
import { useMemo } from 'react'
import { field } from './Surfaces'

// The service windows sit below a deep awning. Keep their warmer lights independent of the street wash.
export function DiningSurface({ map }: { map: Texture }) {
  const uniforms = useMemo(() => ({ art: { value: map } }), [map])
  return (
    <shaderMaterial
      vertexColors
      side={DoubleSide}
      uniforms={uniforms}
      vertexShader={`
      varying vec3 p, pigment;
      varying vec2 st;
      void main(){
        p=position;
        pigment=color;
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`}
      fragmentShader={`
      varying vec3 p,pigment;
      varying vec2 st;
      uniform sampler2D art;
      ${field}
      void main(){
        vec3 v=normalize(cameraPosition-p);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        n*=dot(n,v)<0.?-1.:1.;
        bool printed=st.x>1.5;
        vec3 color=pigment;
        vec2 tex=st-vec2(2.,0.);
        vec3 surface=texture2D(art,tex).rgb;
        vec3 warm=vec3(1.,.68,.39);
        vec3 cold=vec3(.22,.78,1.);
        float edge=pow(1.-clamp(dot(v,n),0.,1.),4.);
        float depth=abs(p.x);
        float cart=1.-step(5.35,depth);
        float across=mix(mod(p.z+5.,6.)-3.,p.z-3.65,cart);
        float along=mod(across+.765,1.53)-.765;
        vec3 fromLamp=vec3(sign(p.x)*(mix(5.94,3.72,cart)-depth),2.215-p.y,-along);
        vec3 l=normalize(fromLamp);
        float reach=1./(1.+dot(fromLamp,fromLamp));
        float highlight=pow(max(dot(n,normalize(l+v)),0.),47.)*reach;
        float downlight=max(.0,dot(n,l))*reach;
        if(printed){
          color*=surface;
          float gloss=smoothstep(.6,.85,n.y);
          color*=.94+gloss*(downlight*.65-.17);
          color+=edge*vec3(.018,.034,.049)+warm*highlight*gloss*.36;
        }else{
          // A polished rim picks up the row of lights above the counter and the cooler street.
          vec3 ray=reflect(-v,n);
          float band=pow(max(0.,1.-abs(ray.y-.54)),12.);
          float strips=pow(abs(sin(ray.z*6.3+1.3*ray.y)),14.)*smoothstep(-.65,.52,ray.y);
          float metal=1.-smoothstep(.06,.48,abs(pigment.r-pigment.b));
          float chrome=smoothstep(.04,.38,pigment.b);
          float grain=hash(floor((p.xy+p.zy*vec2(.91,.14))*520.));
          float shade=.54+.22*n.y+.15*n.z+.128*grain;
          shade*=.83+.26*smoothstep(.0,.7,st.y);
          shade+=.95*downlight+.17*max(0.,dot(n,normalize(vec3(-sign(p.x),.31,-.72))));
          float sparkle=.64+.31*noise(p.zy*vec2(12.,125.));
          float lit=smoothstep(.63,.95,max(color.r,max(color.g,color.b)));
          color*=mix(vec3(shade)*vec3(1.1,.91,.79),vec3(1.),lit);
          color+=warm*band*(.065+.44*chrome)+cold*edge*(.05+.23*chrome);
          color+=warm*(.012+.016*grain)*max(n.y,0.);
          color+=warm*(.21+chrome*1.72)*highlight;
          color+=mix(warm,cold,.37+.31*ray.z)*strips*metal*(.04+.65*chrome)*sparkle;
          color+=warm*.27*max(0.,ray.y)*metal*chrome;
          color*=.68+.32*smoothstep(.04,.89,p.y);
        }
        float sideWall=abs(across);
        color*=.48+.52*smoothstep(.04,.96,p.y);
        color*=1.-.35*smoothstep(2.,2.72,sideWall)*step(5.4,depth);
        float haze=1.-exp(-.000115*dot(cameraPosition-p,cameraPosition-p));
        gl_FragColor=vec4(mix(color,vec3(.033,.063,.094),haze),1.);
        #include <colorspace_fragment>
      }`}
    />
  )
}
