import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
const tiles = []
const blue = '#071124',
  ink = '#130f27',
  cyan = '#3ffff6',
  orange = '#ff572d',
  pink = '#ff2777',
  cream = '#fff3c3',
  gold = '#ffc02d'
function tile(key, w, h, back, draw) {
  const tile = createCanvas(w, h)
  const c = tile.getContext('2d')
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(text, x, y, size, color, width = w * 0.93, weight = 0.035) {
    c.save()
    c.translate(x, y)
    c.font = /[^\x00-\x7f]/.test(text) ? size + 'px IPAGothic' : 'bold ' + size + 'px DejaVu Sans'
    const m = c.measureText(text)
    c.scale(Math.min(1, width / m.width), 1)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.strokeStyle = color
    c.lineWidth = size * weight
    c.lineJoin = 'round'
    c.strokeText(text, 0, 0)
    c.fillText(text, 0, 0)
    c.restore()
  }
  function frame(col, d = 6, t = 3) {
    c.strokeStyle = col
    c.lineWidth = t
    c.strokeRect(d, d, w - d * 2, h - d * 2)
  }
  function glow(col, r = 15) {
    c.shadowBlur = r
    c.shadowColor = col + '66'
  }
  rect(0, 0, w, h, back)
  draw({ c, rect, label, frame, glow, w, h })
  tiles.push({ key, tile, w, h })
}
tile('gate', 1024, 208, ink, ({ rect, label, glow, frame, w }) => {
  rect(0, 0, w, 10, orange)
  rect(0, 198, w, 10, orange)
  frame('#ec2855', 16, 3)
  glow('#ff2c42', 19)
  label('ア サ ク サ 六 区', 512, 88, 118, '#ff4256', 780, 0.09)
  label('ア サ ク サ 六 区', 512, 88, 118, '#ffefd0', 780)
  glow('#00ffff', 10)
  label('R O K K U     //     T O K Y O    N ◎ V A', 512, 164, 25, cyan)
  for (let i of [68, 956]) {
    label('★', i, 94, 70, cream)
    for (let j = 0; j < 4; j++) rect(i - 26, 145 + j * 6, 52, 3, cyan)
  }
})
const rows = [
  ['stream', 'STREAM', 'ストリーム    /    LIVE HOUSE', cyan, blue],
  ['station', 'リニア  ↓ 地下鉄', '地下連絡通路   •   スカイツリー前方面', blue, '#b7faff'],
  ['park', '浅草寺　参道方面 ↑', 'S E N S O - J I', cream, '#094064'],
  ['food', 'ニンキョウ焼き', '六 区 名 物    ◆    焼 き た て', ink, '#ffac44'],
  ['chips', '千早  IANUS', 'C H I H A Y A      •      C Y B E R N E T I C S', cyan, ink],
  ['records', 'BURGLAR', 'バ ー グ ラ ー レ コ ー ド', cream, '#ad1436'],
  ['arcade', 'ハーポドライブ', 'GAME CENTER    >>    OPEN 24 H', gold, '#341456'],
  ['cafe', 'UDO COFFEE', '自 家 焙 煎    /    本 日 は 合 成 豆', cream, '#8a3420'],
  ['eye', '眼球専門店', '人 工 眼 球     +     深 夜 修 理', blue, cyan],
  ['dots', 'N◎VA', 'ア サ ク サ    /    墨 田 川', gold, blue],
  ['soup', '深夜食堂', '合 成 肉   •   定 食    2 4 H', cream, '#bb281b'],
  ['rent', '貸 店 舗', '藤咲不動産      入居者募集', ink, '#b39382'],
  ['shop', '電 脳 服 飾', 'VIRTUAL ONLY   //   試着無料', cream, '#b61377'],
  ['river', '墨 田 川', 'S U M I D A    /    南 岸 へ の 通 行 規 制 中', cream, '#17465b'],
  ['north', '花やしき　↖', 'アメヤ横町    /    スカイツリー前  ↑', cream, '#113859'],
  ['forest', 'マヨイガモリ', '対 岸    /   旧ハザード・メモリアル・パーク', cream, '#176359'],
  ['close', '本日休演', 'S T A G E    0 6   /   搬 入 口', cream, ink],
  ['line', 'YELLOW AREA', 'N◎VA   /   アサクサ六区', blue, gold],
  ['ghost', 'ウェブゴースト席', 'GHOST LINK   •   CONNECTED', cyan, blue],
  ['news', 'チャンネル 99', '速報   /   六区フェス開幕まで ２時間', cream, '#dc254e'],
  ['ramen', '合成拉麺', '味噌   醤油   電脳割引', cream, '#e84820'],
  ['change', 'カッパー両替', 'C H A N G E    /   現 金 歓 迎', gold, '#201038'],
  ['walk', 'WALK OF ROCK', '★    N◎VA   ASAKUSA    ★', cream, ink],
  ['sss', 'SSS', '企業警察    /    巡回中', blue, '#cccff8'],
  ['cme', 'C M E', '六 区 フ ェ ス    /    N E W   V O I C E', ink, cyan],
  ['web', 'ウェブ専用', 'WET  ×   /   ACCESS DENIED', orange, ink],
  ['toward', 'N◎VAスカイツリー ↓', '↑  墨田川　　  浅草寺 →', cream, '#094064'],
]
for (const [key, title, sub, col, bg] of rows) {
  tile(key, 512, 144, bg, ({ rect, label, glow, frame }) => {
    frame(col, 5, 3)
    rect(10, 103, 492, 32, col)
    if (bg === blue || bg === ink) glow(col, 13)
    label(title, 256, 55, 84, col, 460, 0.053)
    glow(col, 0)
    label(sub, 256, 119, 21, bg, 454)
  })
}
const verts = [
  ['live', '生演奏', cream, '#e72e44'],
  ['parts', '電脳義体', cyan, ink],
  ['rokku', '六区', ink, gold],
  ['noodle', '中華そば', cream, '#d43022'],
  ['inn', '宿泊', ink, '#cc97ff'],
  ['game', '遊戯場', gold, ink],
  ['recordsV', '音盤買取', ink, cyan],
  ['bar', '酒場', cream, '#cc2666'],
  ['dance', '極楽電脳', pink, blue],
  ['drugs', '薬局', blue, '#53efba'],
  ['jazz', '音楽喫茶', cream, '#bf3925'],
  ['repair', '修理', cream, '#1a49ba'],
  ['pawn', '質屋', cream, '#6f1246'],
  ['stage', '楽屋口', gold, blue],
  ['kabu', '歌舞伎', cream, ink],
  ['fuel', '充電', blue, cream],
]
for (const [key, str, fg, bg] of verts)
  tile(key, 128, 512, bg, ({ label, rect, glow, frame }) => {
    frame(fg)
    for (let y of [19, 486]) rect(19, y, 90, 6, fg)
    if (bg === blue || bg === ink) glow(fg)
    Array.from(str).forEach((ch, i) => label(ch, 64, 38 + ((i + 0.5) * 436) / str.length, 99, fg, 98, 0.055))
  })
