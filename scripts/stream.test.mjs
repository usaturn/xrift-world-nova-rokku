import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { createDeck } from '../src/stream/deck.ts'
import { readLyrics, layoutLyrics, lyricPosition, lyricRows, songOverlay } from '../src/stream/lyrics.ts'
import { drawPanel, width, height } from '../src/stream/panel.ts'
import { drawBio, drawNotes } from '../src/stream/notes.ts'
import { createSongFade } from '../src/stream/fade.ts'
import catalog from '../src/stream/catalog.json' with { type: 'json' }

function setup(artistCount = 1, gate) {
  const tracks = Array.from({ length: 16 }, (_, i) => ({
    id: 'record-' + i,
    title: 'song ' + i,
    artist: 'artist ' + (i % artistCount),
    bio: '',
    story: '',
    path: 'song-' + i + '.ogg',
    lyrics: readLyrics('', 'first\n\nsecond'),
  }))
  const requests = []
  const audio = {
    set src(url) {
      requests.push(url)
    },
    play: async () => {},
    pause() {},
    removeAttribute() {},
    load() {},
  }
  const deck = createDeck(tracks, 'local/', audio, () => {}, gate)
  return { tracks, requests, audio, deck }
}

test('only the selected artist’s tracks appear and selecting one opens its story without starting playback', () => {
  const { deck, tracks, requests } = setup(5)
  const pen = createCanvas(width, height).getContext('2d')
  const keys = () => drawPanel(tracks, deck, true, pen).keys
  const entries = (prefix) => keys().filter((k) => k.id.startsWith(prefix))
  assert.equal(entries('track-').length, 0)
  assert.equal(entries('artist-').length, new Set(tracks.map((t) => t.artist)).size)
  for (const artist of entries('artist-')) {
    artist.press()
    const name = tracks[deck.state.selected].artist
    assert.equal(deck.state.screen, 'artist')
    assert.ok(!keys().some((k) => k.id === 'play' || k.id === 'toggle-track'))
    const songs = entries('track-')
    assert.equal(songs.length, tracks.filter((t) => t.artist === name).length)
    for (const song of songs) {
      song.press()
      assert.equal(deck.state.screen, 'track')
      assert.equal(tracks[deck.state.selected].artist, name)
    }
    keys()
      .find((k) => k.id === 'catalog')
      .press()
  }
  assert.deepEqual(requests, [])
})

test('artist profiles fit the console without squeezing the text or overlapping lines', () => {
  const canvas = createCanvas(785, 148)
  const c = canvas.getContext('2d')
  for (const bio of Object.values(catalog.artists)) {
    let rendered = ''
    let bottom = 0
    c.fillText = (text, x, y) => {
      const bounds = c.measureText(text)
      assert.ok(x + bounds.width <= canvas.width)
      assert.ok(y - bounds.actualBoundingBoxAscent >= bottom)
      bottom = y + bounds.actualBoundingBoxDescent
      rendered += text
    }
    drawBio(c, bio, 0, 0, canvas.width, canvas.height)
    assert.ok(bottom <= canvas.height)
    assert.equal(rendered.replace(/\s/g, ''), bio.replace(/\s/g, ''))
  }
})

test('returning to the artist directory and automatic advance leave the opened profile intact', async () => {
  const { deck } = setup(5)
  await deck.play(0)
  deck.browse(false)
  deck.openArtist(0)
  await deck.ended()
  assert.notEqual(deck.state.current, 0)
  assert.equal(deck.state.screen, 'artist')
  assert.equal(deck.state.selected, 0)
})

test('returning from a song restores the artist page even when recordings are interleaved', () => {
  const { deck, tracks } = setup(9)
  const pen = createCanvas(width, height).getContext('2d')
  const keys = () => drawPanel(tracks, deck, true, pen).keys
  keys()
    .find((k) => k.id === 'next-list')
    .press()
  const artists = () => keys().filter((k) => k.id.startsWith('artist-'))
  const page = artists().map((k) => k.id)
  artists()[0].press()
  keys()
    .filter((k) => k.id.startsWith('track-'))
    .at(-1)
    .press()
  keys()
    .find((k) => k.id === 'catalog')
    .press()
  assert.deepEqual(
    artists().map((k) => k.id),
    page,
  )
})

