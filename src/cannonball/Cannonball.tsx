// Cannonball: the Harpo Drive play component. Seats the local player in the car in the Kisara
// Tatara hideout, drives the run from the seat's control input, and hands the take back to the arcade.
//
// Order of events (spec 2.2, 2.17):
//   mount -> sit(seat) (or, after 2 s, a teleport beside the door to board by hand) -> onEnter -> countdown
//   -> race -> job / goal / wrecked / busted / timeup -> result, on screen until the player leaves it:
//        PC Space or Backspace (at once) -> leave() -> finish(earned) once
//        standing up (mobile jump, VR A; at once) -> onLeave -> leave() -> finish(earned) once
//        click, mobile interact or VR trigger (from 2 s, run.ts skipAfter) -> run.done() -> finish(earned) once
//        (the seat found empty for 1 s without onLeave also counts as standing up)
//   PC Space or Backspace, mobile jump or VR A mid-run, paused or not -> leave() -> quit (half the held cash)
//        -> finish once
//   P on PC or hiding the tab pauses the countdown or race. Press P again or use the action to resume.
//   before boarding: the "back to the arcade" terminal, 60 s without boarding, or walking 25 m away -> finish(0)
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  Interactable,
  useLeaveSeat,
  useSeatContext,
  useTeleport,
  useUsers,
  type SeatControlInput,
  type SeatOccupant,
} from '@xrift/world-components'
import { BackSide, Color, FogExp2, PerspectiveCamera, Vector3, type Group } from 'three'
import type { PlayProps } from '../harpo/Harpo'
import { useGameKeys } from '../harpo/PauseKey'
import { secrets, unlock } from '../unlocks'
import { discoveries } from './discoveries'
import { allowsNitroBoost, jobIds, type Job } from './jobs'
import { baseSetup, freshProfile, selectJob, settle, thresholds, type Profile, type Setup } from './records'
import { ChaseCars } from './ChaseCars'
import { ArDash } from './ArDash'
import { ArHud } from './ArHud'
import { MidnightLights } from './MidnightLights'
import { ArTags } from './ArTags'
import { useDriveAudio } from './audio'
import { Principality } from './Principality'
import { course as baseCourse, marks } from './course'
import { CourseScene } from './CourseScene'
import { courseAtmosphere } from './CourseSky'
import { CutVeil } from './CutVeil'
import { Hazards } from './Hazards'
import { BorderGuard } from './BorderGuard'
import { FesslerLinks } from './FesslerLinks'
import { Loot } from './Loot'
import { PlayerCar } from './PlayerCar'
import { complete, createRun, type Controls, type Cue, type PreviewStyle, type RunOptions } from './run'
import { createDriveKeys, watchDriveLock } from './secondaryInput'
import { Traffic } from './Traffic'
import { EncounterIntro } from './EncounterIntro'
import { arLayer, carSize, cockpit, courseOrigin, cutTiming, cutVeil, roadPoint, type Look, type RoadFrame } from './types'

complete(baseCourse)

/** Seconds to wait for sit() before asking the player to board by hand */
const sitTimeout = 2
/** Before boarding: give up after this long, or when the player walks this far from the car */
const boardingLimit = 60
const strayLimit = 25
/** Ticks come from the seat's control input; without it for this long, the frame loop drives instead */
const inputStale = 250

/** Development only: &nosit skips sit() to try the board-by-hand fallback */
const skipSit = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('nosit')

