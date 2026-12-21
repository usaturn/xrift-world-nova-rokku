// Runtime texture atlas for the course: road signs, neon, holograms and lit facades.
// All text here is original to this world.
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three'
import { random } from '../build'
import { gameName, type GuideSign } from './types'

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

const pickOf = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]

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

// ---------------------------------------------------------------------------
// Pictograms and boards for the phase 8 tiles (all drawn here; no images)
// ---------------------------------------------------------------------------

/** Airliner seen from above, nose toward -y before `angle` (rad, clockwise) turns it */
function plane(c: Ctx, x: number, y: number, size: number, angle: number, fill: string) {
  const k = size / 100
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(k, k)
  c.fillStyle = fill
  c.beginPath()
  // Fuselage
  c.moveTo(0, -50)
  c.quadraticCurveTo(7, -44, 7, -30)
  c.lineTo(7, -8)
  // Right wing
  c.lineTo(48, 10)
  c.lineTo(48, 18)
  c.lineTo(7, 8)
  c.lineTo(6, 32)
  // Right tailplane
  c.lineTo(20, 42)
  c.lineTo(20, 48)
  c.lineTo(0, 43)
  // Left side, mirrored
  c.lineTo(-20, 48)
  c.lineTo(-20, 42)
  c.lineTo(-6, 32)
  c.lineTo(-7, 8)
  c.lineTo(-48, 18)
  c.lineTo(-48, 10)
  c.lineTo(-7, -8)
  c.lineTo(-7, -30)
  c.quadraticCurveTo(-7, -44, 0, -50)
  c.fill()
  c.restore()
}

/** A filled arrowhead at (x, y) pointing along `angle` (rad, 0 = +x) */
function arrowHead(c: Ctx, x: number, y: number, angle: number, len: number, half: number) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.beginPath()
  c.moveTo(len * 0.6, 0)
  c.lineTo(-len * 0.4, -half)
  c.lineTo(-len * 0.4, half)
  c.closePath()
  c.fill()
  c.restore()
}

/** Expressway board frame: a green ground with a white inset border */
function greenBoard(c: Ctx, w: number, h: number) {
  c.fillStyle = '#0f6b3c'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#e8f2ea'
  c.lineWidth = 5
  c.strokeRect(8, 8, w - 16, h - 16)
}

/**
 * Junction diagram (640×256) on the gantry before a branch: the main road goes straight on, the link road leaves
 * the leftmost lane, climbs and crosses over the main road to the right (the gap in the main arrow is the bridge)
 */
function junctionBoard(c: Ctx, w: number, h: number, branch: string, branchLatin: string, main: string, mainLatin: string) {
  greenBoard(c, w, h)
  const mx = 148
  c.fillStyle = '#ffffff'
  c.strokeStyle = '#ffffff'
  // Main road: a straight shaft and its head
  c.fillRect(mx - 15, 76, 30, h - 92)
  arrowHead(c, mx, 52, -Math.PI / 2, 56, 34)
  // Link road: off the left of the shaft, up the left side, then over the main road to the upper right
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const over = () => {
    c.beginPath()
    c.moveTo(80, 126)
    c.bezierCurveTo(80, 92, 150, 86, 214, 64)
  }
  c.strokeStyle = '#0f6b3c'
  c.lineWidth = 42
  over()
  c.stroke()
  c.strokeStyle = '#ffffff'
  c.lineWidth = 20
  c.beginPath()
  c.moveTo(mx - 12, 222)
  c.bezierCurveTo(100, 206, 80, 180, 80, 126)
  c.stroke()
  over()
  c.stroke()
  arrowHead(c, 222, 60, -0.45, 46, 26)
  // Destinations: the branch at the top right, the main road under the rule
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  c.fillStyle = '#ffffff'
  c.font = fit(c, branch, w - 290, 64, '800', JP)
  c.fillText(branch, 266, 72)
  c.font = fit(c, branchLatin, w - 290, 24, '700', LATIN)
  c.fillText(branchLatin, 268, 118)
  c.fillRect(262, 142, w - 286, 3)
  arrowHead(c, 284, 186, -Math.PI / 2, 26, 14)
  c.fillRect(280, 190, 8, 24)
  c.font = fit(c, main, w - 340, 44, '800', JP)
  c.fillText(main, 306, 186)
  c.font = fit(c, mainLatin, w - 340, 20, '700', LATIN)
  c.fillText(mainLatin, 308, 224)
}

