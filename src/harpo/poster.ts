import type { CannonballMode, StarMode } from '../stars'
import { specialHint, specialTitles } from './night'
import { weaponGrade } from './grades'
import { plate, surface, text, type Pen } from '../stream/art'
import type { Game } from './Harpo'
import type { Score } from './scores'
import { coins } from './wallet'
import { paintSelector, posterLayout, type Picture, type Rect } from './howto'
import { shop, type Theme } from './theme'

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

const gold = '#ffd37b'

/** A slanted plate: the poster's buttons and tags lean like the logos */
function slant(c: Pen, r: Rect, paint: (w: number, h: number) => void, lean = -0.17) {
  c.save()
  c.translate(r.x + r.w / 2, r.y + r.h / 2)
  c.transform(1, 0, lean, 1, 0, 0)
  paint(r.w, r.h)
  c.restore()
}

function rimmed(c: Pen, r: Rect, fill: string, edge: string, width = 3, radius = 8) {
  plate(c, r.x, r.y, r.w, r.h, fill, radius)
  c.strokeStyle = edge
  c.lineWidth = width
  c.beginPath()
  c.roundRect(r.x + width / 2, r.y + width / 2, r.w - width, r.h - width, radius)
  c.stroke()
}

/** The small play history: a header and the latest `count` runs */
function board(c: Pen, rows: Score[], r: Rect, count: number, theme: Theme) {
  const step = r.h / (count + 1)
  rimmed(c, r, theme.ink + 'e6', theme.accent + '99', 2, 8)
  plate(c, r.x, r.y, r.w, 3, theme.accent2)
  text(c, 'プレイ履歴', r.x + 16, r.y + step / 2, step * 0.48, theme.accent2, r.w * 0.55)
  text(c, '獲得点数', r.x + r.w - 70, r.y + step / 2, step * 0.38, theme.accent2, 120, true)
  if (!rows.length) {
    text(c, 'まだ記録がありません', r.x + r.w / 2, r.y + step * 1.6, step * 0.46, theme.text, r.w - 40, true)
    text(c, '最初の記録を残そう', r.x + r.w / 2, r.y + step * 2.5, step * 0.36, theme.accent2, r.w - 40, true)
    return
  }
  rows.slice(0, count).forEach(({ name, points, invincible }, index) => {
    const top = r.y + (index + 1) * step
    const center = top + step / 2
    if (!index) {
      plate(c, r.x + 3, top, r.w - 6, step, theme.accent + '40')
      plate(c, r.x + 3, top, 5, step, theme.accent)
    } else plate(c, r.x + 14, top, r.w - 28, 1, theme.accent + '55')
    text(c, index === 0 ? '最新' : '0' + (index + 1), r.x + 40, center, step * 0.36, index ? '#b8a8c8' : theme.text, 50, true)
    const chars = Array.from(name)
    const label = chars.length > 12 ? chars.slice(0, 11).join('') + '…' : name
    if (invincible) text(c, '∞', r.x + 92, center, step * 0.58, '#ff98dd', 30, true)
    const nameX = r.x + (invincible ? 112 : 76)
    text(c, label, nameX, center, step * 0.46, theme.text, r.x + r.w - nameX - 120)
    text(c, String(points), r.x + r.w - 70, center, step * 0.56, index ? theme.accent2 : gold, 120, true)
  })
}

