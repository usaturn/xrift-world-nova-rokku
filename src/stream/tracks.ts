import type { Track } from './deck'
import catalog from './catalog.json'

declare const __STREAM_MUSIC__: Record<string, Pick<Track, 'path' | 'lyrics'>>

const artists: Record<string, string> = catalog.artists
const credits: Record<string, Track['credit']> = catalog.credits
const local = catalog.tracks.flatMap(({ id, credit, ...track }) => {
  const file = __STREAM_MUSIC__[id]
  return file ? [{ id, ...track, credit: credits[credit], bio: artists[track.artist], ...file }] : []
})

// A checkout without the licensed recordings can still audition the house band.
const samples = [
  { title: 'Street', path: 'band/street.mp3', story: '六区の路上から店内まで響く、ギターとドラムのリフ。' },
  {
    title: 'Arcade',
    path: 'band/arcade.mp3',
    story: 'おなじみのリフを、ゲームセンターのために\n倍速のドラムでアレンジ。',
  },
].map((track) => ({
  ...track,
  id: track.title,
  artist: 'REVERB',
  bio: '六区の路上とステージを行き来するロックバンド。',
  lyrics: [],
}))

export const tracks: Track[] = local.length ? local : samples
