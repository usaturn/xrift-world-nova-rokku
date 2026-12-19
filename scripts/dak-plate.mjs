// Fit the separately kept colour artwork to the sponsor region of the DAK texture.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

const file = process.argv[2]
if (!file) throw new Error('Usage: node scripts/dak-plate.mjs <colour-logo.png>')

const source = await loadImage(file)
const canvas = createCanvas(1280, 300)
const pen = canvas.getContext('2d')
pen.imageSmoothingQuality = 'high'
// The master has extra navy above and below the gold border.
const height = source.width * canvas.height / canvas.width
pen.drawImage(source, 0, (source.height - height) / 2, source.width, height, 0, 0, canvas.width, canvas.height)
writeFileSync('public/dak-plate.webp', canvas.toBuffer('image/webp', 95))
