import { tile, campaigns, pack, brush, sans, plain, display } from './lettering.mjs'
const teal = '#52fff7',
  gold = '#ffd477',
  red = '#d91f27',
  pink = '#ff4790',
  paper = '#fff0c7',
  ice = '#dfffff',
  ink = '#131420',
  night = '#07162d'

// The proscenium faces the river. Graduated lacquer, theatre lamps and paired folding fans.
tile(
  'gate',
  1280,
  256,
  ['#3b0918', '#ab1427', '#67102c', '#30081c'],
  ({ c, word, disc, frame, line, glow, rays, star }) => {
    for (const x of [108, 1172]) {
      rays(x, 128, 205, 44, '#ff8f3f1d')
      disc(x, 128, 82, '#370f22')
      disc(x, 128, 80, '#ff724b', 4)
      disc(x, 128, 72, gold, 2)
      rays(x, 128, 65, 16, '#c44632', 24)
      star(x, 128, 60, 8, 0.53, gold)
      disc(x, 128, 30, '#a61225')
      disc(x, 128, 23, paper, 5)
      disc(x, 128, 11, gold)
    }
    frame('#f45135', 7, 5)
    frame('#ffba6d', 25, 2)
    glow('#ff3714', 10)
    for (let i = 0; i < 49; i++) for (let y of [16, 240]) disc(16 + 26 * i, y, 4.6, paper)
    for (let x of [16, 1264]) for (let i = 1; i < 9; i++) disc(x, 16 + 22.4 * i, 4.6, paper)
    for (const [title, x, w, h] of [
      ['アサクサ', 477, 514, 99],
      ['六区', 915, 309, 137],
    ]) {
      word(title, x + 3, 121, w, h, '#550616', display, '#370715', 12)
      glow('#ff491f', 18)
      word(title, x, 114, w, h, paper, display, '#ff6237', 4)
      glow('#ff4716', 5)
    }
    for (let x of [222, 855]) for (let i = 0; i < 3; i++) line(gold, 2, x, 203 + i * 6, x + 203, 203 + i * 6)
    word('R O K K U    •    T O K Y O    N ◎ V A', 640, 209, 377, 20, gold, plain)
  },
)

