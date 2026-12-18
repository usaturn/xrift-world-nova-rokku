import type { CannonballMode, StarMode } from '../stars'
import { specialHint, specialTitles } from './night'
import { weaponGrade } from './grades'
import { plate, surface, text, type Pen } from '../stream/art'
import type { Game } from './Harpo'
import { historySize, type Score } from './scores'
import { coins } from './wallet'
import { howtoButton, paintSelector, type Picture } from './howto'

/** Progress towards the selected game's invincible mode: the guard artist and their lit stars */
export type GuardProgress = { name: string; count: number; total: number }

/** CANNONBALL's star modes on the poster: the name on the band, its colour, and the line under START */
const cannonballModes: Record<CannonballMode, { title: string; color: string; line: string }> = {
  oracle: { title: '《神の御言葉》', color: '#ffd76e', line: '《神の御言葉》: ニューロ ×3・輸送車を一気に吸う' },
  judgment: { title: '《天罰》', color: '#ffa5e2', line: '《天罰》: コンボ 6 秒・ニトロ中は広くかすめ取る' },
  escape: { title: '《脱出》', color: '#7ff4ff', line: '《脱出》: ニトロの持続と速さが 2 倍' },
  breakthrough: { title: '《突破》', color: '#ffb36b', line: '《突破》: 包囲をニトロで突破・検問でも傷まない' },
}
const isCannonball = (mode: StarMode): mode is CannonballMode => !!mode && mode in cannonballModes

function modeLine(game: Game, mode: StarMode) {
  if (!mode) return game.instructions
  if (mode === 'invincible')
    return game.id === 'cannonball' ? 'ジェニファーの加護 ── 大破も確保もされない' : '攻撃を無効化  /  下を向いて攻撃操作で終了'
  return isCannonball(mode) ? cannonballModes[mode].line : specialHint(mode) + ' が発動'
}

/** The band's mode name and colour */
function modeTitle(mode: Exclude<StarMode, 'invincible' | undefined>) {
  if (isCannonball(mode)) return cannonballModes[mode]
  return { title: specialTitles[mode], color: mode === 'finisher' ? '#ffd76e' : '#ffa5e2' }
}

const ivory = '#fff1ce',
  red = '#ff402f',
  mint = '#63ffe1',
  ink = '#060e1a'