test('list navigation reaches every track including the last partial page without starting playback', () => {
  const { deck, tracks, requests } = setup()
  const pen = createCanvas(width, height).getContext('2d')
  const keys = () => drawPanel(tracks, deck, true, pen).keys
  keys()
    .find((k) => k.id.startsWith('artist-'))
    .press()
  const seen = new Set()
  for (let i = 0; i < tracks.length; i++) {
    const page = keys()
    for (const row of page.filter((key) => key.id.startsWith('track-'))) {
      row.press()
      seen.add(deck.state.selected)
    }
    page.find((key) => key.id === 'next-list').press()
    if (deck.state.selected === 0) break
  }
  assert.deepEqual(
    [...seen],
    tracks.map((_, i) => i),
  )
  assert.equal(deck.state.selected, 0)
  keys()
    .find((key) => key.id === 'prev-list')
    .press()
  assert.ok(keys().some((key) => key.id === 'track-' + (tracks.length - 1)))
  assert.deepEqual(requests, [])
})

test('the console lets visitors play a song once its game condition is met', async () => {
  let locked = true
  const { deck, tracks, requests } = setup(1, {
    lock: (index) => (index === 0 && locked ? 'finish the game' : undefined),
    isNew: () => false,
    heard: () => {},
  })
  const pen = createCanvas(width, height).getContext('2d')
  const control = (id) => drawPanel(tracks, deck, true, pen).keys.find((key) => key.id === id)
  tracks[0].lockedTitle = 'unreleased'
  const visible = []
  pen.fillText = (text) => visible.push(text)
  deck.select(0)
  assert.ok(!control('play') && !control('toggle-track'))
  assert.ok(!control('track-0').label.includes(tracks[0].title))
  assert.ok(!visible.some(text => text.includes(tracks[0].title)))
  locked = false
  assert.ok(control('track-0').label.includes(tracks[0].title))
  assert.ok(visible.includes(tracks[0].title))
  control('toggle-track').press()
  assert.deepEqual(requests, [])
  await control('play').press()
  assert.equal(deck.state.current, deck.state.selected)
  control('pause').press()
  await control('play').press()
  assert.equal(deck.state.status, 'playing')
  assert.equal(requests.length, 1)
})

test('browsing the last record leaves the first song, its lyric position and the network alone', async () => {
  const { tracks, requests, deck } = setup()
  deck.select(0)
  assert.deepEqual(requests, [])
  await deck.play(0)
  deck.goToLyric(1)
  deck.select(tracks.length - 1)
  assert.equal(deck.state.current, 0)
  assert.equal(deck.state.manualLine, 1)
  assert.equal(requests.length, 1)
  await deck.play(deck.state.selected)
  assert.equal(deck.state.current, tracks.length - 1)
  assert.equal(deck.state.manualLine, 0)
  assert.equal(requests.length, 2)
  assert.ok(requests.at(-1).endsWith(tracks.at(-1).path))
})

test('a superseded play rejection cannot break a later start or resume', async () => {
  const { deck, audio, requests } = setup()
  const first = Promise.withResolvers()
  audio.play = () => first.promise
  const pending = deck.play(0)
  audio.play = async () => {}
  await deck.play(1)
  first.reject(new Error())
  await pending
  assert.equal(deck.state.current, 1)
  assert.equal(deck.state.status, 'playing')
  deck.pause()
  await deck.play(deck.state.current)
  assert.equal(requests.length, 2)
  assert.equal(deck.state.status, 'playing')
})

test('stop during loading invalidates the outstanding play and releases the track', async () => {
  const { deck, audio } = setup()
  const pending = Promise.withResolvers()
  audio.play = () => pending.promise
  const start = deck.play(1)
  deck.stop()
  pending.resolve()
  await start
  assert.equal(deck.state.current, null)
  assert.equal(deck.state.status, 'idle')
})

