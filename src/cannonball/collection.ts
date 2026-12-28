import { heatLimit, jobIds, jobs } from './jobs.ts'
import { openings } from './openings.ts'
import { ghostGate } from './types.ts'
import { canAcceptJob, hasCleared, militaryPaint, stealthTitle, thresholds, titles, type Profile, type Title } from './records.ts'

const titleHints: Record<Title, string> = {
  生還者: '鳴雷に追跡されたまま完走',
  雷鳴を超えし者: '鳴雷を振り切って完走',
  神殺し: '鳴雷を撃破して完走',
  KAZE: '隠しモードなしで鳴雷を振り切って完走',
  一攫千金: `すべての${ghostGate}で送金を保留して完走`,
  [stealthTitle]: `通常走行で隠密強奪に成功し、HEAT ${heatLimit} 未満を保って完走`,
}

// Keep the same slot numbers across visits. Neither the canvas nor its interaction prompts
// should receive a reward name or category until the player has earned it.
export function collection(profile: Profile) {
  function slot(hint: string, unlocked: boolean, kind: string, name: string, target?: string) {
    return { hint, reward: unlocked ? { kind, name, target } : null }
  }
  const earned = (title: Title) => profile.titles.includes(title)
  const rank = `Aランク（${thresholds.A} C）`
  const slots = [
    slot('空港まで完走', hasCleared(profile), 'BGM', openings.ignition.shortTitle, 'garage/music'),
    ...jobIds.map(id => {
      const done = profile.jobs.includes(id)
      const hint = id === 'army' ? rank + '＋決戦解放' : rank
      return slot(hint, done || canAcceptJob(profile, id), done ? '達成' : '依頼', jobs[id][0], 'orders/' + id)
    }),
    slot(titleHints.生還者, earned('生還者'), '記録', '軍の追跡記録', 'garage/record'),
    slot(titleHints.神殺し, earned('神殺し'), '塗装', militaryPaint.name, 'garage/paint'),
    slot(titleHints.雷鳴を超えし者, earned('雷鳴を超えし者'), '結末', '隠しエンディング'),
    slot('公国正門ルートで完走', profile.trueEnding, '結末', '真のエンディング'),
    ...titles.map(title => slot(titleHints[title], earned(title), '称号', title, 'garage/titles')),
  ]
  const count = slots.filter(s => s.reward).length
  return { slots, count }
}
