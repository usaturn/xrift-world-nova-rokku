import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as T from 'three'
import { random } from './build'
import { artistIndex, starSize, stars, type Guard } from './stars'

// Light for the inlaid pavement stars. Three batches, one draw call each: a floor
// overlay that traces each inlay, sparkles that burst and drift, and a soft column
// over a lit star. Every effect is additive and leaves the name disc almost
// untouched so the inlay stays readable. Keep this outside the mirrored source
// group: the puddle pass clones static architecture only.

const half = starSize / 2
// Overlay reach beyond the tile edge, in half-tiles, for the halo on the pavement.
const reach = 2.3
const surface = 0.017
const sparkles = 18
const count = Math.max(1, stars.length)

// Dark stars all look alike, so the street gives no hint of the hidden modes. Once lit, the selected game's guard
// stars glow in its colour; a switch fades from the previous guard.
const common = `
uniform float time;
uniform vec2 state[COUNT];
uniform vec4 guard;
uniform vec3 guardTint,formerTint;
attribute float star;
attribute float artist;
varying vec3 tint;
varying float level, age, phase;
void light(){
 vec2 s=state[int(star+.5)];
 bool on=s.x>s.y;
 age=on?time-s.x:99.;
 level=on?smoothstep(0.,.4,time-s.x):(1.-smoothstep(0.,.9,time-s.y))*smoothstep(0.,.4,s.y-s.x);
 phase=star*2.399;
 float fade=smoothstep(guard.z,guard.z+.8,time);
 float now=step(abs(artist-guard.x),.5),before=step(abs(artist-guard.y),.5);
 vec3 amber=vec3(1.,.7,.26);
 tint=mix(amber,mix(mix(amber,formerTint,before),mix(amber,guardTint,now),fade),level);
}`

const floorVertex = `${common}
attribute vec2 local;
attribute vec3 shape;
varying vec2 q;
varying vec3 form;
void main(){
 light();
 q=local;
 form=shape;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const floorFragment = `