test('LRC cue times follow the media clock, including seeks, silence, repeats and a tagged end', () => {
  const cues = readLyrics('[ti:title]\r\n[00:02.50][01:00.125]first\r\n[00:05]second\n[00:07.50]\n[01:03.10]last', '')
  assert.deepEqual(
    cues.map((c) => c.text),
    ['first', 'second', 'first', 'last'],
  )
  const at = (time) => lyricPosition(cues, time, 0)
  assert.equal(at(2.499).active, -1)
  assert.equal(at(2.5).active, 0)
  assert.equal(at(5).active, 1)
  assert.equal(at(7.5).active, -1)
  assert.equal(at(60.125).active, 2)
  assert.equal(at(62).active, 2)
  assert.equal(at(100).active, -1)
  assert.equal(at(4).active, 0)
})

test('Markdown fallback preserves all lines and stays on the manually selected line', () => {
  const verse = Array.from({ length: 8 }, (_, i) => 'line ' + i)
  const lyrics = readLyrics('[ti:title]', ['# title.md', '', ...verse, '', 'fin'].join('\r\n'))
  assert.deepEqual(
    lyrics.map((c) => c.text),
    [...verse, 'fin'],
  )
  assert.equal(lyricPosition(lyrics, 120, 7).line, 7)
  assert.equal(lyricPosition(lyrics, 120, 7).active, -1)
  const rows = lyricRows(lyrics, lyricPosition(lyrics, 120, 7))
  assert.equal(rows[2].state, 'past')
  assert.equal(rows[3].state, 'upcoming')
  assert.equal(songOverlay(lyrics, 120), null)
})

test('the intro and credits crossfade around the vocals, not during breaks or a long final note', () => {
  const song = readLyrics('[00:15]first<00:16>\n[00:30]last<00:43>', '')
  const at = (time) => songOverlay(song, time)
  assert.equal(at(0).kind, 'intro')
  assert.equal(at(10).opacity, 1)
  assert.ok(at(12.2).opacity > at(12.6).opacity && at(12.6).opacity > 0)
  assert.equal(at(14), null)
  assert.equal(at(24), null)
  assert.equal(at(42.99), null)
  assert.equal(at(43.2).kind, 'credits')
  assert.ok(at(43.2).opacity > 0 && at(43.2).opacity < at(43.6).opacity)
  assert.equal(at(45).opacity, 1)
  assert.equal(at(30), null)
  assert.equal(at(0).kind, 'intro')
})

test('immediate vocals skip the intro and untagged credits follow the end of the highlight', () => {
  const song = readLyrics('[00:00]last', '')
  assert.equal(songOverlay(song, 0), null)
  for (const t of [1, 7, 9]) {
    const done = lyricPosition(song, t, 0).finished === song.length
    assert.equal(songOverlay(song, t)?.kind === 'credits', done)
  }
})

test('the credits stay on screen through loading and blend into the new song on the display clock', async () => {
  const { audio, deck } = setup()
  const fade = createSongFade()
  const song = readLyrics('[00:10]line<00:12>', '')
  const panel = createCanvas(1, 1)
  const frame = (now) => fade.update(deck.state, audio.currentTime, panel, now)
  const visible = () => fade.layers.filter((layer) => layer.opacity > 0)
  await deck.play(0)
  audio.currentTime = 18
  frame(1)
  const [old] = visible()
  assert.equal(old.state.current, 0)
  assert.equal(old.opacity, 1)

  let ready
  audio.play = () => new Promise((resolve) => (ready = resolve))
  const starting = deck.ended()
  audio.currentTime = 0
  assert.equal(frame(4), old)
  assert.equal(old.opacity, 1)
  ready()
  await starting
  frame(6)
  frame(6.2)
  assert.equal(visible().length, 2)
  const incoming = visible().find((layer) => layer !== old)
  assert.equal(incoming.state.current, deck.state.current)
  assert.equal(songOverlay(song, old.seconds).kind, 'credits')
  assert.equal(songOverlay(song, incoming.seconds).kind, 'intro')
  assert.equal(old.opacity + incoming.opacity, 1)
  const partial = incoming.opacity
  deck.pause()
  frame(6.4)
  assert.ok(incoming.opacity > partial && incoming.opacity < 1)
  assert.equal(frame(8), null)
  assert.deepEqual(visible(), [incoming])
  assert.equal(incoming.opacity, 1)
})

