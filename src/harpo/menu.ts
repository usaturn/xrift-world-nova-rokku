import { collection } from '../cannonball/collection'
import { openings } from '../cannonball/openings'
import { jobs, jobIds, type Job } from '../cannonball/jobs'
import {
  availableStyles, canAcceptJob, divisions, formatTime, hasCleared, paints, playsIgnition,
  selectJob, selectStyle, styles, thresholds, type Setup,
} from '../cannonball/records'
import { tumbler } from '../cannonball/tumbler'
import { darkTumbler } from '../cannonball/types'
import type { Career } from '../cannonball/useCareer'
import { aqua, ice, ink, mist, plate, surface, text } from '../stream/art'
import { menuTitles, posterSize, type MenuPage, type Rect } from './howto'

type Button = { id: string; label: string; rect: Rect; act: () => void }
type Menu = Pick<Career, 'profile' | 'setup' | 'configure' | 'board' | 'status' | 'unread'> & {
  page: MenuPage
  portrait: boolean
  job: Job
  chooseJob: (job: Job) => void
  index: number
  select: (index: number) => void
  close: () => void
}

const pink = '#ff87d5'
const gold = '#ffd37b'
const details: Record<Setup['style'], string> = {
  normal: 'AX5で空港を目指す',
  duel: '館山基地から鳴雷が追跡',
  reverse: '鳴雷でAX5を追う',
  fessler: '第3ゲートの先で右折、出口も右折',
}
const unlock: Partial<Record<Setup['style'], string>> = {
  duel: `${darkTumbler}を${tumbler.escape} m引き離す`,
  reverse: '決戦で鳴雷を振り切って完走',
  fessler: `NEURO（${thresholds.NEURO} C）＋ 全依頼達成`,
}

