import { AudioLoader } from 'three'
import { media } from './assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { useWorldAudio, useXRift } from '@xrift/world-components'
import { useEffect, useRef } from 'react'
type Mix = { enabled: boolean; live: boolean; chime: number; online: boolean; away?: boolean }
const channels = ['rain', 'rail', 'street', 'lead', 'river', 'arcade'] as const
type Channel = (typeof channels)[number]
type Rack = ReturnType<typeof createRack>['rack']

const files = [...new Set(channels.map((key) => media[key]).filter(Boolean))]
function createRack(ctx: AudioContext, destination: AudioNode, clips: AudioBuffer[]) {
  const rate = 22050
  const sources = new Map<AudioBuffer, AudioBufferSourceNode>()
  const nodes: AudioNode[] = []
  const start = ctx.currentTime + 0.24
  const noise = Float32Array.from({ length: rate * 5 }, () => Math.random() * 2 - 1)
  function loop(channel: Channel, frequency = 0) {
    const clip = clips[files.indexOf(media[channel])]
    const buffer = clip ?? ctx.createBuffer(1, noise.length, rate)
    if (!clip) buffer.getChannelData(0).set(noise)
    let source = sources.get(buffer)
    if (!source) {
      source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      sources.set(buffer, source)
    }
    const gain = ctx.createGain()
    gain.gain.value = 0
    if (frequency && !clip) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = frequency
      source.connect(filter)
      filter.connect(gain)
      nodes.push(filter)
    } else source.connect(gain)
    gain.connect(destination)
    nodes.push(gain)
    return gain
  }
  const rack = {
    rain: loop('rain', 5600),
    river: loop('river', 500),
    rail: loop('rail', 220),
    street: loop('street'),
    lead: media.lead ? loop('lead') : undefined,
    arcade: loop('arcade'),
  }
  for (const source of sources.values()) source.start(start)
  return {
    rack,
    dispose: () => {
      for (const source of sources.values()) {
        source.stop()
        source.disconnect()
      }
      for (const node of nodes) node.disconnect()
    },
  }
}
export function Sound({ enabled, live, chime, online, away = false }: Mix) {
  const { getContext, getDestination } = useWorldAudio()
  const { baseUrl } = useXRift()
  const clips = useLoader(
    AudioLoader,
    files.map((file) => baseUrl + file),
  )
  const last = useRef(-1)
  const bus = useRef<Rack | null>(null)
  useEffect(() => {
    if (!enabled) return
    const { rack, dispose } = createRack(getContext(), getDestination(), clips)
    bus.current = rack
    return () => {
      bus.current = null
      dispose()
    }
  }, [getContext, getDestination, enabled, clips])
  useEffect(() => {
    if (!enabled || !chime) return
    const ctx = getContext(),
      osc = ctx.createOscillator(),
      gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(getDestination())
    const t = ctx.currentTime
    osc.frequency.setValueAtTime(660, t)
    osc.frequency.setValueAtTime(990, t + 0.072)
    gain.gain.setValueAtTime(0.043, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
    osc.start()
    osc.stop(t + 0.34)
    return () => {
      osc.disconnect()
      gain.disconnect()
    }
  }, [chime, getContext, getDestination, enabled])
  useFrame(({ camera, clock }) => {
    if (!bus.current || clock.elapsedTime - last.current < 0.06) return
    last.current = clock.elapsedTime
    const { x, z } = camera.position
    const near = (a: number, b: number, r: number) => 1 / (1 + ((a - x) ** 2 + (b - z) ** 2) / r ** 2)
    const ctx = getContext()
    const mix = (key: Channel, level: number) => bus.current![key]?.gain.setTargetAtTime(level, ctx.currentTime, 0.15)
    const club = near(9, -2, 5)
    // A Harpo Drive game played away from Rokku (Cannonball's night road) silences the street's rain.
    mix('rain', away ? 0 : 0.052 - 0.04 * club)
    mix('river', near(0, 17, 8) * 0.24)
    mix('rail', near(-4, 4, 5) * (0.08 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(clock.elapsedTime * 0.48), 10)))
    mix('street', live ? 0 : club * 0.28 + (online ? 0.24 * near(-3, -9.67, 3) : 0))
    mix('lead', live ? 0 : club * 0.26)
    mix('arcade', online && !live ? near(5, -20, 4) * 0.4 : 0)
  })
  return null
}
