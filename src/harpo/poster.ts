import { cannonballModeInfo, isCannonballMode, type StarMode } from '../stars'
import { collection } from '../cannonball/collection'
import { jobs } from '../cannonball/jobs'
import { modeEffect } from '../cannonball/modeArt'
import { styles, thresholds, type Profile, type Setup } from '../cannonball/records'
import { specialHint, specialTitles } from './night'
import { weaponGrade } from './grades'
import { plate, surface, text, type Pen } from '../stream/art'
import type { Game } from './Harpo'
import type { Score } from './scores'
import { coins } from './wallet'
import { menuTitles, paintSelector, type posterLayout, type Picture, type Rect } from './howto'
import { shop, type Theme } from './theme'

function modeLine(game: Game, mode: StarMode, setup: Setup) {
  if (!mode) return game.instructions
  if (mode === 'invincible')
    return game.id === 'cannonball' ? 'ジェニファーの加護 ── 大破も確保もされない' : '攻撃を無効化  /  下を向いて攻撃操作で終了'
  if (isCannonballMode(mode)) {
    return cannonballModeInfo[mode].name + '　' + modeEffect(mode, setup.job, setup.style === 'normal')
  }
  return specialHint(mode) + ' が発動'
}

function modeTitle(mode: StarMode) {
  if (!mode) return { title: '未発動', color: '#c5b9da' }
  if (mode === 'invincible') return { title: '∞ 無敵モード', color: '#ffa5e2' }
  if (isCannonballMode(mode)) return { title: cannonballModeInfo[mode].name, color: cannonballModeInfo[mode].color }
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

/** Two-line choices show what START will use. The arrow also invites a look at locked options. */
function choice(c: Pen, r: Rect, kind: 'modes' | 'orders', value: string, portrait: boolean) {
  const modes = kind === 'modes'
  const edge = modes ? '#54faff' : '#ff83db'
  const { x, y, w, h } = r
  const mid = y + h / 2
  rimmed(c, r, modes ? '#062a41' : '#3b1037', edge, 4, 12)
  // Steering wheel and clipboard, drawn in local coordinates at two scales.
  c.save()
  c.translate(x + (portrait ? 40 : 51), mid)
  if (portrait) c.scale(0.8, 0.8)
  c.lineWidth = 5
  c.lineCap = 'round'
  c.strokeStyle = edge
  if (modes) {
    plate(c, -7, -6, 14, 14, edge, 7)
    c.beginPath()
    c.arc(0, 0, 26, 0, Math.PI * 2)
    c.moveTo(-24, -7)
    c.lineTo(0, 2)
    c.lineTo(24, -7)
    c.moveTo(0, 2)
    c.lineTo(0, 25)
  } else {
    plate(c, -12, -30, 24, 12, edge, 4)
    c.beginPath()
    c.roundRect(-20, -24, 40, 50, 5)
    c.moveTo(-11, 3)
    c.lineTo(-3, 11)
    c.lineTo(11, -5)
  }
  c.stroke()
  c.restore()
  const left = portrait ? 76 : 96
  text(c, menuTitles[kind], x + left, y + h * 0.33, portrait ? 31 : 38, '#ffffff', w - left - 44)
  text(c, value, x + left, y + h * 0.73, portrait ? 25 : 30, edge, w - left - 44)
  text(c, '▶', x + w - 27, mid, 26, edge, 24, true)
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
  L: ReturnType<typeof posterLayout>,
  mode: StarMode,
  games: readonly Game[],
  arts: readonly (Picture | undefined)[],
  selected: number,
  setup: Setup,
  profile: Profile,
  previewLabel?: string,
  unread: ReadonlySet<string> = new Set(),
) {
  const theme = game.theme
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
  if (L.menu) {
    const order = setup.job ? jobs[setup.job][0] : profile.high < thresholds.A ? 'Aランクで受注' : '依頼を選ぶ'
    choice(c, L.menu.modes, 'modes', styles[setup.style], portrait)
    choice(c, L.menu.orders, 'orders', order, portrait)
    for (const key of ['garage', 'collection', 'ranking'] as const) {
      const r = L.menu[key]
      const mid = r.y + r.h / 2
      const rewards = key === 'collection'
      const edge = rewards ? gold : '#c5b9ff'
      rimmed(c, r, rewards ? '#362337' : '#1e173c', edge, 3, 10)
      if (rewards && !portrait) {
        const { slots, count } = collection(profile)
        text(c, menuTitles[key], r.x + 24, mid, 32, gold)
        plate(c, r.x + 174, mid - 5, 162, 10, '#705362', 5)
        if (count) plate(c, r.x + 174, mid - 5, 162 * count / slots.length, 10, gold, 5)
        text(c, count + ' / ' + slots.length, r.x + 405, mid, 30, theme.text, 115, true)
      } else {
        text(c, menuTitles[key], r.x + r.w / 2 - 12, mid, portrait ? 27 : 32, rewards ? gold : theme.text, r.w - 48, true)
      }
      text(c, '▶', r.x + r.w - (portrait ? 20 : 27), mid, portrait ? 18 : 23, edge, 22, true)
    }
    for (const key of ['modes', 'orders', 'garage', 'collection'] as const) {
      if (![...unread].some(mark => mark.startsWith(key + '/'))) continue
      const r = L.menu[key]
      // On narrow choices the title reaches the right edge. Put NEW above the icon instead.
      const x = portrait && (key === 'modes' || key === 'orders') ? r.x + 40 : r.x + r.w - 49
      plate(c, x - 35, r.y - 9, 70, 24, '#ffdf61', 6)
      text(c, 'NEW', x, r.y + 3, 20, '#241029', 64, true)
    }
  }

  // Keep the status visible without revealing which stars activate a mode.
  const { title, color } = modeTitle(mode)
  const band = L.band
  // In portrait the reticle rests over this row when returning to the shop.
  const gap = portrait ? 56 : 16
  const tagW = portrait ? (band.w - gap) / 2 : 300
  slant(c, { ...band, w: tagW }, (w, h) => {
    plate(c, -w / 2, -h / 2, w, h, theme.band)
    text(c, '星の隠しモード', 0, 0, Math.min(h * 0.6, 40), '#ffffff', w - 16, true)
  }, -0.1)
  const space = band.w - tagW - gap
  const sx = band.x + tagW + gap
  rimmed(c, { x: sx, y: band.y, w: space, h: band.h }, theme.ink + 'ee', theme.band, 2, 6)
  text(c, title, sx + space / 2, band.y + band.h / 2, Math.min(band.h * 0.7, 46), color, space - 16, true)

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
  text(c, previewLabel ?? modeLine(game, mode, setup), L.line.x + L.line.w / 2, L.line.y + L.line.h / 2,
    portrait ? 28 : 34, previewLabel ? gold : theme.text, L.line.w, true)
  board(c, rows, L.history, portrait ? 3 : 4, theme)
  return c.canvas
}
