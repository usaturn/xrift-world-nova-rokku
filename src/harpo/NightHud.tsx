import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, LinearFilter, SRGBColorSpace, Vector3 } from 'three'
import { plate, surface, text, type Pen } from '../stream/art'
import { coins } from './wallet'
import { exitDelay, magazine, type Night } from './night'
import { pointsPerGrade } from './grades'
import { Pistol } from './Pistol'
import type { Ground } from './streets'

const mint = '#6bffdf',
  white = '#fffbeb',
  red = '#ff3558',
  dark = '#040d21de',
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
    c.fillStyle = z.attack ? white : z.kind === 'runner' ? '#ff86de' : z.kind === 'brute' ? gold : red
    c.beginPath()
    c.arc(Math.sin(angle) * r, -Math.cos(angle) * r, z.attack ? 7 : 3.7, 0, 2 * Math.PI)
    c.fill()
  }
  c.restore()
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
  if (state.invincible) {
    plate(c, mid - 171, walletY + 65, 342, 33, '#3d103bef', 5)
    text(c, '∞ 無敵モード  /  下を向き発射で終了', mid, walletY + 82, 20, '#ffabd9', 321, true)
  }
  const y = h - (compact ? 155 : 91)
  plate(c, mid - 127, y, 254, 68, dark, 8)
  const progress = state.bank % pointsPerGrade
  const accent = state.upgraded ? gold : mint
  const grade = 'Lv.' + state.grade
  plate(c, mid - 127, y - 29, 254, 34, dark, 8)
  text(c, grade, mid - 80, y - 12, 22, accent, 78, true)
  plate(c, mid - 30, y - 15, 132, 7, '#364459')
  plate(c, mid - 30, y - 15, (132 * progress) / pointsPerGrade, 7, accent)
  const label = state.reload
    ? 'RELOAD'
    : state.boost
      ? '貫通  ×  ' + state.boost.toFixed(1)
      : 'PISTOL     ' + state.ammo + ' / ' + magazine
  text(c, label, mid, y + 22, 24, state.boost ? gold : white, 232, true)
  for (let i = 0; i < magazine; i++) {
    const on = state.reload ? i < magazine * (1 - state.reload / state.reloadTime) : i < state.ammo
    plate(c, mid - 112 + 19 * i, y + 44, 15, 13, !on ? '#364459' : state.boost ? gold : mint)
  }
  if (state.chain) text(c, 'CHAIN   ' + state.chain + ' / 5', mid, y - 49, 22, gold, 214, true)
  const message = danger
    ? '危険 ！'
    : state.upgraded
      ? '強化！  ' + grade
      : state.intermission
        ? 'WAVE CLEAR'
        : state.intro
          ? 'WAVE  ' + state.wave
          : ''
  if (state.exitHold > 0) {
    plate(c, mid - 196, h / 2 - 42, 392, 84, dark, 10)
    text(
      c,
      state.exitHold >= exitDelay ? '発射操作で店頭に戻る' : '下を向いたまま待つ',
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
  if (message) {
    const messageY = Math.max(walletY + (state.invincible ? 130 : 95), h * 0.32)
    plate(c, mid - 136, messageY - 25, 272, 50, danger ? red : dark, 6)
    text(c, message, mid, messageY, 30, state.upgraded && !danger ? gold : white, 250, true)
  }
  c.save()
  c.translate(mid, h / 2)
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    const distance = 10 + state.flash * 60
    plate(c, distance - 1, -2.4, 12, 4.8, '#081020')
    plate(c, distance, -1.3, 10, 2.6, mint)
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
    return { pen, map, look: new Vector3(), uniforms: { panel: { value: map } }, last: -1, over: false }
  }, [width, height])
  useEffect(() => () => hud.map.dispose(), [hud])
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime
    if (hud.over || (!state.over && t - hud.last < 1 / 15)) return
    hud.last = t
    hud.over = !!state.over
    paint(hud.pen, state, player, camera.getWorldDirection(hud.look))
    hud.map.needsUpdate = true
  })
  return (
    <>
      <Pistol state={state} />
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