/** Development URL options: ?cannonball=<section id, event kind (+ordinal, e.g. limits2) or s> starts there, &seed=<n> fixes the dice, &job=<id> starts with that job accepted at rank A, &heat=<0..5> sets the starting HEAT, &cash=<n> sets the starting cash */
export function devOptions(previewStyle?: PreviewStyle): RunOptions & { heat?: number; cash?: number } {
  if (!import.meta.env.DEV) return {}
  const query = new URLSearchParams(window.location.search)
  const at = query.get('cannonball')
  const previewTumbler = at === 'tumbler'
  const seed = query.get('seed')
  const section = baseCourse.sections.find((s) => s.id === at)
  // Added by limits: an event kind (and its ordinal, e.g. limits2) starts 220 m before that event.
  const [, kind, nth] = /^([a-zA-Z]+)(\d*)$/.exec(at ?? '') ?? []
  const event = section ? undefined : baseCourse.events.filter((e) => e.kind === kind)[Number(nth || 1) - 1]
  const from = section ? section.start : event ? Math.max(0, event.start - 220) : at && !Number.isNaN(Number(at)) ? Number(at) : undefined
  let state = seed && !Number.isNaN(Number(seed)) ? Number(seed) >>> 0 : null
  // mulberry32
  const random =
    state === null
      ? undefined
      : () => {
          state = (state! + 0x6d2b79f5) >>> 0
          let t = state
          t = Math.imul(t ^ (t >>> 15), t | 1)
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296
        }
  const devRun: { profile?: Profile; setup?: Setup; heat?: number; cash?: number } = {}
  const requested = query.get('job')
  if (requested && (jobIds as readonly string[]).includes(requested)) {
    const devProfile: Profile = { ...freshProfile(), high: thresholds.A, escapedTumbler: true }
    devRun.profile = devProfile
    devRun.setup = selectJob(devProfile, baseSetup, requested as Job)
  }
  const heat = query.get('heat')
  if (heat !== null && heat.trim() !== '' && Number.isFinite(Number(heat))) {
    devRun.heat = Math.min(5, Math.max(0, Number(heat)))
  }
  const cash = query.get('cash')
  if (cash !== null && cash.trim() !== '' && Number.isFinite(Number(cash))) {
    devRun.cash = Math.max(0, Math.floor(Number(cash)))
  }
  if (previewStyle === 'hound') return { previewStyle, from: baseCourse.sections.find(s => s.id === 'midnight')!.start, random, ...devRun }
  if (previewStyle === 'chorus') return { previewStyle, from: marks.undersea[0], random, ...devRun }
  // Approach the gate via the last DAK before the city. The chase starts at the base as usual.
  if (previewStyle) return { previewStyle, from: previewStyle === 'fessler' ? 4700 : undefined, random, ...devRun }
  return { from: previewTumbler ? marks.base[1] + 5 : from, random, previewTumbler, ...devRun }
}

