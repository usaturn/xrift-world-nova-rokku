// Runtime texture atlas for the course: road signs, neon, holograms and lit facades.
// All text here is original to this world.
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { random } from '../build'
import type { GuideSign } from './types'

/** Corners in Batch.quad order: (l,b) (r,b) (r,t) (l,t) */
export type UV = number[]

const JP = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", "Meiryo", "IPAGothic", sans-serif'
const LATIN = '"Arial Black", "Helvetica Neue", Arial, sans-serif'
type Ctx = CanvasRenderingContext2D

type Draw = (c: Ctx, w: number, h: number) => void
type Booking = { dw: number; dh: number; w: number; h: number; draw: Draw; uv: UV }

/**
 * One 2048 square of tiles. add() only books a tile and returns its UV array, still empty; pack() then lays the
 * bookings out in rows, tallest first, draws them and fills those arrays in place. Builder reads the UVs while the
 * scenery is built, after drawSigns() has packed, so every array is filled by then.
 */
export class Atlas {
  readonly canvas: HTMLCanvasElement
  private c: Ctx
  private booked: Booking[] = []
  private packed = false
  /** Tiles are drawn in design pixels and stored at `scale` to keep the atlas at one 2048 square */
  constructor(
    readonly size = 2048,
    readonly scale = 0.62,
  ) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = this.canvas.height = size
    this.c = this.canvas.getContext('2d')!
    this.c.fillStyle = '#000'
    this.c.fillRect(0, 0, size, size)
  }
  add(dw: number, dh: number, draw: Draw): UV {
    if (this.packed) throw new Error('course atlas is already packed')
    const uv: UV = [0, 0, 0, 0, 0, 0, 0, 0]
    this.booked.push({ dw, dh, w: Math.ceil(dw * this.scale), h: Math.ceil(dh * this.scale), draw, uv })
    return uv
  }
  /** Lays out and draws every booked tile (tallest first, rows left to right) and writes their UVs */
  pack() {
    if (this.packed) return
    this.packed = true
    const order = [...this.booked].sort((a, b) => b.h - a.h)
    let x = 0,
      y = 0,
      row = 0
    for (const t of order) {
      if (x + t.w > this.size) {
        x = 0
        y += row + 2
        row = 0
      }
      if (y + t.h > this.size) throw new Error('course atlas is full')
      this.paint(t, x, y)
      x += t.w + 2
      row = Math.max(row, t.h)
    }
  }
  private paint(t: Booking, x: number, y: number) {
    const c = this.c
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, t.w, t.h)
    c.clip()
    c.scale(this.scale, this.scale)
    t.draw(c, t.dw, t.dh)
    c.restore()
    const s = this.size
    const l = (x + 0.5) / s,
      r = (x + t.w - 0.5) / s,
      top = 1 - (y + 0.5) / s,
      b = 1 - (y + t.h - 0.5) / s
    t.uv.splice(0, 8, l, b, r, b, r, top, l, top)
  }
  texture() {
    this.pack()
    const tex = new CanvasTexture(this.canvas)
    tex.colorSpace = SRGBColorSpace
    tex.anisotropy = 4
    tex.minFilter = LinearMipmapLinearFilter
    return tex
  }
}

function neonText(c: Ctx, text: string, x: number, y: number, font: string, glow: string, core = '#ffffff', blur = 18) {
  c.font = font
  c.shadowColor = glow
  c.shadowBlur = blur
  c.fillStyle = glow
  c.fillText(text, x, y)
  c.shadowBlur = blur / 3
  c.fillStyle = core
  c.fillText(text, x, y)
  c.shadowBlur = 0
}

function neonFrame(c: Ctx, w: number, h: number, glow: string, inset = 10, width = 5) {
  c.shadowColor = glow
  c.shadowBlur = 16
  c.strokeStyle = glow
  c.lineWidth = width
  c.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset)
  c.shadowBlur = 0
}

function fit(c: Ctx, text: string, max: number, size: number, weight: string, family: string) {
  c.font = `${weight} ${size}px ${family}`
  const w = c.measureText(text).width
  if (w > max) size = Math.floor((size * max) / w)
  return `${weight} ${size}px ${family}`
}

export type SignSet = ReturnType<typeof drawSigns>

/** Water depths (m below the sea surface) that have a board in the undersea tunnel: art.depth[i] reads DEPTHS[i] */
export const DEPTHS = [3, 6, 9] as const