tile('station', 816, 240, '#d4fbff', ({ rect, disc, line, word }) => {
  rect(0, 0, 210, 240, '#07419a')
  rect(0, 220, 816, 20, '#04accc')
  disc(105, 109, 77, ice, 11)
  line(teal, 20, 104, 58, 104, 153)
  line(teal, 17, 63, 116, 104, 157, 145, 116)
  word('リニア', 414, 90, 329, 96, night)
  rect(611, 33, 176, 115, night)
  word('地下鉄', 698, 90, 146, 47, ice)
  word('LINEAR', 331, 182, 171, 25, '#0e4b92', sans)
  word('地下連絡口', 663, 181, 243, 30, night, plain)
})
tile('food', 800, 200, ['#efad4d', '#fff2bf', '#ffda7a'], ({ word, disc, frame, line, vertical, rays }) => {
  rays(56, 105, 190, 28, '#ed471624')
  frame('#491e18', 8, 5)
  frame('#a33a1a', 16, 1)
  disc(91, 101, 64, '#b91f19')
  vertical('名物', 91, 42, 118, 54, paper, brush)
  for (const x of [266, 461, 656]) line('#cc6a2626', 26, x, 20, x - 67, 184)
  word('ニンキョウ焼き', 470, 108, 585, 99, '#f89339', brush, '#eb7f20', 7)
  word('ニンキョウ焼き', 470, 102, 585, 99, '#2f1014', brush, '#3f160b', 3)
})
tile('flavours', 960, 144, ['#3e100b', '#a41e10', '#5c1310'], ({ word, disc, rect, line }) => {
  for (const y of [8, 136]) line('#fb9929', 5, 0, y, 960, y)
  word('焼きたて', 126, 73, 197, 68, gold, brush)
  for (const [i, name] of ['天然あん', '合成カレー', '電撃ミント'].entries()) {
    const x = 266 + 228 * i
    rect(x - 17, 28, 2, 88, '#f2ad53')
    disc(x + 15, 72, 23, '#ffdd9a', 3)
    word('六', x + 15, 72, 26, 23, paper, brush)
    word(name, x + 118, 73, 138, 42, paper)
  }
})
tile('stream', 840, 184, ['#001831', '#1a153c', '#040f24'], ({ c, rect, word, glow }) => {
  for (let i = 0; i < 49; i++) {
    const d = 8 + 60 * (0.5 + 0.5 * Math.sin(i * 2.13)) ** 2
    rect(i * 17, 91 - d, 11, d * 2, i % 3 ? '#03505f' : '#115177')
  }
  c.transform(1, 0, -0.21, 1, 20, 0)
  glow('#02ebfa', 19)
  word('STREAM', 411, 79, 682, 103, ice, sans, '#08cde8', 4)
  glow('#ff0069', 8)
  word('L I V E   H O U S E    /    ア サ ク サ', 411, 155, 412, 18, pink, plain)
})
tile('records', 792, 176, '#f25125', ({ disc, word, rect, line }) => {
  for (let r = 123; r > 24; r -= 5) disc(104, 95, r, r % 2 ? '#221826' : '#322944')
  disc(104, 95, 40, '#ffc329')
  disc(104, 95, 10, ink)
  for (let i = 0; i < 3; i++) line(ink, 5, 227, 31 + 9 * i, 760, 31 + 9 * i)
  rect(405, 21, 262, 35, ink)
  word('音盤・買取・試聴', 536, 39, 227, 21, paper, plain)
  word('BURGLAR', 498, 107, 533, 83, ink, sans)
})
tile('arcade', 792, 176, '#201345', ({ rect, word, glow, star }) => {
  for (let i = 0; i < 25; i++)
    for (let j = 0; j < 5; j++) rect(32 * i, 6 + j * 34, 28, 29, (j + i) % 2 ? '#332468' : '#211454')
  for (let x of [55, 737]) star(x, 88, 43, 4, 0.36, pink)
  glow('#ec2471', 12)
  word('ハーポドライブ', 396, 71, 585, 73, '#ff4295', display, '#041845', 11)
  word('ハーポドライブ', 391, 64, 585, 73, '#ffec4b')
  word('G A M E    C E N T E R     +     2 4 H', 400, 140, 470, 25, teal, sans)
})
tile('cafe', 792, 176, ['#301515', '#66283b', '#210d1b'], ({ c, word, disc, line, frame }) => {
  frame('#f8b757', 9, 2)
  disc(99, 88, 61, gold, 3)
  c.save()
  c.translate(99, 88)
  c.rotate(0.54)
  c.scale(0.68, 1)
  disc(0, 0, 49, '#eeb372')
  line('#431732', 10, 4, -52, -9, -22, -4, 0, 9, 27, 2, 52)
  c.restore()
  word('ダークネスモカ', 465, 66, 539, 74, paper, brush)
  word('ユニバーサルラウンジ   ／   深い香りに、夜をほどく。', 465, 132, 524, 22, gold, plain)
})
tile('udo', 792, 176, '#005851', ({ word, disc, rect, frame }) => {
  frame('#ebc78c', 10, 3)
  disc(682, 88, 64, paper)
  word('珈', 681, 89, 86, 80, '#153129', brush)
  word('UDO COFFEE', 310, 74, 518, 73, paper, sans)
  rect(49, 124, 525, 3, '#ffa65d')
  word('自 家 焙 煎     ◆     本 日 は 合 成 豆', 308, 145, 414, 17, paper, plain)
})
tile('eye', 792, 176, ['#d5fff5', '#66ddd9'], ({ word, c, disc, line }) => {
  for (let i = 0; i < 9; i++) line('#09667c', 2, 0, 28 + i * 15, 119 - i * 5, 28 + i * 15)
  c.save()
  c.translate(135, 87)
  c.scale(1.6, 1)
  disc(0, 0, 69, night)
  disc(0, 0, 58, '#fff9e8')
  c.restore()
  disc(135, 87, 52, '#346b99')
  disc(135, 87, 35, night)
  disc(117, 71, 12, '#faffff')
  disc(157, 105, 7, teal)
  word('サイバーアイ', 510, 67, 479, 80, night)
  word('暗視対応    ｜    深夜の眼球調整    ｜    六区店', 507, 139, 472, 24, '#06305d', plain)
})
tile('soup', 792, 176, '#a5281a', ({ word, rect, disc, rays }) => {
  rays(36, 88, 337, 16, '#bc4025')
  disc(91, 88, 70, '#371319')
  disc(91, 88, 62, paper, 2)
  word('飯', 90, 88, 95, 86, paper, brush)
  word('タタラ煮込み', 463, 69, 531, 83, paper, brush, '#ffecbd', 2)
  rect(194, 121, 541, 37, '#351311')
  word('中身は聞くな。   タタラ街より、今夜も一鍋。', 461, 139, 471, 24, gold, plain)
})
tile('ramen', 792, 176, '#ffdfa1', ({ word, rect, vertical }) => {
  for (const x of [0, 709]) rect(x, 0, 83, 176, '#c81e13')
  vertical('味噌', 43, 18, 139, 50, paper, brush)
  vertical('醤油', 749, 18, 139, 50, paper, brush)
  word('合成拉麺', 395, 90, 527, 125, '#1e1712', brush, '#32150a', 2)
})
tile('shop', 792, 192, ['#610862', '#e62885', '#790660'], ({ c, word, star }) => {
  for (let i = 0; i < 9; i++) star(i * 92 + 22, 18 + (i % 2) * 150, 39, 4, 0.26, '#ff8fe7')
  c.transform(1, 0, -0.1, 1, 10, 0)
  word('電脳服飾', 349, 89, 481, 104, '#fff5ff', display, '#602076', 5)
  word('試着無料', 678, 74, 136, 32, paper)
  word('WEB ONLY', 678, 119, 126, 17, ice, sans)
})
tile('rent', 612, 192, '#dbd3b9', ({ word, line, frame, rect }) => {
  frame('#90201a', 7, 4)
  word('貸店舗', 208, 97, 318, 110, '#b12722')
  line('#502422', 2, 393, 25, 393, 167)
  word('入居者募集', 495, 64, 163, 35, ink, plain)
  rect(416, 100, 155, 49, ink)
  word('藤咲不動産', 493, 125, 137, 25, paper, plain)
})
tile('change', 792, 176, '#ffce28', ({ word, rect, line, disc }) => {
  rect(0, 0, 161, 176, ink)
  disc(81, 88, 61, gold, 4)
  word('¥', 81, 88, 72, 81, gold, sans)
  word('カッパー両替', 474, 67, 528, 72, ink)
  for (const s of [-1, 1]) {
    const x = 473 + s * 202
    line(ink, 6, x - 53, 133, x + 53, 133)
    line(ink, 6, x + s * 29, 117, x + s * 53, 133, x + s * 29, 149)
  }
  word('EXCHANGE', 471, 134, 210, 24, ink, sans)
})

