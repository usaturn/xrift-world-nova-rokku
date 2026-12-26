export const comboTarget = 30

export const jobs = {
  convoy: ['紅蓮の涙', '紅蓮の輸送車から全額奪取', 'レオン「積み荷より護衛の顔が見ものだったぜ」'],
  crew: ['狂宴の終わり', '新星狂走會を全滅させる', 'デストラクト「静かだな。あの笛も今じゃ懐かしいぜ」'],
  limits: ['限界突破', 'LIMITSを全滅させる', 'レイ「あの連中、しばらく工場から出られんぞ」'],
  gold: ['黄金の夜', '金色のトラックから全額奪取', 'レオン「朝日かと思ったら、お前の稼ぎかよ！」'],
  quiet: ['幽霊高速', 'HEATを3未満に保って完走', 'レイ「記録には影もない。俺は何を追ってた？」'],
  steel: ['鋼鉄の心臓', '残り耐久度10%以下で完走', 'チューナー「ボルト一本でよくここまで来たね」'],
  chain: ['電光石火', `${comboTarget}コンボ達成`, 'レオン「数えてるうちに夜が明けちまう」'],
  eco: ['無給油特急', 'ニトロ加速なしで完走（ジャミング可）', 'チューナー「次はボンベを降ろして軽くしよっか？」'],
  army: ['軍への挑戦', '決戦で鳴雷を撃破', 'レイ「軍から修理代の請求が来た。聞かなかったことにする」'],
  clean: ['完全犯罪', '300 C以上を稼ぎ、追手を残さず完走', 'アフター・ピリオド「足跡まで盗むとはな」'],
} as const
export type Job = keyof typeof jobs
export const jobIds = Object.keys(jobs) as Job[]

/** 無給油特急 locks out acceleration only. Jamming still draws on the same gauge. */
export const allowsNitroBoost = (job?: Job) => job !== 'eco'

/** Only these jobs require crossing the finish line. */
export function achievedAtGoal(job: Job, earned: number, heat: number, damage: number, pursued: boolean) {
  switch (job) {
    case 'quiet': return heat < 3
    case 'steel': return damage >= 0.9
    case 'eco': return true // Boost is disabled for the entire run.
    case 'clean': return earned >= 300 && !pursued
    default: return false
  }
}
