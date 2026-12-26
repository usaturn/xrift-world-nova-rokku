// World-space AR for Cannonball, mounted inside the course group (every position is course-local, see roadPoint):
//   tag boards above cars (scan, cash, police tier and threat, transport, practice target, blinkers, popups),
//   scan brackets with the lock-on ring (magenta, or solid green when a tether is ready),
//   snatch strips on the road beside the locked car (widths from `reach`), the tether line,
//   roadblock chevrons on the open lane, the SSS drone tag, and coins flying to the player.
// Everything fades with arLayer (no AR inside a fortress zone).
import { useEffect, useMemo, useRef, type ReactElement } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  Quaternion,
  SRGBColorSpace,
  ShaderMaterial,
  Vector3,
} from 'three'
import { course as defaultCourse } from './course'
import { actionButton, amber, blink, boxFor, canvasSize, cyan, escortColor, gold, green, hasCargoTag, hash, isTransport, landscapeTrackWidth, magenta, paintDrone, paintTag, pcCardTop, pcColumnWidth, policeColor, portraitFooterY, red, screenLayout, tagH, tagW } from './hudArt'
import type { HudProps } from './ArHud'
import type { Vehicle } from './run'
import { allowsNitroBoost } from './jobs'
import { acid, gild, paintBanner, paintGangTag, paintSign, signText } from './limitsArt'
import { crewText, paintCrewBanner, paintCrewSign, paintCrewTag, riderColor } from './shinseiArt'
import { arLayer, carSize, reach, roadPoint, sideGap, type Car, type Popup, type RoadFrame, type RunView } from './types'
import { fullTake, scanned, snatch, targetBand, tiers } from './snatch'

const boards = 12
const coinsPerSnatch = 16
const tetherCoins = 14
const maxCoins = 112
const chevrons = 10

const plainVertex = `varying vec2 vUv;
void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`

// Corner brackets open wide while scanning and close on the car; a sweep line and a bar show progress.
// The lock ring has four gaps and turns 90°/s; it closes into a solid green ring when a tether is ready.
// Line widths come from fwidth so they stay a couple of pixels wide at any distance.
const bracketFragment = `uniform vec3 color, lockColor, readyColor, flashColor;
uniform vec2 box;
uniform float scan, lock, ready, time, alpha, flash, police;
varying vec2 vUv;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
void main(){
  vec2 q=(vUv-.5)*box*1.8;
  float px=max(fwidth(q.x), fwidth(q.y));
  vec2 a=abs(q);
  float open=(1.-scan)*.45 + police*.08*(.5+.5*sin(time*12.));
  vec2 c=box*.5*(1.+open);
  float arm=min(box.x, box.y)*.32;
  float d=min(seg(a, c, c-vec2(arm,0.)), seg(a, c, c-vec2(0.,arm)));
  float ink=1.-smoothstep(px*1.3, px*2.8, d);
  float glow=(1.-smoothstep(0., px*10., d))*.35;
  float inside=step(a.x, c.x)*step(a.y, c.y);
  float scanning=1.-step(1., scan);
  float sy=mix(-c.y, c.y, fract(time*.9));
  float sweep=scanning*inside*(1.-smoothstep(0., px*2.5, abs(q.y-sy)))*.75;
  float wash=inside*(.04+.05*scanning);
  float by=-c.y-px*9.;
  float bar=step(abs(q.y-by), px*2.)*step(-c.x, q.x)*step(q.x, c.x);
  float filled=bar*step(q.x, -c.x+2.*c.x*scan);
  float progress=scanning*(bar*.3+filled);
  float R=length(box)*.62;
  float r=length(q);
  float gaps=mix(step(.3, fract((atan(q.y,q.x)-time*1.5708)*.63662)), 1., ready);
  float ring=(1.-smoothstep(px*(1.3+ready), px*(3.+ready*2.), abs(r-R)))*gaps;
  float tk=abs(fract((atan(q.y,q.x)+time*1.3)*.63662+.5)-.5)*1.5708*r;
  float ticks=(1.-smoothstep(px*1.5, px*3., tk))*step(R*.74, r)*step(r, R*.92)*(1.-ready);
  float pulse=mix(.65+.35*sin(time*7.), 1., ready);
  float locked=lock*clamp(ring+ticks, 0., 1.)*pulse;
  float a1=clamp(ink+glow+sweep+wash+progress+locked, 0., 1.)*alpha;
  if(a1<.004) discard;
  vec3 rgb=mix(mix(color, flashColor, flash), mix(lockColor, readyColor, ready), step(.01, locked));
  rgb=mix(rgb, vec3(1.), ink*.3+sweep*.4);
  gl_FragColor=vec4(rgb, a1);
  #include <colorspace_fragment>
}`

