import { loadImage } from '@napi-rs/canvas'
import { join } from 'node:path'
import { tile, pack, brush, sans, plain } from './lettering.mjs'

const source = process.argv[2]
if (!source) throw Error('Pass the directory with rooms.png and materials.png')
async function slices(file, columns, keys, w, h) {
  const bitmap = await loadImage(join(source, file + '.png'))
  const width = bitmap.width / columns,
    height = (bitmap.height * columns) / keys.length
  keys.forEach((key, i) =>
    tile(key, w, h, '#14121b', ({ c }) => {
      c.drawImage(
        bitmap,
        (i % columns) * width + 4,
        Math.floor(i / columns) * height + 4,
        width - 8,
        height - 8,
        0,
        0,
        w,
        h,
      )
    }),
  )
}
await slices('rooms', 2, ['records', 'arcade', 'change', 'stage'], 880, 438)
await slices(
  'materials',
  4,
  [
    'dawn',
    'skull',
    'koi',
    'bolt',
    'eclipse',
    'mind',
    'spiral',
    'night',
    'metal',
    'concrete',
    'box',
    'mesh',
    'carving',
    'roof',
    'office',
    'console',
  ],
  300,
  300,
)

const milk = '#fff1bd',
  gold = '#ffb84b',
  pink = '#ff2872',
  cyan = '#61ffff',
  night = '#091125',
  red = '#b71c31'
