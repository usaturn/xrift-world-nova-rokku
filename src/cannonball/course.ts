// PLACEHOLDER owned by the course part: a straight road so core and hud can run before the real route lands.
import type { Course, RoadFrame, Section } from './types'

const length = 12000
const sections: Section[] = [
  { id: 'kisara', name: '木更タタラ街', caption: 'KISARA TATARA', start: 0, end: 1500 },
  { id: 'midnight', name: 'ミッドナイトロード', caption: 'MIDNIGHT ROAD', start: 1500, end: 6000 },
  { id: 'gate', name: '公国正門', caption: 'FESSLAR GATE', start: 6000, end: 8000 },
  { id: 'temple', name: 'テンプル・フロート', caption: 'TEMPLE FLOAT', start: 8000, end: 9500 },
  { id: 'base', name: '日本軍館山基地', caption: 'TATEYAMA BASE', start: 9500, end: 11000 },
  { id: 'port', name: '館山港', caption: 'TATEYAMA PORT', start: 11000, end: length },
]
const lanes = 4,
  laneWidth = 3.6

export const course: Course = {
  length,
  lanes,
  laneWidth,
  edge: (lanes / 2) * laneWidth - 0.9,
  sections,
  frame(s: number, out: RoadFrame) {
    out.x = 0
    out.y = 0
    out.z = -Math.min(Math.max(s, 0), length)
    out.yaw = 0
    return out
  },
  sectionAt(s: number) {
    return sections.find((section) => s < section.end) ?? sections[sections.length - 1]
  },
  laneX: (i: number) => (i - (lanes - 1) / 2) * laneWidth,
  outline: Array.from({ length: 61 }, (_, i) => [0, (-i * length) / 60] as [number, number]),
  atmosphere: { background: '#070b1c', fog: '#141a3a', density: 0.004 },
}