// Navigation and safety signs stay legible even with the network switched off.
tile('park', 644, 198, '#321b22', ({ word, frame, disc }) => {
  frame(gold, 7)
  frame(gold, 16, 1)
  disc(102, 97, 65, red)
  word('寺', 104, 99, 83, 90, paper, brush)
  word('浅草寺', 387, 74, 335, 82, paper, brush)
  word('参道方面   ｜   SENSO-JI', 395, 147, 321, 25, gold, plain)
})
tile('temple', 792, 176, '#17435b', ({ word, disc, line }) => {
  disc(84, 88, 59, paper)
  line('#17435b', 14, 84, 124, 84, 53)
  line('#17435b', 14, 53, 83, 84, 53, 115, 83)
  word('浅草寺  参道方面', 467, 71, 551, 73, paper, plain)
  word('S E N S O - J I    /    A S A K U S A', 458, 138, 536, 21, '#91f6ff', sans)
})
tile('north', 880, 216, '#0b3554', ({ word, frame, line, disc }) => {
  frame(ice, 8, 4)
  line(ice, 2, 379, 10, 379, 206)
  disc(79, 108, 45, '#ffb446')
  line(ink, 9, 101, 129, 59, 87, 59, 115)
  line(ink, 9, 60, 87, 88, 87)
  word('花やしき', 251, 89, 215, 58, paper)
  word('HANAYASHIKI', 248, 151, 195, 19, ice, sans)
  word('アメヤ横町', 580, 69, 308, 50, ice, plain)
  word('スカイツリー前', 585, 147, 324, 48, ice, plain)
  line(ice, 13, 813, 160, 813, 56)
  line(ice, 13, 785, 87, 813, 56, 841, 87)
})
tile('toward', 808, 208, '#162f47', ({ word, line, frame }) => {
  frame('#bbcfd5', 7, 4)
  line('#88dce3', 2, 378, 15, 378, 193)
  word('↑  墨田川', 191, 83, 272, 77, ice)
  word('SUMIDA RIVER', 201, 156, 209, 22, teal, sans)
  word('浅草寺  →', 597, 62, 281, 51, paper)
  word('↓  N◎VAスカイツリー', 588, 145, 346, 32, ice, plain)
})
tile('river', 652, 192, ['#073159', '#136b77'], ({ c, word, line }) => {
  for (let y = 61; y < 300; y += 32)
    for (let x = -40; x < 198; x += 64) {
      c.beginPath()
      c.arc(x, y + (x % 128 === 24 ? 16 : 0), 30, Math.PI, 2 * Math.PI)
      c.strokeStyle = teal
      c.lineWidth = 3
      c.stroke()
    }
  word('墨田川', 421, 76, 335, 90, ice, brush)
  word('S U M I D A    R I V E R', 419, 152, 311, 22, paper, sans)
})
tile('forest', 672, 192, '#21352e', ({ rect, line, word }) => {
  rect(0, 0, 165, 192, '#ffc731')
  line(ink, 10, 83, 31, 19, 147, 146, 147, 83, 31)
  word('!', 83, 102, 14, 54, ink, sans)
  word('マヨイガモリ', 414, 66, 419, 61, paper)
  word('対岸    /    巨大食虫植物  生息域', 410, 143, 425, 31, gold, plain)
})
tile('walk', 592, 160, '#191222', ({ word, frame, star }) => {
  frame(gold)
  star(83, 80, 62, 5, 0.43, '#943b49', gold)
  word('WALK OF ROCK', 353, 63, 384, 51, paper, sans)
  word('ア サ ク サ 六 区    音 楽 通 り', 347, 117, 337, 21, gold, plain)
})
tile('line', 592, 160, '#ffd742', ({ c, word, rect }) => {
  c.save()
  c.transform(1, 0, -0.45, 1, 0, 0)
  for (let i = -3; i < 29; i++) for (let y of [0, 139]) rect(i * 28, y, 15, 22, ink)
  c.restore()
  word('YELLOW AREA', 296, 81, 512, 71, ink, sans)
})
tile('ghost', 676, 144, '#12213e', ({ word, disc, glow }) => {
  for (let r of [21, 38, 55]) disc(76, 72, r, teal, 4)
  glow('#11bdeb', 13)
  word('ウェブゴースト席', 399, 65, 468, 60, ice)
  word('G H O S T    L I N K    /    C O N N E C T E D', 399, 115, 403, 15, teal, sans)
})
tile('web', 480, 176, '#2b1021', ({ word, disc, line }) => {
  disc(81, 89, 57, '#ff512e', 14)
  line('#ff512e', 14, 43, 48, 122, 126)
  word('ウェブ専用', 302, 66, 269, 57, paper)
  word('WET   /   NO ENTRY', 300, 129, 247, 23, '#ffab4b', sans)
})
tile('cme', 672, 184, '#151830', ({ word, rect }) => {
  for (let i = 0; i < 28; i++) rect(9 + 24 * i, 0, 14, 17 + 45 * Math.cos(0.53 * i) ** 2, i % 3 === 0 ? pink : teal)
  word('CME', 146, 112, 240, 94, ice, sans)
  word('19MIX', 468, 91, 302, 62, teal, sans)
  word('気分に合わせて、部屋が歌う。', 472, 150, 320, 23, paper, plain)
})
tile('fuel', 252, 352, ['#161728', '#1d3849'], ({ disc, word, line, frame }) => {
  frame(teal, 9)
  disc(126, 122, 89, '#104159')
  disc(126, 122, 81, teal, 5)
  line(gold, 19, 155, 55, 88, 129, 161, 120, 100, 189)
  word('充電', 126, 261, 157, 68, paper)
  word('CHARGE', 126, 319, 150, 16, teal, sans)
})

