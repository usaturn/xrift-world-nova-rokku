import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { createDeck } from '../src/stream/deck.ts'
import { readLyrics, layoutLyrics, lyricPosition } from '../src/stream/lyrics.ts'
import { drawPanel, width, height } from '../src/stream/panel.ts'

function setup() {
  const tracks = Array.from({ length: 16 }, (_, i) => ({
    title: 'song ' + i,
    artist: 'artist',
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
  const deck = createDeck(tracks, 'local/', audio, () => {})
  return { tracks, requests, audio, deck }
}

test('list navigation reaches every track including the last partial page without starting playback', () => {
  const { deck, tracks, requests } = setup()
  const pen = createCanvas(width, height).getContext('2d')
  const keys = () => drawPanel(tracks, deck, true, true, pen).keys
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

test('a guest can browse but none of the displayed controls load an audio file', async () => {
  const { deck, tracks, requests } = setup()
  const pen = createCanvas(width, height).getContext('2d')
  const { keys } = drawPanel(tracks, deck, true, false, pen)
  for (const key of keys) await key.press()
  assert.notEqual(deck.state.selected, 0)
  assert.deepEqual(requests, [])
})

test('browsing the last record leaves the first song, its lyric page and the network alone', async () => {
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
})

test('every cue fits once, in reading order, after a change of size or orientation', () => {
  const pen = createCanvas(1, 1).getContext('2d')
  const lyrics = readLyrics(
    Array.from(
      { length: 52 },
      (_, i) => '[00:' + String(i).padStart(2, '0') + '.00]街の夜に流れるメロディー ' + i,
    ).join('\n'),
    '',
  )
  const counts = []
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
    [568, 320],
  ]) {
    const layout = layoutLyrics(lyrics, w, h, pen)
    assert.ok(layout.left >= w / 2 && layout.left + layout.width <= w)
    assert.ok(layout.top >= 0 && layout.top + layout.height <= h)
    counts.push(layout.pages.length)
    const blocks = layout.pages.flat()
    assert.deepEqual(
      blocks.map((b) => b.index),
      lyrics.map((_, i) => i),
    )
    for (const b of blocks) {
      assert.ok(b.y + b.rows.length * layout.step <= layout.height)
      assert.ok(b.x >= 0 && b.x + layout.textWidth <= layout.width)
      for (const row of b.rows) assert.ok(pen.measureText(row).width <= layout.textWidth)
    }
    const { line } = lyricPosition(lyrics, 32.25, 0)
    assert.ok(layout.pages.some((page) => page.some((b) => b.index === line)))
  }
  assert.equal(counts[0], 1)
  assert.ok(counts[2] > counts[0])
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
  assert.equal(at(11.45).line, 1)
  assert.equal(at(14.5).active, 1)
  assert.equal(at(17.8).active, -1)
})

test('a wrapped lyric prefers a phrase boundary and keeps both phrases on the same page', () => {
  const pen = createCanvas(1, 1).getContext('2d')
  const phrases = ['朝の街から', '明日へ向かう']
  const lyrics = readLyrics('[00:01.00]' + phrases.join(' '), '')
  const { pages } = layoutLyrics(lyrics, 360, 740, pen)
  assert.deepEqual(pages[0][0].rows, phrases)
})

test('Japanese vowel marks stay with the preceding character on narrow screens', () => {
  const pen = createCanvas(1, 1).getContext('2d')
  const lyrics = readLyrics('[00:01.00]' + 'メロディー'.repeat(6), '')
  for (const w of [320, 360, 390, 430]) {
    const [block] = layoutLyrics(lyrics, w, 844, pen).pages[0]
    assert.ok(!block.rows.some((row) => row.startsWith('ー')))
    assert.equal(block.rows.join(''), lyrics[0].text)
  }
})

test('phone lyrics leave the lower right touch targets clear in landscape', () => {
  const pen = createCanvas(1, 1).getContext('2d')
  const lyrics = readLyrics(
    '',
    Array.from({ length: 20 }, () => '夜空にまたたく街の灯りを探してここまで歩いてきた').join('\n'),
  )
  const w = 844,
    h = 390
  const layout = layoutLyrics(lyrics, w, h, pen)
  for (const block of layout.pages.flat()) {
    block.rows.forEach((row, i) => {
      const right = layout.left + block.x + pen.measureText(row).width
      const bottom = layout.top + block.y + (i + 1) * layout.step
      assert.ok(right <= w - 80 || bottom <= h - 150)
    })
  }
})
