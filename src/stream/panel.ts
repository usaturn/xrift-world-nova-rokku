import { aqua, brand, ice, ink, mist, plate, rose, sleeve, surface, text, type Pen } from './art.ts'
import type { LyricLayout } from './lyrics.ts'
import type { Deck, Track } from './deck.ts'

export const width = 1440,
  height = 1024
export const meter = { x: 54, y: 792, w: 1332, h: 64 }

export type Key = {
  id: string
  label: string
  x: number
  y: number
  w: number
  h: number
  press: () => void
}

const number = (value: number) => String(value).padStart(2, '0')
const clock = (t: number) => Math.floor(t / 60) + ':' + number(Math.floor(t % 60))

// Keep the clock, seek indicator and spectrum on a small, separately updated texture.
export function drawMeter(c: Pen, audio: HTMLAudioElement, bins: Uint8Array, playing: boolean) {
  const length = Number.isFinite(audio.duration) ? audio.duration : 0
  plate(c, 0, 0, meter.w, meter.h, ink)
  text(c, clock(audio.currentTime) + '  /  ' + (length ? clock(length) : '–:––'), 4, 32, 32, ice, 220)
  plate(c, 249, 27, 720, 10, '#30435c', 4)
  const pos = length > 0 ? Math.min(1, audio.currentTime / length) : 0
  plate(c, 249, 27, 720 * pos, 10, aqua, 4)
  plate(c, 244 + 720 * pos, 19, 10, 26, ice, 3)
  for (let i = 0; i < 32; i++) {
    const n = playing ? Math.round((7 * bins[Math.floor((i * i) / 9) + 1]) / 255) : 0
    for (let j = 0; j <= n; j++) plate(c, 1010 + i * 10, 54 - j * 7, 7, 5, j >= 6 ? rose : aqua)
  }
}