test('repeat fades the last frame into the same song, but pause, resume and browsing keep one layer', async () => {
  const { deck, audio } = setup()
  const fade = createSongFade()
  const panel = createCanvas(1, 1)
  const frame = (now) => fade.update(deck.state, audio.currentTime, panel, now)
  deck.setMode('one')
  await deck.play(0)
  audio.currentTime = 42
  frame(1)
  deck.pause()
  frame(2)
  deck.select(1)
  await deck.play(0)
  assert.equal(frame(3), null)
  await deck.ended()
  frame(4)
  assert.equal(frame(4.3).seconds, 42)
  assert.equal(audio.currentTime, 0)
  let ready
  audio.play = () => new Promise((resolve) => (ready = resolve))
  const skipping = deck.skip(1)
  const held = frame(4.4)
  assert.equal(held.seconds, 42)
  assert.equal(held.opacity, 1)
  ready()
  await skipping
  frame(4.5)
  frame(6)
  assert.deepEqual(fade.layers.filter((l) => l.opacity > 0).map((l) => l.state.current), [1])
  deck.stop()
  frame(7)
  assert.ok(fade.layers.every((l) => l.opacity === 0))
})

test('lyric colors follow cue boundaries even when the drum has not moved or the listener seeks', () => {
  const lyrics = readLyrics('[00:01]first<00:02>\n[00:04]second', '')
  const at = (time) => lyricRows(lyrics, lyricPosition(lyrics, time, 0)).filter(Boolean)

  assert.equal(at(1)[0].state, 'active')
  assert.equal(at(1)[1].state, 'upcoming')
  assert.equal(at(2)[0].state, 'past')
  assert.equal(at(3)[1].state, 'upcoming')
  assert.equal(at(4)[1].state, 'active')
  assert.ok(at(12).every((row) => row.state === 'past'))
  assert.ok(at(0).every((row) => row.state === 'upcoming'))
})

test('turning the HUD off survives browsing, pausing and changing songs without touching playback', async () => {
  const { deck, requests } = setup()
  await deck.play(0)
  deck.toggleLyrics()
  deck.select(1)
  assert.equal(deck.state.current, 0)
  assert.equal(requests.length, 1)
  deck.pause()
  await deck.play(1)
  assert.equal(deck.state.lyricsVisible, false)
  deck.toggleLyrics()
  assert.equal(deck.state.current, 1)
  assert.equal(deck.state.lyricsVisible, true)
})

test('enhanced LRC strips word times and ends the highlight exactly at the trailing timestamp', () => {
  const song = readLyrics(
    '[00:01.00]<00:01.00>夜の <00:05.00>街へ<00:11.45>\n[00:14.50]月の <00:15.30>下で<00:17.80>',
    '',
  )
  assert.deepEqual(
    song.map((c) => c.text),
    ['夜の 街へ', '月の 下で'],
  )
  const at = (t) => lyricPosition(song, t, 0)
  assert.equal(at(11.44).active, 0)
  assert.equal(at(11.45).active, -1)
  assert.equal(at(11.45).line, 0)
  assert.ok(at(11.6).line > 0 && at(11.6).line < 1)
  assert.equal(at(14.5).line, 1)
  assert.equal(at(14.5).active, 1)
  assert.equal(at(17.8).active, -1)
})