#define reach ${reach.toFixed(2)}
uniform float time;
varying vec2 q;
varying vec3 form,tint;
varying float level,age,phase;
const float PI=3.14159265;
// Signed distance to the inlay outline, folded into one point of the star.
float cut(vec2 p,float n,float ratio){
 float h=PI/n,a=abs(mod(atan(p.x,p.y)+h,2.*h)-h);
 vec2 f=length(p)*vec2(sin(a),cos(a)),tip=vec2(0.,.883),e=.883*ratio*vec2(sin(h),cos(h))-tip,w=f-tip;
 float d=length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.));
 return e.x*w.y-e.y*w.x<0.?-d:d;
}
// Long and short rays, as an eight-pointed glint around the name.
float rays(float a,float r,float spin,float len){
 float l=abs(mod(a+spin+PI/4.,PI/2.)-PI/4.),s=abs(mod(a+spin,PI/2.)-PI/4.);
 return exp(-r*sin(l)*(70.+r*30.))*exp(-r/len)+.6*exp(-r*sin(s)*(90.+r*40.))*exp(-r/(len*.55));
}
void main(){
 float r=length(q),a=atan(q.x,q.y),disc=form.z;
 float sd=cut(q,form.x,form.y);
 float outside=smoothstep(disc-.02,disc+.07,r);
 float edge=exp(-abs(sd)*42.)*outside;
 float soft=exp(-abs(sd)*11.)*outside;
 float ring=exp(-abs(r-disc)*(r<disc?140.:48.));
 // Always on: a breathing outline with a glint that runs around the points.
 float breath=.5+.5*sin(time*1.4+phase);
 float run=pow(.5+.5*cos(a-time*.8-phase),28.);
 float idle=edge*(.22+.14*breath+.9*run)+soft*.05+ring*.1*breath+exp(-max(sd,0.)*9.)*step(0.,sd)*.04;
 // Lit: neon outline, filled cut, glowing ring, halo spilling onto the pavement.
 float L=level;
 float body=step(sd,0.)*outside*(.2+.1*sin(time*2.3+r*9.-phase));
 float halo=exp(-max(r-disc,0.)*1.7)*(1.-smoothstep(reach*.7,reach,r))*outside;
 float burst=exp(-age*3.2);
 float len=.55+.25*breath+1.1*burst;
 float glint=rays(a,max(r-disc*.8,0.),time*.12+phase,len)*outside;
 float wave=exp(-abs(r-disc-age*2.3)*13.)*(1.-smoothstep(.1,1.,age))*smoothstep(disc*.9,disc*1.2,r);
 float lit=edge*(1.5+1.5*burst)+soft*(.45+.5*burst)+body+ring*(1.+.8*burst)+halo*(.32+.3*burst)+glint*(.85+.6*burst)+wave*1.3;
 // The name disc only gets a faint warmth, and a short flash when stepped on.
 lit+=(1.-outside)*(.05+.22*burst);
 float glow=mix(idle,lit,L);
 vec3 col=mix(tint,vec3(1.,.96,.88),clamp((edge+ring)*L*.45+burst*L*.25,0.,.7));
 gl_FragColor=vec4(col*glow,1.);
}`

const sparkVertex = `${common}
uniform float pixels,tileHalf;
attribute vec4 seed;
varying float alpha;
void main(){
 light();
 float a=seed.x*6.2832;
 vec2 dir=vec2(cos(a),-sin(a));
 vec3 p=position;
 float size=.04,b=0.;
 if(level>.001&&age<1.8){
  // Burst: a fountain of glitter thrown out of the cut, falling back to the stones.
  float t=age*(.75+.5*seed.z);
  vec2 out2=dir*(.15+.5*seed.y)*tileHalf*2.*(1.-exp(-t*2.6));
  float up=max(.02,(1.4+1.6*seed.z)*t-1.6*t*t);
  p+=vec3(out2.x,up,out2.y);
  b=pow(1.-age/1.8,1.5);
  size=.05+.05*seed.w;
 }
 if(level>.001){
  // Sustained: motes drift up out of the lit star and fade above the head.
  float u=fract(time/(2.6+1.8*seed.z)+seed.w);
  float spin=a+u*1.6;
  vec3 drift=position+vec3(cos(spin),0.,-sin(spin))*(.35+.6*seed.y)*tileHalf+vec3(0.,.03+u*1.7,0.);
  float m=level*sin(3.1416*u)*smoothstep(1.,2.2,age);
  if(m>b){p=drift;b=m*.8;size=.035+.03*seed.w;}
 }else if(seed.w<.3){
  // Idle: a few grains on the inlay catch the light now and then.
  p+=vec3(dir.x,0.,dir.y)*(.15+.65*sqrt(seed.y))*tileHalf+vec3(0.,.025,0.);
  b=.65*pow(max(0.,sin(time*(.7+seed.z)+seed.x*40.)),14.);
  size=.04;
 }
 b*=.55+.45*sin(time*(9.+seed.z*7.)+seed.y*30.);
 alpha=b;
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=b>.003?projectionMatrix*mv:vec4(2.,2.,2.,1.);
 gl_PointSize=b>.003?clamp(size*projectionMatrix[1][1]*pixels/max(.05,-mv.z),1.,48.):0.;
}`

const sparkFragment = `
varying vec3 tint;
varying float alpha;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float core=exp(-dot(p,p)*9.);
 float flare=exp(-abs(p.x)*16.)*exp(-abs(p.y)*2.6)+exp(-abs(p.y)*16.)*exp(-abs(p.x)*2.6);
 float a=(core+flare*.7)*alpha;
 gl_FragColor=vec4(mix(tint,vec3(1.,.97,.9),core*.75)*a,1.);
}`

const beamVertex = `${common}
attribute vec2 corner;
varying vec2 st;
void main(){
 light();
 st=corner;
 vec4 c=modelMatrix*vec4(position,1.);
 vec3 view=cameraPosition-c.xyz;
 vec3 side=normalize(vec3(view.z,0.,-view.x)+vec3(1e-4,0.,0.));
 float burst=exp(-age*2.5);
 float h=(1.1+1.2*burst)*level,w=.48*(1.+.3*burst);
 vec3 p=c.xyz+side*corner.x*w+vec3(0.,.02+corner.y*h,0.);
 gl_Position=projectionMatrix*viewMatrix*vec4(level>.001?p:c.xyz,1.);
}`

const beamFragment = `
uniform float time;
varying vec2 st;
varying vec3 tint;
varying float level,age,phase;
void main(){
 float burst=exp(-age*2.5);
 float v=st.y,u=st.x;
 float shaft=exp(-u*u*4.5)*(.11+.06*sin(time*1.7+phase+v*6.))+exp(-u*u*70.)*.18;
 float a=shaft*pow(1.-v,1.7)*level*(1.+3.5*burst);
 gl_FragColor=vec4(mix(tint,vec3(1.),.3)*a,1.);
}`

function attribute(geo: T.BufferGeometry, name: string, data: number[], size: number) {
  geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
}

const lists = <K extends string>(...keys: K[]) =>
  Object.fromEntries(keys.map((key) => [key, [] as number[]])) as Record<K, number[]>

function build() {
  const floor = new T.BufferGeometry(),
    spark = new T.BufferGeometry(),
    beam = new T.BufferGeometry()
  const f = lists('position', 'local', 'shape', 'star', 'artist', 'index')
  const s = lists('position', 'seed', 'star', 'artist')
  const b = lists('position', 'corner', 'star', 'artist', 'index')
  const rng = random(9173)
  stars.forEach(({ x, z, points, inner, radius, artist }, i) => {
    const base = f.position.length / 3
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      // Tile-local v points to the top of the inlay, which faces -z on the street.
      f.position.push(x + u * reach * half, surface, z - v * reach * half)
      f.local.push(u * reach, v * reach)
      f.shape.push(points, inner, radius / 128)
      f.star.push(i)
      f.artist.push(artist)
      b.position.push(x, 0, z)
      b.corner.push(u, (v + 1) / 2)
      b.star.push(i)
      b.artist.push(artist)
    }
    f.index.push(base, base + 1, base + 2, base, base + 2, base + 3)
    b.index.push(base, base + 1, base + 2, base, base + 2, base + 3)
    for (let k = 0; k < sparkles; k++) {
      s.position.push(x, 0.02, z)
      s.seed.push(rng(), rng(), rng(), rng())
      s.star.push(i)
      s.artist.push(artist)
    }
  })
  attribute(floor, 'position', f.position, 3)
  attribute(floor, 'local', f.local, 2)
  attribute(floor, 'shape', f.shape, 3)
  attribute(floor, 'star', f.star, 1)
  attribute(floor, 'artist', f.artist, 1)
  floor.setIndex(f.index)
  attribute(spark, 'position', s.position, 3)
  attribute(spark, 'seed', s.seed, 4)
  attribute(spark, 'star', s.star, 1)
  attribute(spark, 'artist', s.artist, 1)
  attribute(beam, 'position', b.position, 3)
  attribute(beam, 'corner', b.corner, 2)
  attribute(beam, 'star', b.star, 1)
  attribute(beam, 'artist', b.artist, 1)
  beam.setIndex(b.index)
  return { floor, spark, beam }
}

const ignore = () => {}

// Without a selected game: DEAD SIGNAL's guard
const amadeusGuard: Guard = { artist: 'アマデウス', only: false, tint: '#ff4a73' }

export function StarLights({ lit, guard = amadeusGuard }: { lit: ReadonlySet<number>; guard?: Guard }) {
  const { floor, spark, beam } = useMemo(build, [])
  // One uniform block for all three batches. state[i] = (lit at, unlit at).
  const shared = useMemo(
    () => ({
      uniforms: {
        time: { value: 0 },
        pixels: { value: 1 },
        tileHalf: { value: half },
        state: { value: Array.from({ length: count }, () => new T.Vector2(-1e4, -1e4)) },
        // x: guard artist, y: the previous one, z: when it changed
        guard: { value: new T.Vector4(-1, -1, -1e4, 0) },
        guardTint: { value: new T.Color() },
        formerTint: { value: new T.Color() },
      },
      defines: { COUNT: count },
    }),
    [],
  )
  const drawing = useMemo(() => new T.Vector2(), [])
  useEffect(
    () => () => {
      floor.dispose()
      spark.dispose()
      beam.dispose()
    },
    [floor, spark, beam],
  )
  // Compared every frame, so a set updated in place still starts the burst.
  useFrame(({ gl, clock }) => {
    const { uniforms } = shared
    const t = clock.elapsedTime
    uniforms.time.value = t
    const index = artistIndex(guard.artist)
    const g = uniforms.guard.value
    if (g.x !== index) {
      // The first guard shows at once; later switches fade.
      uniforms.formerTint.value.copy(uniforms.guardTint.value)
      g.set(index, g.x, g.x < 0 ? -1e4 : t, 0)
      uniforms.guardTint.value.set(guard.tint)
    }
    uniforms.pixels.value = gl.getDrawingBufferSize(drawing).y / 2
    for (let i = 0; i < stars.length; i++) {
      const v = uniforms.state.value[i],
        on = lit.has(i)
      if (on && v.x <= v.y) v.x = t
      else if (!on && v.x > v.y) v.y = t
    }
  })
  const blend = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false }
  return (
    <group>
      <mesh geometry={floor} raycast={ignore} renderOrder={2}>
        <shaderMaterial
          args={[shared]}
          {...blend}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
          vertexShader={floorVertex}
          fragmentShader={floorFragment}
        />
      </mesh>
      <mesh geometry={beam} raycast={ignore} frustumCulled={false} renderOrder={3}>
        <shaderMaterial
          args={[shared]}
          {...blend}
          side={T.DoubleSide}
          vertexShader={beamVertex}
          fragmentShader={beamFragment}
        />
      </mesh>
      <points geometry={spark} raycast={ignore} frustumCulled={false} renderOrder={4}>
        <shaderMaterial args={[shared]} {...blend} vertexShader={sparkVertex} fragmentShader={sparkFragment} />
      </points>
    </group>
  )
}