// Three dedicated vertical signs for the music and game venues.
tile('rockV', 192, 800, '#18091c', ({ c, word, disc, frame, vertical, glow, line }) => {
  frame('#ed2451', 9, 4)
  frame(gold, 17, 2)
  disc(96, 113, 59, pink, 3)
  word('R', 96, 110, 63, 77, paper, sans)
  for (let x of [30, 162]) for (let i = 0; i < 21; i++) disc(x, 208 + i * 26, 4, gold)
  glow('#ff184c', 16)
  vertical('音盤買取', 96, 203, 474, 103, paper, brush)
  line(pink, 6, 61, 691, 96, 721, 131, 691)
  line('#ffcd7c', 6, 61, 716, 96, 746, 131, 716)
})
tile('gameV', 192, 800, '#16114b', ({ rect, frame, word, star, glow, vertical }) => {
  for (let i = 0; i < 25; i++) rect((i % 2) * 150, i * 32, 42, 29, '#463b93')
  frame(teal, 7, 4)
  star(96, 103, 71, 5, 0.51, pink)
  word('24', 96, 103, 78, 37, paper, sans)
  glow('#ff307a', 12)
  vertical('遊戯場', 96, 182, 459, 135, '#fff640')
  word('GAME', 96, 697, 146, 45, ice, sans)
  word('CENTER', 96, 749, 141, 25, teal, sans)
})
tile('mokaV', 192, 800, '#053932', ({ frame, vertical, disc, word, line }) => {
  frame(gold, 12, 4)
  disc(96, 116, 65, '#fff1cb')
  word('珈', 96, 116, 100, 86, '#29211b', brush)
  vertical('音楽喫茶', 96, 218, 447, 104, paper, brush)
  line(gold, 3, 35, 691, 157, 691)
  word('UDO', 96, 735, 107, 39, gold, sans)
})

