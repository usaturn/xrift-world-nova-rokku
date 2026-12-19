// Run with node scripts/graffiti.mjs. The ink is independent of the metal beneath it.
import { createCanvas, Path2D } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

// Hand-lettered centre lines in a 100-unit square. Use a finer nib for dense kanji.
const strokes = {
  こ: 'M23 25 Q51 18 77 23 L59 33 M24 61 Q1 90 83 77',
  の: 'M46 24 C48 53 13 107 12 60 C11 25 67 4 84 38 Q101 71 57 88',
  店: 'M43 5 L56 14 M16 20 Q51 20 91 14 M19 21 Q22 69 5 88 M55 25 L52 60 M54 42 L84 36 M33 60 L37 92 M34 62 L81 56 L77 90 M38 86 L76 82',
  裏: 'M44 4 L53 11 M11 17 L90 11 M24 25 L28 50 M25 26 L78 21 L76 46 L28 49 M27 38 L76 33 M51 24 L51 62 M23 58 L79 53 M8 68 L93 60 M43 66 Q28 78 7 84 M34 75 L34 94 L53 85 M55 67 Q68 82 93 90 M80 65 L69 74',
  技: 'M7 34 L38 26 M24 7 L23 91 L12 82 M6 64 L38 45 M42 29 L91 21 M65 5 L61 46 M43 48 L80 41 Q75 72 39 93 M48 57 Q61 75 94 89',
  な: 'M9 34 Q30 32 49 24 M33 8 Q25 50 9 66 M61 24 L85 34 L74 36 M62 46 Q64 66 63 78 C58 102 21 84 39 72 Q53 62 89 79',
  ら: 'M39 9 L65 20 L52 24 M27 30 L20 60 C83 9 111 79 42 91',
  以: 'M15 12 L15 72 L44 52 M37 20 L53 37 M81 6 Q82 67 36 93 M68 63 L94 87',
  外: 'M29 7 Q26 30 6 52 M22 30 L50 23 Q44 64 12 91 M23 44 L37 56 M66 8 L64 93 M64 35 Q75 49 94 56',
  で: 'M8 32 L86 16 C42 29 25 75 68 85 M66 39 L76 51 M80 33 L89 44',
  聞: 'M10 14 L9 93 M11 15 L41 11 L39 37 L10 40 M11 28 L40 24 M57 10 L58 36 M58 12 L90 8 L89 91 L78 85 M59 24 L87 21 M61 36 L88 33 M24 49 L75 44 M34 48 L33 78 M64 46 L63 88 M35 58 L62 55 M34 68 L63 64 M21 82 L76 72',
  き: 'M19 33 L71 20 M17 55 L82 36 M39 6 Q52 39 73 63 L53 61 M25 69 Q11 94 68 87',
  星: 'M26 11 L28 44 M26 12 L76 7 L73 39 L28 43 M29 28 L73 23 M25 51 L11 71 M24 61 L84 52 M53 44 L51 86 M27 75 L76 68 M7 91 L93 83',
  は: 'M18 15 Q5 59 16 85 L25 63 M37 42 Q63 38 88 30 M62 10 Q68 47 68 75 C63 100 26 87 38 74 Q49 62 91 79',
  浮: 'M12 11 L24 19 M6 38 L19 44 M9 85 L25 60 M35 18 L85 6 M35 28 L43 39 M55 24 L61 34 M84 20 L72 36 M38 50 L83 42 L61 60 Q72 82 59 94 L48 86 M27 70 L93 60',
  気: 'M30 5 Q24 23 8 39 M26 22 L84 13 M31 35 L74 28 M15 50 L75 42 Q69 80 90 92 L94 73 M54 52 Q37 77 11 90 M21 61 L59 85',
  者: 'M13 29 L69 21 M43 7 L42 43 M6 51 L91 40 M83 8 Q56 53 6 71 M33 60 L33 94 M34 61 L78 55 L75 90 M35 75 L75 69 M34 90 L76 85',
  が: 'M8 41 C46 24 63 24 44 76 Q41 89 28 75 M35 11 Q27 62 9 83 M65 35 L84 56 L75 57 M68 14 L77 24 M82 9 L91 19',
  嫌: 'M25 9 L10 64 L38 78 M4 39 L35 30 Q32 74 6 92 M49 5 L55 14 M78 4 L70 16 M39 23 L92 16 M43 37 L85 31 L85 58 L39 64 M35 52 L96 44 M56 22 L54 94 M72 19 L70 92 M52 65 L32 89 M73 61 L95 84',
  い: 'M14 22 C11 59 27 87 35 73 L44 54 M65 25 Q84 38 87 61',
  し: 'M32 11 C32 42 11 113 80 72 L91 60',
  ぜ: 'M6 51 Q46 39 93 31 M63 11 Q65 66 49 56 M26 24 Q26 68 32 77 Q39 88 79 79 M75 9 L81 20 M87 5 L94 16',
  余: 'M47 5 Q32 32 5 47 M47 12 Q65 31 94 37 M29 41 L69 34 M15 61 L86 51 M51 39 L49 93 L36 86 M29 68 L9 86 M68 65 L88 80',
  計: 'M16 9 L29 15 M4 31 L40 24 M10 44 L34 39 M12 57 L33 53 M10 69 L13 92 M12 69 L35 65 L34 86 L14 90 M42 44 L94 34 M67 6 L66 94',
  灯: 'M8 31 L10 51 M29 9 Q31 74 6 91 M44 26 L30 43 M26 62 L46 79 M44 21 L94 14 M72 20 L70 91 L55 82',
  り: 'M28 14 Q19 37 24 56 L36 37 M67 9 C73 47 71 74 39 92',
  消: 'M13 10 L25 18 M5 37 L20 45 M8 87 L24 59 M37 16 L46 30 M60 6 L59 39 M87 10 L74 29 M38 41 L35 93 M38 43 L83 35 L83 92 L72 85 M39 59 L81 51 M38 75 L81 67',
  と: 'M33 10 Q36 34 47 45 M78 27 C10 54 3 97 86 79',
  '、': 'M9 65 L29 85',
  '。': 'M30 76 C30 57 5 64 8 79 Q14 95 30 76',
}

