import { openings } from '../cannonball/openings'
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

const arcade = {
  artist: 'ハーポ・ドライブ',
  bio: 'アサクサ六区のゲームセンター。筐体の向こうから深夜のハイウェイが続く。',
}

export const tracks: Track[] = [
  ...(local.length ? local : samples),
  {
    ...arcade,
    id: 'kaze-midnight',
    title: openings.run.title,
    story: '木更タタラ街から走り出すAX5のためのインストゥルメンタル。',
    path: 'cannonball/' + openings.run.file,
    lyrics: [],
  },
  {
    ...arcade,
    id: 'kaze-ignition',
    title: openings.ignition.title,
    lockedTitle: 'KAZEになれ　隠し走行曲',
    story: '真夜中の強奪行、もうひとつのスタート。店頭の走行設定でこの曲を選び、AX5に乗り込もう。',
    path: 'cannonball/' + openings.ignition.file,
    lyrics: [],
  },
]
