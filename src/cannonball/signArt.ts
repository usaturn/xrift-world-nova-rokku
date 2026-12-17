// Runtime texture atlas for the course: road signs, neon, holograms and lit facades.
// All text here is original to this world.
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { random } from '../build'

/** Corners in Batch.quad order: (l,b) (r,b) (r,t) (l,t) */
export type UV = number[]

const JP = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", "Meiryo", "IPAGothic", sans-serif'
const LATIN = '"Arial Black", "Helvetica Neue", Arial, sans-serif'
type Ctx = CanvasRenderingContext2D

export class Atlas {
  readonly canvas: HTMLCanvasElement
  private c: Ctx
  private x = 0
  private y = 0
  private row = 0
  /** Tiles are drawn in design pixels and stored at `scale` to keep the atlas at one 2048 square */
  constructor(
    readonly size = 2048,
    readonly scale = 0.68,
  ) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = this.canvas.height = size
    this.c = this.canvas.getContext('2d')!
    this.c.fillStyle = '#000'
    this.c.fillRect(0, 0, size, size)
  }
  add(dw: number, dh: number, draw: (c: Ctx, w: number, h: number) => void): UV {
    const w = Math.ceil(dw * this.scale),
      h = Math.ceil(dh * this.scale)
    if (this.x + w > this.size) {
      this.x = 0
      this.y += this.row + 2
      this.row = 0
    }
    if (this.y + h > this.size) throw new Error('course atlas is full')
    const x = this.x,
      y = this.y
    this.x += w + 2
    this.row = Math.max(this.row, h)
    const c = this.c
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    c.scale(this.scale, this.scale)
    draw(c, dw, dh)
    c.restore()
    const s = this.size
    const l = (x + 0.5) / s,
      r = (x + w - 0.5) / s,
      t = 1 - (y + 0.5) / s,
      b = 1 - (y + h - 0.5) / s
    return [l, b, r, b, r, t, l, t]
  }
  texture() {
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

/** Draw every tile once. Returns the atlas and the UVs of each tile. */
export function drawSigns(remaining: { at: number; rows: [string, string][] }[], dak: { s: number; bonus: number }[]) {
  const atlas = new Atlas(2048)
  const rand = random(4417)
  const c0 = (c: Ctx) => {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
  }

  // Expressway guide boards: green, white text, rows of "place  distance"
  const distance = remaining.map(({ rows }) =>
    atlas.add(512, 200, (c, w, h) => {
      c.fillStyle = '#0f6b3c'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#e8f2ea'
      c.lineWidth = 5
      c.strokeRect(8, 8, w - 16, h - 16)
      c.textBaseline = 'middle'
      rows.forEach(([place, km], i) => {
        const y = h / 2 + (i - (rows.length - 1) / 2) * 78
        c.fillStyle = '#ffffff'
        c.textAlign = 'left'
        c.font = fit(c, place, 300, 58, '700', JP)
        c.fillText(place, 34, y)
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
    neonText(c, '館山港', w * 0.74, h * 0.4, `900 78px ${JP}`, '#3ff6ff')
    neonText(c, 'TATEYAMA PORT', w * 0.74, h * 0.7, `800 34px ${LATIN}`, '#ff2bd6', '#ffe0f8', 10)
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

  const roadblock = [
    ['国境警備隊 検問', 'FESSLAR BORDER CHECK'],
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
    c.fillText('TATEYAMA UNDERSEA TUNNEL', w / 2, h * 0.78)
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
    neonText(c, '木更タタラ街 ─ 館山港', w * 0.6, h * 0.82, `800 32px ${JP}`, '#ffd23f', '#fffbe0', 8)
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

  const warning = atlas.add(384, 192, (c, w, h) => {
    c.fillStyle = '#e8e4d8'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#c8141e'
    c.fillRect(0, 0, w, 60)
    c0(c)
    c.fillStyle = '#ffffff'
    c.font = `900 44px ${JP}`
    c.fillText('立入禁止', w / 2, 32)
    c.fillStyle = '#111'
    c.font = `800 30px ${JP}`
    c.fillText('日本軍 館山基地', w / 2, 96)
    c.font = `800 26px ${LATIN}`
    c.fillText('RESTRICTED AREA', w / 2, 146)
  })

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

  const tunnel = atlas.add(384, 96, (c, w, h) => {
    c.fillStyle = '#16324f'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#dfe9f2'
    c.lineWidth = 3
    c.strokeRect(5, 5, w - 10, h - 10)
    c0(c)
    c.fillStyle = '#ffffff'
    c.font = `800 44px ${JP}`
    c.fillText('潮騒トンネル', w / 2, h * 0.42)
    c.font = `700 18px ${LATIN}`
    c.fillText('SHIOSAI TUNNEL  L = 500 m', w / 2, h * 0.8)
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
    tunnel,
    temple,
    port,
    speed,
    tag,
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