// Road strip beside the locked car: u runs outward from the car's side over reach.skim meters.
const stripFragment = `uniform float time, alpha, neuro;
uniform vec3 innerColor, outerColor;
varying vec2 vUv;
void main(){
  float px=fwidth(vUv.x);
  float inner=step(vUv.x, neuro);
  float border=1.-smoothstep(px, px*2.5, min(abs(vUv.x-neuro), abs(vUv.x-1.)));
  float ends=smoothstep(0., .12, vUv.y)*smoothstep(1., .88, vUv.y);
  float flow=.5+.5*sin((vUv.y*6.-time*2.5)*6.2832);
  float a=(inner*(.42+.18*flow)+(1.-inner)*(.16+.08*flow)+border*.5)*ends*alpha;
  if(a<.004) discard;
  vec3 col=mix(outerColor, innerColor, inner);
  gl_FragColor=vec4(col+border*.3, a);
  #include <colorspace_fragment>
}`

// Flowing dashes from the player's hood to the tethered car (v runs from the hood to the car).
const tetherFragment = `uniform vec3 color;
uniform float time, alpha, len, speed;
varying vec2 vUv;
void main(){
  float across=1.-abs(vUv.x-.5)*2.;
  float core=smoothstep(.35, .9, across);
  float dash=step(.45, fract(vUv.y*len/1.1-time*speed));
  float a=(core*(.35+.65*dash)+smoothstep(0., 1., across)*.25)*alpha;
  if(a<.004) discard;
  gl_FragColor=vec4(color+core*dash*.35, a);
  #include <colorspace_fragment>
}`

// One AR chevron lying on the open lane, pointing down the road (+v).
const chevronFragment = `uniform float alpha;
varying vec2 vUv;
void main(){
  vec2 p=vUv-.5;
  float d=abs(p.y+abs(p.x)*.9-.12);
  float px=fwidth(p.y)*1.5;
  float ink=(1.-smoothstep(.11, .11+px, d))*step(abs(p.x), .46);
  float a=ink*alpha;
  if(a<.004) discard;
  gl_FragColor=vec4(.35, 1., .6, a);
  #include <colorspace_fragment>
}`

const coinVertex = `attribute float life;
attribute float seed;
uniform float scale;
varying float vLife;
varying float vSeed;
void main(){
  vLife=life; vSeed=seed;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  float size=life<0. ? 0. : .2+.22*sin(life*3.14159)+.08*seed;
  gl_PointSize=min(size*scale/max(.4,-mv.z), 44.);
}`

const coinFragment = `uniform vec3 goldColor, cyanColor;
uniform float alpha;
varying float vLife;
varying float vSeed;
void main(){
  if(vLife<0.) discard;
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.) discard;
  float core=smoothstep(.4, 0., r);
  vec3 col=mix(goldColor, cyanColor, step(.72, vSeed))+core*.8;
  gl_FragColor=vec4(col, ((1.-r)*.55+core)*(1.-vLife*.25)*alpha);
  #include <colorspace_fragment>
}`

type Board = {
  car: number
  key: string
  paintedAt: number
  pen: CanvasRenderingContext2D
  map: CanvasTexture
  label: Mesh<PlaneGeometry, MeshBasicMaterial>
  bracket: Mesh<PlaneGeometry, ShaderMaterial>
}

function popupFor(view: RunView, id: number) {
  let found: Popup | undefined
  for (const p of view.popups) if (p.car === id && p.age < 1.6) found = p
  return found
}

function canvasBoard() {
  const canvas = document.createElement('canvas')
  canvas.width = tagW
  canvas.height = tagH
  const pen = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.generateMipmaps = false
  map.minFilter = LinearFilter
  return { pen, map }
}

function overlay<M extends ShaderMaterial | MeshBasicMaterial>(material: M): M {
  material.transparent = true
  material.depthTest = false
  material.depthWrite = false
  material.toneMapped = false
  return material
}

function hide<T extends Mesh | Points>(object: T, order: number) {
  object.frustumCulled = false
  object.raycast = () => {}
  object.visible = false
  object.renderOrder = order
  return object
}

/** Keep nearby hazards marked even from behind or when there is no cash to take. */
const persistent = (car: Car) =>
  car.kind === 'police' || car.paint === 'escort' || (!!car.gang && car.role === 'limits') || (!!car.crew && car.role === 'shinsei')
/** Height of the car's wheels above the road: tankers climb the plant link road over it (drawn so by Traffic.tsx) */
const liftOf = (car: Car) => (car as Vehicle).lift ?? 0

