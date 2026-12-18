import type { Blip } from './blips'

/** Per-game colours and motion of the storefront cabinet: poster, START, LEDs, shader and exhibit */
export type Theme = {
  /** Rims, the strip's frame and DEAD SIGNAL's light sweep */
  accent: string
  /** The selection bars, START's glow and heading marks */
  accent2: string
  /** Panel ground (used with alpha e6) */
  ink: string
  /** Body text */
  text: string
  /** START plate and its lettering */
  start: string
  startInk: string
  /** The star and mode band */
  band: string
  /** Pillar LEDs: a two-colour chase, or dim red with failing bulbs and slow green */
  leds: 'chase' | 'emergency'
  /** Poster shader: scanline depth, flicker, tearing, sky strobes, sweep colour and period (s) */
  fx: { scan: number; flicker: number; tear: number; strobe: number; sweep: string; period: number }
  /** Cues when the game is picked and when it starts */
  sounds: { pick: Blip; start: Blip }
  /** What stands on the stage in front of the cabinet */
  exhibit: 'turntable' | 'barricade'
}

/** The shop's own colours, the same whatever game is selected */
export const shop = { amber: '#ffb347', bulb: '#ffe3a8', ground: '#120610' }

/** When the selected game last changed (performance.now() seconds): the marquee and the stage play along */
export const swapClock = { at: -10 }
export const clockNow = () => performance.now() / 1000

export const cannonballTheme: Theme = {
  accent: '#ff3fd4',
  accent2: '#3ef4ff',
  ink: '#0d0620',
  text: '#f3e9ff',
  start: '#3ef4ff',
  startInk: '#0d0620',
  band: '#7a2cff',
  leds: 'chase',
  fx: { scan: 0.05, flicker: 0, tear: 0, strobe: 1, sweep: '#3ef4ff', period: 4.5 },
  sounds: { pick: 'rev', start: 'ignite' },
  exhibit: 'turntable',
}

export const deadSignalTheme: Theme = {
  accent: '#ff2436',
  accent2: '#3dff8f',
  ink: '#0b0406',
  text: '#fff1e6',
  start: '#2bd97a',
  startInk: '#04140b',
  band: '#c81e20',
  leds: 'emergency',
  fx: { scan: 0.08, flicker: 0.04, tear: 1, strobe: 0, sweep: '#ff2436', period: 6 },
  sounds: { pick: 'roar', start: 'reload' },
  exhibit: 'barricade',
}