// Enamel, gilt keylines and a winged pick on the fascia and amplifier badges.
const enamel = ['#091d29', '#194442', '#081529']
function pick({ c, line, star }, x, y, scale) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const v = 10 * i - 8
      line(gold, 4, s * 18, v, s * (62 - 11 * i), v - 6)
    }
  c.beginPath()
  c.moveTo(0, 30)
  c.bezierCurveTo(-9, 30, -31, -6, -25, -18)
  c.bezierCurveTo(-20, -29, 20, -29, 25, -18)
  c.bezierCurveTo(31, -6, 9, 30, 0, 30)
  c.fillStyle = '#bd351d'
  c.fill()
  c.strokeStyle = gold
  c.lineWidth = 2
  c.stroke()
  star(0, -3, 17, 4, 0.28, paper)
  c.restore()
}
tile('guitars', 724, 160, enamel, (tools) => {
  const { c, word, frame, line, star, glow } = tools
  frame(gold, 5, 3)
  frame('#b97838', 11, 1)
  for (const x of [34, 690]) star(x, 82, 17, 4, 0.28, gold)
  for (const y of [28, 132]) {
    line(gold, 2, 51, y, 265, y)
    line(gold, 2, 459, y, 673, y)
  }
  pick(tools, 362, 28, 0.78)
  word('A S A K U S A    •    R O K K U', 362, 131, 166, 12, gold, sans)
  c.translate(362, 82)
  c.transform(1, 0, -0.15, 1, 0, 0)
  const name = 'Vintage Guitars & Basses'
  word(name, 1, 4, 605, 59, '#8c3019', 'DejaVu Serif', ink, 8)
  glow('#ff9f4b', 5)
  word(name, 0, 0, 605, 59, paper, 'DejaVu Serif', paper, 1.6)
})
tile('guitarV', 192, 800, enamel, (tools) => {
  const { c, line, frame, glow, word, disc } = tools
  frame(gold, 7, 4)
  pick(tools, 96, 66, 1.14)
  glow('#ff492c', 13)
  c.beginPath()
  c.moveTo(85, 412)
  c.bezierCurveTo(51, 385, 27, 423, 48, 452)
  c.bezierCurveTo(79, 495, 26, 486, 27, 541)
  c.bezierCurveTo(28, 627, 166, 619, 165, 541)
  c.bezierCurveTo(164, 495, 116, 491, 146, 452)
  c.bezierCurveTo(174, 399, 126, 464, 107, 427)
  c.strokeStyle = '#ff7453'
  c.lineWidth = 9
  c.stroke()
  glow('#01ffe3', 10)
  line(teal, 6, 83, 473, 88, 212, 76, 140, 116, 140, 104, 212, 109, 473, 83, 473)
  for (const x of [66, 126]) for (const y of [149, 172, 195]) disc(x, y, 7, gold)
  for (const y of [494, 522, 549]) line(paper, 7, 73, y, 119, y)
  word('ギター', 96, 668, 137, 43, paper)
  word('ベース', 96, 736, 137, 43, gold)
})
for (const [key, label] of [['guitarLabel', 'G U I T A R S'], ['bassLabel', 'B A S S E S']]) {
  tile(key, 264, 64, enamel, ({ word, frame, star }) => {
    frame(gold, 3, 2)
    for (const x of [23, 241]) star(x, 32, 12, 4, 0.32, gold)
    word(label, 132, 32, 177, 27, paper, sans)
  })
}
tile('badge', 140, 54, '#141320', (tools) => pick(tools, 70, 27, 0.86))
// Bake a pool of light into each slatted bay so the shop needs no extra scene lights.
tile('walnut', 144, 234, ['#31131b', '#643022', '#1c1219'], ({ c, rect }) => {
  for (let x = 0; x < 144; x++) {
    rect(x, 0, 1, 234, Math.sin(81 * x) > 0 ? '#ffc07213' : '#06041724')
    if (x % 12 === 0) {
      rect(x, 0, 2, 234, '#160b15')
      rect(x + 2, 0, 1, 234, '#a56435')
    }
  }
  c.scale(1, 2.6)
  const spot = c.createRadialGradient(72, 2, 1, 72, 2, 86)
  spot.addColorStop(0, '#ffda82f2')
  spot.addColorStop(0.5, '#ff872977')
  spot.addColorStop(1, '#ff5b1b00')
  rect(0, 0, 144, 90, spot)
})
tile('velvet', 144, 234, ['#5c091b', '#ac1c31', '#42091c'], (tools) => {
  const { line, frame, rays, disc } = tools
  rays(72, 132, 180, 36, '#ffc37418')
  for (const r of [49, 53, 58]) disc(72, 132, r, '#f9ae6488', 1)
  frame('#ffa843', 5, 2)
  frame('#ffc568', 9, 1)
  for (const s of [1, -1]) {
    const x = 72 + s * 63
    for (const y of [9, 225]) line(gold, 2, x, y === 9 ? 32 : 202, x - s * 23, y)
  }
  pick(tools, 72, 28, 0.45)
})
for (const year of ['1959', '1964', '1972']) {
  tile('tag' + year, 106, 54, paper, ({ frame, word }) => {
    frame('#83371c', 3, 2)
    word('V I N T A G E', 53, 14, 74, 9, '#83371c', sans)
    word(year, 53, 34, 66, 21, ink, sans)
  })
}