/**
 * Placeholder tile for phase 8 (stage 0): a plain ground and one line of text. The owners redraw these
 * (north: the northern tiles; south's tiles are listed in the design's 8.7).
 */
function plain(c: Ctx, w: number, h: number, ground: string, text: string, ink = '#ffffff', sub?: string) {
  c.fillStyle = ground
  c.fillRect(0, 0, w, h)
  c.strokeStyle = ink + '99'
  c.lineWidth = 4
  c.strokeRect(6, 6, w - 12, h - 12)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = ink
  c.font = fit(c, text, w - 40, Math.min(64, h * (sub ? 0.42 : 0.56)), '800', JP)
  c.fillText(text, w / 2, h * (sub ? 0.4 : 0.52))
  if (sub) {
    c.font = fit(c, sub, w - 40, Math.min(30, h * 0.2), '700', LATIN)
    c.fillText(sub, w / 2, h * 0.78)
  }
}

/** An arrow for a branch that leaves `exit` lane: up out of the lane, then over to the right */
function exitArrow(c: Ctx, x: number, y: number, size: number, exit: 'left' | 'right') {
  c.save()
  c.translate(x, y)
  if (exit === 'right') c.scale(-1, 1)
  c.strokeStyle = '#ffffff'
  c.fillStyle = '#ffffff'
  c.lineWidth = size * 0.16
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(-size * 0.3, size * 0.5)
  c.lineTo(-size * 0.3, -size * 0.05)
  c.quadraticCurveTo(-size * 0.3, -size * 0.35, size * 0.1, -size * 0.35)
  c.stroke()
  c.beginPath()
  c.moveTo(size * 0.45, -size * 0.35)
  c.lineTo(size * 0.08, -size * 0.6)
  c.lineTo(size * 0.08, -size * 0.1)
  c.closePath()
  c.fill()
  c.restore()
}

