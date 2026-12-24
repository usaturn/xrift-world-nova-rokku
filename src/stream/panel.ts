import { aqua, brand, ice, ink, mist, plate, rose, sleeve, surface, text, type Pen } from './art.ts'
import type { Deck, Track } from './deck.ts'
import { drawBio, drawStory } from './notes.ts'

export const width = 1440,
  height = 1024
export const meter = { x: 54, y: 792, w: 1332, h: 64 }

// Only the song card and the now-playing text fade. Controls and the
// loading indicator always show the latest state and stay clickable.
export const songInfo = { x: 280, y: 255, w: 1106, h: 530 }
export function copySongInfo(c: Pen, panel: HTMLCanvasElement, includeStory: boolean) {
  const { x, y, w, h } = songInfo
  c.clearRect(0, 0, w, h)
  if (includeStory) c.drawImage(panel, 552, y, 834, 330, 552 - x, 0, 834, 330)
  c.drawImage(panel, x, 705, w, 80, 0, 705 - y, w, 80)
}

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
const amber = '#ffc35c'

// A padlock centered on (x, y), size pixels tall.
function padlock(c: Pen, x: number, y: number, size: number, color: string) {
  const w = size * 0.74
  c.save()
  c.strokeStyle = color
  c.lineWidth = size * 0.13
  c.beginPath()
  c.moveTo(x - w * 0.32, y - size * 0.08)
  c.lineTo(x - w * 0.32, y - size * 0.22)
  c.arc(x, y - size * 0.22, w * 0.32, Math.PI, 0)
  c.lineTo(x + w * 0.32, y - size * 0.08)
  c.stroke()
  c.restore()
  plate(c, x - w / 2, y - size * 0.1, w, size * 0.6, color, size * 0.08)
  plate(c, x - size * 0.06, y + size * 0.05, size * 0.12, size * 0.26, ink, size * 0.04)
}

function newBadge(c: Pen, x: number, y: number) {
  plate(c, x, y, 66, 30, rose, 5)
  text(c, 'NEW', x + 33, y + 16, 22, ice, 58, true)
}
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