// The musician inlays are one series with different cuts, lacquer and motifs.
const artists = [
  ['アマデウス', 5, '#833448'],
  ['ブルーベリー', 6, '#3b437c'],
  ['結城あや', 8, '#823e6b'],
  ['QJ', 4, '#0b5454'],
  ['アイリーン・タミヤ', 7, '#a32d5a'],
  ['ジェニファー・ロックウェル', 9, '#165f8c'],
]
for (const [i, [name, points, color]] of artists.entries()) {
  tile('star' + i, 256, 256, '#211f30', ({ frame, disc, star, word, rays }) => {
    frame('#956945', 7, 3)
    rays(128, 128, 115, 46, '#ffb465', 105)
    const split = name.indexOf('・') + 1
    star(128, 128, 113, points, split ? 0.72 : 0.58, color, gold)
    if (split) {
      disc(128, 128, 78, '#261827')
      disc(128, 128, 74, gold, 2)
      word(name.slice(0, split), 128, 108, 137, 22, paper)
      word(name.slice(split), 128, 138, Math.min((name.length - split) * 24, 136), 22, paper)
      word('ROKKU', 128, 174, 50, 11, gold, sans)
      return
    }
    disc(128, 128, 66, '#261827')
    disc(128, 128, 60, gold, 2)
    word(name, 128, 129, i === 3 ? 63 : 133, i === 3 ? 47 : 25, paper, i === 3 ? sans : display)
    word('ROKKU', 128, 178, 47, 10, gold, sans)
  })
}

