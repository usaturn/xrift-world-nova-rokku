import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, LinearFilter, SRGBColorSpace, Vector3 } from 'three'
import { plate, surface, text, type Pen } from '../stream/art'
import { coins } from './wallet'
import { blastTime, exitDelay, grenadeCapacity, grenadeGrade, magazine, switchLook, type Night } from './night'
import { hitScale, pointsPerGrade } from './grades'
import { Pistol } from './Pistol'
import { Orb } from './Orb'
import type { Ground } from './streets'

const mint = '#6bffdf',
  white = '#fffbeb',
  red = '#ff3558',
  dark = '#040d21de',
  violet = '#e39cff',
  gold = '#ffcb5f'
const metal = ['#fc9c61', '#c4d4eb', gold, '#80ffff']
const names = ['カッパー', 'シルバー', 'ゴールド', 'プラチナム']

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
  c.fillStyle = mint
  c.fillRect(-3, -3, 6, 6)
  const yaw = Math.atan2(look.x, look.z)
  for (const z of state.zombies) {
    if (z.fall) continue
    const dx = z.x - player.x,
      dz = z.z - player.z
    const angle = yaw - Math.atan2(dx, dz)
    const r = Math.min(60, 4 * Math.hypot(dx, dz))
    c.fillStyle = z.attack
      ? white
      : z.kind === 'titan'
        ? violet
        : z.kind === 'runner'
          ? '#ff86de'
          : z.kind === 'brute'
            ? gold
            : red
    c.beginPath()
    c.arc(Math.sin(angle) * r, -Math.cos(angle) * r, z.kind === 'titan' ? 8 : z.attack ? 7 : 3.7, 0, 2 * Math.PI)
    c.fill()
  }
  c.restore()
}

