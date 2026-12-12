// Original 16-bar cue for Rokku. Rendered offline by scripts/rock.mjs.
// A single 120 BPM grid lets the club solo enter on any beat of the street riff.
export const duration = 32
type Track = Float32Array
type Hit = [number, number, number, number?] // onset in sixteenths, MIDI note, length, bend in semitones
const tau = Math.PI * 2
const pitch = (m: number) => 440 * 2 ** ((m - 69) / 12)

// Process the previous tail first so the cabinet and room don't reset on the loop seam.
function filter(a: Track, rate: number, f: number, high = false) {
  const k = 1 - Math.exp((-tau * f) / rate)
  let y = 0
  for (let j = -Math.round(rate * 0.12); j < a.length; j++) {
    const x = a[j < 0 ? a.length + j : j]
    y += k * (x - y)
    if (j >= 0) a[j] = high ? x - y : y
  }
}
function room(a: Track, rate: number, delay: number, amount: number) {
  const n = Math.round(delay * rate)
  const tail = a.slice(-n)
  for (let i = 0; i < a.length; i++) a[i] += amount * (i < n ? tail[i] : a[i - n])
}
// A resonant EQ section. Attenuate the low mids before clipping, then shape the
// loudspeaker's presence and cone break-up after the drive stage.
function bell(a: Track, rate: number, hz: number, q: number, db: number) {
  const w = (tau * hz) / rate,
    g = 10 ** (db / 40),
    alpha = Math.sin(w) / (2 * q)
  const b0 = 1 + alpha * g,
    b1 = -2 * Math.cos(w),
    b2 = 1 - alpha * g,
    a0 = 1 + alpha / g,
    a2 = 1 - alpha / g
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0
  for (let i = -Math.round(rate * 0.08); i < a.length; i++) {
    const x = a[i < 0 ? a.length + i : i]
    const y = (x * b0 + b1 * (x1 - y1) + b2 * x2 - a2 * y2) / a0
    x2 = x1
    x1 = x
    y2 = y1
    y1 = y
    if (i >= 0) a[i] = y
  }
}
function amp(a: Track, rate: number, drive: number, bright: number) {
  filter(a, rate, 322, true)
  bell(a, rate, 1440, 1.4, 6)
  let prev = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i],
      v = x + 0.8 * (x - prev)
    prev = x
    a[i] = Math.tanh(drive * 1.7 * v + 0.15) - Math.tanh(0.15)
  }
  filter(a, rate, 122, true)
  bell(a, rate, 124, 1.8, 3)
  bell(a, rate, 385, 0.85, -5)
  bell(a, rate, 1140, 2.4, 3.1)
  bell(a, rate, bright * 0.655, 2.4, 5)
  bell(a, rate, bright * 0.81, 3.5, -3)
  filter(a, rate, bright)
  filter(a, rate, bright * 0.79)
  filter(a, rate, bright * 1.23)
  room(a, rate, 0.0014, -0.26)
  room(a, rate, 0.0121, 0.18)
  room(a, rate, 0.0233, -0.12)
}