for (const [key, name, hint, hue] of [
  ['on', '電脳広告', '接続中    /    切る', teal],
  ['off', '電脳広告', '停止中    /    つなぐ', gold],
  ['silent', '音響 OFF', '音を出す', gold],
  ['audio', '音響 ON', '消音する', teal],
  ['play', '試聴', 'REVERB   /   LIVE', teal],
  ['stop', '停止', 'REVERB   /   LIVE', pink],
]) {
  tile(key, 400, 200, ['#12213a', '#061327'], ({ word, disc, line, rect, frame }) => {
    frame(hue, 6, 3)
    disc(80, 96, 51, hue, 3)
    if (key === 'play') line(hue, 9, 65, 72, 65, 120, 103, 96, 65, 72)
    else if (key === 'stop') rect(58, 74, 44, 44, hue)
    else if (key === 'on' || key === 'off') {
      disc(80, 96, 11, hue)
      disc(80, 96, 27, hue, 5)
      if (key === 'off') line(hue, 7, 49, 66, 110, 126)
    } else {
      for (let i = -2; i <= 2; i++) {
        let dy = 29 - 9 * Math.abs(i)
        line(hue, 7, 80 + i * 13, 96 - dy, 80 + i * 13, 96 + dy)
      }
      if (key === 'silent') line(hue, 6, 47, 124, 112, 71)
    }
    word(name, 260, 80, 213, 61, ice)
    word(hint, 260, 146, 193, 25, hue, plain)
    rect(25, 180, 350, 3, hue)
  })
}
for (const [key, name, hint, bg] of [
  ['order', '度胸試し', '一個 注文', '#96341e'],
  ['bean', '天然あん', '大当たり    次へ', '#85234d'],
  ['curry', '合成カレー', '辛口    次へ', '#95411d'],
  ['mint', '電撃ミント', '冷感    次へ', '#005861'],
]) {
  tile(key, 400, 200, bg, ({ word, frame, disc, rays }) => {
    rays(54, 115, 425, 26, '#ffffa817')
    frame(gold, 10, 3)
    disc(67, 101, 43, paper)
    word('六', 68, 100, 62, 49, bg, brush)
    word(name, 248, 75, 228, 72, paper, brush, paper, 2)
    word(hint, 246, 146, 171, 32, gold, display)
  })
}

