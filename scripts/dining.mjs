// Pack the original kitchen paintings, food surfaces and in-world printed matter together.
import { loadImage } from '@napi-rs/canvas'
import { join } from 'node:path'
import { tile, pack, brush, sans } from './lettering.mjs'

const root = process.argv[2]
if (!root) throw Error('Pass the directory containing kitchens.png, food.png and stall.png.')
function sheet(image, columns, keys, w, h) {
  const tw = image.width / columns,
    th = image.height / (keys.length / columns)
  for (const [i, key] of keys.entries()) {
    tile(key, w, h, '#180f12', ({ c }) =>
      c.drawImage(image, (i % columns) * tw + 4, Math.floor(i / columns) * th + 4, tw - 8, th - 8, 0, 0, w, h),
    )
  }
}
sheet(await loadImage(join(root, 'kitchens.png')), 2, ['cafe', 'udo', 'soup', 'ramen'], 880, 438)
sheet(
  await loadImage(join(root, 'food.png')),
  3,
  ['noodles', 'stew', 'rice', 'latte', 'beans', 'cake', 'oak', 'fabric', 'iron'],
  352,
  352,
)
const cart = await loadImage(join(root, 'stall.png'))
sheet(cart, 1, ['stall'], 1380, 552)
tile('gift', 316, 102, '#981605', ({ c }) =>
  c.drawImage(cart, cart.width * 0.685, cart.height * 0.092, cart.width * 0.133, cart.height * 0.111, 0, 0, 316, 102),
)

const white = '#fff0ce',
  gold = '#ffc168',
  vermilion = '#b52811'
for (const [name, bg, ink, title, sub, items] of [
  ['kissaten', '#301722', gold, '深煎り珈琲', 'UNIVERSAL  /  LOUNGE', ['ダークネスモカ', '水出し珈琲', '琥珀プリン']],
  [
    'roast',
    '#003939',
    '#86ffdd',
    'UDO COFFEE',
    'ROKKU    06    ROASTERS',
    ['本日の合成豆', 'エスプレッソ', 'カフェラテ'],
  ],
  [
    'lunch',
    '#f8dda2',
    '#912413',
    '本日の定食',
    '小　鉢　・　香　の　物　付',
    ['煮込み定食', '日替り小鉢', 'ごはん大盛'],
  ],
  ['ticket', '#21151e', '#ff643a', 'おしながき', '六　区　製　麺　所', ['合成醤油拉麺', '濃厚味噌拉麺', '味付玉子']],
]) {
  const paper = name === 'lunch'
  tile(name, 336, 428, [bg, paper ? '#fff3c9' : '#091419', bg], ({ frame, line, word, disc }) => {
    frame(ink, 9, 3)
    frame(ink, 15, 1)
    disc(168, 58, 27, ink, 2)
    word(paper ? '飯' : name === 'ticket' ? '麺' : '珈', 168, 57, 39, 38, ink, brush)
    word(title, 168, 121, 254, 46, ink, name === 'roast' ? sans : brush)
    word(sub, 168, 171, 227, 15, ink, sans)
    line(ink, 2, 42, 196, 294, 196)
    items.forEach((label, i) => {
      const y = 243 + i * 60
      word('0' + (i + 1), 52, y, 26, 17, ink, sans)
      word(label, 89 + label.length * 15, y, label.length * 30, 32, paper ? '#38201c' : white, brush)
      line(ink + '80', 1, 40, y + 29, 296, y + 29)
    })
  })
}
for (const [key, text] of [
  ['stewFlag', '煮込定食'],
  ['ramenFlag', '合成拉麺'],
  ['cartFlag', 'ニンキョウ焼き'],
]) {
  const blue = key === 'stewFlag'
  const w = 160 * text.length
  tile(
    key,
    w,
    192,
    blue ? ['#0b1522', '#253d5b', '#0e2138'] : ['#4f0e11', '#bd2a13', '#7c120f'],
    ({ word, rect, line, disc }) => {
      for (let x = 0; x < w; x++) {
        const t = Math.sin(x * 0.074) + 0.56 * Math.cos(x * 0.18) + 0.46 * Math.sin(x * 0.027)
        rect(x, 0, 1, 192, t > 0 ? 'rgba(255,152,118,' + t * 0.085 + ')' : 'rgba(0,0,20,' + -t * 0.22 + ')')
      }
      for (let i = 0; i < text.length; i++) {
        const x = 80 + 160 * i
        disc(x, 94, 65, '#ffe19b42', 1.8)
        word(text[i], x, 96, 110, 114, white, brush, '#352124', 1)
      }
      for (const y of [14, 173, 179]) line('#ffcc8899', 2, 0, y, w, y)
    },
  )
}
tile('paper', 244, 384, ['#cd3d11', '#ffae45', '#ff7122', '#99191c'], ({ word, disc, line }) => {
  for (let y = 2; y < 384; y += 14) line('#3d0a0a88', 3, 0, y, 244, y)
  disc(122, 192, 103, '#ffe39b', 4)
  disc(122, 192, 94, '#ffe39b', 1.5)
  word('焼', 122, 190, 157, 164, '#371418', brush)
})
tile('seal', 260, 260, ['#b11218', '#66131b'], ({ disc, word, frame }) => {
  frame(gold, 10, 3)
  disc(130, 130, 98, white, 4)
  word('六', 130, 131, 164, 148, white, brush)
})
tile('dial', 160, 160, '#120f1a', ({ line, disc, word }) => {
  disc(80, 80, 77, '#dbc794')
  disc(80, 80, 71, '#251d1d')
  disc(80, 80, 66, '#f4ebca')
  for (let i = -12; i <= 12; i++) {
    const a = i * 0.187
    const point = (r) => [80 + Math.sin(a) * r, 80 - Math.cos(a) * r]
    line(i > 7 ? vermilion : '#41211c', 3, ...point(i % 3 === 0 ? 44 : 52), ...point(59))
  }
  word('BAR', 80, 110, 46, 13, '#41211c', sans)
  line(vermilion, 5, 72, 92, 105, 37)
  disc(80, 80, 7, '#301319')
})
tile('screen', 352, 128, ['#062333', '#041018'], ({ line, word, rect }) => {
  for (let i = 0; i < 14; i++) rect(172 + i * 12, 89 - i * 3, 9, 14 + i * 3, i < 11 ? '#43ffe2' : '#ff8542')
  for (let j = 0; j < 128; j += 4) line('#11667755', 1, 0, j, 352, j)
  word('THERMAL    /    RK-06', 177, 24, 303, 16, '#65ffe2', sans)
  word('186°', 84, 80, 118, 45, '#ffad52', sans)
})
tile('sleeve', 304, 128, ['#095b58', '#003836'], ({ word, rect }) => {
  for (const y of [10, 116]) rect(0, y, 304, 2, gold)
  word('UDO', 152, 53, 160, 45, white, sans)
  word('R O A S T E R S', 152, 94, 158, 13, gold, sans)
})
tile('porcelain', 288, 48, '#ffeeca', ({ line, rect }) => {
  const red = '#a72d16'
  for (let j = 0; j < 9; j++) {
    const x = j * 32
    line(red, 4, x, 38, x, 10, x + 23, 10, x + 23, 29, x + 10, 29, x + 10, 18, x + 15, 18)
  }
  for (const y of [1, 38]) rect(0, y, 288, 3, red)
})
pack('dining', 2048)