function loadout(c: Pen, state: Night, mid: number, y: number) {
  const grenade = state.weapon === 'grenade'
  const unlocked = state.grade >= grenadeGrade
  const progress = state.bank % pointsPerGrade
  const bonus = Math.round(100 * (hitScale(state.grade) - 1))
  const accent = grenade || state.upgraded ? gold : mint
  const ink = '#071322'
  const width = 354
  const left = mid - width / 2
  plate(c, left, y - 83, width, 151, '#030d1bf2', 10)
  text(c, 'Lv.' + state.grade, left + 12, y - 65, 22, accent, 68)
  plate(c, left + 84, y - 68, 146, 7, '#364459')
  plate(c, left + 84, y - 68, (146 * progress) / pointsPerGrade, 7, accent)
  text(c, bonus ? '判定 +' + bonus + '%' : '判定 標準', mid + 116, y - 65, 19, accent, 98, true)

  // Both weapons keep their own row. The highlighted one is always the active one.
  function row(at: number, active: boolean, name: string, count: string, color: string) {
    const fg = active ? ink : color
    plate(c, left + 6, at - 18, width - 12, 36, active ? color : '#15233b', 5)
    text(c, active ? '使用中' : '待機', left + 44, at, 17, fg, 55, true)
    text(c, name, left + 81, at, 21, fg, 103)
    text(c, count, mid + 89, at, 22, fg, 146, true)
  }
  const bullets = state.reload
    ? '装填中'
    : state.boost
      ? '∞ 貫通 ' + state.boost.toFixed(1) + '秒'
      : '残り ' + state.ammo + ' / ' + magazine + ' 発'
  row(y - 29, !grenade, 'ピストル', bullets, mint)
  if (unlocked) {
    row(
      y + 11,
      grenade,
      'グレネード',
      '残り ' + state.grenades + ' / ' + grenadeCapacity + ' 発',
      state.grenades ? gold : '#ff9a9a',
    )
    if (grenade && state.blast.time)
      plate(c, left + 7, y + 26, (width - 14) * (1 - state.blast.time / blastTime), 3, '#ff6417')
  } else {
    text(c, 'Lv.' + grenadeGrade + ' でグレネード解禁', mid, y + 11, 21, gold, 319, true)
  }
  const next = 'あと' + (pointsPerGrade - progress) + '体で' + (unlocked ? '補充' : '解禁')
  const hint = state.grenades ? '上を向き発射で切替' : '足元を向き発射で停止'
  text(c, hint, mid - 74, y + 48, 17, white, 178, true)
  text(c, next, mid + 100, y + 48, 18, gold, 139, true)

  const change = state.grenadeChange
  if (change.time > 0) {
    const spent = change.spent ? '1発消費' : ''
    const supply = change.added ? change.added + '発補充' : !state.grenades ? 'ピストルに切替' : ''
    const detail = spent && supply ? spent + ' → ' + supply : spent || supply
    plate(c, left, y - 126, width, 38, '#35152bf5', 6)
    text(c, 'グレネード  ' + detail, mid, y - 107, 21, gold, width - 17, true)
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

function paint(c: Pen, state: Night, player: Ground, look: Vector3) {
  const { width: w, height: h } = c.canvas
  c.clearRect(0, 0, w, h)
  const mid = w / 2
  const compact = w < 920
  const header = compact ? Math.max(164, h * 0.077 + 75) : 15
  if (state.over) {
    c.fillStyle = '#dd0014'
    c.fillRect(0, 0, w, h)
    text(c, 'G A M E   O V E R', mid, h * 0.39, 89, white, w * 0.88, true)
    text(c, 'WAVE  ' + state.wave + '     /     ' + state.kills + ' 体撃破', mid, h * 0.56, 36, white, w * 0.9, true)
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
  plate(c, 16, header, 156, 64, dark, 8)
  text(c, 'WAVE  ' + state.wave.toString().padStart(2, '0'), 30, header + 19, 21, mint)
  text(c, state.kills + ' 体撃破', 30, header + 45, 23, white)
  radar(c, state, player, look, 84, header + 144)
  plate(c, 16, header + 218, 156, 32, dark, 5)
  text(c, 'Ⅱ  SPACE  /  足元', 94, header + 234, 17, white, 139, true)
  if (state.invincible) {
    plate(c, mid - 171, walletY + 65, 342, 33, '#3d103bef', 5)
    text(c, '∞ 無敵モード  /  下を向き発射で終了', mid, walletY + 82, 20, '#ffabd9', 321, true)
  }
  loadout(c, state, mid, h - (compact ? 155 : 91))
  if (state.paused) {
    plate(c, 0, 0, w, h, '#020812b0')
    plate(c, mid - 228, h / 2 - 109, 456, 218, '#040d20f5', 12)
    plate(c, mid - 228, h / 2 - 109, 456, 5, mint)
    text(c, 'Ⅱ   一時停止', mid, h / 2 - 53, 47, mint, 374, true)
    text(c, 'WAVE  ' + state.wave + '    /    ' + state.kills + ' 体撃破', mid, h / 2 + 6, 25, white, 357, true)
    text(c, 'スペースキー または 発射操作で再開', mid, h / 2 + 63, 22, gold, 410, true)
    return
  }
  const top = walletY + (state.invincible ? 122 : 85)
  const hasTitan = titanHealth(c, state, player, Math.max(330, mid), top)
  const grade = 'Lv.' + state.grade
  const message = danger
    ? '危険 ！'
    : state.upgraded
      ? grade + (state.grade === grenadeGrade ? '  グレネード解禁' : '  強化！')
      : state.intermission
        ? 'WAVE CLEAR'
        : state.intro
          ? 'WAVE  ' + state.wave
          : ''
  if (state.exitHold > 0) {
    plate(c, mid - 196, h / 2 - 42, 392, 84, dark, 10)
    text(
      c,
      state.exitHold >= exitDelay ? '発射操作で店頭に戻る' : '今すぐ発射で一時停止',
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
    const prompt =
      state.grade < grenadeGrade
        ? 'Lv.' + grenadeGrade + ' でグレネード解禁'
        : !state.grenades
          ? '次のレベルで弾を補充'
          : '発射操作で' + (state.weapon === 'grenade' ? 'ピストル' : 'グレネード') + 'に切替'
    plate(c, mid - 193, h / 2 - 29, 386, 58, dark, 8)
    text(c, prompt, mid, h / 2, 27, gold, 360, true)
    return
  }
  if (message) {
    const messageY = Math.max(top + (hasTitan ? 58 : 0), h * 0.32)
    plate(c, mid - 136, messageY - 25, 272, 50, danger ? red : dark, 6)
    text(c, message, mid, messageY, 30, state.upgraded && !danger ? gold : white, 250, true)
  }
  c.save()
  c.translate(mid, h / 2)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    const distance = 10 * hitScale(state.grade) + state.flash * 60
    plate(c, distance - 1, -2.4, 12, 4.8, '#081020')
    plate(c, distance, -1.3, 10, 2.6, state.weapon === 'grenade' ? gold : mint)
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
    if (state.reward) text(c, '+' + state.reward, mid + 42, h / 2 - 28, 23, gold)
  }
}

// Use the same clip-space layer as STREAM. The radar is sampled independently of movement.
export function NightHud({ state, player }: { state: Night; player: Ground }) {
  const { width, height } = useThree((root) => root.size)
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
    paint(hud.pen, state, player, camera.getWorldDirection(hud.look))
    hud.map.needsUpdate = true
  })
  return (
    <>
      <Pistol state={state} />
      <Orb state={state} />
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
