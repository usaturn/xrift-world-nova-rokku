import { jobIds, type Job } from './jobs.ts'
import type { Result, RunView } from './types'
import { playerName } from '../harpo/scores.ts'

export const divisions = ['ANY%', 'STANDARD', 'PERFECT', '1P RTA', 'NEURO RTA', 'NARUKAMI RTA', 'ALL IN RTA', 'REVERSE RTA', 'TRUE END RTA'] as const
export type Division = typeof divisions[number]
export type Times = { total: number; gates: number[]; sectors: number[] }
export const thresholds = { NEURO: 450, S: 300, A: 180, B: 90, C: 30, D: 0 }
export const rewards = {
  C: 'AX5 塗装', B: '', A: '特別依頼', S: '街頭DAKで報道', NEURO: '隠しコース条件', D: '',
}
export const militaryPaint = { name: '軍用オリーブ', color: '#93a569' }
export const paints = [
  { name: 'オリジナル', color: '#ffffff' },
  { name: 'アイスブルー', color: '#59caff' },
  { name: 'ローズ', color: '#ff639b' },
  { name: 'サンセット', color: '#ffaa46' },
  militaryPaint,
]
export const stealthTitle = '幻の強奪者'
export const titles = ['生還者', '雷鳴を超えし者', '神殺し', 'KAZE', '一攫千金', stealthTitle] as const
export type Title = typeof titles[number]
export const styles = { normal: '通常走行', duel: '決戦　鳴雷', reverse: '追う者　鳴雷', fessler: '公国正門ルート' }
export type Setup = {
  style: keyof typeof styles
  job?: Job
  paint: number
  /** Unset until the driver chooses a song in the garage. */
  remix?: boolean
}
export const baseSetup: Setup = { paint: 0, style: 'normal' }

export type Profile = {
  played: boolean
  escapedTumbler: boolean
  trueEnding: boolean
  jobs: Job[]
  titles: Title[]
  high: number
  stealthBest: number
  best: Partial<Record<Division, Times>>
}
export const freshProfile = (): Profile => ({
  played: false, escapedTumbler: false, trueEnding: false,
  best: {}, high: 0, stealthBest: 0, titles: [], jobs: [],
})

export function hasCleared(profile: Profile) {
  // Every airport finish counts for ANY%. Titles and the true ending survive changes to the gate count.
  return !!profile.best['ANY%'] || profile.trueEnding || profile.titles.length > 0
}

export function playsIgnition(profile: Profile, setup?: Setup) {
  return hasCleared(profile) && (setup?.remix ?? true)
}

export function availableStyles(profile: Profile) {
  const choices: Setup['style'][] = ['normal']
  if (profile.escapedTumbler) choices.push('duel')
  if (profile.titles.includes('雷鳴を超えし者')) choices.push('reverse')
  if (profile.high >= thresholds.NEURO && jobIds.every(id => profile.jobs.includes(id))) choices.push('fessler')
  return choices
}

export function selectStyle(profile: Profile, setup: Setup, style: Setup['style']): Setup {
  if (style === setup.style || !availableStyles(profile).includes(style)) return setup
  const job = style === 'reverse' || (setup.job === 'army' && style !== 'duel') ? undefined : setup.job
  return { ...setup, style, job }
}

export function canAcceptJob(profile: Profile, job: Job) {
  return profile.high >= thresholds.A && (job !== 'army' || profile.escapedTumbler)
}

export function selectJob(profile: Profile, setup: Setup, job?: Job): Setup {
  if (job === setup.job) return setup
  if (!job) return { ...setup, job: undefined }
  if (!canAcceptJob(profile, job)) return setup
  const style = job === 'army' ? 'duel' : setup.style === 'reverse' ? 'normal' : setup.style
  if (!availableStyles(profile).includes(style)) return setup
  return { ...setup, style, job }
}

export type Attempt = {
  times: Times
  previous?: Times
  divisions: Division[]
}
export function formatTime(ms: number) {
  return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6, '0')
}
export function delta(ms: number) {
  return (ms > 0 ? '+' : '') + (ms / 1000).toFixed(3)
}

// Compare gates against ONE complete run. Sector minima can come from different runs.
export function trial(profile: Profile, now: () => number) {
  let start = 0
  let damaged = false
  const gates: number[] = []
  const previous = profile.best['ANY%']
  const elapsed = () => Math.max(0, Math.round(now() - start))
  return {
    go() { start = now() },
    hurt() { damaged = true },
    gate() {
      const time = elapsed()
      const pb = previous?.gates[gates.length]
      gates.push(time)
      return formatTime(time) + (pb === undefined ? '' : '  PB ' + delta(time - pb) + ' 秒')
    },
    finish(view: RunView, result: Result): Attempt {
      const total = elapsed()
      const sectors = [...gates, total].map((at, i) => at - (gates[i - 1] ?? 0))
      if (view.chase) return { times: { total, gates, sectors }, previous: profile.best['REVERSE RTA'], divisions: ['REVERSE RTA'] }
      const qualified: Division[] = ['ANY%']
      if (!view.mode) qualified.push('STANDARD')
      if (!damaged && !view.damage) qualified.push('PERFECT')
      if (result.earned - result.bonus >= 100) qualified.push('1P RTA')
      if (result.earned >= thresholds.NEURO) qualified.push('NEURO RTA')
      if (result.ending === 'true') qualified.push('TRUE END RTA')
      if (result.duel === 'escaped') qualified.push('NARUKAMI RTA')
      if (result.titles?.includes('一攫千金')) qualified.push('ALL IN RTA')
      return { times: { total, gates, sectors }, previous, divisions: qualified }
    },
  }
}