test('automatic shuffle visits every song once per cycle, including the chosen first track', async () => {
  const { deck, tracks } = setup()
  await deck.play(4)
  deck.select(7)
  const played = [deck.state.current]
  for (let i = 1; i < tracks.length * 2; i++) {
    await deck.ended()
    played.push(deck.state.current)
  }
  for (const round of [played.slice(0, tracks.length), played.slice(tracks.length)]) {
    assert.equal(new Set(round).size, tracks.length)
  }
  assert.notEqual(played[tracks.length - 1], played[tracks.length])
  await deck.skip(-1)
  assert.equal(deck.state.current, played.at(-2))
  await deck.skip(1)
  assert.equal(deck.state.current, played.at(-1))
})

test('a lone installed recording also loops in default mode without refetching', async () => {
  const { tracks, requests, audio } = setup()
  const deck = createDeck(tracks.slice(0, 1), 'local/', audio, () => {})
  await deck.play(0)
  audio.currentTime = 98
  await deck.ended()
  assert.equal(audio.currentTime, 0)
  assert.equal(requests.length, 1)
  assert.equal(deck.state.status, 'playing')
})

test('editing a list during a track change keeps focus, even if the new track is outside it', async () => {
  const { deck } = setup()
  await deck.play(0)
  deck.select(2)
  deck.toggleTrack()
  deck.browse(true)
  await deck.ended()
  assert.equal(deck.state.selected, 2)
  assert.equal(deck.state.screen, 'playlist')
  deck.setMode('playlist')
  await deck.ended()
  assert.equal(deck.state.current, 2)
})

test('single repeat rewinds without a reload and a late end cannot restart a stopped deck', async () => {
  const { deck, requests, audio } = setup()
  let starts = 0
  audio.play = async () => {
    starts++
  }
  await deck.play(6)
  deck.setMode('one')
  audio.currentTime = 123
  deck.goToLyric(1)
  await deck.ended()
  assert.equal(audio.currentTime, 0)
  assert.equal(deck.state.manualLine, 0)
  assert.equal(deck.state.current, 6)
  assert.equal(starts, 2)
  assert.equal(requests.length, 1)
  deck.stop()
  await deck.ended()
  assert.equal(starts, 2)
})

test('playing a listed song from either browser starts the loop at that song and respects later mode changes', async () => {
  const { deck } = setup()
  for (const i of [2, 7, 3]) {
    deck.select(i)
    deck.toggleTrack()
  }
  await deck.play(4)
  assert.equal(deck.state.mode, 'random')
  deck.select(7)
  assert.equal(deck.state.mode, 'random')
  await deck.play(deck.state.selected)
  assert.equal(deck.state.mode, 'playlist')
  await deck.ended()
  assert.equal(deck.state.current, 3)
  deck.setMode('one')
  deck.pause()
  await deck.play(deck.state.current)
  await deck.ended()
  assert.equal(deck.state.current, 3)
  deck.browse(true)
  deck.select(2)
  await deck.play(deck.state.selected)
  await deck.ended()
  assert.equal(deck.state.current, 7)
})

test('playlist edits are personal, silent, reorderable, and control the next song across wraparound', async () => {
  const { deck, requests } = setup()
  for (const i of [3, 10, 1]) {
    deck.select(i)
    deck.toggleTrack()
  }
  deck.move(-1)
  assert.deepEqual(setup().deck.state.playlist, [])
  assert.deepEqual(requests, [])
  await deck.playList()
  assert.equal(deck.state.current, 3)
  await deck.ended()
  assert.equal(deck.state.current, 1)
  deck.select(10)
  deck.toggleTrack()
  assert.equal(deck.state.current, 1)
  await deck.ended()
  assert.equal(deck.state.current, 3)
  await deck.skip(-1)
  assert.equal(deck.state.current, 1)
  deck.toggleTrack()
  await deck.ended()
  assert.equal(deck.state.current, 3)
  deck.toggleTrack()
  assert.deepEqual(deck.state.playlist, [])
  await deck.ended()
  assert.notEqual(deck.state.current, 3)
})