// Original local campaigns. Use product names and advertise what a passer-by could buy here.
tile('mocha', 512, 256, ['#16121c', '#762732'], ({ word, disc, frame, c }) => {
  frame(gold)
  disc(101, 122, 90, '#2f1317')
  disc(101, 122, 82, '#eab37d', 4)
  disc(173, 124, 25, paper, 9)
  disc(98, 122, 68, paper)
  disc(98, 122, 57, '#591d0e')
  disc(96, 120, 49, '#2b1013')
  c.save()
  c.translate(99, 115)
  c.rotate(0.53)
  c.scale(1, 0.4)
  for (let i = 0; i < 4; i++) disc(0, i * 19 - 60, 9 + i * 6, '#e3a468', 3)
  c.restore()
  word('ユニバーサルラウンジ', 347, 52, 226, 17, gold, plain)
  word('ダークネス', 348, 103, 272, 54, paper, brush)
  word('モカ', 349, 161, 156, 52, paper, brush)
  word('ひと息、深く。', 350, 219, 207, 21, gold)
})
tile('delivery', 512, 256, '#f0d9b6', ({ word, vertical, disc, rays, frame }) => {
  rays(413, 129, 156, 19, '#cd251c')
  disc(413, 129, 70, '#831d1a')
  frame('#64231b')
  vertical('出前', 414, 72, 118, 57, paper, brush)
  word('村正寿司', 178, 108, 296, 97, ink, brush, ink, 2)
  word('村正   ◆   六区の楽屋までお届け', 177, 184, 265, 24, '#951c22', plain)
})
tile('rockSoul', 512, 256, '#191429', ({ word, c, star, rect }) => {
  star(246, 131, 322, 14, 0.32, '#f43d38')
  c.transform(1, -0.09, -0.1, 1, 17, 24)
  rect(40, 24, 248, 34, ink)
  word('アサクサN◎IZ', 165, 41, 214, 23, gold)
  word('ロックスター', 248, 99, 414, 70, ice, display, ink, 11)
  word('ソウル', 248, 170, 329, 70, gold, display, ink, 11)
  word('心に刺す、今夜のアプリ。', 249, 225, 315, 23, paper)
})
tile('burger', 512, 256, '#272077', ({ word, rect, disc, line }) => {
  for (let i = 0; i < 7; i++) line('#753bd8', 3, 0, i * 42, 512, i * 42)
  for (let i = 0; i < 11; i++) line('#753bd8', 3, i * 51, 0, i * 51, 256)
  for (const [i, w] of [84, 132, 152, 166, 176, 157, 179, 171, 154].entries())
    rect(117 - w / 2, 46 + i * 17, w, 15, i === 4 ? teal : i === 5 ? pink : i === 6 ? '#ff622d' : gold)
  for (let i = 0; i < 9; i++) disc(73 + ((i * 37) % 87), 54 + (i % 3) * 16, 4, paper)
  word('テラウェア   /   WEB限定', 353, 46, 233, 21, teal, plain)
  word('サイバー', 348, 101, 254, 61, paper)
  word('バーガー', 348, 168, 254, 53, gold)
  word('満腹になるのは、電脳だけ。', 257, 222, 405, 24, ice)
})
tile('quiz', 512, 256, ['#321637', '#7e154a'], ({ word, disc, star, rays }) => {
  rays(403, 106, 228, 22, '#ef2969')
  star(395, 111, 114, 11, 0.76, gold)
  word('99', 395, 111, 132, 88, ink, sans)
  disc(38, 39, 11, '#ff1951')
  word('マリオネット    /    CH.99', 175, 39, 222, 18, paper, plain)
  word('デイリー', 158, 104, 251, 64, paper)
  word('リドル', 153, 167, 224, 55, teal)
  word('今夜の解答者、六区で募集中！', 252, 226, 424, 27, ice)
})
tile('diver', 512, 256, '#090f27', ({ word, line, c, glow }) => {
  c.save()
  c.translate(263, 120)
  for (let i = 0; i < 19; i++) {
    c.rotate(0.084)
    c.strokeStyle = i % 3 ? '#2968c7' : '#37efe3'
    c.lineWidth = 2
    c.strokeRect(-28 - i * 15, -16 - i * 10, 56 + i * 30, 32 + i * 20)
  }
  c.restore()
  word('テラウェア・ゲームズ', 255, 41, 273, 20, ice, display, night, 12)
  glow('#153998', 14)
  word('フロンティアダイバー', 255, 116, 469, 66, ice, display, night, 14)
  word('据置型タップで、勝負の一瞬を刻め。', 254, 204, 413, 22, teal, display, night, 13)
})
tile('phone', 512, 256, ['#eef9fb', '#42dfed'], ({ word, rect, line, disc }) => {
  rect(32, 28, 132, 197, night)
  rect(41, 38, 114, 153, '#41bad5')
  rect(55, 87, 85, 59, paper)
  line(night, 4, 55, 87, 98, 123, 140, 87)
  disc(99, 207, 9, ice)
  word('千早    /    ポケットロン', 333, 46, 243, 22, night, plain)
  word('ガラパゴス', 335, 121, 312, 72, night)
  word('電話とメールで、もう十分。', 332, 195, 277, 24, '#0b3862', plain)
})
tile('mix', 512, 256, '#18192f', ({ rect, word, glow }) => {
  for (let i = 0; i < 38; i++)
    for (let j = 0; j < 4 + 3.1 * Math.sin(i * 0.71) + 1.9 * Math.sin(i * 3); j++)
      rect(10 + 13 * i, 160 - j * 13, 10, 9, j > 5 ? pink : '#007279')
  word('CME     /     ROOM AUDIO', 253, 34, 308, 20, teal, sans)
  glow('#17162c', 15)
  word('19MIX', 255, 112, 362, 101, ice, sans, night, 8)
  word('気分を聴く。部屋が、鳴る。', 251, 212, 400, 30, paper)
})
tile('lantern', 288, 512, '#ff4120', ({ word }) => {
  for (const [i, letter] of ['雷', '門'].entries()) {
    word(letter, 144, 133 + i * 245, 235, 208, '#210f1d', brush, paper, 8)
    word(letter, 144, 133 + i * 245, 235, 208, '#210f1d', brush, '#210f1d', 3)
  }
})
await campaigns()
pack()
