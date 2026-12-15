import { lyricPages, type Track } from './deck'
import catalog from './catalog.json'

declare const __STREAM_MUSIC__: Record<string, { path: string; lyrics: string }>

const local = catalog.flatMap(({ id, ...track }) => {
  const file = __STREAM_MUSIC__[id]
  return file ? [{ ...track, path: file.path, pages: lyricPages(file.lyrics) }] : []
})

// A checkout without the licensed recordings can still audition the house band.
const samples = [
  { title: 'Street', path: 'band/street.mp3', story: '六区の路上から店内まで響く、ギターとドラムのリフ。' },
  {
    title: 'Arcade',
    path: 'band/arcade.mp3',
    story: 'おなじみのリフを、ゲームセンターのために\n倍速のドラムでアレンジ。',
  },
].map((track) => ({ ...track, artist: 'REVERB', bio: '六区の路上とステージを行き来するロックバンド。', pages: [] }))

export const tracks: Track[] = local.length ? local : samples
