/// <reference types="vite/client" />
import { useEffect, useMemo, useReducer, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Interactable, useUsers, useWorldAudio, useXRift } from '@xrift/world-components'
import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { KioskBody } from '../Colliders'
import { kiosks, type Point } from '../layout'
import { tracks } from './tracks'
import { createDeck, type Deck, type Gate } from './deck'
import { isFresh, lockHint, markHeard, openVisit, useUnlocks } from '../unlocks'
import { createSongFade } from './fade'
import { layoutLyrics } from './lyrics'
import { LyricHud } from './LyricHud'
import { direction, surface } from './art'
import { copySongInfo, drawMeter, drawPanel, height, meter, songInfo, width, type Key } from './panel'

function useMap(image: HTMLCanvasElement) {
  const map = useMemo(() => {
    const texture = new CanvasTexture(image)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }, [image])
  useEffect(() => () => map.dispose(), [map])
  return map
}

function SignFace({ label, angle, back = false }: { label: string; angle: number; back?: boolean }) {
  const map = useMap(useMemo(() => direction(label, angle), [label, angle]))
  return (
    <mesh position-z={back ? -0.07 : 0} rotation-y={back ? Math.PI : 0}>
      <planeGeometry args={[1, 0.3125]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  )
}

function Sign({ turn, position }: { turn: boolean; position: Point }) {
  const size = turn ? 3.45 : 2.05
  return (
    <group position={position} scale={size}>
      <mesh position-z={-0.035}>
        <boxGeometry args={[1.02, 0.333, 0.062]} />
        <meshBasicMaterial color="#172635" />
      </mesh>
      <SignFace label={turn ? '右手の店内へ' : '最初の角を右へ'} angle={turn ? 0 : -Math.PI / 4} />
      <SignFace back label={turn ? '左手の店内へ' : '左後方の店内へ'} angle={turn ? Math.PI : (3 * Math.PI) / 4} />
    </group>
  )
}

export function Directions() {
  return (
    <>
      <Sign turn={false} position={[-1.93, 2.39, 4.6]} />
      <Sign turn position={[0, 3.17, -4.6]} />
    </>
  )
}

type Face = {
  map: CanvasTexture
  levels: CanvasTexture
  outgoing: MeshBasicMaterial
  keys: Key[]
  press: (key: Key) => void
}

function Console({
  id,
  position,
  yaw,
  size,
  face,
}: {
  id: string
  position: Point
  yaw: number
  size: number
  face: Face
}) {
  return (
    <group position={position} rotation-y={yaw} scale={size / width}>
      <mesh position-z={-54}>
        <boxGeometry args={[width + 24, height + 24, 104]} />
        <meshBasicMaterial color="#27384e" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial map={face.map} toneMapped={false} fog={false} />
      </mesh>
      <mesh
        position={[songInfo.x + (songInfo.w - width) / 2, (height - songInfo.h) / 2 - songInfo.y, 1]}
        material={face.outgoing}
        raycast={() => {}}
      >
        <planeGeometry args={[songInfo.w, songInfo.h]} />
      </mesh>
      <mesh position={[0, height / 2 - meter.y - meter.h / 2, 2]}>
        <planeGeometry args={[meter.w, meter.h]} />
        <meshBasicMaterial map={face.levels} toneMapped={false} fog={false} />
      </mesh>
      {face.keys.map((key) => (
        <Interactable
          key={key.id}
          id={'stream-' + id + '-' + key.id}
          interactionText={key.label}
          onInteract={() => face.press(key)}
        >
          <mesh position={[key.x + key.w / 2 - width / 2, height / 2 - key.y - key.h / 2, 4]}>
            <planeGeometry args={[key.w, key.h]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        </Interactable>
      ))}
    </group>
  )
}

// Hidden tracks are locked per visitor, from entering the world until leaving it.
const gate: Gate = {
  lock: (index) => lockHint(tracks[index].title),
  isNew: (index) => isFresh(tracks[index].title),
  heard: (index) => markHeard(tracks[index].title),
}

function connect(audio: HTMLAudioElement, world: ReturnType<typeof useWorldAudio>) {
  const context = world.getContext()
  const source = context.createMediaElementSource(audio)
  const gain = context.createGain()
  const analyser = context.createAnalyser()
  analyser.fftSize = 256
  source.connect(analyser).connect(gain).connect(world.getDestination())
  const bins = new Uint8Array(analyser.frequencyBinCount)
  return {
    context,
    analyser,
    bins,
    gain,
    disconnect() {
      source.disconnect()
      analyser.disconnect()
      gain.disconnect()
    },
  }
}

function useSongDisplay(deck: Deck, audio: HTMLAudioElement, panel: HTMLCanvasElement) {
  const state = deck.state
  const fade = useMemo(() => createSongFade(), [deck])
  const cover = useMemo(() => surface(songInfo.w, songInfo.h), [])
  const coverMap = useMap(cover.canvas)
  const outgoing = useMemo(
    () => new MeshBasicMaterial({ map: coverMap, transparent: true, depthWrite: false, toneMapped: false, fog: false }),
    [coverMap],
  )
  useEffect(() => () => outgoing.dispose(), [outgoing])
  const cached = useRef<{ panel: HTMLCanvasElement; story: boolean } | null>(null)
  // Snapshot once per frame before either HUD layer reads the playback clock.
  useFrame(({ clock }) => {
    if (state !== deck.state) return
    const old = fade.update(state, audio.currentTime, panel, clock.elapsedTime)
    if (!old?.panel || !old.state || old.state.current === state.current) {
      outgoing.visible = false
      cached.current = null
      return
    }
    const story =
      old.state.view === 'about' &&
      old.state.selected === old.state.current &&
      state.view === 'about' &&
      state.selected === state.current
    if (old.panel !== cached.current?.panel || story !== cached.current.story) {
      copySongInfo(cover, old.panel, story)
      coverMap.needsUpdate = true
      cached.current = { panel: old.panel, story }
    }
    outgoing.visible = true
    outgoing.opacity = old.opacity
  }, -1)
  return { layers: fade.layers, outgoing }
}

export function useStreamPlayer(enabled: boolean, unmute: () => void) {
  const world = useWorldAudio()
  const { baseUrl } = useXRift()
  const { localUser } = useUsers()
  // XRift's local preview provides a guest user only.
  const allowed = import.meta.env.DEV || localUser?.isGuest === false
  const [, refresh] = useReducer((i) => i + 1, 0)
  const audio = useMemo(() => {
    const media = document.createElement('audio')
    media.crossOrigin = 'anonymous'
    media.preload = 'none'
    return media
  }, [baseUrl, localUser?.id])
  const deck = useMemo(() => createDeck(tracks, baseUrl, audio, refresh, gate), [baseUrl, audio])
  const unlocks = useUnlocks()
  useEffect(openVisit, [])
  const graph = useRef<ReturnType<typeof connect> | null>(null)
  const { status, volume } = deck.state
  const live = enabled && status === 'playing'
  useEffect(() => {
    audio.onended = () => {
      if (audio.ended) void deck.ended()
    }
    audio.onerror = () => {
      if (audio.error && deck.state.current !== null) deck.fail()
    }
    return () => {
      audio.onended = null
      audio.onerror = null
      deck.release()
      graph.current?.disconnect()
      graph.current = null
    }
  }, [audio, deck])
  useEffect(() => {
    if (!allowed && deck.state.current !== null) deck.stop()
    if (graph.current) graph.current.gain.gain.value = enabled ? volume / 10 : 0
  }, [allowed, deck, volume, enabled])

  const state = deck.state
  const showHud = state.current !== null && state.lyricsVisible && tracks[state.current].lyrics.length > 0
  const size = useThree((state) => state.size)
  const layout = useMemo(
    () =>
      showHud && size.width >= 200 && size.height >= 180
        ? layoutLyrics(size.width, size.height)
        : undefined,
    [showHud, size.width, size.height],
  )
  const panel = useMemo(
    () => drawPanel(tracks, deck, enabled, allowed),
    // unlocks: redraw the locks and NEW marks when a game opens a track
    [deck, deck.state, enabled, allowed, unlocks],
  )
  const map = useMap(panel.canvas)
  const { layers, outgoing } = useSongDisplay(deck, audio, panel.canvas)
  const strip = useMemo(() => surface(meter.w, meter.h), [])
  const levels = useMap(strip.canvas)
  const last = useRef(-1)
  useEffect(() => {
    drawMeter(strip, audio, new Uint8Array(0), false)
    levels.needsUpdate = true
  }, [strip, audio, levels, status])
  useFrame(({ clock }) => {
    const output = graph.current
    if (!output || status !== 'playing' || clock.elapsedTime - last.current < 0.125) return
    last.current = clock.elapsedTime
    if (live) output.analyser.getByteFrequencyData(output.bins)
    drawMeter(strip, audio, output.bins, live)
    levels.needsUpdate = true
  })
  function press(key: Key) {
    if (key.id === 'play' || key.id === 'play-list' || key.id === 'next' || key.id === 'previous') {
      if (!allowed) return
      try {
        const out = (graph.current ??= connect(audio, world))
        if (out.context.state === 'suspended') void out.context.resume()
        out.gain.gain.value = volume / 10
        unmute()
      } catch {
        deck.fail()
        return
      }
    }
    key.press()
  }
  const hud = layout
    ? layers.map((song, i) => <LyricHud key={i} tracks={tracks} song={song} layout={layout} />)
    : null
  const face = { map, levels, outgoing, keys: panel.keys, press }
  // Development: window.stream.press('<key id>') presses a panel key, as the browser checks need.
  const current = useRef(face)
  current.current = face
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const dev = window as unknown as { stream?: object }
    dev.stream = {
      deck,
      tracks,
      keys: () => current.current.keys.map((key) => key.id),
      canvas: () => current.current.map.image as HTMLCanvasElement,
      press: (id: string) => {
        const key = current.current.keys.find((key) => key.id === id)
        if (key) current.current.press(key)
        return !!key
      },
    }
    return () => {
      delete dev.stream
    }
  }, [deck])
  return { live, face, hud }
}

export function Stream({ face }: { face: Face }) {
  return (
    <>
      <KioskBody id="door">
        <Console
          id="door"
          position={[kiosks.band[0] - 0.29, 1.49, kiosks.band[2]]}
          yaw={-Math.PI / 2}
          size={2.16}
          face={face}
        />
      </KioskBody>
      <KioskBody id="stage">
        <Console
          id="stage"
          position={[kiosks.mix[0] - 0.27, 1.91, kiosks.mix[2] + 0.28]}
          yaw={-0.7}
          size={2.42}
          face={face}
        />
      </KioskBody>
    </>
  )
}
