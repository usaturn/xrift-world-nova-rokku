import { plate, surface, text, type Pen } from '../stream/art'
import type { Game } from './Harpo'
import { historySize, type Score } from './scores'
import { coins } from './wallet'

const ivory = '#fff1ce',
  red = '#ff402f',
  mint = '#63ffe1',
  ink = '#060e1a'

function masthead(c: Pen, title: string, metal: CanvasImageSource) {
  const type = surface(728, 395)
  type.font = '1000 226px Impact, "Arial Black", sans-serif'
  type.textBaseline = 'middle'
  type.lineJoin = 'round'
  type.lineWidth = 10
  type.fillStyle = type.strokeStyle = ivory
  const lines = title.split(/ (.*)/, 2)
  lines.forEach((line, i) => {
    const y = lines.length === 1 ? 206 : 114 + i * 176
    type.strokeText(line, 16, y, i === 0 && lines.length > 1 ? 591 : 688)
    type.fillText(line, 16, y, i === 0 && lines.length > 1 ? 591 : 688)
  })
  type.globalCompositeOperation = 'source-atop'
  type.globalAlpha = 0.27
  type.fillStyle = type.createPattern(metal, 'repeat')!
  type.fillRect(0, 0, 728, 395)
  for (let i = 0; i < 52; i++) type.clearRect((i * 181) % 701, (i * 129) % 390, 21 + (i % 7) * 12, 1 + (i % 3))
  c.save()
  c.transform(1, -0.055, -0.17, 1, 68, 12)
  c.shadowColor = red
  c.shadowOffsetY = 8
  c.shadowOffsetX = 6
  c.drawImage(type.canvas, 0, 0)
  c.restore()
}

function board(c: Pen, rows: Score[], x: number, y: number, width: number, step: number) {
  c.save()
  c.translate(x, y)
  const height = step * (historySize + 1)
  plate(c, 0, 0, width, height, '#030c17ea')
  plate(c, 0, 0, width, 4, mint)
  text(c, 'プレイ履歴', 24, step / 2, step * 0.54, mint, width * 0.57)
  text(c, '獲得点数', width - 92, step / 2, step * 0.45, mint, 156, true)
  if (!rows.length) {
    plate(c, 24, step, width - 48, 2, '#5ba5a4')
    text(c, 'まだ記録がありません', width / 2, step * 2.6, step * 0.52, ivory, width - 56, true)
    text(c, '最初の記録を残そう', width / 2, step * 3.5, step * 0.41, mint, width - 56, true)
  }
  rows.forEach(({ name, points }, index) => {
    const top = (index + 1) * step
    const center = top + step / 2
    if (!index) {
      plate(c, 0, top, width, step, '#632632ae')
      plate(c, 0, top, 7, step, red)
    } else plate(c, 20, top, width - 40, 1, '#376267')
    text(c, index === 0 ? '最新' : '0' + (index + 1), 51, center, step * 0.39, index ? '#95b8c2' : ivory, 63, true)
    const chars = Array.from(name)
    const label = chars.length > 12 ? chars.slice(0, 11).join('') + '…' : name
    text(c, label, 102, center, step * 0.53, ivory, width - 285)
    text(c, String(points), width - 93, center, step * 0.63, index ? mint : '#ffd37b', 150, true)
  })
  c.restore()
}

// The 3D sign is fixed in the street. On phones keep the entire interface in its middle strip.
export function paintPoster(
  game: Game,
  art: CanvasImageSource,
  metal: CanvasImageSource,
  rows: Score[],
  bank: number,
  next: boolean,
  portrait: boolean,
) {
  const c = surface(1600, 880)
  c.drawImage(art, 0, 0, 1600, 880)
  if (portrait) {
    plate(c, 0, 0, 1600, 880, '#071420af')
    c.drawImage(art, 424, 0, 850, 478)
  }
  const shade = c.createLinearGradient(0, portrait ? 218 : 365, 0, portrait ? 463 : 866)
  shade.addColorStop(0, '#01081300')
  shade.addColorStop(1, '#010813f7')
  plate(c, 0, 0, 1600, 880, shade)
  c.save()
  c.translate(portrait ? 511 : 50, portrait ? 41 : 60)
  c.scale(portrait ? 0.78 : 1, portrait ? 0.78 : 1)
  for (let i = 0; i < 7; i++) {
    const h = [13, 29, 52, 14, 41, 25, 11][i]
    plate(c, i * 12, -h / 2, 7, h, red)
  }
  text(c, 'HARPO  /  DRIVE', 102, 0, 39, mint, 392)
  c.restore()
  c.save()
  c.translate(portrait ? 497 : 35, portrait ? 72 : 86)
  if (portrait) c.scale(0.52, 0.52)
  masthead(c, game.title, metal)
  c.restore()
  c.save()
  c.translate(portrait ? 513 : 60, portrait ? 288 : 504)
  c.transform(1, -0.055, -0.17, 1, 0, 0)
  if (portrait) c.scale(0.67, 0.67)
  plate(c, 0, -43, 364, 86, red)
  text(c, Array.from(game.subtitle).join(' '), 182, -2, 62, ivory, 330, true)
  c.restore()

  const left = portrait ? 500 : 60
  const width = portrait ? 600 : 770
  const start = portrait ? 391 : 686
  const height = portrait ? 76 : 108
  if (bank) {
    const { copper, silver, gold, platinum } = coins(bank)
    const wallet = 'C ' + copper + '    S ' + silver + '    G ' + gold + '    P ' + platinum
    plate(c, left, portrait ? 806 : start - height / 2 - 52, width, 52, '#06111ef2')
    text(c, wallet, left + width / 2, portrait ? 832 : start - height / 2 - 26, 34, ivory, width - 32, true)
  }
  c.save()
  c.translate(left + width / 2, start)
  c.transform(1, 0, -0.17, 1, 0, 0)
  plate(c, -width / 2, -height / 2, width, height, mint)
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= 3; i++) plate(c, sign * (width / 2 - 15 * i) - 4, -height / 2, 8, height, ink)
  }
  text(c, '▶   S T A R T', 0, 0, height * 0.69, ink, width - 142, true)
  c.restore()
  text(c, game.instructions, left + width / 2, portrait ? 465 : 798, portrait ? 32 : 39, ivory, width, true)
  if (portrait) board(c, rows, 500, 501, 600, bank ? 60 : 69)
  else board(c, rows, 894, 465, 662, 77)
  if (next) {
    const x = portrait ? 944 : 1394
    const y = portrait ? 53 : 73
    plate(c, x - 144, y - 47, 288, 94, mint)
    text(c, '次のゲーム ▶', x, y, 38, ink, 253, true)
  }
  return c.canvas
}
