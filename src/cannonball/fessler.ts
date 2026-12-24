import { CatmullRomCurve3, Vector3 } from 'three'
import type { Course, RoadFrame } from './types'

// North up. East is +x, south is +z. The coastline and the radial avenues are in chart units.
// The same arc-length table drives the running dot, the road deck, vehicles and signs.
export const districts = [
  ['公国正門', 1058, 490], ['貧民街', 232, 537], ['ITラボ区画', 370, 552],
  ['イセサキ町', 697, 597], ['サンライズストリート', 700, 462], ['サロン・オルク', 585, 534],
  ['チャイナタウン', 612, 830], ['ヨコハマ大聖堂', 312, 713], ['プラチナムエリア', 559, 683],
  ['本牧倉庫街', 465, 913], ['フューチャーポート・ヨコハマ', 413, 889], ['十字架の丘', 673, 828],
  ['ヤマシタ・パーク', 389, 823], ['マリンタワー', 439, 850], ['公宮スタジアム', 886, 612],
  ['テンプル・フロート', 866, 870],
] as const
export const stops = [
  ['公国正門', 'MAIN GATE', 1], ['サンライズストリート', 'SUNRISE STREET', 5],
  ['プラチナムエリア', 'PLATINUM', 9], ['港湾部', 'WATERFRONT', 11],
  ['公宮スタジアム', 'PALACE STADIUM', 15], ['本線復帰', 'MAINLINE', 0],
] as const

const points = [
  [1060, 489], [985, 414], [919, 350], [854, 302], [798, 356], [699, 458],
  [638, 515], [568, 563], [562, 620], [555, 659], [529, 685], [461, 688],
  [398, 702], [397, 773], [431, 823], [501, 862], [565, 857], [632, 817],
  [699, 769], [735, 713], [768, 686], [853, 686], [924, 680], [974, 642], [1032, 598],
]
const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)))
curve.arcLengthDivisions = 1200
const path = curve.getSpacedPoints(800)
export const route = path.map(p => [p.x, p.z])
export const enter = 5122
export const leave = 6820
const scale = (leave - enter) / curve.getLength()
const last = path.length - 1
export const inCity = (s: number) => s >= enter && s < leave
export const fraction = (s: number) => Math.min(1, Math.max(0, (s - enter) / (leave - enter)))
export const waypoints = stops.map(([name, en, district], i) => {
  const [x, z] = points[[0, 5, 10, 14, 22, 24][i]]
  const index = path.reduce((best, p, j) => Math.hypot(p.x - x, p.z - z) < Math.hypot(path[best].x - x, path[best].z - z) ? j : best, 0)
  return { name, en, district, s: enter + (leave - enter) * index / last, x, z }
})

export function cityFrame(s: number, out: RoadFrame) {
  const u = (s - enter) / (leave - enter) * last
  const i = Math.min(last - 1, Math.max(0, Math.floor(u)))
  const a = path[i], b = path[i + 1]
  const lerp = (a: number, b: number) => (a + (b - a) * (u - i)) * scale
  // A separate scene beyond the original road's draw distance, joined under the two transition veils.
  out.x = 5000 + lerp(a.x, b.x)
  out.z = lerp(a.z, b.z)
  out.y = 0
  // Blend segment tangents so the cockpit does not snap at each sample.
  const prev = path[Math.max(0, i - 1)], next = path[Math.min(last, i + 2)]
  const f = Math.max(0, Math.min(1, u - i))
  out.yaw = Math.atan2((prev.x - b.x) * (1 - f) + (a.x - next.x) * f, (prev.z - b.z) * (1 - f) + (a.z - next.z) * f)
  return out
}

export function cityCourse(base: Course, active: () => boolean): Course {
  const transitions = [waypoints[0], waypoints[waypoints.length - 1]].map(({ s, name, en }) => ({
    s, place: name, en, at: s, from: base.mapDistance(s), to: base.mapDistance(s),
  }))
  const areas = waypoints.slice(0, -1).map(({ s, name, en }, i) => ({
    ...base.sectionAt(s), name, caption: en, start: s, end: waypoints[i + 1].s,
    look: { background: '#0d102d', fog: '#251c4b', accent: '#ffcd69', density: 0.005 },
  }))
  return {
    ...base,
    fessler: true,
    mapDistance(s) {
      if (!inCity(s)) return base.mapDistance(s)
      const start = base.mapDistance(enter)
      return start + fraction(s) * (base.mapDistance(leave) - start)
    },
    events: [...base.events, { kind: 'roadblock' as const, start: 6100, end: 6580 }].sort((a, b) => a.start - b.start),
    sample: (s, out) => active() ? cityFrame(s, out) : base.sample(s, out),
    cuts: [...base.cuts.filter(c => !inCity(c.s)), ...transitions].sort((a, b) => a.s - b.s),
    sectionAt: s => areas.find(area => s >= area.start && s < area.end) ?? base.sectionAt(s),
    lookAt: (s, out) => inCity(s) ? Object.assign(out, areas[0].look) : base.lookAt(s, out),
  }
}
