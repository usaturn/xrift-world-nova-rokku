import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useXRift } from '@xrift/world-components'
import { CanvasTexture, LinearFilter, SRGBColorSpace, Vector3 } from 'three'
import { plate, surface, text, type Pen } from '../stream/art'
import { drawSpecial } from './specialArt'
import { coins } from './wallet'
import {
  specialHint,
  specialTitles,
  weaponNames,
  specialTime,
  slashTime,
  nextWeapon,
  blastTime,
  exitDelay,
  grenadeGrade,
  clearWave,
  clearTime,
  magazine,
  switchLook,
  type Night,
} from './night'
import { bladeStats, hitScale, pointsPerGrade } from './grades'
import { Pistol } from './Pistol'
import { Blade } from './Blade'
import { Orb } from './Orb'
import type { Ground } from './streets'
import { logoImage, ready } from './logos'

const mint = '#6bffdf',
  white = '#fffbeb',
  red = '#ff3558',
  dark = '#040d21de',
  violet = '#e39cff',
  cyan = '#70e4ff',
  gold = '#ffcb5f'
const metal = ['#fc9c61', '#c4d4eb', gold, '#80ffff']
const names = ['カッパー', 'シルバー', 'ゴールド', 'プラチナム']
const radarColors = { walker: red, runner: '#ff86de', brute: gold, titan: violet, armored: '#ff781c', dasher: cyan }

function wallet(c: Pen, bank: number, center: number, y: number) {
  const values = Object.values(coins(bank))
  plate(c, center - 217, y, 434, 64, dark, 8)
  values.forEach((value, i) => {
    const x = center - 208 + i * 108
    text(c, names[i], x + 46, y + 15, 15, metal[i], 94, true)
    c.fillStyle = metal[i]
    c.beginPath()
    c.arc(x + 20, y + 42, 12, 0, Math.PI * 2)
    c.fill()
    text(c, 'CSGP'[i], x + 20, y + 42, 16, '#141427', 20, true)
    text(c, String(value), x + 59, y + 42, 28, white, 53, true)
  })
}

function radar(c: Pen, state: Night, player: Ground, look: Vector3, x: number, y: number) {
  c.save()
  c.translate(x, y)
  c.fillStyle = dark
  c.strokeStyle = '#88ffeb99'
  c.lineWidth = 1.5
  c.beginPath()
  c.arc(0, 0, 65, 0, Math.PI * 2)
  c.fill()
  c.stroke()
  c.beginPath()
  c.moveTo(-43, -48)
  c.lineTo(0, 0)
  c.lineTo(43, -48)
  c.stroke()
  if (state.weapon === 'blade') {
    const { reach, halfAngle } = bladeStats(state.grade)
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, 4 * reach, -Math.PI / 2 - halfAngle, -Math.PI / 2 + halfAngle)
    c.closePath()
    c.fillStyle = state.slash ? cyan : '#70e4ff66'
    c.fill()
    c.strokeStyle = cyan
    c.stroke()
  }
  c.fillStyle = mint
  c.fillRect(-3, -3, 6, 6)
  const yaw = Math.atan2(look.x, look.z)
  for (const z of state.zombies) {
    if (z.fall) continue
    const dx = z.x - player.x,
      dz = z.z - player.z
    const angle = yaw - Math.atan2(dx, dz)
    const r = Math.min(60, 4 * Math.hypot(dx, dz))
    c.fillStyle = z.attack ? white : radarColors[z.kind]
    const radius = z.kind === 'titan' ? 8 : z.attack ? 7 : z.kind === 'armored' ? 6 : 3.7
    c.beginPath()
    c.arc(Math.sin(angle) * r, -Math.cos(angle) * r, radius, 0, 2 * Math.PI)
    c.fill()
  }
  c.restore()
}

