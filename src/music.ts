// Two loops share an eight-bar clock. The street part leaks out of the club.
export function score(rate: number) {
  const backing = new Float32Array(rate * 16)
  const vocal = new Float32Array(backing.length)
  const wave = (cycles: number) => Math.sin(2 * Math.PI * cycles)
  const note = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
  const chords = [
    [38, 57, 60, 65, 69],
    [34, 53, 57, 62, 65],
    [41, 57, 60, 64, 69],
    [36, 55, 59, 62, 67],
  ]
  const hook = [
    69, 72, 74, 0, 76, 0, 77, 76, 72, 0, 69, 65, 0, 67, 69, 0, 72, 0, 77, 76, 72, 69, 0, 67, 64, 67, 0, 72,
    71, 0, 67, 0,
  ]
  let last = 0
  for (let i = 0; i < backing.length; i++) {
    const time = i / rate,
      step = Math.floor(time * 8),
      t = time - step / 8
    const chord = chords[Math.floor(time / 2) % 4]
    const beat = time % 0.5,
      h = time % 0.25
    const kick = wave(49 * beat - 2.4 * Math.exp(-beat * 41)) * Math.exp(-beat * 15)
    const noise = Math.random() * 2 - 1
    const hat = (noise - last) * Math.exp(-h * 58) * (step % 4 === 2 ? 0.075 : 0.03)
    last = noise
    const snare = beat < 0.23 && time % 1 > 0.5 ? (noise + 0.45 * wave(182 * beat)) * Math.exp(-beat * 19) : 0
    const bass = note(chord[0] + (step % 8 === 6 ? 12 : 0)) * h
    const low =
      Math.tanh(1.5 * wave(bass) + 0.43 * wave(2 * bass) + 0.2 * wave(3 * bass)) *
      Math.sin(h * 4 * Math.PI) ** 0.45
    const arp = note(chord[1 + [0, 2, 1, 3, 2, 1, 2, 0][step % 8]]) * t
    const bell =
      wave(arp + 0.16 * wave(arp * 2.01) * Math.exp(-28 * t)) *
      Math.min(1, 250 * t, (0.125 - t) * 90) *
      Math.exp(-t * 14)
    backing[i] = 0.42 * kick + 0.17 * low + 0.11 * snare + hat + 0.08 * bell
    const m = hook[Math.floor(time * 4) % 32]
    if (m) {
      const phase = note(m) * h + 0.032 * wave(5 * h)
      const lead = Math.tanh(1.6 * wave(phase) + 0.6 * wave(2.003 * phase) + 0.35 * wave(3 * phase))
      vocal[i] = lead * 0.13 * Math.min(1, 35 * h, (0.25 - h) * 17) * Math.exp(-2 * h)
    }
  }
  for (const track of [vocal, backing]) {
    const dry = track.slice()
    for (let i = 0; i < track.length; i++) {
      for (let k = 1; k <= 3; k++)
        track[(i + Math.floor(rate * 0.375 * k)) % track.length] +=
          dry[i] * (track === vocal ? 0.42 : 0.19) ** k
    }
  }
  return { backing, vocal }
}
