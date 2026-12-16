import { pack, plain, tile } from './lettering.mjs'

// One backlit folding screen, tinted separately in each alcove.
tile('moon', 544, 896, ['#110e23', '#21172b', '#0c0718'], ({ c, w, h, disc, line, star, rect }) => {
  const light = c.createRadialGradient(272, 327, 95, 272, 327, 465)
  light.addColorStop(0, '#eeeeff')
  light.addColorStop(0.48, '#797087')
  light.addColorStop(1, '#151222')
  rect(0, 0, w, h, light)
  // Layered scallops of a seigaiha wave pattern.
  for (let j = 0; j <= 26; j++) {
    for (let x = (j % 2) * 72; x < w + 72; x += 144) {
      disc(x, 1000 - j * 36, 72, '#160c2511')
      for (let r = 8; r <= 72; r += 9) {
        c.beginPath()
        c.arc(x, 1000 - j * 36, r, Math.PI, 2 * Math.PI)
        c.lineWidth = 1.4
        c.strokeStyle = '#f5eded32'
        c.stroke()
      }
    }
  }
  for (const r of [196, 203, 224]) disc(272, 313, r, '#fff8f0', r === 203 ? 3 : 1)
  const moon = c.createLinearGradient(0, 124, 0, 483)
  moon.addColorStop(0, '#fffbf3')
  moon.addColorStop(1, '#efd6e533')
  disc(272, 313, 187, moon)
  for (let i = 0; i < 36; i++) {
    const x = (Math.sin(i * 7.9) * 0.43 + 0.5) * w
    const y = ((i * 157) % 719) + 60
    star(x, y, i % 5 === 0 ? 11 : 4, 4, 0.18, '#fffeed')
  }
  for (let i = 0; i < 13; i++) {
    const x = i * (w / 12)
    line('#00001550', 2, x, 0, x, h)
    line('#ffffff29', 2, x + 2, 0, x + 2, h)
  }
})

// Centre the ink on a shared baseline and fit long names horizontally.
function lettering(c, parts, x, y, room, ink) {
  const glyphs = []
  const full = Math.max(...parts.map(([, size]) => size))
  let pen = 0,
    ascent = 0,
    descent = 0
  for (const [text, size, track = 0] of parts) {
    c.font = size + 'px ' + plain
    if (size === full) {
      const m = c.measureText(text)
      ascent = Math.max(ascent, m.actualBoundingBoxAscent)
      descent = Math.max(descent, m.actualBoundingBoxDescent)
    }
    for (const g of text) {
      const m = c.measureText(g)
      glyphs.push({ g, size, pen, left: pen - m.actualBoundingBoxLeft, right: pen + m.actualBoundingBoxRight })
      pen += m.width + track
    }
  }
  const left = Math.min(...glyphs.map((g) => g.left)),
    right = Math.max(...glyphs.map((g) => g.right)),
    k = Math.min(1, room / (right - left))
  c.save()
  c.translate(x, y + (ascent - descent) / 2)
  c.scale(k, 1)
  c.translate(-(left + right) / 2, 0)
  c.fillStyle = ink
  c.strokeStyle = ink
  for (const { g, size, pen } of glyphs) {
    c.font = size + 'px ' + plain
    c.lineWidth = size < 50 ? 2.6 : 3.4
    c.strokeText(g, pen, 0)
    c.fillText(g, pen, 0)
  }
  c.restore()
  return (right - left) * k
}

// The maker sits above the product name on each ebony plate.
const cyan = '#5ef2ff',
  coral = '#ff8e76',
  lilac = '#d3b0ff'
for (const [index, [key, maker, name, reading, tint]] of [
  ['risky', 'CHIHAYA', 'リスキー', '', cyan],
  ['yugiri', 'サキニチヤ', '夕霧', '（ゆうぎり）', coral],
  ['suzunari', 'サキニチヤ', '鈴鳴', '（すずなり）', lilac],
  ['tian', 'ブラックドラゴン', '天玄衣', '（テンシェンイー）', cyan],
  ['fairy', 'サキニチヤ', 'メイルドフェアリー', '', coral],
  ['formality', 'CHIHAYA', 'フォーマリティXX', '', lilac],
].entries()) {
  tile(key, 810, 186, ['#1c130f', '#0e0907', '#170f0c'], ({ c, w, h, glow, line, rect }) => {
    // Ebony from a fixed seed, so every run matches: a few broad brown streaks
    // under a fine, gently wavy grain.
    let seed = 1013 + index * 7919
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    function grain(count, widths, inks) {
      for (let i = 0; i < count; i++) {
        const y0 = random() * h,
          amp = 1 + random() * 3,
          freq = 0.003 + random() * 0.006,
          phase = random() * 6.3
        c.beginPath()
        for (let x = -4; x <= w + 24; x += 20) c.lineTo(x, y0 + Math.sin(x * freq + phase) * amp)
        c.lineWidth = widths[0] + random() * widths[1]
        c.strokeStyle = inks[Math.floor(random() * inks.length)]
        c.stroke()
      }
    }
    grain(7, [8, 18], ['#3a24180f', '#00000024'])
    grain(70, [0.6, 1.2], ['#4a30221a', '#0000003a', '#2c1b1222'])
    const sheen = c.createLinearGradient(0, 0, 0, h * 0.5)
    sheen.addColorStop(0, '#ffffff14')
    sheen.addColorStop(1, '#ffffff00')
    rect(0, 0, w, h * 0.5, sheen)

    // Neon rim: a coloured halo around a pale core, with a faint inner line.
    function bevel(inset, cut) {
      const r = w - inset,
        b = h - inset
      c.beginPath()
      c.moveTo(inset + cut, inset)
      c.lineTo(r - cut, inset)
      c.lineTo(r, inset + cut)
      c.lineTo(r, b - cut)
      c.lineTo(r - cut, b)
      c.lineTo(inset + cut, b)
      c.lineTo(inset, b - cut)
      c.lineTo(inset, inset + cut)
      c.closePath()
    }
    glow(tint, 16)
    bevel(9, 12)
    c.strokeStyle = tint
    c.lineWidth = 4
    c.stroke()
    c.stroke()
    glow('transparent', 0)
    c.strokeStyle = '#ffffffc0'
    c.lineWidth = 1.3
    c.stroke()
    bevel(17, 8)
    c.strokeStyle = tint + '70'
    c.lineWidth = 1.2
    c.stroke()

    // Set the maker between two short accent rules.
    const makerY = 50,
      wide = lettering(c, [[maker, 48, /^[A-Z]+$/.test(maker) ? 12 : 6]], w / 2, makerY, 510, tint)
    for (const s of [-1, 1]) {
      const near = w / 2 + s * (wide / 2 + 22),
        far = w / 2 + s * (wide / 2 + 132)
      glow(tint, 6)
      line(tint, 2, near + s * 9, makerY, far, makerY)
      c.beginPath()
      c.moveTo(near, makerY - 5)
      c.lineTo(near + s * 5, makerY)
      c.lineTo(near, makerY + 5)
      c.lineTo(near - s * 5, makerY)
      c.closePath()
      c.fillStyle = tint
      c.fill()
      glow('transparent', 0)
    }

    glow(tint + '44', 6)
    lettering(c, [[name, 80, 4], ...(reading ? [[reading, 46]] : [])], w / 2, 121, 730, '#fffaf2')
    glow('transparent', 0)
  })
}
pack('boutique', 1644)