function masthead(c: Pen, title: string, metal: CanvasImageSource) {
  // Fit the actual ink, including on devices with a different sans-serif fallback.
  c.save()
  c.transform(1, -0.024, -0.105, 1, 51, 22)
  c.font = '1000 220px Impact, "Arial Black", sans-serif'
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  c.lineJoin = 'round'
  const lines = title.split(/ (.*)/, 2)
  const pattern = c.createPattern(metal, 'repeat')
  lines.forEach((line, i) => {
    const metrics = c.measureText(line)
    const width = metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight
    const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
    if (!width || !height) return
    c.save()
    c.translate(0, lines.length === 1 ? 95 : i * 180)
    c.scale((i === 0 && lines.length > 1 ? 602 : 675) / width, 148 / height)
    const x = metrics.actualBoundingBoxLeft,
      y = metrics.actualBoundingBoxAscent
    c.strokeStyle = '#020712'
    c.lineWidth = 25
    c.strokeText(line, x, y)
    c.lineWidth = 7
    c.strokeStyle = '#ee2d29'
    c.strokeText(line, x + 3, y + 5)
    c.fillStyle = '#fffef3'
    c.fillText(line, x, y)
    if (pattern) {
      c.globalAlpha = 0.045
      c.fillStyle = pattern
      c.fillText(line, x, y)
    }
    c.restore()
  })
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
  rows.forEach(({ name, points, invincible }, index) => {
    const top = (index + 1) * step
    const center = top + step / 2
    if (!index) {
      plate(c, 0, top, width, step, '#632632ae')
      plate(c, 0, top, 7, step, red)
    } else plate(c, 20, top, width - 40, 1, '#376267')
    text(c, index === 0 ? '最新' : '0' + (index + 1), 51, center, step * 0.39, index ? '#95b8c2' : ivory, 63, true)
    const chars = Array.from(name)
    const label = chars.length > 12 ? chars.slice(0, 11).join('') + '…' : name
    if (invincible) text(c, '∞', 120, center, step * 0.66, '#ff98dd', 42, true)
    const nameX = invincible ? 151 : 102
    text(c, label, nameX, center, step * 0.53, ivory, width - nameX - 183)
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
  portrait: boolean,
  guard: GuardProgress,
  mode: StarMode,
  games: readonly Game[],
  arts: readonly (Picture | undefined)[],
  selected: number,
) {
  const c = surface(1600, 880)
  c.drawImage(art, 0, 0, 1600, 880)
  if (portrait) {
    plate(c, 0, 0, 1600, 880, '#071420af')
    c.drawImage(art, 424, 0, 850, 478)
  }
  const backing = c.createLinearGradient(portrait ? 792 : 565, 0, portrait ? 919 : 884, 0)
  backing.addColorStop(0, '#020b1ada')
  backing.addColorStop(1, '#020b1a00')
  plate(c, 0, 0, 1600, 880, backing)
  const shade = c.createLinearGradient(0, portrait ? 218 : 365, 0, portrait ? 463 : 866)
  shade.addColorStop(0, '#01081300')
  shade.addColorStop(1, '#010813f7')
  plate(c, 0, 0, 1600, 880, shade)
  // On phones the game selector takes the top of the strip and carries the shop's name.
  if (!portrait) {
    c.save()
    c.translate(50, 60)
    for (let i = 0; i < 7; i++) {
      const h = [13, 29, 52, 14, 41, 25, 11][i]
      plate(c, i * 12, -h / 2, 7, h, red)
    }
    text(c, 'HARPO  /  DRIVE', 102, 0, 39, mint, 392)
    c.restore()
  }
  c.save()
  c.translate(portrait ? 499 : 49, portrait ? 121 : 94)
  if (portrait) c.scale(0.39, 0.39)
  masthead(c, game.title, metal)
  c.restore()
  paintSelector(c, games, arts, selected, portrait)
  const unlocked = mode === 'invincible'
  const special = mode && mode !== 'invincible' ? modeTitle(mode) : undefined
  const left = portrait ? 500 : 60
  const width = portrait ? 600 : 770
  const howto = howtoButton(portrait)
  // START shares its row with the how-to button.
  const startW = howto.x - left - (portrait ? 16 : 22)
  const start = howto.y + howto.h / 2
  const height = portrait ? 76 : 108
  const barY = portrait ? 290 : 504
  const barH = portrait ? 72 : 103
  const titleW = portrait ? 327 : 464
  c.save()
  c.translate(left, barY)
  c.transform(1, 0, -0.1, 1, 0, 0)
  plate(c, 0, -barH / 2, titleW, barH, '#c81e20')
  text(c, Array.from(game.subtitle).join(' '), titleW / 2, 0, barH * 0.78, '#ffffff', titleW - 26, true)
  c.restore()
  const space = width - titleW - 24
  plate(c, left + titleW + 24, barY - barH / 2, space, barH, '#180b20ed')
  const color = special?.color ?? '#ffa5e2'
  if (mode) text(c, special?.title ?? '∞ 無敵モード', left + width - space / 2, barY, unlocked ? 46 : 38, color, space - 14, true)
  else {
    // The guard's name on top, the lit count below: long names stay legible. Every guard star lit
    // without a mode means the game wants them alone.
    const alone = guard.total > 0 && guard.count === guard.total
    text(c, alone ? 'ほかの星を消すと発動' : guard.name, left + width - space / 2, barY - barH * 0.22, barH * 0.27, alone ? '#ffd76e' : color, space - 18, true)
    text(c, '★ ' + guard.count + ' / ' + guard.total, left + width - space / 2, barY + barH * 0.2, barH * 0.38, '#ffd2ef', space - 18, true)
  }

  const { copper, silver, gold, platinum } = coins(bank)
  const wallet = 'C ' + copper + '    S ' + silver + '    G ' + gold + '    P ' + platinum
  const walletY = portrait ? 834 : 593
  plate(c, left, walletY - 28, width, 56, '#06111ef2')
  // The weapon grade belongs to DEAD SIGNAL only.
  if (game.id === 'dead-signal') {
    text(c, 'Lv.' + weaponGrade(bank), left + 18, walletY, 38, mint, 139)
    text(c, wallet, left + width * 0.61, walletY, 35, ivory, width - 195, true)
  } else text(c, wallet, left + width / 2, walletY, 35, ivory, width - 40, true)
  c.save()
  c.translate(left + startW / 2, start)
  c.transform(1, 0, -0.17, 1, 0, 0)
  plate(c, -startW / 2, -height / 2, startW, height, mint)
  for (const sign of [-1, 1]) {
    for (let i = 1; i <= 3; i++) plate(c, sign * (startW / 2 - 15 * i) - 4, -height / 2, 8, height, ink)
  }
  text(c, '▶   S T A R T', 0, 0, height * 0.69, ink, startW - 142, true)
  c.restore()
  c.save()
  c.translate(howto.x + howto.w / 2, start)
  c.transform(1, 0, -0.17, 1, 0, 0)
  plate(c, -howto.w / 2, -howto.h / 2, howto.w, howto.h, '#ffd37b')
  plate(c, -howto.w / 2 + 6, -howto.h / 2 + 6, howto.w - 12, howto.h - 12, '#061220')
  text(c, '？遊び方', 0, -howto.h * 0.1, howto.h * (portrait ? 0.4 : 0.36), '#ffd37b', howto.w - 26, true)
  text(c, 'ルール・操作', 0, howto.h * 0.26, howto.h * 0.2, '#ffe9b8', howto.w - 26, true)
  c.restore()
  text(
    c,
    modeLine(game, mode),
    left + width / 2,
    portrait ? 465 : 798,
    portrait ? 32 : 39,
    ivory,
    width,
    true,
  )
  if (portrait) board(c, rows, 500, 501, 600, 60)
  else board(c, rows, 894, 465, 662, 77)
  return c.canvas
}