/** The strip: CANNONBALL's route as a chain of stops, or DEAD SIGNAL's lockdown notice */
function strip(c: Pen, game: Game, r: Rect, theme: Theme, portrait: boolean) {
  const info = game.strip
  rimmed(c, r, theme.ink + 'e6', theme.accent, 2, 8)
  const tagW = portrait ? 118 : 132
  slant(c, { x: r.x + 6, y: r.y + 6, w: tagW, h: r.h - 12 }, (w, h) => {
    plate(c, -w / 2, -h / 2, w, h, theme.accent)
    text(c, info.tag, 0, info.note ? -h * 0.18 : 0, h * (info.note ? 0.4 : 0.5), '#ffffff', w - 14, true)
    if (info.note) text(c, info.note, 0, h * 0.26, h * 0.3, '#ffffff', w - 14, true)
  }, -0.12)
  const x0 = r.x + tagW + 22,
    x1 = r.x + r.w - 14,
    mid = r.y + r.h / 2
  if (!info.stops) {
    text(c, info.line ?? '', x0, mid, r.h * 0.4, theme.text, x1 - x0)
    return
  }
  // First and last stop by name, every section start as a dot in between.
  const stops = info.stops
  const size = r.h * 0.34
  c.font = 'bold ' + size + 'px Arial, "Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif'
  const first = stops[0],
    last = stops[stops.length - 1]
  const firstW = Math.min(c.measureText(first).width, (x1 - x0) * 0.3),
    lastW = Math.min(c.measureText(last).width, (x1 - x0) * 0.34)
  text(c, first, x0, mid, size, theme.text, firstW)
  text(c, last, x1 - lastW, mid, size, gold, lastW)
  const a = x0 + firstW + 16,
    b = x1 - lastW - 16
  plate(c, a, mid - 2, b - a, 4, theme.accent2 + '99')
  stops.forEach((_, i) => {
    const x = a + ((b - a) * i) / Math.max(1, stops.length - 1)
    c.beginPath()
    c.arc(x, mid, i === 0 || i === stops.length - 1 ? 8 : 6, 0, Math.PI * 2)
    c.fillStyle = i === stops.length - 1 ? gold : theme.accent2
    c.fill()
  })
}