/** Draw every tile once. Returns the atlas and the UVs of each tile. */
export function drawSigns(remaining: GuideSign[], dak: { s: number; bonus: number }[]) {
  const atlas = new Atlas(2048)
  const rand = random(4417)
  const c0 = (c: Ctx) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
  }

  // Expressway guide boards: green, white text, rows of "place  distance". A branch board's first row has its arrow
  const distance = remaining.map(({ rows, exit }) =>
    atlas.add(512, 200, (c, w, h) => {
      c.fillStyle = '#0f6b3c'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#e8f2ea'
      c.lineWidth = 5
      c.strokeRect(8, 8, w - 16, h - 16)
      c.textBaseline = 'middle'
      rows.forEach(([place, km], i) => {
        const y = h / 2 + (i - (rows.length - 1) / 2) * 78
        const arrow = exit && i === 0
        if (arrow) exitArrow(c, 52, y, 60, exit)
        c.fillStyle = '#ffffff'
        c.textAlign = 'left'
        c.font = fit(c, place, arrow ? 250 : 300, 58, '700', JP)
        c.fillText(place, arrow ? 90 : 34, y)
        c.textAlign = 'right'
        c.font = `700 56px ${LATIN}`
        c.fillText(km, w - 34, y)
      })
    }),
  )

  // DAK gates are AR: drawn on black for additive blending. Big "+42s", the gate number and what it does
  const checkpoint = dak.map(({ bonus }, i) =>
    atlas.add(768, 224, (c, w, h) => {
      c.fillStyle = '#000'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#3ff6ff'
      c.lineWidth = 3
      c.strokeRect(6, 6, w - 12, h - 12)
      c0(c)
      neonText(c, `+${bonus}s`, w * 0.36, h * 0.5, `900 150px ${LATIN}`, '#3ff6ff', '#eaffff', 22)
      neonText(c, `DAK ${i + 1}`, w * 0.8, h * 0.3, `900 56px ${LATIN}`, '#ff2bd6', '#ffe8fa', 12)
      neonText(c, '送金・修理', w * 0.8, h * 0.58, `900 40px ${JP}`, '#ffd23f', '#fff8dc', 8)
      neonText(c, 'TIME EXTEND', w * 0.8, h * 0.82, `800 26px ${LATIN}`, '#3ff6ff', '#eaffff', 6)
    }),
  )

  // Goal arch, also AR: "XYZ" is the street word for a finished job
  const goal = atlas.add(1024, 256, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c0(c)
    neonText(c, 'XYZ', w * 0.3, h * 0.5, `900 170px ${LATIN}`, '#ffcc33', '#fffbe8', 30)
    neonText(c, '房総南国際空港', w * 0.74, h * 0.4, fit(c, '房総南国際空港', 500, 78, '900', JP), '#3ff6ff')
    neonText(c, "BOSO-MINAMI INT'L AIRPORT", w * 0.74, h * 0.7, fit(c, "BOSO-MINAMI INT'L AIRPORT", 500, 34, '800', LATIN), '#ff2bd6', '#ffe0f8', 10)
  })

  // How to drive, in the hideout (PC / smartphone / VR)
  const controls = atlas.add(1024, 360, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#3ff6ff'
    c.lineWidth = 3
    c.strokeRect(6, 6, w - 12, h - 12)
    c0(c)
    neonText(c, 'CANNONBALL MIDNIGHT ─ 操作', w / 2, 40, `900 34px ${JP}`, '#ff2bd6', '#ffe8fa', 8)
    const cols: [string, string[]][] = [
      ['PC', ['W 全開 / S ブレーキ', 'A・D 車線', 'クリック アクション', 'Shift ニトロ', 'Space 降りる＝中断']],
      ['スマホ', ['スティック上 全開', 'スティック下 ブレーキ', 'スティック左右 車線', 'インタラクト アクション', 'ジャンプ 降りる＝中断']],
      ['VR', ['左スティック前 全開', '左スティック後ろ ブレーキ', '左スティック左右 車線', 'トリガー アクション', 'A 降りる＝中断']],
    ]
    cols.forEach(([title, lines], k) => {
      const x = (w * (k * 2 + 1)) / 6
      neonText(c, title, x, 96, `900 40px ${JP}`, '#3ff6ff', '#eaffff', 10)
      c.fillStyle = '#e8f4ff'
      lines.forEach((line, i) => {
        c.font = fit(c, line, w / 3 - 30, 26, '800', JP)
        c.fillText(line, x, 150 + i * 42)
      })
    })
  })

  // One board per roadblock event, in course order: the trunk road (traffic police) and the base (army)
  const roadblock = [
    ['交通機動隊 検問', 'BLACK HOUND CHECKPOINT'],
    ['N◎VA軍 臨時検問', 'ARMY CHECKPOINT'],
  ].map(([title, sub]) =>
    atlas.add(640, 160, (c, w, h) => {
      c.fillStyle = '#1a0606'
      c.fillRect(0, 0, w, h)
      for (let x = -h; x < w; x += 48) {
        c.fillStyle = '#d8b018'
        c.beginPath()
        c.moveTo(x, h)
        c.lineTo(x + 24, h)
        c.lineTo(x + 24 + 16, h - 16)
        c.lineTo(x + 16, h - 16)
        c.fill()
      }
      c0(c)
      neonText(c, title, w / 2, h * 0.38, fit(c, title, 580, 64, '900', JP), '#ff3030', '#ffe8e8', 14)
      neonText(c, sub, w / 2, h * 0.7, `800 26px ${LATIN}`, '#ffffff', '#ffffff', 4)
    }),
  )

  const undersea = atlas.add(640, 140, (c, w, h) => {
    c.fillStyle = '#16324f'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#dfe9f2'
    c.lineWidth = 4
    c.strokeRect(6, 6, w - 12, h - 12)
    c0(c)
    c.fillStyle = '#fff'
    c.font = `800 58px ${JP}`
    c.fillText('館山海底トンネル', w / 2, h * 0.42)
    c.font = `700 24px ${LATIN}`
    c.fillText('TATEYAMA UNDERSEA TUNNEL  L = 640 m', w / 2, h * 0.78)
  })

  const start = atlas.add(512, 112, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c0(c)
    neonText(c, 'START', w * 0.3, h / 2, `900 70px ${LATIN}`, '#7dff8a', '#efffef', 16)
    neonText(c, '木更タタラ街', w * 0.74, h / 2, `900 44px ${JP}`, '#ffd23f', '#fff8dc', 10)
  })

  const garage = atlas.add(1024, 192, (c, w, h) => {
    c.fillStyle = '#0a0505'
    c.fillRect(0, 0, w, h)
    c0(c)
    // A lit fuse over a ball: the gang's mark
    c.shadowColor = '#ff7a1a'
    c.shadowBlur = 20
    c.fillStyle = '#1b0d06'
    c.strokeStyle = '#ff7a1a'
    c.lineWidth = 6
    c.beginPath()
    c.arc(110, h / 2 + 12, 58, 0, Math.PI * 2)
    c.fill()
    c.stroke()
    c.beginPath()
    c.moveTo(150, h / 2 - 32)
    c.quadraticCurveTo(180, 20, 200, 30)
    c.stroke()
    c.fillStyle = '#ffe14a'
    c.beginPath()
    c.arc(203, 28, 9, 0, Math.PI * 2)
    c.fill()
    c.shadowBlur = 0
    neonText(c, 'CANNONBALL', w * 0.6, h * 0.45, `900 104px ${LATIN}`, '#ff7a1a', '#fff0d8', 24)
    neonText(c, '木更タタラ街 ─ 房総南国際空港', w * 0.6, h * 0.82, `800 32px ${JP}`, '#ffd23f', '#fffbe0', 8)
  })

  const verticals: [string, string][] = [
    ['両替', '#3ff6ff'],
    ['修理', '#ff4f6e'],
    ['闇市', '#ffcc33'],
    ['義体', '#b46bff'],
    ['電脳', '#3ff6ff'],
    ['酒場', '#ff7a1a'],
    ['質屋', '#7dff8a'],
    ['薬局', '#ff2bd6'],
    ['ホテル', '#ff4f6e'],
    ['麻雀', '#7dff8a'],
    ['部品', '#ffcc33'],
    ['屋台', '#ff7a1a'],
  ]
  const vertical = verticals.map(([text, glow]) =>
    atlas.add(112, 400, (c, w, h) => {
      c.fillStyle = '#0b0a12'
      c.fillRect(0, 0, w, h)
      neonFrame(c, w, h, glow, 7, 4)
      c0(c)
      const chars = [...text]
      const step = Math.min(110, (h - 50) / chars.length)
      chars.forEach((ch, i) => neonText(c, ch, w / 2, h / 2 + (i - (chars.length - 1) / 2) * step, `900 ${Math.min(84, step * 0.86)}px ${JP}`, glow))
    }),
  )

  const banners: [string, string, string][] = [
    ['KISARA NIGHT MARKET', '#ffcc33', '木更タタラ 夜市'],
    ['NEURO DINER', '#ff2bd6', '電脳食堂'],
    ['24H CHROME', '#3ff6ff', '義体修理 24時'],
    ['TATARA FORGE', '#ff7a1a', 'タタラ鍛冶'],
    ['LUCKY 8', '#7dff8a', '八番遊技場'],
    ['MIDNIGHT FUEL', '#ff4f6e', '水素スタンド'],
    ['HYAKKI', '#ff2bd6', '百器'],
    ['SAMURAIS LOAN', '#ffcc33', 'サムライズ・ローン'],
    ['BAHARA STREET', '#3ff6ff', 'バハラ・ストリート'],
  ]
  const banner = banners.map(([text, glow, sub]) =>
    atlas.add(512, 128, (c, w, h) => {
      c.fillStyle = '#08070d'
      c.fillRect(0, 0, w, h)
      neonFrame(c, w, h, glow, 6, 4)
      c0(c)
      neonText(c, text, w / 2, h * 0.4, fit(c, text, 460, 48, '900', LATIN), glow)
      neonText(c, sub, w / 2, h * 0.76, `800 28px ${JP}`, '#ffffff', '#ffffff', 6)
    }),
  )

  const holos: [string, string, string, string][] = [
    ['義体クリニック', 'FULL BODY CHROME', '#3ff6ff', '#1a3cff'],
    ['NOVA NET', '電脳接続 無制限', '#ff2bd6', '#6b16ff'],
    ['タタラ酒造', 'SAKE / SYNTH', '#ffcc33', '#ff3d00'],
    ['FESSLAR', '公国へようこそ', '#ffe7a0', '#c08a10'],
    ['RUN THE NIGHT', '走り抜けろ', '#7dff8a', '#00a37a'],
    ['VIVA はらいそ', 'AR 観覧車 営業中', '#ff2bd6', '#7a1cff'],
    ['百器', '二十四時間 なんでも', '#ffcc33', '#ff3d00'],
    // Phase 8: the airport's ads (placeholders until the north/south owners redraw them)
    ['FLY NOVA', '空の玄関口', '#5dff7a', '#0a7a4a'],
    ['H2 STATION', '水素充填 24時間', '#3ff6ff', '#0a4aa0'],
  ]
  const holo = holos.map(([title, sub, glow, deep]) =>
    atlas.add(512, 288, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, deep + '55')
      g.addColorStop(1, '#00000000')
      c.fillStyle = '#000'
      c.fillRect(0, 0, w, h)
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      c.strokeStyle = glow + '88'
      c.lineWidth = 3
      c.strokeRect(6, 6, w - 12, h - 12)
      // Rotating sigil
      c.strokeStyle = glow
      c.lineWidth = 4
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(92, h / 2, 34 + i * 18, i, i + 4.2)
        c.stroke()
      }
      c.textAlign = 'left'
      c.textBaseline = 'middle'
      neonText(c, title, 170, h * 0.42, fit(c, title, 320, 64, '900', JP), glow)
      neonText(c, sub, 172, h * 0.7, fit(c, sub, 320, 30, '800', JP), '#ffffff', '#ffffff', 6)
      c.fillStyle = '#00000066'
      for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 2)
    }),
  )

  // Lit windows over a dark wall: 4 floors of 6 bays per tile (about 12 m square)
  const facade = Array.from({ length: 6 }, (_, k) =>
    atlas.add(192, 192, (c, w, h) => {
      c.fillStyle = k % 2 ? '#0d1018' : '#12121a'
      c.fillRect(0, 0, w, h)
      const cols = 6,
        rows = 4
      const warm = ['#ffd58a', '#ffbf6b', '#fff1c4', '#9fd6ff', '#c7a6ff', '#7dfff0']
      for (let r = 0; r < rows; r++)
        for (let q = 0; q < cols; q++) {
          const lit = rand() < (k < 3 ? 0.42 : 0.28)
          c.fillStyle = lit ? warm[Math.floor(rand() * (k < 3 ? 3 : 6))] : '#1b2130'
          c.globalAlpha = lit ? 0.55 + rand() * 0.45 : 1
          c.fillRect(q * 32 + 6, r * 48 + 12, 20, 26)
          c.globalAlpha = 1
        }
    }),
  )

  // Restricted-area plates on fences: the base, the airport garrison and the hydrogen plant
  const warnings = (
    [
      ['base', '立入禁止', '日本軍 館山基地', 'RESTRICTED AREA'],
      ['garrison', '立入禁止', '日本軍 房総南駐屯地', 'RESTRICTED AREA'],
      ['plant', '火気厳禁', '水素プラント', 'NO OPEN FLAMES'],
    ] as const
  ).map(
    ([, head, body, latin]) =>
      atlas.add(384, 192, (c, w) => {
        c.fillStyle = '#e8e4d8'
        c.fillRect(0, 0, w, 192)
        c.fillStyle = '#c8141e'
        c.fillRect(0, 0, w, 60)
        c0(c)
        c.fillStyle = '#ffffff'
        c.font = `900 44px ${JP}`
        c.fillText(head, w / 2, 32)
        c.fillStyle = '#111'
        c.font = fit(c, body, w - 30, 30, '800', JP)
        c.fillText(body, w / 2, 96)
        c.font = `800 26px ${LATIN}`
        c.fillText(latin, w / 2, 146)
      }),
  )
  const warning = { base: warnings[0], garrison: warnings[1], plant: warnings[2] }

  const crest = atlas.add(256, 256, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c.shadowColor = '#ffcf5a'
    c.shadowBlur = 18
    c.strokeStyle = '#ffd770'
    c.lineWidth = 7
    c.beginPath()
    c.arc(w / 2, h / 2, 104, 0, Math.PI * 2)
    c.stroke()
    c.beginPath()
    c.arc(w / 2, h / 2, 82, 0, Math.PI * 2)
    c.stroke()
    // A crown of five points above a shield
    c.beginPath()
    c.moveTo(70, 104)
    for (let i = 0; i <= 4; i++) {
      c.lineTo(70 + i * 29, 70)
      if (i < 4) c.lineTo(84 + i * 29, 98)
    }
    c.lineTo(186, 104)
    c.stroke()
    c.beginPath()
    c.moveTo(84, 118)
    c.lineTo(172, 118)
    c.lineTo(172, 160)
    c.quadraticCurveTo(128, 205, 84, 160)
    c.closePath()
    c.stroke()
    c.shadowBlur = 0
  })

  const temple = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c0(c)
    neonText(c, 'TEMPLE FLOAT', w / 2, h * 0.4, `900 60px ${LATIN}`, '#ff5a3c', '#fff0e8', 22)
    neonText(c, '海上都市 テンプル・フロート', w / 2, h * 0.8, `800 26px ${JP}`, '#ffd23f', '#fff6d8', 8)
  })

  const port = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#123a73'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#e6eefc'
    c.lineWidth = 4
    c.strokeRect(6, 6, w - 12, h - 12)
    c0(c)
    c.fillStyle = '#fff'
    c.font = `800 52px ${JP}`
    c.fillText('館山港 コンテナ埠頭', w / 2, h * 0.42)
    c.font = `800 22px ${LATIN}`
    c.fillText('TATEYAMA CONTAINER TERMINAL', w / 2, h * 0.8)
  })

  const speed = atlas.add(128, 128, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#f2f2f2'
    c.beginPath()
    c.arc(w / 2, h / 2, 60, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#d0101e'
    c.lineWidth = 12
    c.beginPath()
    c.arc(w / 2, h / 2, 54, 0, Math.PI * 2)
    c.stroke()
    c0(c)
    c.fillStyle = '#1a2a6e'
    c.font = `900 50px ${LATIN}`
    c.fillText('80', w / 2, h / 2 + 3)
  })

  // Graffiti tag for the garage wall
  const tag = atlas.add(384, 160, (c, w, h) => {
    c.fillStyle = '#17141a'
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(w / 2, h / 2)
    c.rotate(-0.08)
    c0(c)
    neonText(c, 'RUN OR RUST', 0, 0, `italic 900 54px ${LATIN}`, '#7dff8a', '#eaffea', 12)
    c.restore()
  })

  // Phase 8 tiles. Placeholders (ground colour and one line); the owners redraw them in stage 1
  const junction = {
    gate: atlas.add(640, 256, (c, w, h) => plain(c, w, h, '#0f6b3c', '↗ 公国正門', '#ffffff', '↑ 房総南国際空港・館山')),
    plant: atlas.add(640, 256, (c, w, h) => plain(c, w, h, '#0f6b3c', '↗ 水素プラント', '#ffffff', '↑ 房総南国際空港')),
  }
  const gore = {
    gate: atlas.add(320, 160, (c, w, h) => plain(c, w, h, '#0f6b3c', '公国正門', '#ffffff', 'EXIT')),
    plant: atlas.add(320, 160, (c, w, h) => plain(c, w, h, '#0f6b3c', '水素プラント', '#ffffff', 'EXIT')),
  }
  const noSignal = atlas.add(512, 128, (c, w, h) => plain(c, w, h, '#2a1a06', 'この先 圏外', '#ffcc33', 'NO SIGNAL AHEAD'))
  const depth = DEPTHS.map((m) => atlas.add(256, 128, (c, w, h) => plain(c, w, h, '#16324f', `海面下 ${m} m`, '#dff2ff')))
  const emergency = atlas.add(256, 96, (c, w, h) => plain(c, w, h, '#0c6a34', '非常口 EXIT'))
  const airport = atlas.add(1024, 192, (c, w, h) => plain(c, w, h, '#0a1424', '房総南国際空港', '#eef4ff', "BOSO-MINAMI INTERNATIONAL AIRPORT"))
  const terminal = atlas.add(512, 128, (c, w, h) => plain(c, w, h, '#102030', '出発 DEPARTURES', '#ffd23f'))
  const plant = atlas.add(512, 128, (c, w, h) => plain(c, w, h, '#0a2a3a', '水素プラント', '#dff2ff', 'HYDROGEN PLANT'))
  const baseGate = atlas.add(512, 128, (c, w, h) => plain(c, w, h, '#1a2016', '日本軍 館山基地', '#e8f4ff', 'TATEYAMA BASE'))
  const glass = [0, 1].map((k) =>
    atlas.add(192, 192, (c, w, h) => {
      c.fillStyle = k ? '#0c1a2a' : '#10223a'
      c.fillRect(0, 0, w, h)
      c.fillStyle = k ? '#5fa8e0' : '#8fd0ff'
      for (let y = 8; y < h; y += 46) for (let x = 6; x < w; x += 46) c.fillRect(x, y, 40, 40)
    }),
  )

  return {
    texture: atlas.texture(),
    distance,
    checkpoint,
    goal,
    controls,
    roadblock,
    undersea,
    start,
    garage,
    vertical,
    banner,
    holo,
    facade,
    warning,
    crest,
    temple,
    port,
    speed,
    tag,
    junction,
    gore,
    noSignal,
    depth,
    emergency,
    airport,
    terminal,
    plant,
    baseGate,
    glass,
  }
}

/** Soft round spot: white with alpha falling to zero at the edge. For halos and light pools. */
export function spotTexture() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')!
  const img = c.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2)
      const a = Math.max(0, 1 - r)
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255
      img.data[i + 3] = Math.round(255 * a * a)
    }
  c.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  return tex
}