export function drawPanel(tracks: Track[], deck: Deck, enabled: boolean, c = surface(width, height)) {
  const keys: Key[] = []
  const state = deck.state
  const { selected, current, view, status, volume, lyricsVisible, manualLine } = state
  const { mode, playlist, screen } = state
  const browsingList = screen === 'playlist'
  const directory = screen === 'artists'
  const chosen = browsingList || screen === 'track'
  const active = current === null ? null : tracks[current]
  const playing = status === 'playing' || status === 'loading'
  const track = tracks[selected]
  // Use the same label for the painted title and the interaction prompt.
  const titleFor = (index: number) => {
    const song = tracks[index]
    return song.lockedTitle && deck.lock(index) ? song.lockedTitle : song.title
  }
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
  text(c, enabled ? 'ASAKUSA   /   ROKKU' : '消音中   /   MUTE', 535, 103, 20, enabled ? mist : rose)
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

  key(
    'random',
    '全曲ランダムループ',
    842,
    40,
    197,
    76,
    () => deck.setMode('random'),
    '全曲ランダム',
    mode === 'random' ? aqua : '',
    29,
  )
  key('one', '1曲ループ', 1050, 40, 146, 76, () => deck.setMode('one'), '1曲ループ', mode === 'one' ? aqua : '', 29)
  if (playlist.length) {
    key(
      'loop-list',
      'プレイリストループ',
      1207,
      40,
      179,
      76,
      () => deck.setMode('playlist'),
      'リストループ',
      mode === 'playlist' ? aqua : '',
      29,
    )
  } else text(c, 'リストループ', 1296, 78, 27, mist, 168, true)

  const songs = deck.songsBy(selected)
  const list = directory ? deck.artists : browsingList ? playlist : songs
  const position = list.indexOf(directory ? songs[0] : selected)
  const paged = list.length > (directory ? 6 : 4)
  const perPage = paged ? (directory ? 4 : 3) : list.length
  const listStart = Math.floor(position / perPage) * perPage
  const rowHeight = Math.min(176, Math.floor((paged ? 354 : 434) / perPage))
  plate(c, 54, 161, 476, 514, ink, 12)
  key(
    'catalog',
    'アーティスト一覧',
    66,
    171,
    229,
    62,
    () => deck.browse(false),
    directory ? 'アーティスト' : '◀ 歌手一覧',
    directory ? aqua : '',
    30,
  )
  if (playlist.length) {
    key(
      'list',
      'プレイリストを表示',
      306,
      171,
      212,
      62,
      () => deck.browse(true),
      'マイリスト ' + number(playlist.length),
      browsingList ? aqua : '',
      28,
    )
  } else text(c, 'マイリスト 00', 412, 202, 28, mist, 195, true)
  list.slice(listStart, listStart + perPage).forEach((id, i) => {
    const item = tracks[id]
    const y = 249 + i * rowHeight
    const h = rowHeight - 12
    const size = Math.min(h - 14, 126)
    const picked = chosen && selected === id
    if (directory) {
      key('artist-' + id, item.artist + ' の紹介と曲一覧', 66, y, 452, h, () => deck.openArtist(id), '')
      sleeve(c, 78, y + (h - size) / 2, size, item.id)
      text(c, item.artist, 92 + size, y + h / 2, 33, ice, 330 - size)
      text(c, number(deck.songsBy(id).length) + ' 曲', 433, y + h / 2, 24, aqua, 68)
      if (deck.songsBy(id).some(deck.isNew)) newBadge(c, 438, y + 6)
      if (active?.artist === item.artist) plate(c, 67, y + 6, 5, h - 12, rose, 2)
      return
    }
    const hint = deck.lock(id)
    const name = titleFor(id)
    key('track-' + id, name + ' の紹介', 66, y, 452, h, () => deck.select(id), '', picked ? aqua : '')
    sleeve(c, 80, y + (h - size) / 2, size, item.id)
    if (hint) {
      plate(c, 80, y + (h - size) / 2, size, size, '#050b14c8')
      padlock(c, 80 + size / 2, y + h / 2, size * 0.48, amber)
    } else if (deck.isNew(id)) newBadge(c, 80 + size - 58, y + (h - size) / 2 - 4)
    const order = playlist.indexOf(id)
    if (order >= 0) {
      plate(c, 80, y + (h - size) / 2, 44, 32, ink, 3)
      text(c, number(order + 1), 102, y + (h - size) / 2 + 16, 23, aqua, 38, true)
    }
    const left = 96 + size
    // In the artist's own list the second line can carry a version or subtitle.
    const split = browsingList ? -1 : name.search(/ (?:- |\()/)
    const title = split < 0 ? name : name.slice(0, split)
    const detail = split < 0 ? item.artist : name.slice(split + 1)
    if (hint) {
      // The dimmed label may hide the title. Show the unlock condition under it.
      // A version subtitle keeps its own line, so the live take stays apart from the studio one.
      const versioned = split >= 0
      text(c, title, left, y + h * (versioned ? 0.26 : 0.36), 31, picked ? ink : mist, 500 - left)
      if (versioned) text(c, detail, left, y + h * 0.52, 22, picked ? ink : '#7d98ae', 500 - left)
      text(c, hint, left, y + h * (versioned ? 0.78 : 0.7), 19, picked ? ink : amber, 508 - left)
      return
    }
    text(c, title, left, y + h * 0.38, 34, picked ? ink : ice, 500 - left)
    text(c, detail, left, y + h * 0.7, 26, picked ? ink : mist, (current === id ? 460 : 500) - left)
    if (current === id) plate(c, 478, y + h * 0.7 - 9, 18, 18, rose, 9)
  })
  if (paged) {
    const pages = Math.ceil(list.length / perPage)
    const page = listStart / perPage
    const turn = (step: number) => {
      const first = list[((page + step + pages) % pages) * perPage]
      if (directory) deck.artistPage(first)
      else if (browsingList) deck.select(first)
      else deck.openArtist(first)
    }
    key('prev-list', '前のページ', 66, 605, 137, 58, () => turn(-1), '◀  前へ', '', 29)
    text(c, page + 1 + ' / ' + pages, 292, 634, 28, mist, 130, true)
    key('next-list', '次のページ', 381, 605, 137, 58, () => turn(1), '次へ  ▶', '', 29)
  }

  const x = 552
  const manual = active?.lyrics[0]?.time === null && lyricsVisible && active.lyrics.length > 1
  const guide = directory || view === 'guide'
  if (directory) {
    text(c, 'STREAM    /    LISTENING GUIDE', x + 12, 199, 31, aqua, manual ? 310 : 480)
  } else {
    key('guide', '案内', x, 161, manual ? 120 : 148, 76, () => deck.show('guide'), '案内', guide ? aqua : '', 31)
    const left = manual ? 683 : 712
    key(
      'profile',
      '歌手紹介',
      left,
      161,
      manual ? 101 : 170,
      76,
      () => deck.show('profile'),
      manual ? '歌手' : '歌手紹介',
      view === 'profile' ? aqua : '',
      31,
    )
    if (chosen)
      key(
        'about',
        '曲紹介',
        manual ? 794 : 894,
        161,
        manual ? 95 : 170,
        76,
        () => deck.show('about'),
        manual ? '楽曲' : '曲紹介',
        view === 'about' ? aqua : '',
        31,
      )
  }
  if (manual) {
    key('prev-line', '歌詞を戻す', 901, 161, 88, 76, () => deck.goToLyric(Math.max(0, manualLine - 1)), '◀')
    key(
      'next-line',
      '歌詞を進める',
      1002,
      161,
      88,
      76,
      () => deck.goToLyric(Math.min(active.lyrics.length - 1, manualLine + 1)),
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
  plate(c, x, 255, 834, 330, '#0b1727', 9)
  const line = (s: string, y: number, size = 34, color = ice) => text(c, s, 577, y, size, color, 785)
  if (guide) {
    line('六区の夜を、もう一度。', 305, 48)
    line('街を彩った伝説の名曲を、無料でご試聴ください。', 363, 32, rose)
    line('アーティストを選び、曲名を押してから再生します。', 428, 31)
    line('好きな曲をマイリストに追加して、矢印で並べ替え。', 480, 31, aqua)
    line('試聴もリストも自分専用。退場するとリストは消えます。', 536, 29, mist)
  } else if (view === 'about') {
    const hint = deck.lock(selected)
    sleeve(c, 577, 270, 90, track.id)
    if (hint) {
      plate(c, 577, 270, 90, 90, '#050b14c8')
      padlock(c, 622, 315, 46, amber)
    }
    text(c, track.artist, 691, 288, 28, rose, 472)
    if (track.credit) text(c, track.credit.year + '年', 1185, 288, 27, '#ffdb92', 180)
    text(c, titleFor(selected), 689, 337, 43, hint ? mist : aqua, 670)
    plate(c, 577, 373, 782, 2, '#36506a')
    if (hint) {
      // The story stays hidden with the recording.
      padlock(c, 640, 470, 84, amber)
      text(c, 'LOCKED   /   隠しトラック', 712, 425, 30, amber, 640)
      text(c, hint, 712, 478, 33, ice, 640)
      text(c, '解放すると、ここで試聴できます。', 712, 530, 27, mist, 640)
    } else drawStory(c, track.story, 577, 383, 785, 195, 32)
  } else {
    const count = number(songs.length) + (songs.length === 1 ? ' TRACK' : ' TRACKS')
    sleeve(c, 579, 274, 130, tracks[songs[0]].id)
    text(c, 'ARTIST   /   ' + count, 735, 309, 30, rose, 620)
    text(c, track.artist, 733, 368, 49, aqua, 621)
    plate(c, 577, 422, 776, 2, '#25354d')
    drawBio(c, track.bio, 577, 428, 785, 148)
  }
  if (chosen) {
    const index = playlist.indexOf(selected)
    const toggle = index < 0 ? '＋ マイリストに追加' : '− マイリストから削除'
    if (index < 0 && deck.lock(selected)) text(c, '＋ ロック中は追加不可', x + 166, 637, 30, mist, 313, true)
    else key('toggle-track', toggle, x, 600, 333, 75, deck.toggleTrack, toggle, '', 30)
    if (index > 0) key('up', 'リストで上へ移動', 897, 600, 91, 75, () => deck.move(-1), '↑', '', 43)
    else text(c, '↑', 942, 637, 43, mist, 70, true)
    if (index >= 0 && index < playlist.length - 1)
      key('down', 'リストで下へ移動', 1000, 600, 91, 75, () => deck.move(1), '↓', '', 43)
    else text(c, '↓', 1045, 637, 43, mist, 70, true)
  } else {
    const hint = directory ? '◀  アーティストを選択' : '◀  曲を選んで紹介を表示'
    text(c, hint, x + 14, 638, 34, aqua, 508)
  }
  if (playlist.length)
    key('play-list', 'リストの先頭からループ再生', 1103, 600, 283, 75, deck.playList, '▶ リスト再生', '', 32)
  else text(c, '▶ リスト再生', 1244, 637, 32, mist, 260, true)

  plate(c, 54, 698, 1332, 162, ink, 12)
  const target = chosen ? selected : current
  const display = active ?? (chosen ? track : null)
  if (display) {
    const cue = { idle: '選択中', loading: '読込中', playing: '再生中', paused: '一時停止', error: '再生エラー' }[
      status
    ]
    text(c, cue, 82, 749, 34, status === 'error' ? rose : aqua, 193)
    text(c, titleFor(current ?? selected), 288, 749, 44, ice, 640)
    text(c, display.artist, 975, 749, 33, mist, 378)
  } else {
    const fresh = tracks.findIndex((_, i) => deck.isNew(i))
    if (fresh >= 0) {
      newBadge(c, 82, 733)
      text(c, 'TRACK UNLOCKED', 166, 749, 34, rose, 330)
      text(c, tracks[fresh].title + '  /  ' + tracks[fresh].artist, 520, 749, 34, ice, 840)
    } else {
      text(c, 'MUSIC  ARCHIVE', 82, 749, 36, ice, 400)
      text(c, deck.artists.length + ' ARTISTS    /    ' + tracks.length + ' TRACKS', 535, 749, 32, mist, 820)
    }
  }
  if (target !== null) {
    key('previous', '前の曲を再生', 54, 887, 123, 95, () => deck.skip(-1), 'I◀')
    const pause = target === current && playing
    const action = pause ? '一時停止' : target === current ? '再開' : '選択曲を再生'
    if (target !== current && deck.lock(target)) {
      // No play key: a locked track cannot start.
      plate(c, 189, 893, 337, 95, ink, 11)
      plate(c, 189, 887, 337, 95, '#2a3444', 10)
      padlock(c, 252, 934, 44, amber)
      text(c, 'ロック中', 290, 934, 35, mist, 210)
    } else
      key(
        pause ? 'pause' : 'play',
        action,
        189,
        887,
        337,
        95,
        pause ? deck.pause : () => deck.play(target),
        (pause ? 'Ⅱ   ' : '▶   ') + action,
        pause ? rose : aqua,
      )
    key('stop', '停止', 538, 887, 134, 95, deck.stop, '■')
    key('next', '次の曲を再生', 684, 887, 123, 95, () => deck.skip(1), '▶I')
  } else {
    text(c, '01    ARTIST', 72, 934, 30, directory ? aqua : mist)
    text(c, '›     02    TRACK', 311, 934, 30, directory ? mist : aqua)
    text(c, '›     03    PLAY', 591, 934, 30, mist)
  }
  key('quieter', '音量を下げる', 862, 887, 104, 95, () => deck.adjust(-1), '−', '', 50)
  text(c, 'VOL    ' + volume * 10 + '%', 1123, 912, 31, ice, 280, true)
  for (let i = 0; i < 10; i++) plate(c, 993 + 27 * i, 946, 21, 21, i < volume ? (i >= 8 ? rose : aqua) : ink, 3)
  key('louder', '音量を上げる', 1282, 887, 104, 95, () => deck.adjust(1), '＋', '', 43)
  return { canvas: c.canvas, keys }
}