function improve(a: Times | undefined, b: Times): Times {
  if (!a) return b
  const fastest = b.total < a.total ? b : a
  return { ...fastest, sectors: b.sectors.map((v, i) => Math.min(v, a.sectors[i] ?? v)) }
}

export function mergeProfiles(a: Profile, b: Profile): Profile {
  const best = { ...a.best }
  for (const key of divisions) {
    const times = b.best[key]
    if (times) best[key] = improve(best[key], times)
  }
  const titles = [...new Set([...a.titles, ...b.titles])]
  const jobs = [...new Set([...a.jobs, ...b.jobs])]
  return {
    played: a.played || b.played,
    escapedTumbler: a.escapedTumbler || b.escapedTumbler,
    trueEnding: a.trueEnding || b.trueEnding,
    stealthBest: Math.max(a.stealthBest, b.stealthBest),
    best, titles, jobs, high: Math.max(a.high, b.high),
  }
}

export function settle(profile: Profile, result: Result): Profile {
  const earned = freshProfile()
  earned.played = true
  earned.escapedTumbler = result.escapedTumbler === true
  earned.trueEnding = result.ending === 'true'
  earned.high = result.earned
  earned.stealthBest = result.stealthBest ?? 0
  if (result.completed) earned.jobs.push(result.completed)
  if (result.titles) earned.titles = result.titles
  if (result.race) for (const key of result.race.divisions) earned.best[key] = result.race.times
  return mergeProfiles(profile, earned)
}

const validTime = (n: number) => Number.isSafeInteger(n) && n > 0
export function readProfile(raw: unknown, gateCount: number): Profile {
  const data = raw as Partial<Profile> | null
  const profile = freshProfile()
  profile.escapedTumbler = data?.escapedTumbler === true
  profile.jobs = jobIds.filter((id) => Array.isArray(data?.jobs) && data.jobs.includes(id))
  profile.titles = titles.filter((title) => Array.isArray(data?.titles) && data.titles.includes(title))
  if (data?.high && validTime(data.high)) profile.high = data.high
  const streak = data?.stealthBest ?? 0
  if (Number.isSafeInteger(streak) && streak > 0 && streak <= gateCount) profile.stealthBest = streak
  for (const key of divisions) {
    const time = data?.best?.[key]
    if (!time || !validTime(time.total) || !Array.isArray(time.gates) || !Array.isArray(time.sectors)) continue
    const count = key === 'REVERSE RTA' ? 0 : gateCount
    if (time.gates.length !== count || time.sectors.length !== count + 1 || !time.sectors.every(validTime)) continue
    if (!time.gates.every((v, i) => validTime(v) && v > (time.gates[i - 1] ?? 0) && v < time.total)) continue
    profile.best[key] = { total: time.total, gates: time.gates, sectors: time.sectors }
  }
  // A validated division record also identifies the ending on saves predating the flag.
  profile.trueEnding = data?.trueEnding === true || !!profile.best['TRUE END RTA']
  // Older clients saved only at settlement. Even a run with no earnings or awards left a complete profile.
  const zeroRun = data?.high === 0 && Array.isArray(data.jobs) && data.jobs.length === 0 &&
    Array.isArray(data.titles) && data.titles.length === 0 && data.best !== null &&
    typeof data.best === 'object' && !Array.isArray(data.best) && Object.keys(data.best).length === 0
  const progress = profile.escapedTumbler || profile.trueEnding || profile.high > 0 || profile.stealthBest > 0 ||
    profile.jobs.length > 0 || profile.titles.length > 0 || Object.keys(profile.best).length > 0
  profile.played = data?.played === true || (data?.played === undefined && (progress || zeroRun))
  return profile
}

export type Entry = { id: string; name: string; ms: number; category: string }
export function leaders(rows: unknown[], categories: readonly string[]): Entry[] {
  const boards = new Map(categories.map((key) => [key, new Map<string, Entry>()]))
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const { id, name, ms, category } = row as Entry
    const board = boards.get(category)
    if (!board || typeof id !== 'string' || !id || id.length > 128 || typeof name !== 'string' || !validTime(ms)) continue
    if ((board.get(id)?.ms ?? Infinity) > ms) board.set(id, { id, name: playerName(name), ms, category })
  }
  return [...boards.values()].flatMap((b) => [...b.values()].sort((a, b) => a.ms - b.ms || a.id.localeCompare(b.id)).slice(0, 5))
}
