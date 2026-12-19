// Each contact sheet holds twelve widescreen photographs, ordered left to
// right. The atlas remains in CPU memory and is sampled only on article changes.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import articles from '../src/dak/articles.json' with { type: 'json' }
import { columns, tileRect } from '../src/dak/atlas.ts'

const folder = process.argv[2]
if (!folder) throw new Error('Usage: node scripts/neuro.mjs <photo-directory>')

const last = Math.max(...articles.map((article) => article.image))
const width = 368 * columns
const canvas = createCanvas(width, 184 * Math.ceil(last / columns))
const pen = canvas.getContext('2d')
pen.imageSmoothingQuality = 'high'

for (let offset = 0; offset < last; offset += 12) {
  const source = await loadImage(join(folder, (offset / 12 + 1) + '.png'))
  const w = source.width / 3
  const h = source.height / 4
  for (let i = 0; i < 12 && offset + i < last; i++) {
    const { x, y, size } = tileRect(offset + i + 1, width)
    // Leave a few pixels at the seams of the original sheet.
    pen.drawImage(source, (i % 3) * w + 5, Math.floor(i / 3) * h + 4, w - 10, h - 8, x, y, size, size / 2)
  }
}
writeFileSync('public/neuro.webp', canvas.toBuffer('image/webp', 85))
