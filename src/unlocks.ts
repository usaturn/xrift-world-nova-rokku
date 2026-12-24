import { useSyncExternalStore } from 'react'
import { gameName } from './cannonball/types'
import { tracks } from './stream/tracks'

// Hidden tracks: STREAM keeps them locked until the visitor clears a Harpo Drive game.
// Each client holds its own copy, so the state is per visitor. It lives only while the
// world is open: STREAM locks everything again when it mounts and unmounts (openVisit in
// useStreamPlayer), so leaving and entering the world locks the tracks again. Nothing is stored.
export const secrets = {
  midnight: { title: '真夜中弾丸行 – Midnight Cannonball', hint: 'KAZEになれ でBランクに到達' },
  'dead-signal': { title: 'Wake Up The Dead', hint: 'DEAD SIGNAL のウェーブ 5 を突破で解放' },
  cannonball: { title: '空に捧ぐ - Live (Alt. Lyrics)', hint: `${gameName.title} で房総南国際空港に着くと解放` },
} as const
export type Secret = keyof typeof secrets

const opened = new Set<Secret>()
// Unlocked, but not played in STREAM yet: STREAM marks these NEW.
const fresh = new Set<Secret>()
const listeners = new Set<() => void>()
let version = 0

function changed() {
  version++
  for (const listener of listeners) listener()
}

/** Opens a hidden track. True only the first time, when the game should announce it
 *  (and never in a checkout without that recording: STREAM would not list it). */
export function unlock(secret: Secret) {
  if (opened.has(secret)) return false
  opened.add(secret)
  fresh.add(secret)
  changed()
  return tracks.some((track) => track.title === secrets[secret].title)
}

function secretOf(title: string) {
  return (Object.keys(secrets) as Secret[]).find((secret) => secrets[secret].title === title)
}

/** The unlock condition while the track is still locked, otherwise undefined */
export function lockHint(title: string) {
  const secret = secretOf(title)
  return secret && !opened.has(secret) ? secrets[secret].hint : undefined
}

export function isFresh(title: string) {
  const secret = secretOf(title)
  return !!secret && fresh.has(secret)
}

export function markHeard(title: string) {
  const secret = secretOf(title)
  if (secret && fresh.delete(secret)) changed()
}

function resetUnlocks() {
  if (!opened.size && !fresh.size) return
  opened.clear()
  fresh.clear()
  changed()
}

/** Locks every hidden track for a new visit; the returned cleanup locks them again on leaving. */
export function openVisit() {
  resetUnlocks()
  // Development: ?unlock=dead-signal,cannonball (or ?unlock=all) opens tracks at once for checks.
  if (import.meta.env?.DEV) {
    const query = new URLSearchParams(window.location.search).get('unlock')
    for (const secret of Object.keys(secrets) as Secret[]) {
      if (query === 'all' || query?.split(',').includes(secret)) unlock(secret)
    }
    ;(window as unknown as { unlock?: typeof unlock }).unlock = unlock
  }
  return resetUnlocks
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Re-renders on every unlock. The number changes whenever any lock or NEW mark does. */
export function useUnlocks() {
  return useSyncExternalStore(subscribe, () => version)
}