test('the drum keeps the sung line in the middle without wrapping the song at either end', () => {
  const lyrics = readLyrics('', Array.from({ length: 40 }, (_, i) => 'メロディー'.repeat(i + 1)).join('\n'))
  for (let i = 0; i < lyrics.length; i++) {
    const rows = lyricRows(lyrics, lyricPosition(lyrics, 0, i)).map((row) => row?.cue)
    assert.equal(rows.length, 7)
    assert.equal(rows[3], lyrics[i])
    assert.deepEqual(rows.filter(Boolean), lyrics.slice(Math.max(0, i - 3), i + 4))
  }
})

test('the drum clears the reticle and phone controls as the viewport changes', () => {
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
  ]) {
    const { left, top, width, height, header, drum } = layoutLyrics(w, h)
    assert.ok(header > 0 && drum > header && header + drum <= height)
    assert.ok(left >= 0 && left + width <= w)
    assert.ok(top >= 0 && top + height <= h)
    assert.ok(left > w / 2 || top > h / 2)
    if (h < 650 || w < h) assert.ok(left + width <= w - 80 || top + height <= h - 150)
    if (w >= 1280) assert.ok(left > w * 0.6 && top > h * 0.55)
  }
})

test('short cues and seeks keep rotation bounded and settle exactly on each start', () => {
  const lyrics = readLyrics('[00:01]first\n[00:01.15]next\n[00:02]end', '')
  const pos = (t) => lyricPosition(lyrics, t, 0).line
  assert.equal(pos(1), 0)
  assert.ok(pos(1.1) > 0 && pos(1.1) < 1)
  assert.equal(pos(1.15), 1)
  assert.equal(pos(2), 2)
  assert.equal(pos(0), 0)
})

test('the HUD leaves the area above short notes and credits transparent', () => {
  const layout = layoutLyrics(1280, 720)
  const { width, height, header, drum } = layout
  const c = createCanvas(width, height).getContext('2d')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  const track = { story: 'Prelude', credit: { year: '21', source: 'Album' } }
  for (const kind of ['intro', 'credits']) {
    drawNotes(c, track, layout, kind)
    const pixels = c.getImageData(0, header, width, drum).data
    const alpha = pixels.filter((_, i) => i % 4 === 3)
    assert.ok(alpha.some((a) => a > 0))
    assert.ok(alpha.slice(0, width * Math.floor(drum / 4)).every((a) => a === 0))
  }
})

test('the full story and credits fit below the heading in a shallow viewport', () => {
  const layout = layoutLyrics(375, 450)
  const c = createCanvas(layout.width, layout.height).getContext('2d')
  const draw = c.fillText.bind(c)
  let rendered = ''
  c.fillText = (text, x, y, width) => {
    rendered += text
    const bounds = c.measureText(text)
    assert.ok(y >= bounds.actualBoundingBoxAscent)
    assert.ok(y + bounds.actualBoundingBoxDescent <= layout.drum)
    draw(text, x, y, width)
  }
  for (const track of catalog.tracks) {
    const credit = catalog.credits[track.credit]
    assert.ok(credit?.source && credit.year, track.id)
    rendered = ''
    drawNotes(c, { ...track, credit }, layout, 'intro')
    assert.equal(rendered.replace(/\s/g, ''), track.story.replace(/\s/g, ''))
    drawNotes(c, { ...track, credit }, layout, 'credits')
  }
})

test('console adds tracks, opens the playlist and reorders it before starting audio', async () => {
  const { tracks, deck, requests } = setup()
  const pen = createCanvas(width, height).getContext('2d')
  function press(id) {
    const key = drawPanel(tracks, deck, true, pen).keys.find((k) => k.id === id)
    assert.ok(key, id)
    return key.press()
  }
  press('artist-0')
  press('track-0')
  press('profile')
  press('about')
  press('toggle-track')
  press('track-2')
  press('toggle-track')
  press('list')
  press('up')
  assert.deepEqual(requests, [])
  await press('play-list')
  assert.equal(deck.state.current, 2)
  await deck.ended()
  assert.equal(deck.state.current, 0)
})
