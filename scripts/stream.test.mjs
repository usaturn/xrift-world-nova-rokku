import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { createDeck, lyricPages } from '../src/stream/deck.ts'
import { drawPanel, width, height } from '../src/stream/panel.ts'

function setup() {
  const tracks = Array.from({ length: 16 }, (_, i) => ({
    title: 'song ' + i,
    artist: 'artist',
    bio: '',
    story: '',
    path: 'song-' + i + '.ogg',
    pages: [['first'], ['second']],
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

test('section breaks and long verses keep every lyric line in order', () => {
  const verse = Array.from({ length: 8 }, (_, i) => 'line ' + i)
  const pages = lyricPages(['# title.md', '', ...verse, '', 'fin'].join('\r\n'))
  assert.deepEqual(pages.flat(), [...verse, 'fin'])
  assert.deepEqual(pages.at(-1), ['fin'])
  assert.ok(pages.length > 2)
})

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
  deck.turn(1)
  deck.select(tracks.length - 1)
  assert.equal(deck.state.current, 0)
  assert.equal(deck.state.page, 1)
  assert.equal(requests.length, 1)
  await deck.play(deck.state.selected)
  assert.equal(deck.state.current, tracks.length - 1)
  assert.equal(deck.state.page, 0)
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