export function Cannonball({ bank, sound, mode, finish, profile, setup, previewStyle, report }: PlayProps) {
  const camera = useThree((state) => state.camera)
  const scene = useThree((state) => state.scene)
  const gl = useThree((state) => state.gl)
  const { teleport } = useTeleport()
  const { sit, getOccupantId } = useSeatContext()
  const { leaveSeat } = useLeaveSeat()
  const { localUser, getLocalMovement } = useUsers()
  const audio = useDriveAudio(sound)
  const cue = useRef(audio.cue)
  useEffect(() => {
    cue.current = audio.cue
  }, [audio.cue])
  const track = useRef<Group>(null)
  const getScene = useThree(state => state.get)
  const dev = useMemo(() => devOptions(previewStyle), [previewStyle])
  const [run] = useState(() => createRun(baseCourse, bank, mode, (name: Cue, strength?: number) => cue.current(name, strength), {
    setup, profile, ...dev,
    inView(road, vehicle) {
      if (!track.current) return false
      const point = new Vector3()
      roadPoint(road, vehicle.s, vehicle.x, carSize[vehicle.kind].height / 2, { x: 0, y: 0, z: 0, yaw: 0 }, point)
      track.current.localToWorld(point)
      const cameras = gl.xr.isPresenting ? gl.xr.getCamera().cameras : [getScene().camera]
      return cameras.some(eye => {
        const { x, y, z } = point.clone().project(eye)
        return Math.abs(x) <= 1 && Math.abs(y) <= 1 && Math.abs(z) <= 1
      })
    },
  }))
  const [course, setCourse] = useState(run.course)
  // Development: expose the run for browser checks. cannonballPeek(yaw°, pitch°, eyeY?) renders the view from the
  // driver's eye in the car group (+yaw turns left, -pitch looks down; eyeY replaces only the height) and returns it
  // as a PNG data URL, so the cockpit can be checked in any direction without a headset.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const dev = window as unknown as {
      cannonball?: typeof run
      cannonballScene?: typeof scene
      cannonballPeek?: (yawDeg: number, pitchDeg: number, eyeY?: number) => string
    }
    dev.cannonball = run
    dev.cannonballScene = scene
    dev.cannonballPeek = (yawDeg, pitchDeg, eyeY) => {
      const group = car.current
      if (!group) return ''
      const main = camera instanceof PerspectiveCamera ? camera : null
      const { width, height } = gl.domElement
      const peek = new PerspectiveCamera(main?.fov ?? 70, width / Math.max(1, height), main?.near ?? 0.05, main?.far ?? 2000)
      peek.rotation.order = 'YXZ'
      peek.position.set(cockpit.eye[0], eyeY ?? cockpit.eye[1], cockpit.eye[2])
      peek.rotation.set((pitchDeg * Math.PI) / 180, (yawDeg * Math.PI) / 180, 0)
      group.add(peek)
      peek.updateMatrixWorld(true)
      gl.render(scene, peek)
      const url = gl.domElement.toDataURL('image/png')
      group.remove(peek)
      return url
    }
    return () => {
      delete dev.cannonball
      delete dev.cannonballScene
      delete dev.cannonballPeek
    }
  }, [run, scene, camera, gl])
  // One seat per visitor: a seat somebody sits on is unusable on everyone else's client.
  const seatId = 'cannonball-' + (localUser?.id ?? 'local')
  const [seated, setSeated] = useState(false)
  const boostAllowed = allowsNitroBoost(run.view.setup?.job)
  const [hint, setHint] = useState(boostAllowed ? 'ニトロ' : '待機')
  // A PC (a fine pointer, as the HUD's screenLayout tells it, and not in VR) fires nitro with Shift or Ctrl. A click
  // tethers, jams, resumes and skips, but never falls back to nitro. Phones (インタラクト) and VR (trigger) still do.
  const finePointer = useMemo(() => !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches), [])
  const pcClick = useCallback(() => finePointer && !gl.xr.isPresenting, [finePointer, gl])

  const controls = useRef<Controls>({ forward: 0, right: 0, nitro: false, look: null })
  const lastInput = useRef(-Infinity)
  const finished = useRef(false)
  const boardingTime = useRef(0)
  const seatedTime = useRef(0)
  const asked = useRef(0)
  const arrived = useRef(false)
  const retried = useRef(1)
  const emptySeat = useRef(0)
  const car = useRef<Group>(null)
  const playerSync = useRef<(() => void) | null>(null)
  const trafficSync = useRef<(() => void) | null>(null)
  const scratch = useMemo(
    () => ({
      frame: { x: 0, y: 0, z: 0, yaw: 0 } as RoadFrame,
      point: { x: 0, y: 0, z: 0 },
      v: new Vector3(),
      w: new Vector3(),
      look: { background: '', fog: '', density: 0, accent: '' } as Look,
    }),
    [],
  )
  const garage = useMemo(() => {
    const frame = { x: 0, y: 0, z: 0, yaw: 0 }
    const at = (s: number, x: number) => roadPoint(course, s, x, 0, frame, { x: 0, y: 0, z: 0 })
    return {
      car: at(course.garage.s, course.garage.x),
      terminal: at(course.garage.s - 2, course.garage.x - 3.4),
      yaw: frame.yaw,
    }
  }, [])

  // Hand the take to the arcade exactly once. Stand up first so the arcade's teleport does not fight the seat.
  const end = useCallback(
    (earned: number, retry = false) => {
      if (finished.current) return
      finished.current = true
      if (import.meta.env.DEV) console.debug('cannonball finish', earned)
      leaveSeat()
      // Leaving before GO returns to the cabinet without recording a first drive.
      if (report && run.view.result && run.view.countdown === 0) report(run.view.result, retry)
      else finish(earned)
    },
    [finish, leaveSeat, report, run],
  )

  const step = useCallback(
    (dt: number) => {
      // Paused: the car, the traffic and the sound stay as they are (controls still follow the input).
      if (finished.current || run.paused) return
      run.tick(dt, controls.current)
      if (run.course !== course) setCourse(run.course)
      // Preview the settlement once. The cabinet still owns the actual save on exit/retry.
      const result = run.view.result
      if (result && !result.discoveries && !previewStyle && !run.view.chase && result.reason !== 'quit') {
        const before = profile ?? freshProfile()
        const { gate, notices } = discoveries(before, settle(before, result))
        result.discoveries = { gate, notices }
        if (result.reason === 'goal' && unlock('cannonball')) result.unlocked = secrets.cannonball.title
        if (gate) audio.cue('gateOpen')
        else if (notices.length || result.unlocked) audio.cue('unlock')
      }
      playerSync.current?.()
      trafficSync.current?.()
      audio.update(run)
      if (run.done()) end(run.view.result?.earned ?? 0, controls.current.forward > 0.55)
    },
    [run, audio, end, previewStyle, course, profile],
  )

  // Development: advance the run from the browser console (slow software renderers barely tick).
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const dev = window as unknown as { cannonballDrive?: (seconds: number, input?: Partial<Controls>, act?: number) => void }
    dev.cannonballDrive = (seconds, input = {}, act = 0) => {
      Object.assign(controls.current, input)
      const racing = run.view.phase === 'race' || run.view.phase === 'countdown'
      for (let t = 0; t < seconds; t += 0.05) {
        // Stop at an ending so the result screen can be seen; past it, run on to the hand-back.
        if (racing && run.view.phase !== 'race' && run.view.phase !== 'countdown') break
        step(0.05)
        if (act > 0 && Math.round(t / 0.05) % Math.round(act / 0.05) === 0) run.action()
      }
    }
    return () => {
      delete dev.cannonballDrive
    }
  }, [step, run])

  const onEnter = useCallback(
    (occupant: SeatOccupant) => {
      if (!occupant.isLocalUser || finished.current) return
      setSeated(true)
      seatedTime.current = 0
      if (dev.heat !== undefined) run.view.heat = dev.heat
      if (dev.cash !== undefined) run.view.cash = dev.cash
      run.begin()
    },
    [run, dev.heat, dev.cash],
  )
  // Back to the arcade from the seat: mid-run (paused or not) it settles as a quit (held cash halved); on the result
  // screen the tally stands. end() stands the player up.
  const leave = useCallback(() => {
    if (finished.current) return
    if (run.ended < 0) run.quit()
    end(run.view.result?.earned ?? 0)
  }, [run, end])
  const onLeave = useCallback(
    (occupant: SeatOccupant) => {
      if (!occupant.isLocalUser || finished.current) return
      setSeated(false)
      leave()
    },
    [leave],
  )
  // The sound follows the pause only until the run is handed back: a quit from the pause unpauses the run but cues no
  // ending, so resuming here would start the music and open the output again until the audio is torn down.
  const { hold } = audio
  const holdSound = useCallback(() => {
    if (!finished.current) hold(run.paused)
  }, [run, hold])
  // Pause or resume; the sound follows at once (a hidden tab draws no more frames).
  const togglePause = useCallback(() => {
    run.togglePause()
    holdSound()
  }, [run, holdSound])
  const driveKeys = useMemo(() => createDriveKeys(pcClick), [pcClick])
  useEffect(() => {
    if (!seated || !finePointer) return
    const start = () => watchDriveLock(gl.domElement, run.view)
    let stop = pcClick() ? start() : undefined
    const enterVR = () => {
      stop?.()
      stop = undefined
    }
    const leaveVR = () => { stop = start() }
    gl.xr.addEventListener('sessionstart', enterVR)
    gl.xr.addEventListener('sessionend', leaveVR)
    return () => {
      gl.xr.removeEventListener('sessionstart', enterVR)
      gl.xr.removeEventListener('sessionend', leaveVR)
      stop?.()
    }
  }, [seated, finePointer, pcClick, gl, run])
  const fullscreen = useCallback(async () => {
    if (!pcClick() || run.view.keyLock !== 'available') return
    try {
      await document.documentElement.requestFullscreen()
    } catch {
      run.say('warning', '全画面に切り替えられません', boostAllowed ? 'ニトロは Shift 推奨' : undefined)
    }
  }, [boostAllowed, pcClick, run])
  // XRift can handle Space first and stand the player up. Both onLeave and a direct Space press call leave().
  useGameKeys(useMemo(
    () => seated ? {
      KeyP: togglePause,
      KeyF: fullscreen,
      Space: leave,
      Backspace: leave,
      held: driveKeys,
      // Keep print and find out of a protected run without making Ctrl+Space/Backspace quit.
      withCtrl: code => run.view.keyLock === 'locked' && (code === 'KeyP' || code === 'KeyF'),
    } : null,
    [seated, togglePause, fullscreen, leave, driveKeys, run],
  ))
  // Leaving the tab pauses the run.
  useEffect(() => {
    const hidden = () => {
      if (document.hidden && !run.paused) togglePause()
    }
    document.addEventListener('visibilitychange', hidden)
    return () => document.removeEventListener('visibilitychange', hidden)
  }, [run, togglePause])
  const onControlInput = useCallback(
    (input: SeatControlInput, delta: number) => {
      driveKeys.apply(controls.current, input)
      lastInput.current = performance.now()
      // Move the car here, before the platform reads the seat for this frame, so the view never lags the car.
      step(delta)
    },
    [driveKeys, step],
  )

  // The course's sky and fog replace Rokku's while the run lasts; Rokku's values come back afterwards.
  // Only an exponential fog is driven (Rokku's is one); anything else is left alone.
  useLayoutEffect(() => {
    const background = scene.background
    const fog = scene.fog
    const saved = fog instanceof FogExp2 ? { color: fog.color.clone(), density: fog.density } : null
    scene.background = new Color(course.atmosphere.background)
    return () => {
      scene.background = background
      if (saved && fog instanceof FogExp2) {
        fog.color.copy(saved.color)
        fog.density = saved.density
      }
      arLayer.value = 1
    }
  }, [scene])

  useFrame((_, delta) => {
    const { view } = run
    const { frame, v, w, look } = scratch
    // Sky and fog follow the section (blended at the borders); thinner on nitro, dense in the tunnel.
    // A cut (added by kaze): the run already stands in the next section, so the sky before it stays while the veil
    // falls and changes once it is nearly dark.
    const cut = view.cut
    const dark = cut ? cutVeil(cut) : 0
    if (view.phase === 'boarding') {
      look.background = course.atmosphere.background
      look.fog = course.atmosphere.fog
      look.density = course.atmosphere.density
    } else course.lookAt(Math.max(0, cut && cut.age < cutTiming.out && dark <= 0.9 ? course.cuts[cut.index].s - 0.01 : view.s), look)
    const fortress = course.events.some((e) => e.kind === 'fortress' && view.s >= e.start && view.s <= e.end)
    look.density = fortress ? 0.008 : look.density * (view.boosting ? 0.8 : 1)
    courseAtmosphere(scene, look, view.dawn)
    arLayer.value = view.signal * (1 - dark)

    if (performance.now() - lastInput.current > inputStale) {
      if (pcClick()) driveKeys.apply(controls.current)
      step(delta)
    }
    // The action and the dev hooks may pause or resume too: keep the sound in step.
    holdSound()

    // Gaze relative to the road, for scanning and locking.
    camera.getWorldDirection(v)
    course.sample(view.s, frame)
    const cameraYaw = Math.atan2(-v.x, -v.z)
    let look2 = frame.yaw - cameraYaw
    while (look2 > Math.PI) look2 -= 2 * Math.PI
    while (look2 < -Math.PI) look2 += 2 * Math.PI
    controls.current.look = look2

    if (seated && car.current) {
      // Once settled, measure where the eyes really are so the VR dashboard and the action sphere sit right.
      seatedTime.current += delta
      if (seatedTime.current > 0.6 && seatedTime.current < 0.6 + delta * 1.5) {
        camera.getWorldPosition(w)
        car.current.worldToLocal(w)
        if (Math.abs(w.x) < 1.5 && w.y > 0.4 && w.y < 2 && Math.abs(w.z) < 1.5) cockpit.eye = [w.x, w.y, w.z]
        if (import.meta.env.DEV) console.debug('cannonball eye', cockpit.eye.map((v) => v.toFixed(3)).join(' '))
      }
    }

    if (view.phase === 'boarding' && !finished.current) {
      // Clamped: one long frame while the course loads must not skip the wait for sit()
      boardingTime.current += Math.min(delta, 0.1)
      const taken = getOccupantId(seatId) !== null
      if (asked.current === 0 && car.current) {
        asked.current = 1
        if (!skipSit) sit(seatId)
      } else if (asked.current === 1 && !seated && !taken && !skipSit && boardingTime.current > 0.6 * retried.current && retried.current < 3) {
        // The seat may have registered after the first frame's sit(): ask again a couple of times.
        retried.current += 1
        sit(seatId)
      } else if (asked.current === 1 && boardingTime.current > sitTimeout && !seated && !taken && car.current) {
        // sit() did not take: stand the player beside the driver's door to board by hand.
        asked.current = 2
        car.current.localToWorld(v.set(cockpit.seat[0] + 2.6, 0.05, cockpit.seat[2]))
        teleport({ position: [v.x, v.y, v.z], yaw: ((garage.yaw + Math.PI / 2) * 180) / Math.PI })
        run.say('warning', '乗車', '座席を照準してクリック／タップで乗車')
      }
      if (asked.current === 2) {
        const { x, z } = getLocalMovement().position
        car.current?.getWorldPosition(w)
        // The teleport lands a frame or more later: walking away only counts once the player has reached the car.
        const near = Math.hypot(x - w.x, z - w.z) <= strayLimit
        if (near) arrived.current = true
        if (arrived.current && !near) end(0)
      }
      if (boardingTime.current > boardingLimit) end(0)
    }
    // The result waits for the player. Should the seat ever drop them without onLeave, the click sphere is gone
    // with it: hand the take back rather than leave them stuck behind the result.
    if (seated && run.ended >= 0 && !finished.current) {
      emptySeat.current = getOccupantId(seatId) === null ? emptySeat.current + delta : 0
      if (emptySeat.current > 1) end(view.result?.earned ?? 0)
    }
    const nitroHint = view.keyLock === 'locked' ? 'ニトロは Shift/Ctrl' : 'ニトロは Shift 推奨'
    const next = run.paused
      ? '再開'
      : { tether: 'テザー', jam: view.chase ? 'EMP' : 'ジャミング', nitro: view.chase ? 'オーバーブースト' : pcClick() ? nitroHint : 'ニトロ', skip: controls.current.forward > 0.55 ? '再挑戦' : '店頭に戻る', none: '待機' }[view.action]
    if (next !== hint) setHint(next)
  })

  const sphere = gl.xr.isPresenting ? 1.3 : 1
  return (
    <group>
      <group position={courseOrigin} ref={track}>
        <CourseScene view={run.view} route={course} />
        <MidnightLights view={run.view} course={course} />
        <FesslerLinks unlocked={run.view.gateUnlocked} />
        {run.view.gateUnlocked && <Principality run={run} />}
        {run.view.gateUnlocked && <BorderGuard run={run} />}
        {run.view.chase && <ChaseCars chase={run.view.chase} />}
        <Traffic run={run} sync={trafficSync} />
        <Hazards run={run} />
        <Loot run={run} />
        <PlayerCar
          run={run}
          sync={playerSync}
          car={car}
          seated={seated}
          seatId={seatId}
          onEnter={onEnter}
          onLeave={onLeave}
          onControlInput={onControlInput}
        >
          {/* A surface around the eyes keeps the platform's click, the mobile interact button and the VR
              trigger available for the action. Mounted only once seated, so it never hides the seat. */}
          {seated && (
            <Interactable
              id="cannonball-action"
              interactionText={hint}
              onInteract={() => {
                run.action(!pcClick())
                holdSound()
              }}
            >
              <mesh position={cockpit.eye} scale={sphere}>
                <sphereGeometry args={[1, 12, 8]} />
                <meshBasicMaterial colorWrite={false} depthWrite={false} side={BackSide} />
              </mesh>
            </Interactable>
          )}
          <ArDash view={run.view} course={course} />
          <CutVeil view={run.view} />
          <EncounterIntro run={run} />
        </PlayerCar>
        <ArTags view={run.view} course={course} />
        {/* Hideout: the terminal back to the arcade (the floor and walls are CourseScene's Hideout) */}
        {!seated && run.view.phase === 'boarding' && (
          <group position={[garage.terminal.x, garage.terminal.y, garage.terminal.z]} rotation-y={garage.yaw + Math.PI / 2}>
            <Interactable id="cannonball-back" interactionText="店頭に戻る" onInteract={() => end(0)}>
              <group>
                <mesh position={[0, 0.6, 0]}>
                  <boxGeometry args={[0.5, 1.2, 0.4]} />
                  <meshBasicMaterial color="#14141c" />
                </mesh>
                <mesh position={[0, 1.15, 0.21]} rotation-x={-0.35}>
                  <planeGeometry args={[0.42, 0.3]} />
                  <meshBasicMaterial color="#3ef4ff" toneMapped={false} />
                </mesh>
              </group>
            </Interactable>
          </group>
        )}
      </group>
      <ArHud view={run.view} course={course} />
    </group>
  )
}