/** Smaller = shown first: locked, loaded cargo, nearby hazards, rivals, high value, then nearest */
function priority(car: Car, view: RunView) {
  const near = Math.abs(car.s - view.s) / 1000
  if (car.locked || car.id === view.target || car.id === view.tether?.car) return near
  if (hasCargoTag(car)) return 0.5 + near
  if (persistent(car)) return 1 + near
  if (car.role === 'rival') return 2 + near
  if (car.scan >= 1 && car.cash >= 6) return 3 + near
  return 4 + near
}

function bracketColor(car: Car) {
  if (isTransport(car) && car.cash > 0) return amber
  if (car.crew) return riderColor(car)
  if (car.gang) return car.gang === 'head' ? gild : acid
  if (car.kind === 'police') return policeColor(car)
  if (car.role === 'rival') return red
  if (car.role === 'tutorial' || car.role === 'gold') return gold
  return car.scan >= 1 && car.cash > 0 ? gold : cyan
}

export function ArTags({ view, course = defaultCourse }: HudProps): ReactElement {
  const group = useRef<Group>(null)
  const parts = useMemo(() => {
    const root = new Group()
    const unitPlane = new PlaneGeometry(1, 1)
    const flatPlane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const list: Board[] = []
    for (let i = 0; i < boards; i++) {
      const { pen, map } = canvasBoard()
      const label = hide(new Mesh(unitPlane, overlay(new MeshBasicMaterial({ map, fog: false }))), 1060)
      const bracket = hide(
        new Mesh(
          unitPlane,
          overlay(
            new ShaderMaterial({
              uniforms: {
                color: { value: new Color(cyan) },
                lockColor: { value: new Color(magenta) },
                readyColor: { value: new Color(green) },
                flashColor: { value: new Color(gold) },
                box: { value: [2, 1.5] },
                scan: { value: 0 },
                lock: { value: 0 },
                ready: { value: 0 },
                time: { value: 0 },
                alpha: { value: 1 },
                flash: { value: 0 },
                police: { value: 0 },
              },
              vertexShader: plainVertex,
              fragmentShader: bracketFragment,
            }),
          ),
        ),
        1050,
      )
      root.add(label, bracket)
      list.push({ car: -1, key: '', paintedAt: -9, pen, map, label, bracket })
    }
    const drone = canvasBoard()
    const droneLabel = hide(new Mesh(unitPlane, overlay(new MeshBasicMaterial({ map: drone.map, fog: false }))), 1060)
    root.add(droneLabel)
    // LIMITS: the warning sign with the pressure gauge, kept off the road ahead (see the placement in useFrame).
    const wide = (width: number, height: number) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const pen = canvas.getContext('2d')!
      const map = new CanvasTexture(canvas)
      map.colorSpace = SRGBColorSpace
      map.minFilter = LinearFilter
      map.generateMipmaps = false
      const mesh = hide(new Mesh(unitPlane, overlay(new MeshBasicMaterial({ map, fog: false }))), 1100)
      root.add(mesh)
      return { pen, map, mesh, at: -9, key: '' }
    }
    const banner = wide(1024, 200)
    const card = wide(512, 360)
    // 新星狂走會 (added by shinsei): its own sign in the same places (the head speaks in the comms log, not here).
    const crewBanner = wide(1024, 200)
    const crewCard = wide(512, 380)

    const stripMaterial = overlay(
      new ShaderMaterial({
        uniforms: {
          time: { value: 0 }, alpha: { value: 1 }, neuro: { value: reach.neuro / reach.skim },
          innerColor: { value: new Color() }, outerColor: { value: new Color() },
        },
        vertexShader: plainVertex,
        fragmentShader: stripFragment,
        side: DoubleSide,
      }),
    )
    const strips = [hide(new Mesh(flatPlane, stripMaterial), 1040), hide(new Mesh(flatPlane, stripMaterial), 1040)]
    root.add(...strips)

    const tether = hide(
      new Mesh(
        unitPlane,
        overlay(
          new ShaderMaterial({
            uniforms: { color: { value: new Color(green) }, time: { value: 0 }, alpha: { value: 1 }, len: { value: 10 }, speed: { value: 3 } },
            vertexShader: plainVertex,
            fragmentShader: tetherFragment,
            side: DoubleSide,
          }),
        ),
      ),
      1055,
    )
    root.add(tether)

    const arrows: Mesh<PlaneGeometry, ShaderMaterial>[] = []
    for (let i = 0; i < chevrons; i++) {
      const arrow = hide(
        new Mesh(
          flatPlane,
          overlay(new ShaderMaterial({ uniforms: { alpha: { value: 1 } }, vertexShader: plainVertex, fragmentShader: chevronFragment, side: DoubleSide })),
        ),
        1041,
      )
      arrows.push(arrow)
      root.add(arrow)
    }

    const coinGeometry = new BufferGeometry()
    coinGeometry.setAttribute('position', new BufferAttribute(new Float32Array(maxCoins * 3), 3))
    coinGeometry.setAttribute('life', new BufferAttribute(new Float32Array(maxCoins).fill(-1), 1))
    coinGeometry.setAttribute('seed', new BufferAttribute(Float32Array.from({ length: maxCoins }, (_, i) => hash(i, 3)), 1))
    const coins = hide(
      new Points(
        coinGeometry,
        new ShaderMaterial({
          uniforms: { scale: { value: 600 }, alpha: { value: 1 }, goldColor: { value: new Color(gold) }, cyanColor: { value: new Color(cyan) } },
          vertexShader: coinVertex,
          fragmentShader: coinFragment,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: AdditiveBlending,
          toneMapped: false,
        }),
      ),
      1070,
    )
    coins.visible = true
    root.add(coins)
    return {
      root,
      unitPlane,
      flatPlane,
      list,
      drone,
      droneLabel,
      droneAt: -9,
      banner,
      card,
      crewBanner,
      crewCard,
      screen: { width: 0, height: 0, layout: 'pc' as ReturnType<typeof screenLayout>, box: boxFor('pc', 1, 1) },
      up: new Vector3(),
      side: new Vector3(),
      strips,
      stripMaterial,
      tether,
      arrows,
      coins,
      empty: new Map<number, number>(),
      chosen: [] as Car[],
      face: new Quaternion(),
      cam: new Quaternion(),
      eye: new Vector3(),
      ahead: new Vector3(),
      at: new Vector3(),
      a: new Vector3(),
      b: new Vector3(),
      x: new Vector3(),
      y: new Vector3(),
      z: new Vector3(),
      basis: new Matrix4(),
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      point: { x: 0, y: 0, z: 0 },
    }
  }, [])
  useEffect(
    () => () => {
      parts.unitPlane.dispose()
      parts.flatPlane.dispose()
      for (const b of parts.list) {
        b.map.dispose()
        b.label.material.dispose()
        b.bracket.material.dispose()
      }
      parts.drone.map.dispose()
      parts.droneLabel.material.dispose()
      for (const b of [parts.banner, parts.card, parts.crewBanner, parts.crewCard]) {
        b.map.dispose()
        b.mesh.material.dispose()
      }
      parts.stripMaterial.dispose()
      parts.tether.material.dispose()
      for (const a of parts.arrows) a.material.dispose()
      parts.coins.geometry.dispose()
      parts.coins.material.dispose()
    },
    [parts],
  )

  useFrame(({ camera, clock, size, viewport, gl }) => {
    const root = group.current
    if (!root) return
    const t = clock.elapsedTime
    const { list, chosen, face, cam, eye, ahead, at, frame, point, empty } = parts
    root.updateWorldMatrix(true, false)
    root.getWorldQuaternion(face).invert()
    camera.getWorldQuaternion(cam)
    camera.getWorldDirection(ahead).applyQuaternion(face)
    face.multiply(cam)
    root.worldToLocal(camera.getWorldPosition(eye))
    const layer = Math.max(0, Math.min(1, arLayer.value))
    const racing = view.phase === 'race' || view.phase === 'countdown'
    const shown = racing && layer > 0.01
    const tall = canvasSize(Math.max(1, size.width), Math.max(1, size.height))[0] < 920 ? 1.2 : 1

    // Which cars get a board.
    const pending = view.tether && !view.tether.relay ? view.tether.car : view.target
    chosen.length = 0
    if (shown)
      for (const car of view.cars) {
        if (!car.active || car.role === 'down') continue
        const ds = car.s - view.s
        const locked = car.id === pending
        const keep = persistent(car)
        // Leon calls out the gold truck on spawn, well beyond the normal AR range.
        if (ds < (locked ? -12 : keep ? -60 : 8)) continue
        if (ds > 180 && !(car.role === 'gold' && car.cash > 0)) continue
        // Scanned cars that turn out empty show EMPTY for 0.8 s, then drop out.
        if ((car.scan >= 1 || isTransport(car)) && car.cash <= 0 && !keep && !locked) {
          const since = empty.get(car.id) ?? t
          empty.set(car.id, since)
          if (t - since > 0.8) continue
        }
        chosen.push(car)
      }
    if (empty.size > 64) for (const [id, since] of empty) if (t - since > 30) empty.delete(id)
    chosen.sort((a, b) => priority(a, view) - priority(b, view))
    if (chosen.length > boards) chosen.length = boards
    for (const b of list) if (b.car >= 0 && !chosen.some((car) => car.id === b.car)) b.car = -1
    for (const car of chosen) {
      if (list.some((b) => b.car === car.id)) continue
      const free = list.find((b) => b.car < 0)
      if (!free) break
      free.car = car.id
      free.key = ''
      free.paintedAt = -9
    }

    let lockedCar: Car | undefined
    list.forEach((board, i) => {
      const car = board.car >= 0 ? chosen.find((c) => c.id === board.car) : undefined
      if (!car) {
        board.bracket.visible = board.label.visible = false
        return
      }
      const locked = car.id === pending
      if (locked) lockedCar = car
      const ready = locked && view.action === 'tether'
      const band = locked && scanned(view, car) && car.s > view.s ? targetBand(view, sideGap(view, car)) : undefined
      const body = carSize[car.kind]
      const p = roadPoint(course, car.s, car.x, liftOf(car), frame, point)
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)
      const police = car.kind === 'police'
      const escort = escortColor(car)
      const cargo = hasCargoTag(car)
      const goldTruck = cargo && car.role === 'gold'
      const fade = layer * Math.min(1, Math.max(0, (dist - 3) / 4))
      const m = board.bracket
      const u = m.material.uniforms
      m.visible = fade > 0.01
      m.position.set(p.x, p.y + body.height / 2 + 0.05, p.z)
      m.quaternion.copy(face)
      m.scale.set(body.width * 1.8, body.height * 1.8, 1)
      u.box.value[0] = body.width
      u.box.value[1] = body.height
      u.scan.value = police || escort ? 1 : car.scan
      u.lock.value = locked ? 1 : 0
      u.ready.value = ready ? 1 : 0
      u.readyColor.value.set(band?.color ?? green)
      u.lockColor.value.set(band?.color ?? magenta)
      u.time.value = t + i * 0.37
      u.police.value = (police || escort) && car.role === 'pursuit' ? 1 : 0
      u.flash.value = car.hit < 0.5 ? 1 - car.hit / 0.5 : 0
      u.alpha.value = fade
      ;(u.color.value as Color).set(escort ?? bracketColor(car))

      // The gold tag stays readable at spawn distance. Limit its width on narrow screens.
      const width = cargo
        ? Math.min(22, dist * 0.22)
        : escort
          ? Math.min(4.8, Math.max(1.45, dist * 0.16))
          : Math.min(6.5, Math.max(1.2, dist * 0.06))
      const lw = goldTruck ? dist * Math.min(0.3, 0.48 * size.width / Math.max(1, size.height)) : width * tall
      const lh = (lw * tagH) / tagW
      const l = board.label
      l.renderOrder = locked ? 1062 : cargo ? 1061 : 1060
      l.visible = fade > 0.01 && dist > 2
      let y = p.y + body.height + Math.max(1.6, cargo ? lh * 0.72 : 0.3 + lh / 2)
      if (goldTruck) {
        // Keep the name below comms up close. Leave room for a locked convoy's prompt underneath.
        y = Math.min(p.y + body.height + dist * 0.16, eye.y + dist * 0.19)
        if (chosen.some((c) => c.id === pending && isTransport(c))) y += lh * 0.3
      }
      l.position.set(p.x, y, p.z)
      l.quaternion.copy(face)
      l.scale.set(lw, lh, 1)
      l.material.opacity = fade
      const popup = popupFor(view, car.id)
      const ds = car.s - view.s
      const prompt = ready ? actionButton(gl.xr.isPresenting) : locked ? 'LOCK ' + Math.max(0, Math.round(ds)) + 'm' : ''
      const note = fullTake(band) ? 'ALL CASH  ' + prompt : prompt
      const pressure = car.gang ? (view.limits?.pressure ?? 0) : 0
      const key = [
        car.gang ? Math.floor(pressure * 8) + (pressure > 0.6 && blink(t, 3 + pressure * 5) ? 'p' : 'q') + Math.floor(t / 2.2) : '',
        car.crew ? (car.charge ?? 0) + ':' + (car.hits ?? 0) + (car.charge && blink(t, 8) ? 'c' : 'd') + Math.floor(t / 2.4) + (car.x < view.x ? 'l' : 'r') : '',
        car.kind,
        car.paint,
        car.role,
        car.tier,
        escort ? '' : Math.floor(car.scan * 8),
        car.scan >= 1 || police || cargo || car.role === 'rival' ? car.cash : -1,
        car.full,
        car.copperMultiplier,
        note,
        police && car.role === 'pursuit' ? Math.floor(car.threat * 8) + (blink(t, 2 + car.threat * 3) ? 'a' : 'b') : '',
        car.blink ? car.blink + (blink(t, 3) ? 'a' : 'b') : '',
        popup ? popup.id + ':' + Math.floor(popup.age * 10) : '',
      ].join('|')
      // Patrol and escort labels must turn red in the same frame as their brackets.
      if (key !== board.key && (police || escort || t - board.paintedAt >= 0.1)) {
        board.key = key
        board.paintedAt = t
        if (car.crew) paintCrewTag(board.pen, car, popup, t, note, ready, view.x)
        else if (car.gang) paintGangTag(board.pen, car, popup, t, note, ready, pressure)
        else paintTag(board.pen, car, popup, t, note, ready)
        board.map.needsUpdate = true
      }
    })

    // SSS drone
    const drone = view.drone
    const dl = parts.droneLabel
    dl.visible = shown && !!drone && drone.s - view.s > -20
    if (drone && dl.visible) {
      const p = roadPoint(course, drone.s, drone.x, drone.h + 1.4, frame, point)
      const dist = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)
      const lw = Math.min(6.5, Math.max(1.2, dist * 0.06)) * tall
      dl.position.set(p.x, p.y, p.z)
      dl.quaternion.copy(face)
      dl.scale.set(lw, (lw * tagH) / tagW, 1)
      dl.material.opacity = layer
      if (t - parts.droneAt >= 0.25) {
        parts.droneAt = t
        paintDrone(parts.drone.pen, t)
        parts.drone.map.needsUpdate = true
      }
    }

    // LIMITS sign, kept off the road ahead (the middle 26–74% across, 35–65% down). Placed in the HUD's own
    // units so it lines up with the HUD columns. PC: a card in the right column under the wallet and the
    // multiplier. Phones held sideways: a strip right of the speedometer, under the rear warnings and left of
    // the platform's buttons. Upright phones: the strip over the wheel.
    const canBoost = allowsNitroBoost(view.setup?.job)
    const gang = racing || view.limits ? view.limits : null
    const gangLines = gang && signText(gang, canBoost)
    // 新星狂走會 (added by shinsei): its sign takes the same place (the two never ride at once).
    const crew = racing || view.shinsei ? view.shinsei : null
    const crewLines = crew && crewText(crew, canBoost)
    const screen = parts.screen
    if (screen.width !== size.width || screen.height !== size.height) {
      const [cw, ch] = canvasSize(Math.max(1, size.width), Math.max(1, size.height))
      screen.width = size.width
      screen.height = size.height
      screen.layout = screenLayout(cw, ch)
      screen.box = boxFor(screen.layout, cw, ch)
    }
    const B = screen.box
    const fovY = 'fov' in camera ? ((camera.fov as number) * Math.PI) / 180 : 1.2
    const reachD = 8
    const halfH = reachD * Math.tan(fovY / 2)
    const halfW = halfH * (size.width / Math.max(1, size.height))
    const up = parts.up.set(0, 1, 0).applyQuaternion(face)
    const side = parts.side.set(1, 0, 0).applyQuaternion(face)
    const pc = screen.layout === 'pc'
    const place = (board: typeof parts.card) => {
      const ratio = board.pen.canvas.height / board.pen.canvas.width
      // Left edge, top edge and width in HUD units (the HUD maps its box onto the whole view).
      let x: number, y: number, w: number
      if (screen.layout === 'pc') {
        // hudArt paintScreen (pc): right column under the clock, wallet and multiplier (pcCardTop).
        w = pcColumnWidth(B.w)
        x = B.w - 24 - w
        y = pcCardTop()
      } else if (screen.layout === 'landscape') {
        // Speedometer (and the quit note) around the middle, the platform's interact and jump buttons at the right edge.
        x = B.w / 2 + (view.musicTitle ? landscapeTrackWidth / 2 + 12 : 120)
        w = Math.min(560, B.w - 174 - x)
        y = B.h - 6 - w * ratio
      } else {
        // Below the mode, music and exit hint even on a short portrait screen.
        w = Math.min(B.w * 0.92, ((halfH * 1.7) / halfW) * B.w * 0.5)
        x = (B.w - w) / 2
        y = Math.max(portraitFooterY(B.h) + 68, B.h * 0.76 - (w * ratio) / 2)
      }
      const h = w * ratio
      board.mesh.position
        .copy(eye)
        .addScaledVector(ahead, reachD)
        .addScaledVector(side, ((x + w / 2) / B.w) * 2 * halfW - halfW)
        .addScaledVector(up, halfH - ((y + h / 2) / B.h) * 2 * halfH)
      board.mesh.quaternion.copy(face)
      board.mesh.scale.set((w / B.w) * 2 * halfW, (h / B.h) * 2 * halfH, 1)
      board.mesh.material.opacity = Math.max(0.35, layer)
    }
    // LIMITS sign, kept off the road ahead (the middle 26–74% across, 35–65% down). Placed in the HUD's own
    // units so it lines up with the HUD columns. PC: a card in the right column under the wallet and the
    // multiplier. Phones held sideways: a strip right of the speedometer, under the rear warnings and left of
    // the platform's buttons. Upright phones: the strip over the wheel.
    const sign = pc ? parts.card : parts.banner
    ;(pc ? parts.banner : parts.card).mesh.visible = false
    sign.mesh.visible = !!gangLines
    if (gang && gangLines) {
      place(sign)
      const p = gang.pressure
      const key = [...gangLines, gang.age < 0.5 ? Math.floor(gang.age * 30) : 'o', gang.age < 2.6 && blink(t, 4), blink(t, 3), gang.left, Math.floor(p * 50), p > 0.65 && blink(t, 3 + p * 6)].join('|')
      if (key !== sign.key && t - sign.at >= 0.033) {
        sign.key = key
        sign.at = t
        if (sign === parts.card) paintSign(sign.pen, gang, t, gangLines)
        else paintBanner(sign.pen, gang, t, gangLines)
        sign.map.needsUpdate = true
      }
    }
    // 新星狂走會 sign: on a phone the strip sits where the LIMITS strip does.
    const crewSign = pc ? parts.crewCard : parts.crewBanner
    ;(pc ? parts.crewBanner : parts.crewCard).mesh.visible = false
    crewSign.mesh.visible = !!crewLines
    if (crew && crewLines) {
      place(crewSign)
      const p = crew.harm
      const key = [
        crew.phase,
        crew.age < 0.5 ? Math.floor(crew.age * 30) : 'o',
        crew.age < 2.6 && blink(t, 4),
        blink(t, 3),
        ...crewLines,
        crew.ahead,
        crew.hans,
        crew.queen,
        Math.floor(p * 50),
        p > 0.65 && blink(t, 3 + p * 6),
        blink(t, 4),
        // The sign holds its ending while the head still speaks (crewText)
        !!crew.boss,
      ].join('|')
      if (key !== crewSign.key && t - crewSign.at >= 0.033) {
        crewSign.key = key
        crewSign.at = t
        if (crewSign === parts.crewCard) paintCrewSign(crewSign.pen, crew, t, crewLines)
        else paintCrewBanner(crewSign.pen, crew, t, crewLines)
        crewSign.map.needsUpdate = true
      }
    }

    // Snatch strips: where the player's side should pass to skim (bright = NEURO).
    const target = lockedCar
    const near = target && target.s - view.s > -12 && target.s - view.s < 80
    const strip = parts.stripMaterial.uniforms
    const outer = target && scanned(view, target) ? targetBand(view, reach.skim) : undefined
    strip.time.value = t
    strip.alpha.value = layer
    strip.neuro.value = (outer ? snatch.neuroGap : reach.neuro) / reach.skim
    strip.outerColor.value.set(outer?.color ?? '#75ffac')
    strip.innerColor.value.set(outer === tiers.flash ? gold : outer?.color ?? green)
    parts.strips.forEach((strip, side) => {
      strip.visible = shown && !!near
      if (!target || !strip.visible) return
      const body = carSize[target.kind]
      const dir = side ? 1 : -1
      const q = roadPoint(course, target.s, target.x + dir * (body.width / 2 + reach.skim / 2), 0.05, frame, point)
      strip.position.set(q.x, q.y, q.z)
      strip.rotation.set(0, frame.yaw, 0)
      // u runs outward from the car on both sides.
      strip.scale.set(reach.skim * dir, 1, body.length + 2)
    })

    // Tether line from the hood to the hooked car; coins stream back along it.
    const tether = view.tether
    const hooked = tether ? view.cars.find((c) => c.id === tether.car && c.active) : undefined
    const line = parts.tether
    line.visible = shown && !!hooked
    const { a, b, x, y, z, basis } = parts
    if (tether && hooked) {
      const hood = roadPoint(course, view.s + 1.7, view.x, 0.95, frame, point)
      a.set(hood.x, hood.y, hood.z)
      const far = roadPoint(course, hooked.s, hooked.x, carSize[hooked.kind].height * 0.6, frame, point)
      b.set(far.x, far.y, far.z)
      y.subVectors(b, a)
      const len = Math.max(0.01, y.length())
      y.divideScalar(len)
      z.subVectors(eye, a).normalize()
      x.crossVectors(y, z)
      if (x.lengthSq() < 1e-6) x.set(1, 0, 0)
      x.normalize()
      z.crossVectors(x, y)
      basis.makeBasis(x, y, z)
      line.quaternion.setFromRotationMatrix(basis)
      line.position.addVectors(a, b).multiplyScalar(0.5)
      line.scale.set(0.09, len, 1)
      const lu = line.material.uniforms
      const ending = tether.limit > 0 ? Math.max(0, Math.min(1, (tether.time / tether.limit - 0.75) / 0.25)) : 0
      const band = targetBand(view, sideGap(view, hooked))
      ;(lu.color.value as Color).set(band?.color ?? (tether.neuro ? gold : green)).lerp(new Color(red), ending * (blink(t, 6) ? 1 : 0.5))
      lu.time.value = t
      lu.len.value = len
      lu.speed.value = band ? 7 + (view.speed - snatch.flash) * 0.22 : tether.neuro ? 6 : 3.2
      lu.alpha.value = layer
    }

    // Roadblock: chevrons every 20 m on the open lane, from just ahead to the barricade line.
    const rb = shown ? view.roadblock : null
    let shownArrows = 0
    if (rb && rb.s > view.s) {
      const lx = course.laneX(rb.lane)
      const first = Math.ceil((view.s + 14) / 20) * 20
      for (let s = first; s < rb.s - 4 && shownArrows < chevrons; s += 20) {
        if (s - view.s > 200) break
        const arrow = parts.arrows[shownArrows++]
        const q = roadPoint(course, s, lx, 1.1, frame, point)
        arrow.visible = true
        arrow.position.set(q.x, q.y, q.z)
        // Floats over the open lane, leaning back toward the driver: flat on the road it would be a sliver.
        // Its tip (+v, -Z before the lean) points ahead and up.
        arrow.rotation.set(1.1, frame.yaw, 0, 'YXZ')
        arrow.scale.set(Math.min(rb.width, course.laneWidth) * 0.8, 1, 2.2)
        const wave = 0.5 + 0.5 * Math.sin((s / 20) * 1.3 - t * 5)
        arrow.material.uniforms.alpha.value = layer * (0.45 + 0.55 * wave)
      }
    }
    for (let i = shownArrows; i < chevrons; i++) parts.arrows[i].visible = false

    // Coins arc from a robbed car into the space just below the player's view.
    const position = parts.coins.geometry.attributes.position as BufferAttribute
    const life = parts.coins.geometry.attributes.life as BufferAttribute
    const seed = parts.coins.geometry.attributes.seed as BufferAttribute
    at.copy(eye).addScaledVector(ahead, 1.4)
    at.y -= 0.45
    let k = 0
    if (shown && tether && hooked) {
      for (let i = 0; i < tetherCoins; i++, k++) {
        const v = (t * (tether.neuro ? 1.4 : 0.9) + i / tetherCoins) % 1
        const wobble = (hash(i, 11) - 0.5) * 0.25
        position.setXYZ(k, b.x + (a.x - b.x) * v + wobble, b.y + (a.y - b.y) * v + Math.sin(v * Math.PI) * 0.4, b.z + (a.z - b.z) * v - wobble)
        life.setX(k, v)
      }
    }
    if (shown)
      for (const car of view.cars) {
        if (!car.active || !(car.hit >= 0 && car.hit < 1)) continue
        const from = roadPoint(course, car.s, car.x, liftOf(car) + carSize[car.kind].height * 0.6, frame, point)
        for (let i = 0; i < coinsPerSnatch && k < maxCoins; i++, k++) {
          const v = (car.hit - i * 0.028) / 0.55
          if (v <= 0 || v >= 1) {
            life.setX(k, -1)
            continue
          }
          const e = v * v * (3 - 2 * v)
          const r = seed.getX(k)
          const lift = 1.6 + r * 2.2
          const side = (hash(i, car.id) - 0.5) * 3
          const mx = (from.x + at.x) / 2 + side,
            my = Math.max(from.y, at.y) + lift,
            mz = (from.z + at.z) / 2 + side * 0.5
          const c0 = (1 - e) * (1 - e),
            c1 = 2 * (1 - e) * e,
            c2 = e * e
          position.setXYZ(k, c0 * from.x + c1 * mx + c2 * at.x, c0 * from.y + c1 * my + c2 * at.y, c0 * from.z + c1 * mz + c2 * at.z)
          life.setX(k, v)
        }
      }
    for (; k < maxCoins; k++) life.setX(k, -1)
    position.needsUpdate = true
    life.needsUpdate = true
    const cu = parts.coins.material.uniforms
    const fov = 'fov' in camera ? (camera.fov as number) : 70
    cu.scale.value = (size.height * viewport.dpr) / (2 * Math.tan((fov * Math.PI) / 360))
    cu.alpha.value = layer
  })

  return (
    <group ref={group}>
      <primitive object={parts.root} />
    </group>
  )
}
