// Three illuminated billboards along the road to the palace. Single 4:1 tile per face.
export const ads = [
  ['ORBITAL EXCHANGE', '軌道の富を、あなたの街へ。', '#ffd47a', '#30113c'],
  ['PLATINUM ARCADE', '今夜、世界の逸品がここに集う。', '#90fff0', '#092950'],
  ['BORDER GUARD', 'その誇りを、公国の盾に。', '#ffe5ba', '#581334'],
] as const

export function billboard(c: CanvasRenderingContext2D, i: number) {
  const [sector, copy, gold, base] = ads[i]
  const bg = c.createLinearGradient(0, 0, 990, 230)
  bg.addColorStop(0, base)
  bg.addColorStop(0.52, '#090c20')
  bg.addColorStop(1, base)
  c.fillStyle = bg
  c.fillRect(0, 0, 1024, 256)
  c.strokeStyle = gold
  c.lineWidth = 3
  c.strokeRect(9, 9, 1006, 238)
  c.save()
  c.translate(124, 128)
  // Orbital rings around a faceted crest.
  for (const sign of [-1, 1]) {
    c.beginPath()
    c.ellipse(0, 0, 104, 34, sign * 0.72, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = sign > 0 ? gold : '#fffaf4'
    c.beginPath()
    c.moveTo(0, -68)
    c.lineTo(sign * 45, -8)
    c.lineTo(0, 66)
    c.fill()
  }
  c.fillStyle = base
  c.fillRect(-21, -9, 42, 13)
  c.fillRect(-5, -9, 10, 31)
  c.restore()
  c.fillStyle = '#fff6dc'
  c.textAlign = 'left'
  c.font = 'italic bold 119px Georgia, serif'
  c.fillText('Fessla', 232, 162, 288)
  c.fillStyle = gold
  c.fillRect(547, 54, 3, 151)
  c.font = 'bold 39px sans-serif'
  c.fillText(sector, 586, 111, 378)
  c.font = 'bold 34px "Noto Sans JP", "IPAゴシック", sans-serif'
  c.fillStyle = '#ffffff'
  c.fillText(copy, 586, 171, 390)
}