function loadout(c: Pen, state: Night, mid: number, y: number) {
  const grenade = state.weapon === 'grenade'
  const blade = state.weapon === 'blade'
  const { power, reach, halfAngle } = bladeStats(state.grade)
  const unlocked = state.grade >= grenadeGrade
  const progress = state.bank % pointsPerGrade
  const bonus = Math.round(100 * (hitScale(state.grade) - 1))
  const accent = grenade || state.upgraded ? gold : blade ? cyan : mint
  const ink = '#071322'
  const width = 354
  const left = mid - width / 2
  plate(c, left, y - 83, width, 191, '#030d1bf2', 10)
  text(c, 'Lv.' + state.grade, left + 12, y - 65, 22, accent, 68)
  plate(c, left + 84, y - 68, 146, 7, '#364459')
  plate(c, left + 84, y - 68, (146 * progress) / pointsPerGrade, 7, accent)
  const area = blade
    ? '前方 ' + Math.round((halfAngle * 360) / Math.PI) + '°'
    : bonus
      ? '判定 +' + bonus + '%'
      : '判定 標準'
  text(c, area, mid + 116, y - 65, 19, accent, 98, true)

  function row(at: number, active: boolean, name: string, count: string, color: string, idle = '待機') {
    const fg = active ? ink : color
    plate(c, left + 6, at - 18, width - 12, 36, active ? color : '#15233b', 5)
    text(c, active ? '使用中' : idle, left + 44, at, 17, fg, 55, true)
    text(c, name, left + 81, at, 21, fg, 103)
    text(c, count, mid + 89, at, 22, fg, 146, true)
  }
  const bullets = state.reload
    ? '装填中'
    : state.boost
      ? '∞ 貫通 ' + state.boost.toFixed(1) + '秒'
      : '残り ' + state.ammo + ' / ' + magazine + ' 発'
  row(y - 29, state.weapon === 'pistol', weaponNames.pistol, bullets, mint)
  row(
    y + 11,
    grenade,
    weaponNames.grenade,
    'あと ' + state.grenades + ' 回',
    !unlocked ? '#a5b6ce' : state.grenades ? gold : '#ff9a9a',
    !unlocked ? '未解禁' : state.grenades ? '待機' : '補充待ち',
  )
  if (grenade && state.blast.time)
    plate(c, left + 7, y + 26, (width - 14) * (1 - state.blast.time / blastTime), 3, '#ff6417')
  row(y + 51, blade, weaponNames.blade, '威力 ' + power + '   ' + reach.toFixed(1) + 'm', cyan)
  if (blade && state.slash) plate(c, left + 7, y + 66, (width - 14) * (1 - state.slash / slashTime), 3, '#1970c4')
  const next = 'あと' + (pointsPerGrade - progress) + '点で' + (unlocked ? '補充' : '解禁')
  text(c, '上を向いて攻撃で切替', mid - 74, y + 88, 17, white, 178, true)
  text(c, next, mid + 100, y + 88, 18, gold, 139, true)

  const change = state.grenadeChange
  if (change.time > 0) {
    const spent = change.spent ? '1回使用' : ''
    const supply = change.added ? change.added + '回分補充' : !state.grenades ? weaponNames.pistol + 'に切替' : ''
    const detail = spent && supply ? spent + ' → ' + supply : spent || supply
    plate(c, left, y - 126, width, 38, '#35152bf5', 6)
    text(c, weaponNames.grenade + '  ' + detail, mid, y - 107, 21, gold, width - 17, true)
  } else if (state.chain) text(c, 'CHAIN   ' + state.chain + ' / 5', mid, y - 104, 22, gold, 214, true)
}

function titanHealth(c: Pen, state: Night, player: Ground, mid: number, y: number) {
  let nearest
  let best = Infinity
  let count = 0
  for (const z of state.zombies) {
    if (z.kind !== 'titan' || z.fall) continue
    count++
    const d = Math.hypot(z.x - player.x, z.z - player.z)
    if (d < best) {
      nearest = z
      best = d
    }
  }
  if (!nearest) return false
  plate(c, mid - 150, y - 17, 300, 46, '#1f0c33ec', 6)
  text(c, count > 1 ? '巨鬼  × ' + count : '巨鬼', mid - 134, y, 21, violet, 115)
  text(c, 'HP  ' + nearest.health + ' / ' + nearest.maxHealth, mid + 74, y, 19, white, 122, true)
  plate(c, mid - 134, y + 14, 268, 7, '#562261')
  plate(c, mid - 134, y + 14, (268 * nearest.health) / nearest.maxHealth, 7, violet)
  return true
}