/** Draw each action and register its hit area together. Locked rows only display their requirements. */
export function paintMenu(menu: Menu) {
  const { page, portrait, setup, configure, profile, close, unread } = menu
  const buttons: Button[] = []
  const c = surface(posterSize.width, posterSize.height)
  function newBadge(x: number, mid: number) {
    plate(c, x, mid - 13, 64, 26, '#ffdf61', 5)
    text(c, 'NEW', x + 32, mid, 20, ink, 58, true)
  }
  const w = portrait ? 600 : 1020
  const x = (posterSize.width - w) / 2
  const accent = page === 'collection' ? gold : page === 'orders' ? pink : aqua
  const bg = c.createLinearGradient(0, 0, 1600, 880)
  bg.addColorStop(0, '#13334d')
  bg.addColorStop(0.52, '#090f23')
  bg.addColorStop(1, '#361136')
  plate(c, 0, 0, 1600, 880, bg)
  c.save()
  c.transform(1, 0, -0.42, 1, 0, 0)
  for (let i = 0; i < 2000; i += 50) plate(c, i, 0, 2, 880, '#ffffff0b')
  for (let i = 0; i < 3; i++) {
    plate(c, 194 + i * 32, 0, 19, 880, aqua + '70')
    plate(c, 1710 + i * 32, 0, 19, 880, pink + '70')
  }
  c.restore()
  plate(c, x - 24, 0, w + 48, 880, '#080d20c9')
  text(c, menuTitles[page], x, 62, portrait ? 49 : 58, ice, w - 188)
  text(c, 'K A Z E', x + w - 88, 62, 37, accent, 172, true)
  plate(c, x, 106, w, 4, accent)

  function action(id: string, label: string, rect: Rect, act?: () => void, fill = aqua) {
    const { x, y, w, h } = rect
    plate(c, x, y, w, h, act ? fill : '#253247', 10)
    text(c, label, x + w / 2, y + h / 2, portrait ? 31 : 36, act ? ink : mist, w - 32, true)
    if (act) buttons.push({ id, label, rect, act })
  }
  function apply(next: Setup) {
    configure(next)
    close()
  }

  const high = '最高精算額  ' + profile.high + ' C'
  const back = { x, y: 762, w, h: 88 }
  if (page === 'modes') {
    const available = availableStyles(profile)
    text(c, 'モードを選んで店頭へ', x, 154, 30, aqua, w * 0.52)
    text(c, high, x + w * 0.78, 154, 28, gold, w * 0.44, true)
    const modes = Object.keys(styles) as Setup['style'][]
    modes.forEach((style, i) => {
      const rect = { x, y: 204 + 137 * i, w, h: 120 }
      const current = setup.style === style
      const enabled = available.includes(style)
      const next = selectStyle(profile, setup, style)
      const note = enabled ? details[style] + (setup.job && !next.job ? '（依頼解除）' : '') : unlock[style] ?? ''
      const tag = current ? '選択中' : enabled ? '選ぶ ▶' : '未解放'
      const color = current ? aqua : enabled ? ice : mist
      const width = portrait ? 130 : 180
      const left = x + 26
      const right = x + w - width - 18
      plate(c, x, rect.y, w, rect.h, current ? '#0e454c' : enabled ? '#17314b' : '#172236', 10)
      plate(c, x, rect.y + 10, 7, rect.h - 20, enabled ? aqua : '#485777', 4)
      text(c, styles[style], left, rect.y + 38, portrait ? 37 : 43, color, right - left - 12)
      text(c, note, left, rect.y + 87, portrait ? 26 : 30, enabled ? ice : gold, right - left - 12)
      plate(c, right, rect.y + 26, width, 68, current ? aqua : enabled ? '#306174' : '#24334d', 9)
      text(c, tag, right + width / 2, rect.y + 60, 30, current ? ink : color, width - 18, true)
      if (enabled && unread.has('modes/' + style)) newBadge(right + width / 2 - 32, rect.y + 22)
      if (enabled) buttons.push({ id: style, label: styles[style] + 'を選ぶ', rect, act: () => apply(next) })
    })
  } else if (page === 'collection') {
    const { slots, count } = collection(profile)
    const { index, select } = menu
    const selected = slots[index - 1]
    const hint = selected ? 'No.' + index + '　' + selected.hint : '番号を選ぶと解放条件を表示'
    text(c, hint, x, 149, portrait ? 27 : 32, selected ? gold : ice, w - 164)
    text(c, count + ' / ' + slots.length, x + w - 74, 149, 35, gold, 140, true)
    plate(c, x, 182, w, 7, '#344057', 4)
    if (count) plate(c, x, 182, w * count / slots.length, 7, gold, 4)
    const half = (w - 16) / 2
    const step = 550 / Math.ceil(slots.length / 2)
    slots.forEach(({ reward }, i) => {
      const no = i + 1
      const active = index === no
      const left = x + (i % 2) * (half + 16)
      const top = 201 + Math.floor(i / 2) * step
      const rect = { x: left, y: top, w: half, h: step - 6 }
      const mid = top + rect.h / 2
      const number = String(no).padStart(2, '0')
      const tag = active ? gold : reward ? aqua : mist
      const lead = portrait ? 49 : 72
      plate(c, left, top, half, rect.h, active ? '#493348' : reward ? '#12374b' : '#19263e', 8)
      plate(c, left, top, lead, rect.h, active || reward ? tag : '#283852', 8)
      text(c, number, left + lead / 2, mid, 25, active || reward ? ink : mist, lead - 12, true)
      if (reward) {
        const badge = portrait ? 62 : 94
        text(c, reward.kind, left + lead + badge / 2, mid, portrait ? 21 : 24,
          reward.kind === '達成' ? gold : aqua, badge - 10, true)
        const fresh = unread.has('collection/' + no)
        text(c, reward.name, left + lead + badge, mid, portrait ? 26 : 29, ice, half - lead - badge - (fresh ? 78 : 10))
        if (fresh) newBadge(left + half - 70, mid)
      } else {
        const lock = left + lead + (portrait ? 31 : 47)
        c.strokeStyle = tag
        c.lineWidth = 3
        c.beginPath()
        c.arc(lock, mid - 3, 7, Math.PI, 2 * Math.PI)
        c.stroke()
        plate(c, lock - 10, mid - 4, 20, 15, tag, 3)
        plate(c, lock - 2, mid, 4, 7, ink, 2)
        text(c, '？？？', lock + (portrait ? 31 : 47), mid, 25, tag)
      }
      buttons.push({
        id: 'slot-' + no, label: 'No.' + number + ' の解放条件', rect,
        act: () => select(active ? 0 : no),
      })
    })
  } else if (page === 'orders') {
    const { job, chooseJob } = menu
    const [name, condition, line] = jobs[job]
    const next = selectJob(profile, setup, job)
    const active = job === setup.job
    const locked = !canAcceptJob(profile, job)
    const count = '達成  ' + profile.jobs.length + ' / ' + jobIds.length
    text(c, '依頼を選んで詳細を確認', x, 150, 30, pink, w - 210)
    text(c, count, x + w - 94, 150, 30, gold, 188, true)
    const half = (w - 16) / 2
    jobIds.forEach((id, i) => {
      const rect = { x: x + (i % 2) * (half + 16), y: 192 + Math.floor(i / 2) * 76, w: half, h: 66 }
      const selected = job === id
      const color = selected ? ink : ice
      const done = profile.jobs.includes(id)
      const visible = canAcceptJob(profile, id) || done
      const status = [done && '達成', setup.job === id && '受注中'].filter(Boolean).join('・')
      const badge = done && setup.job === id ? 120 : 82
      const center = rect.x + half - 11 - badge / 2
      const fresh = visible && unread.has('orders/' + id)
      plate(c, rect.x, rect.y, half, rect.h, selected ? pink : '#213450', 9)
      text(c, visible ? jobs[id][0] : '？？？', rect.x + 16, rect.y + 33, portrait ? 29 : 33, color, half - (status || fresh ? badge + 40 : 32))
      if (status) text(c, status, center, rect.y + (fresh ? 47 : 33), 24, selected ? ink : done ? gold : aqua, badge, true)
      if (fresh) newBadge(center - 32, rect.y + (status ? 18 : 33))
      const label = visible ? jobs[id][0] + 'の詳細' : '依頼 ' + (i + 1) + ' の解放条件'
      buttons.push({ id: 'job-' + id, label, rect, act: () => chooseJob(id) })
    })
    if (locked && !profile.jobs.includes(job)) {
      text(c, '解放すると依頼内容を確認できます', 800, 618, 30, mist, w, true)
    } else {
      text(c, condition, 800, 600, 34, ice, w, true)
      const message = profile.jobs.includes(job) ? line : name + '　達成すると専用通信を解放'
      text(c, message, 800, 642, 26, mist, w, true)
    }
    const accept = { x, y: 678, w, h: 70 }
    if (locked) {
      const needDuel = job === 'army' && !profile.escapedTumbler
      const requirement = needDuel
        ? (profile.high < thresholds.A ? 'Aランク ＋ ' : '') + darkTumbler + 'から逃走'
        : `Aランク（${thresholds.A} C）で受注　${high}`
      action('accept', requirement, accept)
    } else if (active) {
      action('cancel', '「' + name + '」を外す', accept, () => apply(selectJob(profile, setup)), gold)
    } else {
      const label = next.style !== setup.style ? styles[next.style] + 'で受ける' : setup.job ? 'この依頼に変更する' : 'この依頼を受ける'
      action('accept', label, accept, () => apply(next), pink)
    }
  } else if (page === 'garage') {
    text(c, high, 800, 140, 32, gold, w, true)
    const streak = profile.stealthBest ? `${profile.stealthBest} 区間連続` : '—'
    text(c, '隠密強奪　自己ベスト  ' + streak, 800, 183, 28, aqua, w, true)
    const paintsCount = paints.length - (profile.titles.includes('神殺し') ? 0 : 1)
    const paint = paints[setup.paint]
    const paintRect = { x, y: 218, w, h: 108 }
    const musicRect = { x, y: 350, w, h: 108 }
    if (profile.high >= thresholds.C) {
      action('paint', '塗装　' + paint.name + '  ▶', paintRect,
        () => configure({ ...setup, paint: (setup.paint + 1) % paintsCount }), paint.color)
    } else action('paint', `塗装　Cランク（${thresholds.C} C）で解放`, paintRect)
    if (hasCleared(profile)) {
      const remix = playsIgnition(profile, setup)
      action('music', 'BGM　' + openings[remix ? 'ignition' : 'run'].shortTitle + '  ▶', musicRect,
        () => configure({ ...setup, remix: !remix }))
    } else action('music', `BGM　${openings.run.shortTitle}　完走で変更可`, musicRect)
    if (unread.has('garage/paint')) newBadge(x + w - 82, paintRect.y + 8)
    if (unread.has('garage/music')) newBadge(x + w - 82, musicRect.y + 8)
    const wrap = portrait && profile.titles.length > 3
    const heading = wrap ? 504 : 532
    if (unread.has('garage/titles')) newBadge(912, heading)
    text(c, '獲得した称号', 800, heading, 30, aqua, w, true)
    if (wrap) text(c, profile.titles.slice(0, 3).join('　'), 800, 549, 32, ice, w, true)
    text(c, profile.titles.slice(wrap ? 3 : 0).join('　') || 'なし', 800, 591, 32, ice, w, true)
    if (profile.titles.includes('生還者')) {
      if (unread.has('garage/record')) newBadge(768, 642)
      text(c, '軍の追跡記録　鳴雷が空港まで追尾。AX5の確保に失敗。', 800, 680, 26, mist, w, true)
    }
  } else {
    const { index, select, board, status } = menu
    const category = divisions[index]
    action('prev', '◀', { x, y: 135, w: 96, h: 88 }, () => select((index + divisions.length - 1) % divisions.length))
    action('next', '▶', { x: x + w - 96, y: 135, w: 96, h: 88 }, () => select((index + 1) % divisions.length))
    text(c, category, 800, 178, 48, ice, w - 220, true)
    const best = profile.best[category]
    text(c, '自己ベスト　' + (best ? formatTime(best.total) : '—'), 800, 278, 34, pink, w, true)
    const rows = board.filter((r) => r.category === category)
    for (let i = 0; i < 5; i++) {
      const r = rows[i]
      const y = 358 + 64 * i
      plate(c, x, y - 27, w, 54, i ? '#122438' : '#214956', 8)
      text(c, '0' + (i + 1), x + 18, y, 29, aqua)
      text(c, r?.name ?? '—', x + 90, y, 29, ice, w - 320)
      if (r) text(c, formatTime(r.ms), x + w - 210, y, 32, ice, 192)
    }
    text(c, status, 800, 695, 26, mist, w, true)
  }
  action('back', '◀  店頭に戻る', back, close, '#c4cfff')
  return { canvas: c.canvas, buttons }
}
