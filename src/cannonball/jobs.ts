import type { Result } from './types'

export const comboTarget = 30
const cleanTarget = 300
export const heatLimit = 3
const bodyLimit = 10

export const jobs = {
  convoy: ['紅蓮の涙', '紅蓮の輸送車から全額奪取', 'レオン「積み荷より護衛の顔が見ものだったぜ」'],
  crew: ['狂宴の終わり', '新星狂走會を全滅させる', 'デストラクト「静かだな。あの笛も今じゃ懐かしいぜ」'],
  limits: ['限界突破', 'LIMITSの全5台（手下4台＋ヘッド）を倒す', 'レイ「あの連中、しばらく工場から出られんぞ」'],
  gold: ['黄金の夜', '金色のトラックから全額奪取', 'レオン「朝日かと思ったら、お前の稼ぎかよ！」'],
  quiet: ['幽霊高速', `HEATを${heatLimit}未満に保って完走`, 'レイ「記録には影もない。俺は何を追ってた？」'],
  steel: ['鋼鉄の心臓', `残り耐久度${bodyLimit}%以下で完走`, 'チューナー「ボルト一本でよくここまで来たね」'],
  chain: ['電光石火', `${comboTarget}コンボ達成`, 'レオン「数えてるうちに夜が明けちまう」'],
  eco: ['無給油特急', 'ニトロ加速なしで完走（ジャミング可）', 'チューナー「次はボンベを降ろして軽くしよっか？」'],
  army: ['軍への挑戦', '決戦で鳴雷を撃破', 'レイ「軍から修理代の請求が来た。聞かなかったことにする」'],
  clean: ['完全犯罪', `${cleanTarget} C以上を稼ぎ、追手を残さず完走`, 'アフター・ピリオド「足跡まで盗むとはな」'],
} as const
export type Job = keyof typeof jobs
export const jobIds = Object.keys(jobs) as Job[]

/** 無給油特急 locks out acceleration only. Jamming still draws on the same gauge. */
export const allowsNitroBoost = (job?: Job) => job !== 'eco'

type JobProgress = {
  maxHeat: number
  damage: number
  pursued: boolean
  escapedArmy: boolean
  goldBlocked: boolean
  wallBroken: boolean
  remainingRivals?: number
}

/** Called only for an accepted job that hasn't already ended the run. A null reason means success at the goal. */
export function unmetJobCondition(job: Job, result: Result, progress: JobProgress): string | null {
  if (result.reason === 'quit') return '走行を中断'
  const stopped = result.reason === 'wrecked' ? '車両大破'
    : result.reason === 'busted' ? '確保'
    : result.reason === 'timeup' ? '時間切れ' : ''
  const unfinished = stopped ? `${stopped}で完走できず` : null
  const missed = (reason: string) => stopped ? `${stopped}　／　${reason}` : reason
  switch (job) {
    case 'convoy': return missed('紅蓮の輸送車から全額を奪えず')
    case 'gold': return missed(progress.goldBlocked ? '軍の追跡で金色のトラックが出現せず' : '金色のトラックから全額を奪えず')
    case 'crew':
    case 'limits': {
      if (job === 'crew' && progress.wallBroken) return missed('新星狂走會を全滅させる前に壁を突破')
      const group = job === 'crew' ? '新星狂走會' : 'LIMITS'
      return missed(progress.remainingRivals
        ? `${group}の全滅まであと${progress.remainingRivals}台`
        : `${group}を全滅させられず`)
    }
    case 'chain': return missed(`最大${result.best}コンボ（目標${comboTarget}コンボ）`)
    case 'army': return missed(progress.escapedArmy ? '鳴雷を振り切ったが撃破できず' : '鳴雷を撃破できず')
    case 'eco': return unfinished
    case 'quiet':
      return progress.maxHeat >= heatLimit ? missed(`最高HEAT ${Math.floor(progress.maxHeat)}（条件は${heatLimit}未満）`) : unfinished
    case 'steel': {
      if (unfinished) return unfinished
      if (progress.damage >= 1 - bodyLimit / 100) return null
      const body = Math.round((1 - progress.damage) * 100)
      return body > bodyLimit
        ? `残り耐久度${body}%（条件は${bodyLimit}%以下）`
        : `残り耐久度が${bodyLimit}%をわずかに超過`
    }
    case 'clean': {
      if (unfinished) return unfinished
      const reasons = []
      if (result.earned < cleanTarget) reasons.push(`${cleanTarget} Cまであと${cleanTarget - result.earned} C`)
      if (progress.pursued) reasons.push('追手が残った')
      return reasons.join('　／　') || null
    }
  }
}
