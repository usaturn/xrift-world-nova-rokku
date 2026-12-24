import { collection } from './collection.ts'
import { jobIds } from './jobs.ts'
import { availableStyles, styles, thresholds, type Profile } from './records.ts'

export type Notice = { kind: string; name: string }

/** Compare capabilities, not grades or slot counts. Finishing an order changes an
 * existing slot, and either the last order or a later NEURO run can open the gate. */
export function discoveries(before: Profile, after: Profile) {
  const notices: Notice[] = []
  const marks = new Set<string>()
  const previous = availableStyles(before)
  const opened = availableStyles(after).filter(style => !previous.includes(style))
  const gate = opened.includes('fessler')
  for (const style of opened) {
    marks.add('modes/' + style)
    const notice = { kind: '走行モード', name: styles[style] }
    if (style === 'fessler') notices.unshift(notice)
    else notices.push(notice)
  }
  if (before.jobs.length < jobIds.length && after.jobs.length === jobIds.length) {
    notices.push({ kind: '全特別依頼達成', name: jobIds.length + ' / ' + jobIds.length + ' COMPLETE' })
  }
  if (before.high < thresholds.C && after.high >= thresholds.C) {
    notices.push({ kind: '塗装', name: 'AX5 追加カラー' })
    marks.add('garage/paint')
  }
  const old = collection(before).slots
  const orders: string[] = []
  collection(after).slots.forEach(({ reward }, i) => {
    if (!reward || old[i].reward?.kind === reward.kind) return
    marks.add('collection/' + (i + 1))
    if (reward.target) marks.add(reward.target)
    const { kind, name } = reward
    if (kind === '依頼') orders.push(name)
    else notices.push({ kind: kind === '達成' ? '専用通信' : kind, name })
  })
  if (orders.length) notices.push({ kind: '特別依頼', name: orders.length === 1 ? orders[0] : orders.length + ' 件受注可能' })
  if (before.high < thresholds.S && after.high >= thresholds.S) notices.push({ kind: '街頭DAK', name: '強奪のニュース' })
  return { gate, notices, marks }
}