// The wave-5 clear: pops in, holds through the longer break, and fades as the next wave comes.
function clearBanner(c: Pen, state: Night, mid: number, y: number, maxWidth: number) {
  const age = clearTime - state.clear
  const opened = !!state.unlocked
  const width = Math.min(maxWidth, 640)
  const height = opened ? 244 : 150
  const left = mid - width / 2
  c.save()
  c.globalAlpha = Math.min(1, age / 0.3, state.clear / 0.7)
  plate(c, left, y, width, height, '#09041cf2', 12)
  plate(c, left, y, width, 5, gold)
  plate(c, left, y + height - 5, width, 5, opened ? '#ff5fa8' : gold)
  c.save()
  c.translate(mid, y + 64)
  const pop = 1 + 0.3 * Math.max(0, 1 - age / 0.32)
  c.scale(pop, pop)
  c.shadowColor = gold
  c.shadowBlur = 26
  text(c, 'WAVE  ' + clearWave + '   CLEAR', 0, 0, 62, gold, width - 40, true)
  c.restore()
  if (opened) {
    plate(c, left + 28, y + 108, width - 56, 2, '#ff5fa866')
    // Blinks for the first seconds so it is noticed mid-fight.
    const lit = age > 2.4 || Math.floor(age * 4) % 2 === 0
    text(c, 'NEW TRACK UNLOCKED', mid, y + 138, 30, lit ? '#ff5fa8' : white, width - 40, true)
    text(c, '♪  ' + state.unlocked, mid, y + 180, 38, white, width - 40, true)
    text(c, 'STREAM で聴ける', mid, y + 220, 23, mint, width - 40, true)
  } else text(c, '六区封鎖を突破  /  夜はまだ続く', mid, y + 118, 25, white, width - 40, true)
  c.restore()
}

// Wave 1's opening: for its first 2 s a band opens across the upper screen with the DEAD SIGNAL logo (glitched as
// it lands), the wave number and the star mode, then closes. It stays above the crosshair.
function openingTitle(c: Pen, state: Night, logo: HTMLImageElement, w: number, h: number) {
  const k = 2 - state.intro
  const top = h * 0.12,
    bottom = h * 0.4
  const cy = (top + bottom) / 2,
    half = (bottom - top) / 2
  const open = Math.min(1, k / 0.18)
  const close = k > 1.25 ? Math.max(0, 1 - (k - 1.25) / 0.75) : 1
  const bh = half * open * close
  if (bh < 2) return
  c.save()
  c.fillStyle = '#0b0406e8'
  c.fillRect(0, cy - bh, w, bh * 2)
  if (k < 0.18) {
    c.fillStyle = 'rgba(255, 240, 235, ' + 0.55 * (1 - k / 0.18) + ')'
    c.fillRect(0, cy - bh, w, bh * 2)
  }
  c.fillStyle = '#ff2436'
  c.fillRect(0, cy - bh - 4, w, 4)
  c.fillStyle = '#3dff8f'
  c.fillRect(0, cy + bh, w, 4)
  c.beginPath()
  c.rect(0, cy - bh, w, bh * 2)
  c.clip()
  const mid = w / 2
  if (ready(logo)) {
    const aspect = logo.naturalWidth / logo.naturalHeight
    const lw = Math.min(w * 0.7, 820, half * 2 * 0.72 * aspect)
    const lh = lw / aspect
    const lx = mid - lw / 2,
      ly = cy - half + half * 0.06
    // Landing glitch: horizontal slices knocked sideways, settling over 0.35 s.
    const shake = Math.max(0, 1 - k / 0.35)
    const slices = 9
    for (let i = 0; i < slices; i++) {
      const sy = (logo.naturalHeight * i) / slices,
        sh = logo.naturalHeight / slices
      const dx = shake ? Math.sin(i * 7.31 + Math.floor(k * 30) * 3.7) * 46 * shake : 0
      c.drawImage(logo, 0, sy, logo.naturalWidth, sh, lx + dx, ly + (lh * i) / slices, lw, lh / slices)
    }
  }
  const mode = state.invincible ? '∞ 無敵モード' : state.guaranteedSpecial ? specialTitles[state.guaranteedSpecial] : ''
  const y = cy + half * 0.78
  const label = 'WAVE ' + String(state.wave).padStart(2, '0')
  const lw = mode ? Math.min(220, w * 0.34) : Math.min(260, w * 0.5)
  const x = mode ? mid - lw / 2 - 12 : mid
  plate(c, x - lw / 2, y - 22, lw, 44, '#ff2436')
  text(c, label, x, y + 1, 30, white, lw - 20, true)
  if (mode) text(c, mode, mid + 12, y + 1, 28, state.invincible ? '#ffabd9' : gold, Math.min(260, w * 0.44))
  c.restore()
}