export function drawPanel(
  tracks: Track[],
  deck: Deck,
  enabled: boolean,
  allowed: boolean,
  c = surface(width, height),
  layout?: LyricLayout,
) {
  const keys: Key[] = []
  const state = deck.state
  const { selected, current, view, status, volume, lyricsVisible, manualLine } = state
  const active = current === null ? null : tracks[current]
  const playing = status === 'playing' || status === 'loading'
  const track = tracks[selected]
  const steel = c.createLinearGradient(0, 0, 0, height)
  steel.addColorStop(0, '#39465b')
  steel.addColorStop(0.15, '#131e31')
  steel.addColorStop(0.78, '#111a2b')
  steel.addColorStop(1, '#354457')
  plate(c, 0, 0, width, height, '#080e17')
  plate(c, 6, 6, width - 12, height - 12, steel, 20)
  for (const x of [28, width - 28]) {
    for (const y of [30, height - 30]) {
      plate(c, x - 11, y - 11, 22, 22, '#667994', 11)
      plate(c, x - 8, y - 2, 16, 4, ink)
    }
    for (let y = 133; y < 933; y += 18) plate(c, x - 10, y, 20, 9, ink, 4)
  }
  brand(c, 76, 76)
  text(c, 'MUSIC  ARCHIVE', 533, 70, 34, aqua)
  text(c, 'ASAKUSA   /   ROKKU', 535, 103, 20, mist)
  for (let i = 0; i < 18; i++) plate(c, 870 + i * 7, 54, 3, 43, ink)
  text(c, enabled ? '専用回線   •   PERSONAL' : '消音中   /   MUTE', 1035, 77, 30, enabled ? ice : rose, 330)
  plate(c, 54, 139, 428, 6, rose)
  plate(c, 486, 139, 900, 6, aqua)

  function key(
    id: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    press: () => void,
    face = label,
    color = '',
    size = 35,
  ) {
    keys.push({ id, label, x, y, w, h, press })
    plate(c, x, y + 6, w, h, ink, 11)
    plate(c, x, y, w, h, color || '#354760', 10)
    plate(c, x + 3, y + 3, w - 6, h - 8, color || '#203048', 8)
    text(c, face, x + w / 2, y + h / 2, size, color ? ink : ice, w - 23, true)
  }

  const listStart = Math.floor(selected / 3) * 3
  const slice = tracks.slice(listStart, listStart + 3)
  const rows = tracks.length > 3 ? 3 : slice.length
  const rowHeight = Math.floor((tracks.length > 3 ? 372 : 470) / rows)
  plate(c, 54, 161, 476, 514, ink, 12)
  text(c, '選曲    /    TRACKS', 75, 194, 29, mist)
  text(c, number(selected + 1) + ' / ' + number(tracks.length), 386, 194, 28, aqua, 127)
  slice.forEach((item, i) => {
    const id = listStart + i,
      picked = selected === id
    const y = 226 + i * rowHeight
    const h = Math.min(rowHeight - 12, 208)
    const size = Math.min(h - 24, 126)
    key('track-' + id, item.title + ' の紹介', 66, y, 452, h, () => deck.select(id), '', picked ? aqua : '')
    sleeve(c, 80, y + (h - size) / 2, size, id)
    const left = 96 + size
    text(c, item.title, left, y + h * 0.39, 35, picked ? ink : ice, 500 - left)
    text(c, item.artist, left, y + h * 0.66, 30, picked ? ink : mist, 460 - left)
    if (current === id) plate(c, 478, y + h * 0.66 - 9, 18, 18, rose, 9)
  })
  if (tracks.length > 3) {
    key(
      'prev-list',
      '前の曲一覧',
      66,
      605,
      217,
      58,
      () => deck.select(listStart ? listStart - 3 : Math.floor((tracks.length - 1) / 3) * 3),
      '◀  前へ',
      '',
      29,
    )
    key(
      'next-list',
      '次の曲一覧',
      295,
      605,
      223,
      58,
      () => deck.select(listStart + 3 >= tracks.length ? 0 : listStart + 3),
      '次へ  ▶',
      '',
      29,
    )
  }

  const x = 552
  const manual = active?.lyrics[0]?.time === null && lyricsVisible && layout && layout.pages.length > 1
  key('guide', '案内', x, 161, manual ? 130 : 204, 76, () => deck.show('guide'), '案内', view === 'guide' ? aqua : '')
  key(
    'about',
    '歌手・曲紹介',
    manual ? 695 : 769,
    161,
    manual ? 193 : 296,
    76,
    () => deck.show('about'),
    manual ? '曲紹介' : '歌手・曲紹介',
    view === 'about' ? aqua : '',
  )
  if (manual) {
    const pages = layout.pages
    const i = pages.findIndex((page) => page.some((b) => b.index === manualLine))
    key('prev-page', '歌詞を戻す', 901, 161, 88, 76, () => deck.goToLyric(pages[Math.max(0, i - 1)][0].index), '◀')
    key(
      'next-page',
      '歌詞を進める',
      1002,
      161,
      88,
      76,
      () => deck.goToLyric(pages[Math.min(pages.length - 1, i + 1)][0].index),
      '▶',
    )
  }
  if ((active ?? track).lyrics.length) {
    key(
      'lyrics',
      lyricsVisible ? '歌詞を隠す' : '歌詞を表示',
      manual ? 1103 : 1078,
      161,
      manual ? 283 : 308,
      76,
      deck.toggleLyrics,
      lyricsVisible ? '歌詞 HUD  ON' : '歌詞 HUD  OFF',
      lyricsVisible ? aqua : '',
      31,
    )
  } else {
    text(c, '歌詞なし', 1230, 199, 30, mist, 280, true)
  }
  plate(c, x, 255, 834, 420, '#0b1727', 9)
  const line = (s: string, y: number, size = 34, color = ice) => text(c, s, 577, y, size, color, 785)
  if (view === 'guide') {
    line('六区の夜を、もう一度。', 319, 53)
    line('STREAM  /  リスニングステーション', 379, 33, rose)
    line('音楽の街、アサクサ六区を彩った', 458)
    line('伝説の名曲を無料でご試聴いただけます。', 504)
    line('左の曲名で紹介を開き、再生を押してください。', 585, 32, aqua)
    line(
      track.lyrics.length ? '歌詞は視界の右側に。HUDボタンで表示切替。' : '音楽はあなただけに。街を歩きながらでも。',
      631,
      32,
      mist,
    )
  } else {
    line(track.artist, 300, 41, aqua)
    const paragraph = (value: string, top: number) => {
      value.split('\n').forEach((s, i) => line(s, top + i * 39, 32))
    }
    paragraph(track.bio, 351)
    line(track.title, 484, 40, rose)
    paragraph(track.story, 535)
  }

  plate(c, 54, 698, 1332, 162, ink, 12)
  const cue = { idle: '選択中', loading: '読込中', playing: '再生中', paused: '一時停止', error: '再生エラー' }[status]
  text(c, cue, 82, 749, 34, status === 'error' ? rose : aqua, 193)
  text(c, (active ?? track).title, 288, 749, 44, ice, 640)
  text(c, (active ?? track).artist, 975, 749, 33, mist, 378)
  if (!allowed) {
    text(c, '試聴するにはXRiftにログインしてください。', width / 2, 934, 34, aqua, 1250, true)
    return { canvas: c.canvas, keys }
  }
  key('previous', '前の曲を再生', 54, 887, 123, 95, () => deck.skip(-1), 'I◀')
  const pause = selected === current && playing
  const action = pause ? '一時停止' : selected === current ? '再開' : '選択曲を再生'
  key(
    pause ? 'pause' : 'play',
    action,
    189,
    887,
    337,
    95,
    pause ? deck.pause : () => deck.play(selected),
    (pause ? 'Ⅱ   ' : '▶   ') + action,
    pause ? rose : aqua,
  )
  key('stop', '停止', 538, 887, 134, 95, deck.stop, '■')
  key('next', '次の曲を再生', 684, 887, 123, 95, () => deck.skip(1), '▶I')
  key('quieter', '音量を下げる', 862, 887, 104, 95, () => deck.adjust(-1), '−', '', 50)
  text(c, 'VOL    ' + volume * 10 + '%', 1123, 912, 31, ice, 280, true)
  for (let i = 0; i < 10; i++) plate(c, 993 + 27 * i, 946, 21, 21, i < volume ? (i >= 8 ? rose : aqua) : ink, 3)
  key('louder', '音量を上げる', 1282, 887, 104, 95, () => deck.adjust(1), '＋', '', 43)
  return { canvas: c.canvas, keys }
}