tile('hanayashiki', 838, 218, ['#450f23', '#ba2034', '#5d0b24'], ({ disc, rays, word, line, frame, star }) => {
  frame(gold, 6, 5)
  frame('#fda346', 16, 2)
  for (const x of [91, 747]) {
    rays(x, 109, 70, 18, '#f5804035')
    star(x, 109, 59, 5, 0.56, gold)
    disc(x, 109, 18, red)
    disc(x, 109, 10, milk)
  }
  word('花やしき', 419, 93, 479, 117, milk, brush, '#310b1c', 4)
  word('H A N A Y A S H I K I', 419, 179, 336, 20, gold, sans)
  for (const x of [153, 545]) line(gold, 2, x, 178, x + 140, 178)
})
tile('ticket', 360, 96, '#19313d', ({ frame, word }) => {
  frame(gold, 4, 3)
  word('きっぷ売場', 180, 36, 254, 43, milk, brush)
  word('T I C K E T S', 180, 74, 165, 12, gold, sans)
})
tile('lantern', 188, 238, ['#871a18', '#ff6133', '#ff9b49', '#fa4b22', '#821618'], ({ line, word, disc }) => {
  for (let y = 6; y < 238; y += 10) line('#48120780', 2, 0, y, 188, y)
  disc(94, 119, 72, milk, 3)
  word('花', 94, 118, 110, 119, milk, brush)
})
tile('rates', 504, 548, night, ({ word, line, rect, frame }) => {
  frame('#a78e65', 5, 2)
  rect(12, 12, 480, 84, gold)
  word('カッパー両替', 250, 52, 332, 45, night)
  for (const [i, label] of ['通 貨', '買取', '売渡'].entries()) word(label, 90 + 160 * i, 136, 89, 24, milk, plain)
  const rows = [
    ['JPY', '100', '105'],
    ['USD', '142', '149'],
    ['CNY', '019', '021'],
    ['EUR', '153', '161'],
    ['HKD', '018', '020'],
  ]
  rows.forEach(([label, buy, sell], i) => {
    const y = 199 + i * 64
    if (i % 2 === 0) rect(13, y - 29, 478, 58, '#1d2e41')
    word(label, 89, y, 99, 29, milk, sans)
    word(buy, 251, y, 92, 34, cyan, sans)
    word(sell, 409, y, 92, 34, gold, sans)
  })
  line(gold, 2, 27, 491, 477, 491)
  word('ROKKU    /    CASH  EXCHANGE', 252, 516, 393, 15, milk, sans)
})
tile('cash', 344, 172, ['#364439', '#ccb680', '#3f4230'], ({ word, disc, rect, frame }) => {
  frame('#181d19', 7, 3)
  for (let i = 0; i < 25; i++) disc(133 + i * 3, 85, 59, '#ded49f77', 1)
  disc(172, 86, 62, '#263833')
  word('六', 172, 84, 101, 93, milk, brush)
  for (const x of [25, 274]) {
    rect(x, 17, 43, 135, '#9a4424')
    word('06', x + 21, 88, 33, 29, milk, sans)
  }
})
tile('window', 504, 96, [gold, milk], ({ rect, word }) => {
  rect(8, 8, 101, 80, night)
  word('窓口', 59, 48, 80, 38, gold)
  word('両替・換金', 260, 42, 234, 44, night)
  word('C O P P E R     /     0 6', 253, 78, 175, 11, night, sans)
  word('⇄', 434, 48, 78, 50, night, plain)
})
for (const [key, number, name] of [
  ['buy', '01', '買取'],
  ['sell', '02', '売渡'],
]) {
  tile(key, 356, 170, '#17232b', ({ rect, word, line, disc }) => {
    word(name, 193, 72, 193, 63, milk)
    word(number, 70, 73, 82, 66, cyan, sans)
    rect(293, 44, 26, 55, cyan)
    line('#ae8058', 2, 21, 121, 335, 121)
    word('C O P P E R   /   E X C H A N G E', 178, 143, 239, 13, gold, sans)
    for (const x of [10, 346]) for (const y of [10, 160]) disc(x, y, 5, '#d0ccb5')
  })
}
tile('count', 324, 62, night, ({ word }) => {
  word('COUNT', 63, 31, 101, 23, milk, sans)
  word('000128', 233, 31, 159, 34, cyan, sans)
})
for (const [name, wording, ink, back] of [
  ['road', 'NIGHT SHIFT', milk, pink],
  ['beat', 'BEAT / LOOP', cyan, '#304fd3'],
  ['stars', 'SOLAR DIVE', gold, '#8b26d5'],
  ['pulse', 'PULSE 88', milk, '#008e9d'],
  ['burgl', 'BURGLAR', gold, red],
  ['newlp', '新 譜 入 荷', milk, red],
  ['listen', '試 聴 盤', milk, red],
  ['mix', 'REVERB', pink, '#102647'],
]) {
  tile(name, 384, 86, [back, '#101831'], ({ word, line, star }) => {
    for (let j = 0; j < 17; j++) line(back, 4, j * 25 - 21, 82, j * 25 + 11, 4)
    for (const x of [28, 356]) star(x, 43, 17, 4, 0.43, ink)
    word(wording, 192, 43, 267, 43, ink, /^[A-Z]/.test(wording) ? sans : undefined, '#311834', 3)
  })
}
for (let i = 0; i < 6; i++) {
  tile('pole' + i, 142, 243, ['#d3d9d1', '#a5b4b0'], ({ word, frame, rect, line }) => {
    frame('#182637', 5, 3)
    rect(10, 10, 122, 62, '#243647')
    word('六区', 71, 41, 96, 43, milk, brush)
    word('0' + (i + 1), 71, 120, 99, 70, night, sans)
    for (let j = 0; j < 24; j++) rect(19 + j * 4.39, 169, 1 + ((j * 7) % 3), 32, night)
    line(night, 2, 16, 209, 126, 209)
    word(i < 3 ? 'W    /    RK' : 'E    /    RK', 71, 221, 92, 10, night, sans)
  })
}
for (let j = 0; j < 4; j++) {
  tile('link' + j, 328, 98, ['#072536', '#0c1024'], ({ word, disc, line, frame }) => {
    const hue = j % 2 ? cyan : pink
    frame(hue, 5, 2)
    disc(44, 49, 20, hue, 3)
    disc(44, 49, 10, hue)
    word('GHOST   0' + (j + 1), 183, 38, 194, 32, hue, sans)
    for (let i = 0; i < 12; i++) line(hue, 3, 90 + 16 * i, 71, 98 + 16 * i, 71)
  })
}
pack('frontage', 2048)
