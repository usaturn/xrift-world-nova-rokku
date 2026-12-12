import { tile, pack, brush, display, plain, sans } from './lettering.mjs'

const night = '#080e1c',
  white = '#fff4db',
  ice = '#69faff',
  amber = '#ffaf43'
const brands = [
  ['雷鳴', 'RAIMEI', '電解炭酸', '#ff3712', '#ffd743', '#550720'],
  ['無重力', 'ZERO/G', '合成エナジー', '#32e4ff', '#81ffe4', '#043183'],
  ['夜光', 'YAKO', '深煎り珈琲', '#ff2872', '#ffbd6e', '#450653'],
]
for (const [k, [jp, en, drink, color, accent, shadow]] of brands.entries()) {
  tile('head' + k, 960, 128, [night, shadow, night], ({ word, disc, rect, line, rays, glow, c }) => {
    rays(78, 61, 167, 24, color + '52')
    disc(74, 64, 55, night)
    disc(74, 64, 49, accent, 4)
    word('六', 74, 63, 62, 58, white, brush)
    for (let i = 0; i < 14; i++) line(color, 7, 143 + i * 36, 111, 190 + i * 36, 16)
    rect(153, 21, 497, 84, night)
    c.save()
    c.transform(1, 0, -0.2, 1, 0, 0)
    glow(color, 13)
    word(en, 415, 63, 440, 69, white, sans, accent, 1.8)
    c.restore()
    word(drink, 795, 47, 222, 50, accent)
    word('ROKKU     /     0' + (k + 1) + '     •     24H', 796, 98, 223, 16, white, sans)
  })
  tile(
    'side' + k,
    416,
    880,
    [night, shadow, night],
    ({ c, disc, line, rect, rays, word, star, vertical, frame, glow }) => {
      frame(color, 10, 3)
      for (let y = 0; y < 87; y++) line('#9cace41a', 1, 0, 10 * y, 416, 10 * y)
      c.save()
      c.beginPath()
      c.rect(15, 107, 386, 608)
      c.clip()
      rays(277, 389, 570, 34, color + '78', 38)
      disc(269, 391, 177, night)
      for (let j = 0; j < 20; j++) disc(269, 391, 175 - j * 5, j % 3 ? shadow : color, 2)
      disc(269, 391, 99, color)
      if (k === 0) {
        c.beginPath()
        for (let [x, y] of [
          [356, 118],
          [154, 412],
          [257, 393],
          [175, 653],
          [386, 311],
          [284, 343],
        ])
          c.lineTo(x, y)
        c.closePath()
        c.fillStyle = accent
        c.fill()
      } else if (k === 1) {
        c.scale(1, 0.42)
        c.rotate(-0.22)
        disc(74, 957, 146, accent, 18)
      } else {
        disc(267, 386, 81, accent)
        disc(295, 363, 76, night)
        star(297, 377, 58, 4, 0.22, white)
      }
      c.restore()
      rect(24, 20, 368, 69, color)
      word('N◎VA   /   アサクサ六区', 208, 55, 319, 32, night, display)
      glow(color, 16)
      vertical(jp, 125, 138, 530, 172, white, k === 1 ? display : brush)
      glow(color, 0)
      word(en, 206, 752, 338, 56, accent, sans)
      word(drink + '    /    自動販売', 208, 821, 292, 24, white, plain)
    },
  )
}
// Cylindrical wraps: dark flanks leave the central 38% for the readable wordmark.
for (const [i, [jp, en, f, b, a]] of [
  ['雷鳴', 'RAIMEI', white, '#dd2616', '#ffb915'],
  ['零', 'ZERO/G', '#102751', '#68edff', '#0085d7'],
  ['夜光', 'YAKO', white, '#241630', '#ec226b'],
  ['緑茶', 'GREEN TEA', '#124032', '#eee9c4', '#57be6c'],
  ['電撃', 'VOLT', '#ffe438', '#140c29', '#9672ff'],
  ['桃', 'MOMO', white, '#ff6599', '#b02359'],
  ['深煎', 'MOCHA', '#ffe7a1', '#331f16', '#b37136'],
  ['水', 'MIZU', '#063777', '#cfedfe', '#36bffe'],
  ['檸檬', 'LEMON', night, '#ffde21', '#ffd9b5'],
  ['爆音', 'BASS', white, '#12152b', '#f2342b'],
  ['黒', 'BLACK', white, '#151116', '#858395'],
  ['桜', 'SAKURA', white, '#e52f69', '#ff9a32'],
].entries()) {
  tile('can' + i, 240, 200, b, ({ c, rect, line, rays, word, disc, vertical }) => {
    if (i % 3 === 0) rays(116, 120, 250, 17, a + '93')
    if (i % 3 === 1) for (let j = -4; j < 12; j++) line(a, 9, 30 * j, 5, 30 * j - 106, 191)
    if (i % 3 === 2) for (let r = 120; r > 18; r -= 12) disc(120, 92, r, a, 5)
    rect(0, 0, 240, 10, f)
    rect(0, 179, 240, 21, a)
    rect(0, 15, 240, 19, b)
    for (let k = 0; k < 13; k++) rect(191 + k * 2, 53, 1 + (k % 4 === 3), 71, f)
    rect(57, 34, 126, 117, b)
    if (jp.length > 1) vertical(jp, 120, 39, 109, 68, f, i % 2 ? brush : display)
    else word(jp, 120, 93, 86, 87, f, brush, f, 2)
    word(en, 120, 163, 95, 18, f, sans)
    word('TOKYO N◎VA', 120, 26, 93, 13, f, plain)
    const g = c.createLinearGradient(0, 0, 240, 0)
    for (const [x, color] of [
      [0, '#000311da'],
      [0.21, '#00052443'],
      [0.335, '#ffffff73'],
      [0.39, '#fff1'],
      [0.57, '#fff0'],
      [0.76, '#10234060'],
      [0.92, '#000517ca'],
      [1, '#60caff65'],
    ])
      g.addColorStop(x, color)
    rect(0, 0, 240, 200, g)
  })
}
for (const [key, ink, label] of [
  ['cold', ice, 'つめたい'],
  ['hot', '#ff6742', 'あたたかい'],
  ['out', '#ff3154', '売り切れ'],
]) {
  tile(key, 224, 48, '#08121e', ({ rect, word }) => {
    rect(0, 0, 7, 48, ink)
    word(label, 69, 23, 103, 27, ink, display)
    word(key === 'out' ? '×' : key === 'hot' ? '180' : '150', 173, 23, 70, 27, white, sans)
  })
}
tile('terminal', 296, 448, ['#043449', '#051726', night], ({ line, word, disc, rect, frame, glow }) => {
  frame(ice, 6)
  for (let j = 0; j < 14; j++) rect(14 + j * 19, 53, 15, 3, ice)
  word('IANUS', 94, 32, 146, 24, ice, sans)
  word('LINK', 241, 32, 68, 20, amber, sans)
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    line(ice, 2, 148 + 95 * Math.cos(a), 183 + 95 * Math.sin(a), 148 + 103 * Math.cos(a), 183 + 103 * Math.sin(a))
  }
  glow('#12eaff', 12)
  disc(148, 183, 80, ice, 4)
  for (const k of [0, 1, 2]) line(white, 6, 124 + k * 19, 155, 138 + k * 19, 183, 124 + k * 19, 212)
  word('電脳決済', 148, 326, 225, 44, white)
  word('T A P    /    C R E D I T', 148, 377, 229, 14, ice, sans)
  word('オンライン', 148, 414, 140, 16, amber, plain)
})
tile('pickup', 512, 68, night, ({ word, line }) => {
  for (const x of [43, 457])
    for (let k = 0; k < 2; k++) line(amber, 5, x - 17, 16 + k * 19, x, 30 + k * 19, x + 17, 16 + k * 19)
  word('取り出し口', 172, 34, 152, 27, white, plain)
  word('PICK UP', 352, 34, 126, 21, amber, sans)
})
tile('notice', 352, 108, '#f2cb72', ({ rect, line, word }) => {
  for (let j = 0; j < 28; j++) line(night, 6, j * 14 - 8, 10, j * 14 + 1, 1)
  word('高圧注意', 112, 62, 171, 42, night)
  for (let j = 0; j < 27; j++) rect(217 + j * 4, 31, 1 + ((j * 5) % 3), 54, night)
})
tile('serial', 224, 110, '#bcc1bd', ({ word, rect }) => {
  word('六区飲料    /    保守管理', 112, 20, 188, 16, night, plain)
  for (let j = 0; j < 47; j++) rect(19 + j * 4, 38, 1 + ((j * 13) % 3), 35, night)
  word('R K 6    1 0 7 4 2', 112, 91, 178, 14, night, sans)
})
pack('vending', 2048)
