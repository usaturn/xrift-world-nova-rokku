import { AudioLoader } from 'three'
import { media } from './assets'
import { useLoader } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'

import { useWorldAudio } from '@xrift/world-components'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { score } from './music'
type Mix = { enabled: boolean; live: boolean; chime: number; online: boolean }
type Channel = 'rain' | 'rail' | 'street' | 'lead' | 'river' | 'arcade'
type Rack = Record<Channel, GainNode>

const channels = (['rain', 'rail', 'street', 'lead', 'river', 'arcade'] as const).filter((key) => media[key])
function createRack(ctx: AudioContext, destination: AudioNode, clips: AudioBuffer[]) {
  const rate = 22050
  const sources: AudioBufferSourceNode[] = []
  const nodes: AudioNode[] = []
  const start = ctx.currentTime + 0.24
  function loop(channel: Channel, samples: Float32Array, frequency = 0) {
    const clip = clips[channels.indexOf(channel)]
    const buffer = clip ?? ctx.createBuffer(1, samples.length, rate)
    if (!clip) buffer.getChannelData(0).set(samples)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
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
    source.start(Math.max(ctx.currentTime, start))
    nodes.push(gain)
    sources.push(source)
    return gain
  }
  const noise = Float32Array.from({ length: rate * 5 }, () => Math.random() * 2 - 1)
  const { backing, vocal } = score(rate)
  const rack = {
    rain: loop('rain', noise, 5600),
    river: loop('river', noise, 500),
    rail: loop('rail', noise, 220),
    street: loop('street', backing),
    lead: loop('lead', vocal),
    arcade: loop('arcade', vocal, 1500),
  }
  if (!media.arcade) sources[sources.length - 1].playbackRate.value = 1.5
  return {
    rack,
    dispose: () => {
      for (const source of sources) {
        source.stop()
        source.disconnect()
      }
      for (const node of nodes) node.disconnect()
    },
  }
}
export function Sound({ enabled, live, chime, online }: Mix) {
  const { getContext, getDestination } = useWorldAudio()
  const { baseUrl } = useXRift()
  const clips = useLoader(
    AudioLoader,
    channels.map((key) => baseUrl + media[key]),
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
    const mix = (key: Channel, level: number) =>
      bus.current![key].gain.setTargetAtTime(level, ctx.currentTime, 0.15)
    const club = near(9, -2, 5)
    mix('rain', 0.052 - 0.04 * club)
    mix('river', near(0, 17, 8) * 0.24)
    mix('rail', near(-4, 4, 5) * (0.08 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(clock.elapsedTime * 0.48), 10)))
    mix('street', club * (live ? 0.59 : 0.28) + (online ? 0.24 * near(-3, -9.67, 3) : 0))
    mix('lead', live && (!media.street || media.lead) ? club * 0.82 : 0)
    mix('arcade', online ? near(5, -20, 4) * 0.4 : 0)
  })
  return null
}