export function score(rate: number) {
  const n = duration * rate
  let seed = 0x6e6f7661
  const noise = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1
  const mono = () => new Float32Array(n)
  const backing = new Float32Array(n * 2),
    lead = new Float32Array(n * 2),
    arcade = new Float32Array(n * 2)
  // A pick near the bridge and a second pickup give different harmonic notches.
  function string(
    a: Track,
    at: number,
    midi: number,
    length: number,
    gain: number,
    mute = false,
    bend = 0,
    solo = false,
  ) {
    const first = Math.round(at * rate),
      count = Math.round(rate * length),
      freq = pitch(midi)
    const pick = 0.12 + 0.037 * noise(),
      position = 0.21 + 0.024 * noise()
    const harmonics = Math.min(19, Math.floor((rate * 0.39) / freq))
    const coeff = Array.from({ length: harmonics }, (_, j) => {
      const h = j + 1
      return (3.9 * Math.sin(h * pick * Math.PI) * Math.sin(h * position * Math.PI)) / h ** 1.09
    })
    let phase = 0
    const vibrato = solo ? 0.0055 : 0.00075
    for (let j = 0; j < count; j++) {
      const t = j / rate,
        idx = (first + j + n) % n
      const attack = Math.exp(-t * 66)
      const vibr = Math.sin(tau * 5.6 * t) * vibrato * Math.min(1, t * 5)
      phase +=
        ((tau * freq) / rate) * (1 + 0.017 * attack + vibr) * (bend ? 2 ** ((bend * Math.min(1, t / 0.122)) / 12) : 1)
      let sample = 0
      const damping = Math.exp(-t * (mute ? 1.9 : 0.19))
      let power = 1
      for (let k = 0; k < harmonics; k++) {
        const h = k + 1
        sample += coeff[k] * power * Math.sin(phase * h * (1 + 0.000007 * h * h))
        power *= damping
      }
      const gate = Math.min(1, t * 900, ((count - j) / rate) * 68)
      a[idx] += gain * gate * (sample + 0.53 * noise() * attack) * Math.exp(-t * (mute ? 14 : solo ? 0.88 : 1.25))
    }
  }
  // D5 pedal riff, suspended turnaround and a wider open-chord refrain.
  const roots = [38, 38, 41, 43, 38, 38, 41, 36, 34, 41, 36, 38, 34, 41, 36, 33]
  const riff = (bar: number): Hit[] => {
    const r = roots[bar]
    if (bar === 7 || bar === 15)
      return [
        [0, r, 5.5],
        [6, r, 2],
        [8, r, 2],
        [11, r, 1],
        [12, r, 1],
        [14, bar === 7 ? 36 : 37, 1.75],
      ]
    if (bar >= 8)
      return [
        [0, r, 5.7],
        [6, r, 3.7],
        [10, r, 1.8],
        [12, r, 1.8],
        [14, r, 1.82],
      ]
    if (bar % 4 === 3)
      return [
        [0, r, 3.7],
        [4, r, 1],
        [6, r, 3.6],
        [10, 41, 2],
        [12, 40, 1.8],
        [14, 36, 1.6],
      ]
    if (bar % 4 === 2)
      return [
        [0, r, 5.7],
        [6, r, 1.8],
        [8, r, 2],
        [10, r, 1],
        [12, r + 2, 3.7],
      ]
    return [
      [0, r, 2.9],
      [3, r, 1],
      [4, r, 1.5],
      [6, r + 3, 2.6],
      [9, r, 1],
      [10, r, 1.25],
      [12, r + (bar % 2 ? 10 : 5), 2.5],
      [15, r, 1],
    ]
  }

  // Acoustic shells, snare wires, high-passed cymbals and short early reflections.
  function drums(fast: boolean) {
    const kit = mono(),
      metal = mono()
    function hit(at: number, voice: 'kick' | 'snare' | 'tom' | 'hat' | 'open' | 'crash', vel: number, tone = 120) {
      const kick = voice === 'kick',
        snare = voice === 'snare',
        cym = !(kick || snare || voice === 'tom')
      const decay = { kick: 13, snare: 13, tom: 8, hat: 57, open: 9, crash: 2.9 }[voice]
      const first = Math.round((at / 8 + 0.0025 * noise()) * rate)
      let low = 0,
        sheen = 0
      for (let i = 0; i < (rate * 6) / decay; i++) {
        const t = i / rate,
          p = (first + i + n) % n,
          r = noise()
        const env = vel * Math.min(1, t * 1800) * Math.exp(-decay * t)
        low += 0.33 * (r - low)
        sheen += 0.57 * (r - sheen)
        if (cym) {
          metal[p] += env * (r - sheen + 0.14 * Math.sin(tau * 5731 * t) * Math.sin(tau * 3230 * t))
        } else if (kick) {
          kit[p] += env * (Math.sin(tau * (51 * t - 2.25 * Math.exp(-41 * t))) + 0.5 * low * Math.exp(-180 * t))
        } else if (snare) {
          const shell = Math.sin(tau * (183 * t - 0.54 * Math.exp(-90 * t))) + 0.41 * Math.sin(332 * tau * t)
          kit[p] += env * (0.67 * shell * Math.exp(-t * 6) + 0.86 * (r - 0.55 * low) + 0.25 * low)
        } else {
          kit[p] += env * (Math.sin(tau * (tone * t - 0.8 * Math.exp(-t * 46))) + 0.37 * low * Math.exp(-41 * t))
        }
      }
    }
    for (let b = 0; b < 16; b++) {
      const start = b * 16,
        fill = b % 4 === 3
      const kicks = fast ? [0, 3, 4, 8, 11, 12] : b % 2 ? [0, 3, 6, 9, 10, 14] : [0, 3, 6, 8, 10]
      for (const i of kicks) if (!fill || i < 11) hit(start + i, 'kick', i % 4 === 0 ? 0.93 : 0.76)
      for (const i of fast ? [2, 6, 10, 14] : [4, 12]) if (!fill || i < 12) hit(start + i + 0.043, 'snare', 0.68)
      if (!fast && b % 2) hit(start + 7.1, 'snare', 0.14)
      for (let i = 0; i < 16; i += 2) {
        if (fill && i >= 12) break
        hit(start + i, i === 14 || (i === 6 && b > 7) ? 'open' : 'hat', i % 4 ? 0.185 : 0.265)
      }
      if (b % 4 === 0 || b === 10 || b === 14) hit(start, 'crash', 0.304)
      if (fill) {
        hit(start + 12, 'snare', 0.65)
        hit(start + 13, 'tom', 0.5, 158)
        hit(start + 14, 'tom', 0.62, 123)
        hit(start + 15, 'tom', 0.7, 89)
      }
    }
    filter(metal, rate, 3850, true)
    filter(kit, rate, 7600)
    for (let i = 0; i < n; i++) kit[i] = Math.tanh(kit[i] * 1.5) + metal[i] * 1.54
    for (const [t, g] of [
      [0.031, 0.13],
      [0.043, 0.12],
      [0.075, 0.09],
      [0.114, 0.055],
    ])
      room(kit, rate, t, g)
    return kit
  }
  const bass = mono()
  for (let bar = 0; bar < 16; bar++)
    for (const [t, m, l] of riff(bar)) {
      string(bass, bar * 2 + t / 8, m - 12, l * 0.125, 0.87)
    }
  filter(bass, rate, 1100)
  for (let i = 0; i < n; i++) bass[i] = Math.tanh(1.8 * bass[i])

  const kit = drums(false),
    rush = drums(true)
  for (const side of [0, 1]) {
    const guitar = mono(),
      punk = mono()
    for (let bar = 0; bar < 16; bar++) {
      const chords = riff(bar)
      for (const [t, m, l] of chords) {
        const at = bar * 2 + t / 8 + noise() * 0.004 + side * 0.009
        const mute = l < 1.6
        for (const [idx, h] of (mute ? [0, 7] : [0, 7, 12]).entries()) {
          string(guitar, at + idx * 0.003, m + h + noise() * 0.039, l / 8, mute ? 0.72 : 0.81 - idx * 0.13, mute)
        }
      }
      for (let i = 0; i < 16; i += 2) {
        const [, m] = chords.reduce((prev, chord) => (chord[0] <= i ? chord : prev))
        const at = bar * 2 + i / 8 + side * 0.006 + noise() * 0.002
        const mute = bar % 4 < 2 && i % 4 === 2
        for (const h of [0, 7, 12]) string(punk, at + h * 0.0004, m + h + noise() * 0.04, 0.226, 0.7, mute)
      }
    }
    amp(guitar, rate, 4.9, side ? 3380 : 3780)
    amp(punk, rate, 4.2, 4110)
    for (let i = 0; i < n; i++) {
      const j = i * 2 + side
      backing[j] = 0.595 * Math.tanh(0.92 * kit[i] + 0.232 * bass[i] + 0.39 * guitar[i])
      arcade[j] = 0.66 * Math.tanh(0.92 * rush[i] + 0.23 * bass[i] + 0.376 * punk[i])
    }
  }
  const phrases: Hit[][] = [
    [
      [0, 69, 3],
      [3, 72, 1],
      [4, 74, 6],
      [10, 72, 2],
      [12, 69, 2],
      [14, 65, 2],
    ],
    [
      [0, 67, 3, 2],
      [4, 65, 2],
      [6, 62, 5],
      [12, 62, 1],
      [13, 65, 1],
      [14, 67, 2],
    ],
    [
      [0, 69, 6],
      [6, 72, 2],
      [8, 76, 2],
      [10, 74, 2],
      [12, 72, 4],
    ],
    [
      [0, 70, 3],
      [4, 67, 4],
      [8, 65, 2],
      [10, 64, 2],
      [12, 60, 3],
    ],
    [
      [0, 74, 4],
      [4, 72, 2],
      [6, 69, 4],
      [11, 65, 1],
      [12, 69, 3],
    ],
    [
      [0, 72, 2, 2],
      [3, 74, 2],
      [6, 77, 4],
      [10, 76, 1],
      [11, 74, 1],
      [12, 72, 2],
      [14, 69, 2],
    ],
    [
      [0, 72, 5],
      [5, 69, 1],
      [6, 65, 3],
      [10, 67, 2],
      [12, 69, 4],
    ],
    [
      [0, 67, 4],
      [4, 64, 2],
      [6, 62, 2],
      [8, 60, 6],
    ],
    [
      [0, 77, 7],
      [7, 76, 1],
      [8, 74, 5],
      [14, 69, 2],
    ],
    [
      [0, 72, 4, 2],
      [4, 72, 2],
      [6, 69, 8],
    ],
    [
      [0, 67, 2],
      [2, 72, 4],
      [6, 76, 5],
      [11, 74, 1],
      [12, 72, 4],
    ],
    [
      [0, 74, 10],
      [10, 69, 2],
      [12, 72, 2],
      [14, 74, 2],
    ],
    [
      [0, 77, 6],
      [6, 74, 4],
      [10, 72, 4],
      [14, 70, 2],
    ],
    [
      [0, 69, 5],
      [6, 65, 2],
      [8, 69, 3],
      [12, 72, 3],
    ],
    [
      [0, 76, 7],
      [7, 74, 1],
      [8, 72, 3],
      [11, 69, 1],
      [12, 67, 4],
    ],
    [
      [0, 69, 5],
      [6, 67, 1],
      [7, 65, 1],
      [8, 64, 2],
      [10, 61, 2],
      [12, 57, 3],
    ],
  ]
  const melody = mono(),
    harmony = mono()
  for (const [bar, hits] of phrases.entries())
    for (const [t, m, l, bend] of hits) {
      const at = bar * 2 + t / 8 + 0.006 * noise()
      string(melody, at, m, l * 0.124, 0.84, false, bend, true)
      if (bar >= 8) string(harmony, at + 0.016, m - 7, l * 0.12, 0.62, false, bend, true)
    }
  amp(melody, rate, 3.1, 4020)
  amp(harmony, rate, 2.2, 3280)
  for (const s of [0, 1]) {
    const solo = melody.slice()
    for (let i = 0; i < n; i++) solo[i] += harmony[i] * (s ? 0.34 : 0.14)
    room(solo, rate, s ? 0.375 : 0.25, 0.28)
    room(solo, rate, s ? 0.472 : 0.623, 0.15)
    for (let i = 0; i < n; i++) {
      lead[i * 2 + s] = 0.175 * Math.tanh(solo[i] * 1.13)
      arcade[i * 2 + s] += lead[i * 2 + s] * 0.61
    }
  }
  return { backing, lead, arcade }
}
