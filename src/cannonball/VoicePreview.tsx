import { useEffect, useRef, useState } from 'react'
import { useXRift } from '@xrift/world-components'
import { adviceLines } from './advice'
import { escapeEnding, jobVoice, radioVoice, trueEnding, voiceFile, voiceLevel } from './dialogue'
import { jobIds, jobs } from './jobs'
import { chats, type ChatKey } from './radio'
import './VoicePreview.css'

type Take = { id: string; speaker: string; text: string }

// Enumerate the same choices as the run, including the two pilots' distinct takes.
const takes: Take[] = []
for (const key of Object.keys(chats) as ChatKey[]) {
  const { who, lines } = chats[key]
  lines.forEach((text, index) => {
    const id = radioVoice(key, index, false)
    if (id) takes.push({ id, speaker: who.name, text })
    const duel = radioVoice(key, index, true)
    if (duel && duel !== id) takes.push({ id: duel, speaker: '鳴雷', text })
  })
}
takes.push(...adviceLines)
for (const job of jobIds) {
  takes.push({ id: jobVoice(job), speaker: '特別依頼　' + jobs[job][0], text: jobs[job][2] })
}
takes.push({ id: escapeEnding.voice, speaker: chats.goal.who.name + '　KAZE', text: escapeEnding.text })
takes.push({ id: trueEnding.voice, speaker: chats.gateOpen.who.name + '　TRUE END', text: trueEnding.text })

function cue(audio: HTMLAudioElement, baseUrl: string, take: Take) {
  audio.src = baseUrl + 'cannonball/' + voiceFile(take.id)
  audio.volume = voiceLevel(take.id)
}

/** Local Vite shell only. A shared link selects a line without starting audio or changing driver records. */
export function VoicePreview({ initial }: { initial: string }) {
  const { baseUrl } = useXRift()
  const player = useRef<HTMLAudioElement>(null)
  const first = takes.find(t => t.id === initial) ?? takes[0]
  const [take, select] = useState(first)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (player.current) cue(player.current, baseUrl, first)
  }, [baseUrl, first])

  function play(next: Take) {
    const audio = player.current
    if (!audio) return
    setError(false)
    select(next)
    history.replaceState(null, '', '?voices=' + encodeURIComponent(next.id))
    // Keep play() within the click gesture. Reassigning src during render would interrupt it.
    cue(audio, baseUrl, next)
    audio.play().catch(error => {
      if (error.name !== 'AbortError') setError(true)
    })
  }

  return (
    <main className="voice-preview">
      <header>
        <nav>
          <strong>KAZEになれ　音声確認</strong>
          <a href="?cannonball=fessler">公国正門へ</a>
          <a href="?harpo=kaze">店頭へ</a>
        </nav>
        <div className="voice-now">
          <div>
            <b>{take.speaker}</b>
            <p>{take.text}</p>
            <code>{take.id}</code>
          </div>
          <audio controls preload="metadata" ref={player} onError={() => setError(true)} />
        </div>
        {error && <p role="alert">再生できませんでした。音声ファイルとブラウザーの設定を確認してください。</p>}
      </header>
      <h2>収録台詞　{takes.length}本</h2>
      {takes.map(t => (
        <button key={t.id} type="button" aria-current={t === take} onClick={() => play(t)}>
          <span aria-hidden="true">▶</span>
          <b>{t.speaker}</b>
          <span>{t.text}</span>
          <code>{t.id}</code>
        </button>
      ))}
    </main>
  )
}
