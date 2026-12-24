// Usage: node scripts/fessler-map.mjs <output.png>
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { drawFessler } from '../src/cannonball/fesslerMap.ts'
import { districts, waypoints } from '../src/cannonball/fessler.ts'

const canvas = createCanvas(3200, 2200)
const c = canvas.getContext('2d')
c.scale(2, 2)
function type(copy, x, y, size, color, width = 1500) {
  c.fillStyle = color
  c.font = 'bold ' + size + 'px "IPAゴシック", sans-serif'
  c.textAlign = 'left'
  c.fillText(copy, x, y, width)
}
const ice = '#effcff', gold = '#ffcd64', accent = '#60eddf'
c.fillStyle = '#061220'
c.fillRect(0, 0, 1600, 1100)
drawFessler(c, 38, 155, 1180, 838, undefined, true)
c.strokeStyle = '#316077'
c.lineWidth = 1.3
c.strokeRect(38, 155, 1180, 838)
type('K A Z E     /     0 9      +      H I D D E N    R O U T E', 45, 52, 17, accent)
type('フェスラー公国', 38, 121, 57, ice)
type('もうひとつの夜', 482, 116, 31, gold)
type('P R I N C I P A L I T Y    O F    F E S S L E R', 976, 114, 20, ice, 590)
type('地 区 索 引', 1255, 196, 24, ice)
districts.forEach(([name], i) => {
  const color = waypoints.some(p => p.district === i + 1) ? gold : '#9bc3d7'
  const y = 251 + 47 * i
  type(String(i + 1).padStart(2, '0'), 1255, y, 19, color)
  type(name, 1301, y, 21, color, 266)
  c.fillStyle = '#163249'
  c.fillRect(1255, y + 15, 306, 1)
})
type(waypoints.map(p => p.name).join('    ›    '), 42, 1054, 25, gold, 1500)
writeFileSync(process.argv[2], canvas.toBuffer('image/png'))