for (const [i, name] of ['アマデウス', 'ブルーベリー', '結城あや', 'QJ'].entries()) {
  tile('star' + i, 256, 256, '#22233f', ({ c, label, frame }) => {
    frame('#cb8c6d', 8, 2)
    c.beginPath()
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 54 : 119,
        a = (k * Math.PI) / 5
      c.lineTo(128 + r * Math.sin(a), 137 - r * Math.cos(a))
    }
    c.closePath()
    c.fillStyle = '#923755'
    c.fill()
    c.strokeStyle = '#fdba72'
    c.lineWidth = 5
    c.stroke()
    label(name, 128, 124, 25, cream, 153)
    label('★', 128, 161, 27, gold)
  })
}
const buttons = [
  ['on', '電脳広告  ON', 'IANUS   /   切る  ◉', cyan],
  ['off', '電脳広告  OFF', 'WET   /   つなぐ  ◉', gold],
  ['order', '度胸試し', '１個  ◉  注文', gold],
  ['bean', '天然あん', '大当たり   /   次へ  ◉', pink],
  ['curry', '合成カレー', '辛口   /   次へ  ◉', gold],
  ['mint', '電撃ミント', '冷感   /   次へ  ◉', cyan],
  ['play', '▶   試聴', 'REVERB  /  LIVE', cyan],
  ['stop', 'Ⅱ   停止', 'REVERB  /  LIVE', pink],
  ['silent', '音響  OFF', '◉   音を出す', gold],
  ['audio', '音響  ON', '◉   消音', cyan],
]
for (const [key, title, caption, col] of buttons)
  tile(key, 384, 192, blue, ({ label, rect, frame, glow }) => {
    frame(col, 5, 6)
    rect(18, 18, 348, 35, col)
    label('R O K K U     /     T O U C H', 192, 35, 21, ink)
    glow(col, 10)
    label(title, 192, 103, 58, col, 340)
    label(caption, 192, 155, 26, cream)
  })
const W = 2048,
  H = 3000,
  atlas = createCanvas(W, H),
  ctx = atlas.getContext('2d')
const result = {}
let x = 2,
  y = 2,
  end = 0
for (const { key, tile, w, h } of tiles.sort((a, b) => b.h - a.h)) {
  if (x + w >= W) {
    x = 2
    y = end
  }
  if (y + h >= H) throw new Error(key + ' outside')
  ctx.drawImage(tile, x, y)
  result[key] = [x, y, w, h]
  end = Math.max(end, y + h + 4)
  x += w + 4
}
console.log(end)
writeFileSync('public/signs.webp', atlas.toBuffer('image/webp', 94))
writeFileSync('src/signs.json', JSON.stringify({ width: W, height: H, rects: result }, null, 2) + '\n')