function paint(c: Pen, state: Night, player: Ground, look: Vector3, logo: HTMLImageElement) {
  const { width: w, height: h } = c.canvas
  c.clearRect(0, 0, w, h)
  const mid = w / 2
  const compact = w < 920
  const header = compact ? Math.max(164, h * 0.077 + 75) : 15
  const result = 'WAVE  ' + state.wave + '   /   ' + state.kills + ' 体撃破   /   ' + state.score + ' 点'
  if (state.over) {
    c.fillStyle = '#dd0014'
    c.fillRect(0, 0, w, h)
    text(c, 'G A M E   O V E R', mid, h * 0.39, 89, white, w * 0.88, true)
    text(c, result, mid, h * 0.56, 36, white, w * 0.9, true)
    wallet(c, state.bank, mid, h * 0.66)
    return
  }
  const danger = !state.invincible && state.zombies.some((z) => z.attack > 0)
  if (danger || state.shield) {
    const vignette = c.createRadialGradient(mid, h / 2, h * 0.18, mid, h / 2, Math.hypot(mid, h / 2))
    vignette.addColorStop(0, '#ff153600')
    vignette.addColorStop(1, danger ? '#ff1536eb' : '#12fff5d0')
    c.fillStyle = vignette
    c.fillRect(0, 0, w, h)
  }
  const walletY = Math.max(82, h * 0.077)
  wallet(c, state.bank, mid, walletY)
  plate(c, 16, header, 156, 89, dark, 8)
  text(c, 'WAVE  ' + state.wave.toString().padStart(2, '0'), 30, header + 19, 21, mint)
  text(c, state.kills + ' 体撃破', 30, header + 43, 21, white, 130)
  text(c, state.score + ' 点', 30, header + 69, 24, gold, 130)
  radar(c, state, player, look, 84, header + 166)
  plate(c, 16, header + 240, 156, 32, dark, 5)
  text(c, 'Ⅱ  SPACE  /  足元', 94, header + 256, 17, white, 139, true)
  if (state.invincible) {
    plate(c, mid - 171, walletY + 65, 342, 33, '#3d103bef', 5)
    text(c, '∞ 無敵モード  /  下を向き攻撃で終了', mid, walletY + 82, 20, '#ffabd9', 321, true)
  } else if (state.guaranteedSpecial) {
    plate(c, mid - 171, walletY + 65, 342, 33, dark, 5)
    text(
      c,
      specialHint(state.guaranteedSpecial),
      mid,
      walletY + 82,
      20,
      state.guaranteedSpecial === 'dance' ? violet : gold,
      321,
      true,
    )
  }
  loadout(c, state, mid, h - (compact ? 195 : 131))
  const opening = state.wave === 1 && state.intro > 0
  if (opening) openingTitle(c, state, logo, w, h)
  if (state.paused) {
    plate(c, 0, 0, w, h, '#020812b0')
    plate(c, mid - 228, h / 2 - 109, 456, 218, '#040d20f5', 12)
    plate(c, mid - 228, h / 2 - 109, 456, 5, mint)
    text(c, 'Ⅱ   一時停止', mid, h / 2 - 53, 47, mint, 374, true)
    text(c, result, mid, h / 2 + 6, 25, white, 357, true)
    text(c, 'スペースキー または 攻撃操作で再開', mid, h / 2 + 63, 22, gold, 410, true)
    return
  }
  const top = walletY + (state.invincible || state.guaranteedSpecial ? 122 : 85)
  const hasTitan = titanHealth(c, state, player, Math.max(330, mid), top)
  const grade = 'Lv.' + state.grade
  // The clear banner speaks for itself; only a danger warning may still cut in.
  const locked = danger && state.zombies.some((z) => z.kind === 'armored' && z.attack)
  const message = danger
    ? (locked ? '鉄鬼 ロックオン！' : '危険 ！')
    : state.clear
      ? ''
      : state.upgraded
        ? grade + (state.grade === grenadeGrade ? '  ' + weaponNames.grenade + '解禁' : '  強化！')
        : state.intermission
          ? 'WAVE CLEAR'
          : state.intro && !opening
            ? 'WAVE  ' + state.wave
            : ''
  if (state.special) {
    const { kind, time } = state.special
    const y = Math.min(h / 2 - 79, Math.max(top + (hasTitan ? 75 : 46), h * 0.325))
    const width = compact ? Math.min(460, w - 210) : 510
    drawSpecial(c, specialTitles[kind], kind === 'dance', 1 - time / specialTime, compact ? mid + 70 : mid, y, width)
  }
  if (state.clear) clearBanner(c, state, mid, compact ? h * 0.36 : top + 4, w - 40)
  if (state.exitHold > 0) {
    plate(c, mid - 196, h / 2 - 42, 392, 84, dark, 10)
    text(
      c,
      state.exitHold >= exitDelay ? '攻撃操作で店頭に戻る' : '今すぐ攻撃で一時停止',
      mid,
      h / 2 - 6,
      30,
      white,
      352,
      true,
    )
    plate(c, mid - 174, h / 2 + 23, (348 * state.exitHold) / exitDelay, 6, mint)
    return
  }
  if (look.y >= switchLook) {
    const prompt = '攻撃操作で' + weaponNames[nextWeapon(state)] + 'に切替'
    plate(c, mid - 193, h / 2 - 29, 386, 58, dark, 8)
    text(c, prompt, mid, h / 2, 27, gold, 360, true)
    return
  }
  if (message && (!state.special || danger)) {
    const messageY = state.special ? h / 2 + 60 : Math.max(top + (hasTitan ? 58 : 0), h * 0.32)
    plate(c, mid - 136, messageY - 25, 272, 50, danger ? red : dark, 6)
    text(c, message, mid, messageY, 30, state.upgraded && !danger ? gold : white, 250, true)
  }
  // No attack lands during the break after the clear: keep the banner free of the crosshair.
  if (state.clear) return
  c.save()
  c.translate(mid, h / 2)
  if (state.weapon === 'blade') {
    const { halfAngle } = bladeStats(state.grade)
    c.beginPath()
    c.arc(0, 0, 22, Math.PI / 2 - halfAngle, Math.PI / 2 + halfAngle)
    c.strokeStyle = '#081020'
    c.lineWidth = 5
    c.stroke()
    c.strokeStyle = cyan
    c.lineWidth = 2.5
    c.stroke()
    plate(c, -2, -2, 4, 4, white)
  } else {
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      const distance = 10 * hitScale(state.grade) + state.flash * 60
      plate(c, distance - 1, -2.4, 12, 4.8, '#081020')
      plate(c, distance, -1.3, 10, 2.6, state.weapon === 'grenade' ? gold : mint)
    }
  }
  c.restore()
  if (state.hit) {
    c.save()
    c.translate(mid, h / 2)
    c.rotate(Math.PI / 4)
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      plate(c, 12, -2, 14, 4, gold)
    }
    c.restore()
    if (state.reward) {
      plate(c, mid + 33, h / 2 - 46, 92, 35, dark, 6)
      text(c, '+' + state.reward + '点', mid + 79, h / 2 - 28, 23, gold, 82, true)
    }
  }
}