/** Exit sign (320×160) on the gore, where the link road peels off to the left */
function goreBoard(c: Ctx, w: number, h: number, place: string) {
  greenBoard(c, w, h)
  c.fillStyle = '#ffffff'
  c.strokeStyle = '#ffffff'
  c.lineWidth = 16
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(82, 130)
  c.lineTo(82, 92)
  c.quadraticCurveTo(82, 70, 60, 54)
  c.stroke()
  arrowHead(c, 48, 44, -2.5, 44, 24)
  c0Centre(c)
  c.font = `900 52px ${JP}`
  c.fillText('出口', 210, 50)
  c.font = fit(c, place, 180, 32, '800', JP)
  c.fillText(place, 210, 96)
  c.font = `800 24px ${LATIN}`
  c.fillText('EXIT', 210, 132)
}

function c0Centre(c: Ctx) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
}

/** Yellow and black hazard stripes across a band */
function hazard(c: Ctx, w: number, y: number, h: number) {
  c.save()
  c.beginPath()
  c.rect(0, y, w, h)
  c.clip()
  c.fillStyle = '#111'
  c.fillRect(0, y, w, h)
  c.fillStyle = '#f2c018'
  for (let x = -h; x < w + h; x += h * 2) {
    c.beginPath()
    c.moveTo(x, y + h)
    c.lineTo(x + h, y + h)
    c.lineTo(x + h * 2, y)
    c.lineTo(x + h, y)
    c.fill()
  }
  c.restore()
}

/** Red prohibition roundel: a ring and a slash over whatever was drawn at (x, y) */
function prohibit(c: Ctx, x: number, y: number, r: number) {
  c.strokeStyle = '#d0141e'
  c.lineWidth = r * 0.2
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.stroke()
  c.beginPath()
  c.moveTo(x - r * 0.7, y - r * 0.7)
  c.lineTo(x + r * 0.7, y + r * 0.7)
  c.stroke()
}

/** A flame: for "no open flames" */
function flame(c: Ctx, x: number, y: number, r: number, fill: string) {
  c.fillStyle = fill
  c.beginPath()
  c.moveTo(x, y - r)
  c.bezierCurveTo(x + r * 0.9, y - r * 0.1, x + r * 0.7, y + r * 0.8, x, y + r * 0.8)
  c.bezierCurveTo(x - r * 0.7, y + r * 0.8, x - r * 0.8, y + r * 0.1, x - r * 0.2, y - r * 0.3)
  c.quadraticCurveTo(x - r * 0.1, y - r * 0.55, x, y - r)
  c.fill()
}

/** A walking figure (pictogram), about 2r tall */
function walker(c: Ctx, x: number, y: number, r: number, ink: string, run = false) {
  c.fillStyle = ink
  c.strokeStyle = ink
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.lineWidth = r * 0.26
  c.beginPath()
  c.arc(x + r * 0.15, y - r * 0.8, r * 0.2, 0, Math.PI * 2)
  c.fill()
  const lean = run ? 0.35 : 0.1
  const hip: [number, number] = [x - r * lean * 0.3, y + r * 0.15]
  const neck: [number, number] = [x + r * lean * 0.4, y - r * 0.5]
  const seg = (...pts: [number, number][]) => {
    c.beginPath()
    c.moveTo(...pts[0])
    for (const p of pts.slice(1)) c.lineTo(...p)
    c.stroke()
  }
  seg(neck, hip)
  seg([neck[0], neck[1] + r * 0.12], [x + r * 0.55, y - r * (run ? 0.05 : 0.15)], [x + r * 0.75, y - r * (run ? 0.35 : 0.0)])
  seg([neck[0], neck[1] + r * 0.12], [x - r * 0.4, y - r * 0.15], [x - r * 0.55, y + r * 0.15])
  seg(hip, [x + r * 0.35, y + r * 0.55], [x + r * 0.35, y + r * 0.95])
  seg(hip, [x - r * 0.25, y + r * 0.55], [x - r * 0.65, y + r * 0.8])
}

/** Wavy lines (the sea surface) across [x0, x1] at y */
function waves(c: Ctx, x0: number, x1: number, y: number, amp: number, period: number) {
  c.beginPath()
  c.moveTo(x0, y)
  for (let x = x0; x <= x1; x += 2) c.lineTo(x, y + Math.sin(((x - x0) / period) * Math.PI * 2) * amp)
  c.stroke()
}

