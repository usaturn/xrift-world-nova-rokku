import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { score } from '../src/music.ts'
const rate = 44100
const { backing, lead, arcade } = score(rate)
mkdirSync('public/band', { recursive: true })
for (const [part, pcm] of Object.entries({ street: backing, lead, arcade })) {
  const result = spawnSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-map_metadata',
      '-1',
      '-codec:a',
      'libmp3lame',
      '-q:a',
      '2',
      'public/band/' + part + '.mp3',
    ],
    { input: Buffer.from(pcm.buffer) },
  )
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(result.stderr.toString())
  console.log(part, pcm.length / 2 / rate + ' seconds')
}