const sheet = createCanvas(1280, 1024)
const ctx = sheet.getContext('2d')
let seed = 7
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function draw(path, ink, nib) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.lineWidth = nib
  ctx.stroke(new Path2D(path))
}
const chalk = '#ffeacb', pink = '#ff625f', mint = '#aaffea', gold = '#ffcb48'
function letter(char, x, y, size, color) {
  if (!strokes[char]) throw new Error('Missing graffiti strokes for ' + char)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate((rand() - 0.5) * 0.19)
  const scale = size * (0.96 + rand() * 0.09) / 100
  ctx.transform(scale, -0.07 * scale, -0.11 * scale, scale, -45 * scale, -45 * scale)
  const nib = /[聞嫌裏浮消]/.test(char) ? 7 : /[一-龠]/.test(char) ? 8 : 10
  draw(strokes[char], color, nib)
  ctx.restore()
}

function splatter(x, y, radius, ink) {
  ctx.fillStyle = ink
  for (let i = 0; i < 53; i++) {
    const angle = rand() * Math.PI * 2
    const r = Math.sqrt(rand()) * radius
    ctx.beginPath()
    ctx.arc(x + r * Math.cos(angle), y + r * Math.sin(angle), 0.5 + 2.6 * rand() ** 4, 0, Math.PI * 2)
    ctx.fill()
  }
}

function pillar() {
  // Vertical lines, read right to left. Leave room for the metal trim at the foot.
  function vertical(line, x, y) {
    for (const [i, char] of [...line].entries()) {
      const mark = char === '、' || char === '。'
      letter(char, x + (mark ? 40 : 0) + 6 * rand() - 3, y + 62 * i - (mark ? 34 : 0), 61, '裏技'.includes(char) ? pink : chalk)
    }
  }
  vertical('この店の裏技なら、', 121, 324)
  vertical('この店以外で聞きな。', 54, 397)
  // A crooked crown, a skull with a missing eye and a paint run.
  splatter(82, 223, 57, pink)
  draw('M39 209 L28 161 L61 180 L68 137 L92 174 L128 144 L117 190 Z', pink, 7)
  draw('M44 251 C6 219 104 179 133 223 Q148 246 117 255 L116 274 L63 285 L58 258 Z', chalk, 7)
  draw('M53 225 L75 243 M72 220 L54 246 M103 219 Q130 227 104 237 Q88 233 103 219 M76 267 L80 280 M95 265 L96 277', chalk, 6)
  draw('M126 191 L130 210 M39 206 L43 277 M155 533 Q148 610 151 666 M146 620 L145 656', pink, 3)
  draw('M73 363 Q45 344 33 353 L48 340 M33 353 L50 362', pink, 5)
  draw('M145 862 Q139 922 96 944 L111 914 M96 944 L139 940', pink, 6)
}
function station() {
  ctx.translate(99, 848)
  ctx.rotate(-0.105)
  ctx.scale(0.89, 0.94)
  ctx.translate(0, -805)
  splatter(155, 277, 119, gold)
  splatter(1085, 515, 81, mint)
  // Echo the stars inlaid in the wet pavement.
  draw('M84 404 L152 209 L211 397 L44 278 L246 297 L77 406 M157 208 L208 381 M67 283 L233 299', gold, 10)
  draw('M85 403 L79 496 M212 397 L213 422 M102 362 L96 412 M137 204 L113 176 M163 189 L168 146 M197 221 L232 185', gold, 4)
  const line = (text, x, y, ink) => {
    for (const [i, char] of [...text].entries()) {
      letter(char, x + i * 83, y - 10 * Math.sin(i * 0.58) + rand() * 9, 80, ink)
    }
  }
  line('星は浮気者が嫌いらしいぜ。', 283, 344, mint)
  line('余計な灯りは消しときな。', 229, 480, chalk)
  draw('M435 402 Q561 382 680 394 L582 402 M103 576 Q531 499 1098 561 L868 569', gold, 7)
  draw('M802 558 L793 662 M812 560 L810 592 M407 539 L399 580', gold, 3)
  draw('M1160 535 L1202 484 L1234 514 M1183 512 L1202 552 L1246 501 M1154 422 L1167 463 M1180 441 L1191 417', mint, 6)
}

// Pack the long column sideways, with the station's waist-high wall below it.
ctx.save()
ctx.translate(1280, 0)
ctx.rotate(Math.PI / 2)
pillar()
ctx.restore()
ctx.save()
ctx.translate(0, 176)
station()
ctx.restore()

// Break up the paint like a dry marker on rough metal.
ctx.globalCompositeOperation = 'destination-out'
for (let i = 0; i < 47000; i++) {
  ctx.fillStyle = 'rgba(0,0,0,' + (0.16 + 0.72 * rand()) + ')'
  ctx.fillRect(rand() * sheet.width, rand() * sheet.height, 0.7 + rand() * 1.9, 0.5 + rand() ** 3 * 4)
}
writeFileSync('public/graffiti.webp', sheet.toBuffer('image/webp', 94))
