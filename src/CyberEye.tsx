import { useFrame } from '@react-three/fiber'
import { Interactable } from '@xrift/world-components'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, MathUtils, Vector2, type Group } from 'three'
import { side } from './build'
import { wallLens } from './optics'
import { field } from './Surfaces'

const vertex = `
  varying vec2 q;
  varying vec3 toEye;
  void main(){
    q = position.xy;
    toEye = cameraPosition - (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`

// The iris moves behind the glass. Reflections and the engraved scale stay on the cover.
const iris = `
  varying vec2 q;
  varying vec3 toEye;
  uniform float time, power;
  uniform vec2 gaze;
  ${field}
  const vec3 cyan = vec3(.028,.76,1.);
  const vec3 gold = vec3(1.,.39,.038);
  float band(float r, float radius, float width){
    return 1.-smoothstep(width,width+.009,abs(r-radius));
  }
  void main(){
    float rim = length(q);
    float focus = 1.-smoothstep(.7,2.5,length(toEye));
    float pupil = .32-.115*focus+.028*sin(time*1.7);
    vec2 uv = (q-gaze) * (1.+.48*power);
    float r = length(uv);
    float angle = atan(uv.y,uv.x);
    float a = atan(q.y,q.x);
    float detail = 1.-smoothstep(.01,.06,fwidth(r));
    float fibre = .28*sin(53.*angle+8.*r) + .24*cos(96.*angle-6.*r);
    fibre += .48*hash(vec2(floor(angle*48.),.02));
    vec3 ink = vec3(.002,.009,.025);
    // Recessed concentric tracks appear as the pupil rolls away from the center.
    float tracks = band(rim,.61,.003) + band(rim,.635,.004) + band(rim,.76,.006);
    float etching = tracks * step(.16,fract(a*1.91)) + .55*band(rim,.735,.013)*step(.75,fract(a*15.28));
    vec3 c = ink + cyan * (.04+.21*exp(-5.*abs(r-.73))+.16*etching*detail);
    vec3 rays = mix(vec3(.018,.12,.55),cyan,.5+.5*cos(12.*r));
    rays *= (.57+detail*fibre)*(.9+.68*power);
    rays += cyan * (band(r,.69,.009) + .65*band(r,pupil+.052,.008));
    rays += gold * (1.+power) * band(r,pupil,.015);
    c = mix(c,rays,1.-smoothstep(.69,.78,r));
    c = mix(ink,c,smoothstep(pupil-.018,pupil,r));
    // Two counter-rotating dials, with amber index marks and a bright rim.
    float dial = a/6.283185 + time*.038;
    float tick = a/6.283185 - time*.021;
    c *= 1.-smoothstep(.80,.87,rim);
    c += cyan * (band(rim,.817,.009)+band(rim,.982,.012)) * (.65+power);
    c += cyan * step(.14,fract(12.*dial)) * band(rim,.88,.022) * (.48+power);
    c += mix(cyan,gold,step(.77,fract(8.*tick))) * step(.56,fract(80.*tick)) * band(rim,.937,.016);
    c += cyan * power * pow(max(0.,cos(a+time*3.)),6.) * smoothstep(.53,.84,rim);
    vec3 view = normalize(toEye);
    vec2 glint = q + vec2(-view.z,view.y)*.22;
    c += vec3(.87,1.,1.)*(1.-smoothstep(.05,.14,length((glint-vec2(-.26,.36))*vec2(.63,1.7))));
    c += vec3(.6,.9,1.)*(1.-smoothstep(.02,.071,length(glint-vec2(-.43,.23))));
    c += cyan * .4 * pow(max(0.,dot(normalize(vec3(glint,1.)),normalize(vec3(.36,-.45,1.)))),100.);
    gl_FragColor = vec4(c,1.);
    #include <colorspace_fragment>
  }`

const halo = `
  varying vec2 q;
  uniform float power;
  void main(){
    float d = max(0.,length(q)-1.);
    float glow = .65*exp(-16.*d) + .33*exp(-4.*d);
    gl_FragColor = vec4(.07,.76,1.,power*glow*(1.-smoothstep(.55,.85,d)));
  }`

export function CyberEye({ enabled, onFinish }: { enabled: boolean; onFinish?: () => void }) {
  const lens = useRef<Group>(null)
  const remaining = useRef(0)
  const params = useMemo(
    () => ({ uniforms: { time: { value: 0 }, power: { value: 0 }, gaze: { value: new Vector2() } } }),
    [],
  )
  useFrame(({ clock }, dt) => {
    if (!lens.current) return
    const { time, power, gaze } = params.uniforms
    time.value = clock.elapsedTime
    if (!remaining.current && !power.value) return
    remaining.current = enabled ? Math.max(0, remaining.current - dt) : 0
    if (enabled && !remaining.current) onFinish?.()
    // A second click extends the spin without snapping back to the small lens.
    const target = MathUtils.smoothstep(remaining.current, 0, 0.75)
    power.value = Math.min(target, power.value + dt * 2.6)
    const angle = time.value * 6.4
    gaze.value.set(Math.cos(angle), Math.sin(angle)).multiplyScalar(.35 * power.value)
    lens.current.scale.setScalar(wallLens.radius * (1 + 1.45 * power.value))
  })
  return (
    <group ref={lens} position={wallLens.center} rotation-y={side} scale={wallLens.radius}>
      <Interactable
        id="rokku-cyber-eye"
        enabled={enabled}
        interactionText="サイバーアイを起動"
        onInteract={() => {
          remaining.current = 4
        }}
      >
        <mesh scale-z={0.18}>
          <sphereGeometry args={[1, 64, 24, 0, Math.PI]} />
          <shaderMaterial args={[params]} vertexShader={vertex} fragmentShader={iris} />
        </mesh>
      </Interactable>
      <mesh>
        <ringGeometry args={[1, 1.85, 64]} />
        <shaderMaterial
          args={[params]}
          vertexShader={vertex}
          fragmentShader={halo}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  )
}