/** Five-pointed star */
function star(c: Ctx, x: number, y: number, r: number) {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      k = i % 2 ? r * 0.42 : r
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
  }
  c.closePath()
  c.fill()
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
        // The distance first: the place name gets what is left of the row (it is wider now that distances run to 106 km)
        c.font = `700 56px ${LATIN}`
        const kmWidth = c.measureText(km).width
        const x0 = arrow ? 90 : 34
        c.textAlign = 'left'
        c.font = fit(c, place, Math.min(arrow ? 250 : 300, w - 34 - kmWidth - 18 - x0), 58, '700', JP)
        c.fillText(place, x0, y)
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
    // Chequered bands, top and bottom (they glow where the AR adds them)
    for (let x = 0, k = 0; x < w; x += 16, k++)
      for (let row = 0; row < 2; row++) {
        c.fillStyle = (k + row) % 2 ? '#6a6a6a' : '#000'
        c.fillRect(x, row * 10, 16, 10)
        c.fillRect(x, h - 20 + row * 10, 16, 10)
      }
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
    neonText(c, `${gameName.title} ─ 操作`, w / 2, 40, `900 34px ${JP}`, '#ff2bd6', '#ffe8fa', 8)
    const cols: [string, string[]][] = [
      ['PC', ['W 全開 / S ブレーキ', 'A・D 車線 / Shift ニトロ', 'クリック テザー・ジャミング', 'P 一時停止・再開', 'Space / Backspace 中断']],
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

  // One board per roadblock event, in course order: the trunk road (Black Hound, the traffic police) and the base
  // (the army). Each hangs under its gantry over all our lanes
  const roadblock = (['police', 'army'] as const).map((kind) =>
    atlas.add(640, 160, (c, w, h) => {
      const police = kind === 'police'
      c.fillStyle = police ? '#070a14' : '#1a2014'
      c.fillRect(0, 0, w, h)
      hazard(c, w, h - 18, 18)
      if (police) {
        // The light bar along the top
        for (let i = 0; i < 16; i++) {
          const col = i % 2 ? '#ff2a2a' : '#2a6aff'
          c.shadowColor = col
          c.shadowBlur = 12
          c.fillStyle = col
          c.fillRect(8 + i * 39.5, 6, 32, 8)
        }
        c.shadowBlur = 0
        // A hound's head on a shield
        c.fillStyle = '#c8d4ff'
        c.beginPath()
        c.moveTo(22, 30)
        c.lineTo(102, 30)
        c.lineTo(102, 92)
        c.quadraticCurveTo(62, 130, 22, 92)
        c.closePath()
        c.fill()
        c.fillStyle = '#070a14'
        const dog: [number, number][] = [[49, 38], [56, 56], [74, 57], [94, 70], [91, 80], [72, 82], [64, 92], [56, 112], [40, 110], [42, 82], [36, 60], [43, 52]]
        c.beginPath()
        dog.forEach(([x, y]) => c.lineTo(x, y))
        c.closePath()
        c.fill()
      } else {
        c.strokeStyle = '#c8a850'
        c.lineWidth = 4
        c.strokeRect(6, 6, w - 12, h - 30)
        c.fillStyle = '#c8a850'
        star(c, 62, 70, 40)
      }
      c0(c)
      const [title, sub] = police ? ['交通機動隊 検問', 'BLACK HOUND CHECKPOINT  ─  STOP'] : ['N◎VA軍 臨時検問', 'ARMY CHECKPOINT  ─  停止せよ']
      neonText(c, title, 376, 62, fit(c, title, 470, 62, '900', JP), police ? '#ff3030' : '#ffb020', police ? '#ffecec' : '#fff4dc', 14)
      c.fillStyle = police ? '#dfe6ff' : '#e8e4c8'
      c.font = fit(c, sub, 470, 24, '800', police ? LATIN : JP)
      c.fillText(sub, 376, 112)
    }),
  )

  // The tunnel's name plate over the portal (no length: inside, the told distance runs faster than the drive)
  const undersea = atlas.add(640, 140, (c, w, h) => {
    c.fillStyle = '#0e2440'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#dfe9f2'
    c.lineWidth = 4
    c.strokeRect(6, 6, w - 12, h - 12)
    // A tunnel mouth under the waves
    c.strokeStyle = '#6fc4ff'
    c.lineWidth = 3
    waves(c, 24, 112, 30, 3, 22)
    c.fillStyle = '#dfe9f2'
    c.beginPath()
    c.moveTo(30, 116)
    c.lineTo(30, 70)
    c.arc(68, 70, 38, Math.PI, 0)
    c.lineTo(106, 116)
    c.closePath()
    c.fill()
    c.fillStyle = '#0e2440'
    c.beginPath()
    c.moveTo(44, 116)
    c.lineTo(44, 74)
    c.arc(68, 74, 24, Math.PI, 0)
    c.lineTo(92, 116)
    c.closePath()
    c.fill()
    c0(c)
    c.fillStyle = '#fff'
    c.font = `800 58px ${JP}`
    c.fillText('館山海底トンネル', 376, h * 0.4)
    const latin = 'TATEYAMA UNDERSEA TUNNEL'
    c.font = fit(c, latin, 480, 24, '700', LATIN)
    c.fillText(latin, 376, h * 0.78)
  })

  const start = atlas.add(512, 112, (c, w, h) => {
    c.fillStyle = '#000'
    c.fillRect(0, 0, w, h)
    c0(c)
    neonText(c, 'START', w * 0.26, h / 2, fit(c, 'START', 220, 70, '900', LATIN), '#7dff8a', '#efffef', 16)
    neonText(c, '木更タタラ街', w * 0.73, h / 2, fit(c, '木更タタラ街', 250, 44, '900', JP), '#ffd23f', '#fff8dc', 10)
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
    c.shadowColor = '#ffd23f'
    c.shadowBlur = 10
    plane(c, w * 0.6 + 268, h * 0.82, 34, Math.PI / 2, '#fff4c0')
    c.shadowBlur = 0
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
    // Phase 8: the airport's ads (holo[7], holo[8])
    ['FLY NOVA', '房総南から 世界の夜へ', '#5dff7a', '#0a7a4a'],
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
      // Rotating sigil; the airport's ads carry a plane or a hydrogen molecule inside it instead
      c.strokeStyle = glow
      c.lineWidth = 4
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(92, h / 2, 34 + i * 18, i, i + 4.2)
        c.stroke()
      }
      c.shadowColor = glow
      c.shadowBlur = 12
      if (title === 'FLY NOVA') plane(c, 92, h / 2, 58, 0.6, '#eafff2')
      if (title === 'H2 STATION') {
        c.fillStyle = '#eaffff'
        for (const dx of [-16, 16]) {
          c.beginPath()
          c.arc(92 + dx, h / 2, 13, 0, Math.PI * 2)
          c.fill()
        }
        c.fillRect(80, h / 2 - 3, 24, 6)
      }
      c.shadowBlur = 0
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

  // Plates on fences: the base and the airport garrison (keep out), the hydrogen plant (no open flames)
  const warnings = (
    [
      ['base', '立入禁止', '日本軍 館山基地', 'RESTRICTED AREA', 'walker'],
      ['garrison', '立入禁止', '日本軍 房総南駐屯地', 'KEEP OUT  ARMED GUARD', 'walker'],
      ['plant', '火気厳禁', '水素プラント 高圧ガス', 'NO OPEN FLAMES', 'flame'],
    ] as const
  ).map(([, head, body, latin, icon]) =>
    atlas.add(384, 192, (c, w, h) => {
      c.fillStyle = '#ece8dc'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#c8141e'
      c.fillRect(0, 0, w, 58)
      c0(c)
      c.fillStyle = '#ffffff'
      c.font = `900 44px ${JP}`
      c.fillText(head, w / 2, 31)
      // The pictogram under its red roundel, then what the plate is about
      if (icon === 'walker') walker(c, 56, 124, 36, '#111')
      else flame(c, 56, 126, 30, '#e8641a')
      prohibit(c, 56, 124, 40)
      c.fillStyle = '#111'
      c.font = fit(c, body, w - 130, 30, '800', JP)
      c.fillText(body, 238, 104)
      c.font = fit(c, latin, w - 130, 22, '800', LATIN)
      c.fillText(latin, 238, 148)
      c.fillStyle = '#c8141e'
      c.fillRect(0, h - 8, w, 8)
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

  // Branch gantries (junction diagrams) and the exit signs on the gores
  const junction = {
    gate: atlas.add(640, 256, (c, w, h) => junctionBoard(c, w, h, '公国正門', 'FESSLAR MAIN GATE', '房総南国際空港・館山', 'BOSO-MINAMI AIRPORT  TATEYAMA')),
    plant: atlas.add(640, 256, (c, w, h) => junctionBoard(c, w, h, '水素プラント', 'HYDROGEN PLANT', '房総南国際空港', 'BOSO-MINAMI AIRPORT')),
  }
  const gore = {
    gate: atlas.add(320, 160, (c, w, h) => goreBoard(c, w, h, '公国正門')),
    plant: atlas.add(320, 160, (c, w, h) => goreBoard(c, w, h, '水素プラント')),
  }

  // Before the undersea tunnel: the phones and the AR go dead inside
  const noSignal = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#17110a'
    c.fillRect(0, 0, w, h)
    hazard(c, w, 0, 14)
    hazard(c, w, h - 14, 14)
    // An aerial with its waves, struck out
    c.strokeStyle = '#ffcc33'
    c.fillStyle = '#ffcc33'
    c.lineWidth = 5
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(66, 92)
    c.lineTo(66, 46)
    c.stroke()
    for (const r of [14, 26]) {
      c.beginPath()
      c.arc(66, 46, r, -Math.PI * 0.85, -Math.PI * 0.6)
      c.stroke()
      c.beginPath()
      c.arc(66, 46, r, -Math.PI * 0.4, -Math.PI * 0.15)
      c.stroke()
    }
    prohibit(c, 66, 64, 40)
    c0(c)
    neonText(c, 'この先 圏外', 300, 56, `900 54px ${JP}`, '#ffb020', '#fff4d0', 14)
    c.fillStyle = '#ffe9b0'
    c.font = `800 22px ${LATIN}`
    c.fillText('NO SIGNAL AHEAD  ─  AR OFFLINE', 300, 96)
  })

  // Depth boards on the tunnel wall: how far under the sea surface the road is
  const depth = DEPTHS.map((m) =>
    atlas.add(256, 128, (c, w, h) => {
      c.fillStyle = '#081d36'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#9fd0ff'
      c.lineWidth = 3
      c.strokeRect(5, 5, w - 10, h - 10)
      c.strokeStyle = '#3fa8ff'
      c.lineWidth = 3
      waves(c, 14, w - 14, 22, 4, 28)
      waves(c, 14, w - 14, 32, 3, 28)
      // A down arrow from the surface
      c.fillStyle = '#dff2ff'
      c.fillRect(38, 40, 8, 46)
      arrowHead(c, 42, 98, Math.PI / 2, 30, 17)
      c0(c)
      c.fillStyle = '#dff2ff'
      c.font = `800 24px ${JP}`
      c.fillText('海面下', 150, 54)
      neonText(c, `${m} m`, 150, 92, `900 52px ${LATIN}`, '#3fa8ff', '#f0faff', 10)
    }),
  )

  const emergency = atlas.add(256, 96, (c, w, h) => {
    c.fillStyle = '#0a8a46'
    c.fillRect(0, 0, w, h)
    // A figure running out through a doorway
    c.fillStyle = '#f4fff6'
    c.fillRect(62, 14, 34, 68)
    c.fillStyle = '#0a8a46'
    c.fillRect(67, 19, 24, 63)
    walker(c, 40, 52, 30, '#f4fff6', true)
    c0(c)
    c.fillStyle = '#f4fff6'
    c.font = `900 38px ${JP}`
    c.fillText('非常口', 174, 36)
    c.font = `900 28px ${LATIN}`
    c.fillText('EXIT', 174, 72)
  })

  // The terminal's name over its glass front: backlit channel letters
  const airport = atlas.add(1024, 192, (c, w, h) => {
    c.fillStyle = '#05080e'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#3ff6ff'
    c.fillRect(0, 6, w, 3)
    c.fillRect(0, h - 9, w, 3)
    c.shadowColor = '#7fdcff'
    c.shadowBlur = 20
    plane(c, 100, 96, 120, 0.75, '#eaf8ff')
    c.shadowBlur = 0
    c0(c)
    neonText(c, '房総南国際空港', 590, 80, fit(c, '房総南国際空港', 760, 96, '900', JP), '#9fdcff', '#ffffff', 22)
    neonText(c, 'BOSO-MINAMI INTERNATIONAL AIRPORT', 590, 150, fit(c, 'BOSO-MINAMI INTERNATIONAL AIRPORT', 760, 34, '800', LATIN), '#3ff6ff', '#e8ffff', 10)
  })

  // Under the departures deck at the end of the run-out: airport-style yellow on black
  const terminal = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#121316'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#3a3c42'
    c.fillRect(w / 2 - 2, 14, 4, h - 28)
    const ink = '#ffd23f'
    plane(c, 46, 62, 62, 0.9, ink)
    plane(c, 302, 62, 62, 2.3, ink)
    c0(c)
    c.fillStyle = ink
    c.font = `900 46px ${JP}`
    c.fillText('出発', 160, 50)
    c.fillText('到着', 412, 50)
    c.font = `800 20px ${LATIN}`
    c.fillText('DEPARTURES', 160, 98)
    c.fillText('ARRIVALS', 412, 98)
  })

  // The hydrogen plant's name board at its gate
  const plant = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#071c2b'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#3ff6ff'
    c.fillRect(0, h - 12, w, 4)
    c.shadowColor = '#3ff6ff'
    c.shadowBlur = 14
    c.strokeStyle = '#3ff6ff'
    c.lineWidth = 6
    c.beginPath()
    c.arc(66, 62, 44, 0, Math.PI * 2)
    c.stroke()
    c.shadowBlur = 0
    c0(c)
    c.fillStyle = '#ffffff'
    c.font = `900 50px ${LATIN}`
    c.fillText('H', 58, 64)
    c.font = `900 26px ${LATIN}`
    c.fillText('2', 86, 80)
    c.font = `900 50px ${JP}`
    c.fillText('水素プラント', 306, 50)
    c.fillStyle = '#7ff8ff'
    c.font = `800 24px ${LATIN}`
    c.fillText('HYDROGEN PLANT', 306, 94)
  })

  // The base's name board at its gate: olive and brass
  const baseGate = atlas.add(512, 128, (c, w, h) => {
    c.fillStyle = '#1c2418'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#c8a850'
    c.lineWidth = 4
    c.strokeRect(7, 7, w - 14, h - 14)
    c.fillStyle = '#c8a850'
    c.beginPath()
    c.arc(66, 64, 40, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#1c2418'
    star(c, 66, 66, 30)
    c0(c)
    c.fillStyle = '#f2f4ea'
    c.font = fit(c, '日本軍 館山基地', 340, 48, '900', JP)
    c.fillText('日本軍 館山基地', 304, 52)
    c.fillStyle = '#c8d4b0'
    c.font = `800 24px ${LATIN}`
    c.fillText('TATEYAMA BASE', 304, 96)
  })

  // Curtain wall for the terminal: mullions, floor slabs, the hall's light (k = 0 warm, 1 cool) and reflections
  const glassRand = random(4419)
  const glass = [0, 1].map((k) =>
    atlas.add(192, 192, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, k ? '#0a1626' : '#0e2238')
      g.addColorStop(1, k ? '#1c3e5e' : '#2a5a82')
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
      // Light in the hall behind each floor's glass
      for (let y = 0; y < h; y += 64)
        for (let x = 0; x < w; x += 48) {
          c.globalAlpha = 0.25 + glassRand() * 0.35
          c.fillStyle = k ? pickOf(glassRand, ['#9fd6ff', '#cfe8ff', '#7fc0ff']) : pickOf(glassRand, ['#ffd9a0', '#ffe8c0', '#bfe6ff'])
          c.fillRect(x + 3, y + 30, 42, 30)
        }
      c.globalAlpha = 1
      // Reflections of the sky across the panes
      c.fillStyle = '#ffffff14'
      c.beginPath()
      c.moveTo(0, h * 0.55)
      c.lineTo(w * 0.55, 0)
      c.lineTo(w * 0.8, 0)
      c.lineTo(0, h * 0.85)
      c.fill()
      // Mullions and floor slabs
      c.fillStyle = '#081018'
      for (let x = 0; x < w; x += 48) c.fillRect(x, 0, 4, h)
      for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 6)
      c.fillStyle = k ? '#3a6a92' : '#5a8ab2'
      for (let y = 0; y < h; y += 64) c.fillRect(0, y + 6, w, 1)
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
