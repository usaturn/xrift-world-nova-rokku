import { allowsNitroBoost, heatLimit, type Job } from './jobs'
import { hasCleared, type Profile } from './records'
import { tumbler } from './tumbler'
import type { Checkpoint, RunView } from './types'

/** Pick a goal once per run, independently of the score and the selected music. */
export function drivingAdvice(profile: Profile, job: Job | undefined, heatHold: number) {
  const cautious = !hasCleared(profile) || job === 'quiet'
  const boost = allowsNitroBoost(job)
  const practice = (step: number, record: NonNullable<RunView['snatch']>) => {
    if (step === 1) return '光る車の横をかすめて抜け！'
    if (cautious) return step === 2
      ? 'テザーは稼げるが捕まりやすい。今は控えろ'
      : `HEAT ${heatLimit}で追手が増える。かすめ取りでいこう`
    if (step === 2) return '全開でテザー！ 横を抜ければ追加で奪えるぞ'
    if (!boost) return '全開のまま次の車にテザー！ 連続で奪え'
    return record.rush ? 'ニトロで300 km/h！ 次のテザーで2台分を奪え！'
      : `高速テザーを${record.window}秒以内につなげ。連続ボーナスだ`
  }

  // Each road tip has five driving seconds, followed by at least seven seconds of quiet.
  // Practice and encounters always own the hint line when they need it.
  const shown = new Set<string>()
  let tip: string | null = null
  let until = 0
  let endS = Infinity
  function road(view: RunView, gate: Checkpoint | undefined, route: { tunnelOut: number; baseTo: number }) {
    if (view.hint || view.phase !== 'race' || view.cut || view.guard || view.signal < 1) {
      tip = null
      return
    }
    if (view.elapsed < until) {
      if (view.s < endS) view.hint = tip
      return
    }
    if (until && view.elapsed < until + 7) return

    function show(text: string, end = Infinity) {
      if (shown.has(text)) return
      shown.add(text)
      tip = view.hint = text
      until = view.elapsed + 5
      endS = end
    }

    // Leave time to pick a lane. Repairs can disqualify a driver from 鋼鉄の心臓.
    const speed = Math.max(40, view.speed)
    const secondsToGate = gate ? (gate.s - view.s) / speed : Infinity
    if (gate && secondsToGate < 6 && secondsToGate > 2) {
      const damaged = view.damage >= 0.4
      if (view.cash > view.sent && job !== 'steel' && (cautious || damaged)) {
        show(damaged ? '左で送金して修理だ。送る額が多いほど直るぞ'
          : '左の緑で送金だ。車体を直してHEATも下げろ', gate.s)
      } else if (!cautious && !damaged && (view.risk ?? 1) < 5) {
        show('右の赤で送金を保留。続ければ強奪額は最大5倍だ', gate.s)
      }
    } else if (cautious && view.roadblock && view.roadblock.s - view.s > 2 * speed) {
      show('検問は開いた車線を抜けろ。HEATも上がらない', view.roadblock.s)
    } else if (view.section.id === 'temple' && view.cars.some(car =>
      car.active && car.role === 'jackpot' && car.cash > 0 && car.s > view.s
    )) {
      show(cautious && job !== 'convoy' ? '輸送車にテザーを打つと護衛が追ってくるぞ'
        : '紅蓮の輸送車は残さず奪え。全額でJACKPOTだ')
    } else if (cautious) {
      if (view.bust > 0 && boost && view.nitro > 0) show('確保ゲージが上がったらニトロで振り切れ')
      else if (view.heat >= 1 && view.cooldown) show(`奪うのを休め。HEATを${heatHold}秒上げずに走れば下がるぞ`)
    } else if (view.section.id === 'midnight' && view.combo > 0) {
      show('かすめ取りとニアミスでコンボをつなぎ、倍率を上げろ')
    } else if (!job && view.setup?.style === 'normal' && view.s > route.tunnelOut && view.s < route.baseTo) {
      show(`基地の検問で送金込み${tumbler.minCash} C以上、HEAT 5で軍が動く`, route.baseTo)
    }
  }
  return { cautious, practice, road }
}