// Use the same clip-space layer as STREAM. The radar is sampled independently of movement.
export function NightHud({ state, player }: { state: Night; player: Ground }) {
  const { width, height } = useThree((root) => root.size)
  const { baseUrl } = useXRift()
  const logo = useMemo(() => logoImage(baseUrl + 'harpo/logo-dead-signal.webp'), [baseUrl])
  const hud = useMemo(() => {
    const scale = Math.min(1600 / width, 1320 / height, Math.max(720 / height, 680 / width))
    const pen = surface(Math.round(width * scale), Math.round(height * scale))
    const map = new CanvasTexture(pen.canvas)
    map.colorSpace = SRGBColorSpace
    map.generateMipmaps = false
    map.minFilter = LinearFilter
    return { pen, map, look: new Vector3(), uniforms: { panel: { value: map } }, last: -1, over: false, paused: false }
  }, [width, height])
  useEffect(() => () => hud.map.dispose(), [hud])
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime
    if (hud.over || (hud.paused === state.paused && (state.paused || (!state.over && t - hud.last < 1 / 15)))) return
    hud.paused = state.paused
    hud.last = t
    hud.over = !!state.over
    paint(hud.pen, state, player, camera.getWorldDirection(hud.look), logo)
    hud.map.needsUpdate = true
  })
  return (
    <>
      <Pistol state={state} />
      <Orb state={state} />
      <Blade state={state} />
      <group renderOrder={1100}>
        <mesh frustumCulled={false} raycast={() => {}} renderOrder={1100}>
          <planeGeometry args={[2, 2]} />
          <shaderMaterial
            transparent
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
            uniforms={hud.uniforms}
            vertexShader={`varying vec2 st;
              void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }`}
            fragmentShader={`uniform sampler2D panel;
              varying vec2 st;
              void main(){
                gl_FragColor=texture2D(panel,st);
                #include <colorspace_fragment>
              }`}
          />
        </mesh>
      </group>
    </>
  )
}
