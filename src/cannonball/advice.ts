import { allowsNitroBoost, heatLimit, type Job } from './jobs'
import { leon, tuner, type Speaker } from './radio'
import { hasCleared, type Profile } from './records'
import type { Checkpoint, RunView } from './types'

function take(key: string, who: Speaker, text: string) {
  return { id: 'advice.' + key, speaker: who.name, text }
}

const start = take('start', leon, 'まずは空港を目指せ。稼ぎはそれからだ')
const tether = take('tether', tuner, 'テザーは稼げるけど、捕まりやすいよ。今は我慢！')
const heat = take('heat', leon, 'ヒート3で、追っ手が増えるぞ')
const practiceLines = [start, tether, heat]
const transfer = take('gate', tuner, '左の緑で送金！　車も直るし、ヒートも下がるよ！')
const repair = take('repair', tuner, '左で送金すれば直るよ！')
const cool = take('cool', leon, '少しおとなしく走れ。ヒートを下げるんだ')
const escape = take('escape', leon, 'ニトロを使え！　一気に引き離せ！')
const convoy = take('convoy', leon, '輸送車へのテザーは控えろ。護衛が追ってくるぞ')
export const adviceLines = [...practiceLines, transfer, repair, cool, escape, convoy]

/** Pick a goal once per run, independently of the score and the selected music. */
export function drivingAdvice(profile: Profile, job: Job | undefined, heatHold: number) {
  const learning = !hasCleared(profile)
  const cautious = learning || job === 'quiet'
  const avoidConvoy = cautious && job !== 'convoy'
  const boost = allowsNitroBoost(job)
  const practiceVoice = (step: number) => learning ? practiceLines[step - 1]?.id : undefined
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
  let voice: string | undefined
  let until = 0
  let endS = Infinity
  function road(view: RunView, gate: Checkpoint | undefined) {
    if (view.hint || view.phase !== 'race' || view.cut || view.guard || view.signal < 1) {
      tip = null
      return
    }
    const speed = Math.max(40, view.speed)
    function display() {
      if (!tip || view.s >= endS) return
      view.hint = tip
      view.adviceVoice = voice
      if (voice) view.adviceRemaining = Math.min(until - view.elapsed, (endS - view.s) / speed)
    }
    if (view.elapsed < until) return display()
    if (until && view.elapsed < until + 7) return

    function show(text: string, recording?: string, end = Infinity) {
      if (shown.has(text)) return
      shown.add(text)
      tip = text
      voice = learning ? recording : undefined
      until = view.elapsed + 5
      endS = end
      display()
    }

    // Leave time to pick a lane. Repairs can disqualify a driver from 鋼鉄の心臓.
    const secondsToGate = gate ? (gate.s - view.s) / speed : Infinity
    if (gate && secondsToGate < 6 && secondsToGate > 2) {
      const damaged = view.damage >= 0.4
      if (view.cash > view.sent && job !== 'steel' && (cautious || damaged)) {
        show(damaged ? '左で送金して修理だ。送る額が多いほど直るぞ'
          : '左の緑で送金だ。車体を直してHEATも下げろ', damaged ? repair.id : transfer.id, gate.s)
      } else if (!cautious && !damaged && (view.risk ?? 1) < 5) {
        show('右の赤で送金を保留。続ければ強奪額は最大5倍だ', undefined, gate.s)
      }
    } else if (cautious && view.roadblock && view.roadblock.s - view.s > 2 * speed) {
      // The existing roadblock call already tells the driver to take the open lane.
      show('検問は開いた車線を抜けろ。HEATも上がらない', undefined, view.roadblock.s)
    } else if (view.section.id === 'temple' && view.cars.some(car =>
      car.active && car.role === 'jackpot' && car.cash > 0 && car.s > view.s
    )) {
      if (avoidConvoy) show(convoy.text, convoy.id)
      else show('紅蓮の輸送車は残さず奪え。全額でJACKPOTだ')
    } else if (cautious) {
      if (view.bust > 0 && boost && view.nitro > 0) show('確保ゲージが上がったらニトロで振り切れ', escape.id)
      else if (view.heat >= 1 && view.cooldown) show(`奪うのを休め。HEATを${heatHold}秒上げずに走れば下がるぞ`, cool.id)
    } else if (view.section.id === 'midnight' && view.combo > 0) {
      show('かすめ取りとニアミスでコンボをつなぎ、倍率を上げろ')
    }
  }
  return { cautious, avoidConvoy, practice, practiceVoice, road }
}