// The 3D sign is fixed in the street. On phones keep the entire interface in its middle strip.
// The logo is not painted here: it has its own plane in front of the poster (Launcher.tsx).
export function paintPoster(
  game: Game,
  art: CanvasImageSource,
  shopName: CanvasImageSource | undefined,
  rows: Score[],
  bank: number,
  portrait: boolean,
  guard: GuardProgress,
  mode: StarMode,
  games: readonly Game[],
  arts: readonly (Picture | undefined)[],
  selected: number,
) {
  const theme = game.theme
  const L = posterLayout(portrait)
  const c = surface(1600, 880)
  c.drawImage(art, 0, 0, 1600, 880)
  if (portrait) {
    plate(c, 0, 0, 1600, 880, theme.ink + 'b0')
    c.drawImage(art, 424, 0, 850, 478)
  }
  // Darken behind the left column (landscape) or the lower strip (phones) so the panels read over the art.
  const backing = c.createLinearGradient(portrait ? 792 : 600, 0, portrait ? 919 : 900, 0)
  backing.addColorStop(0, theme.ink + 'd8')
  backing.addColorStop(1, theme.ink + '00')
  plate(c, 0, 0, 1600, 880, backing)
  const shade = c.createLinearGradient(0, portrait ? 300 : 420, 0, portrait ? 520 : 866)
  shade.addColorStop(0, theme.ink + '00')
  shade.addColorStop(1, theme.ink + 'f4')
  plate(c, 0, 0, 1600, 880, shade)
  // A soft glow where the logo plane floats.
  const halo = c.createRadialGradient(
    L.logo.x + L.logo.w / 2,
    L.logo.y + L.logo.h / 2,
    10,
    L.logo.x + L.logo.w / 2,
    L.logo.y + L.logo.h / 2,
    L.logo.w * 0.6,
  )
  halo.addColorStop(0, theme.accent + '30')
  halo.addColorStop(1, theme.accent + '00')
  plate(c, L.logo.x - 40, L.logo.y - 20, L.logo.w + 80, L.logo.h + 40, halo)
  // The shop's name in its bulb lettering. On phones the game selector carries it instead.
  if (L.shop) {
    if (shopName) {
      const h = L.shop.h
      c.drawImage(shopName, L.shop.x - h * 0.6, L.shop.y, h * 8, h)
    } else text(c, 'HARPO DRIVE', L.shop.x, L.shop.y + L.shop.h / 2, L.shop.h * 0.75, shop.bulb, L.shop.w)
  }
  paintSelector(c, games, arts, selected, portrait, theme.accent2)
  strip(c, game, L.strip, theme, portrait)

  // The star band: the guard's lit stars on a slanted tag, then the guard's name or the mode on the run.
  const unlocked = mode === 'invincible'
  const special = mode && mode !== 'invincible' ? modeTitle(mode) : undefined
  const band = L.band
  const tagW = portrait ? 200 : 250
  slant(c, { x: band.x, y: band.y, w: tagW, h: band.h }, (w, h) => {
    plate(c, -w / 2, -h / 2, w, h, theme.band)
    text(c, '★ ' + guard.count + ' / ' + guard.total, 0, 0, h * 0.5, '#ffffff', w - 20, true)
  }, -0.1)
  const space = band.w - tagW - 16
  const sx = band.x + tagW + 16
  rimmed(c, { x: sx, y: band.y, w: space, h: band.h }, theme.ink + 'ee', theme.band, 2, 6)
  const color = special?.color ?? '#ffa5e2'
  const cx = sx + space / 2,
    cy = band.y + band.h / 2
  if (mode) text(c, special?.title ?? '∞ 無敵モード', cx, cy, band.h * (unlocked ? 0.55 : 0.48), color, space - 16, true)
  else {
    // Every guard star lit without a mode means the game wants them alone.
    const alone = guard.total > 0 && guard.count === guard.total
    if (portrait) text(c, alone ? 'ほかの星を消すと発動' : guard.name + ' の星', cx, cy, band.h * 0.44, alone ? '#ffd76e' : color, space - 16, true)
    else {
      text(c, alone ? 'ほかの星を消すと発動' : guard.name, cx, cy - band.h * 0.18, band.h * 0.32, alone ? '#ffd76e' : color, space - 18, true)
      text(c, alone ? '' : '星を集めると無敵', cx, cy + band.h * 0.22, band.h * 0.24, '#ffd2ef', space - 18, true)
    }
  }

  const { copper, silver, gold: g, platinum } = coins(bank)
  const wallet = 'C ' + copper + '    S ' + silver + '    G ' + g + '    P ' + platinum
  const W = L.wallet
  rimmed(c, W, theme.ink + 'f0', theme.accent2 + '66', 2, 6)
  const wy = W.y + W.h / 2
  // The weapon grade belongs to DEAD SIGNAL only.
  if (game.id === 'dead-signal') {
    text(c, 'Lv.' + weaponGrade(bank), W.x + 18, wy, W.h * 0.62, theme.accent2, 139)
    text(c, wallet, W.x + W.w * 0.61, wy, W.h * 0.58, theme.text, W.w - 195, true)
  } else text(c, wallet, W.x + W.w / 2, wy, W.h * 0.58, theme.text, W.w - 40, true)

  // START, with notches at both ends. The shader makes it blink and glow (the same rect from howto.ts).
  slant(c, L.start, (w, h) => {
    plate(c, -w / 2, -h / 2, w, h, theme.start)
    for (const sign of [-1, 1]) for (let i = 1; i <= 3; i++) plate(c, sign * (w / 2 - 15 * i) - 4, -h / 2, 8, h, theme.startInk)
    text(c, '▶   S T A R T', 0, 0, h * 0.62, theme.startInk, w - 142, true)
  })
  slant(c, L.howto, (w, h) => {
    plate(c, -w / 2, -h / 2, w, h, shop.amber)
    plate(c, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, theme.ink)
    text(c, '？遊び方', 0, -h * 0.1, h * (portrait ? 0.4 : 0.36), shop.amber, w - 26, true)
    text(c, 'ルール・操作', 0, h * 0.26, h * 0.2, shop.bulb, w - 26, true)
  })
  text(c, modeLine(game, mode), L.line.x + L.line.w / 2, L.line.y + L.line.h / 2, portrait ? 28 : 34, theme.text, L.line.w, true)
  board(c, rows, L.history, portrait ? 3 : 4, theme)
  return c.canvas
}
