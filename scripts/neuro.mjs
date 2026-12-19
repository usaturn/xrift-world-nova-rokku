// Pack the separately kept illustrations into one WebP. Only the current story
// is painted on the two displays, so the atlas itself never needs a GPU texture.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import articles from '../src/dak/articles.json' with { type: 'json' }
import { columns, tileRect } from '../src/dak/atlas.ts'

const folder = process.argv[2]
if (!folder) throw new Error('Usage: node scripts/neuro.mjs <illustration-directory>')

const last = Math.max(...articles.map((article) => article.image))
const width = 368 * columns
const canvas = createCanvas(width, 184 * Math.ceil(last / columns))
const pen = canvas.getContext('2d')
pen.imageSmoothingQuality = 'high'

async function pack(file, across, down, numbers) {
  const source = await loadImage(join(folder, file))
  const w = source.width / across
  const h = source.height / down
  for (const [i, number] of numbers.entries()) {
    if (number > last) continue
    const { x, y, size } = tileRect(number, width)
    // Leave a few pixels at the seams of the original sheet.
    pen.drawImage(source, (i % across) * w + 5, Math.floor(i / across) * h + 4, w - 10, h - 8, x, y, size, size / 2)
  }
}

for (let i = 0; i < Math.ceil(last / 12); i++) {
  await pack(i + 1 + '.png', 3, 4, Array.from({ length: 12 }, (_, j) => 12 * i + j + 1))
}
// Keep the recurring singer and tower consistent across separate stories.
await pack('special.png', 2, 3, [11, 19, 65, 134, 149, 150])
writeFileSync('public/neuro.webp', canvas.toBuffer('image/webp', 80))
