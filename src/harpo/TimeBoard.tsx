import { jobs, jobIds } from '../cannonball/jobs'
import { useEffect, useMemo, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Career } from '../cannonball/useCareer'
import { availableStyles, styles, thresholds, paints, divisions, formatTime } from '../cannonball/records'
import { aqua, ice, ink, mist, plate, rose, surface, text } from '../stream/art'
import { metre, posterSize, type Rect } from './howto'
import { Hotspot } from './Hotspot'

type Button = { id: string; label: string; rect: Rect; act: () => void }

export function TimeBoard({ career, close }: { career: Career; close: () => void }) {
  const [orders, showOrders] = useState(false)
  const [jobIndex, chooseJob] = useState(0)
  const job = jobIds[jobIndex]
  const [ranking, showRanking] = useState(false)
  const { setup, configure, profile } = career
  const [index, select] = useState(0)
  const category = divisions[index]
  const buttons: Button[] = ranking ? [
    { id: 'prev', label: '◀', rect: { x: 500, y: 135, w: 94, h: 88 }, act: () => select((index + divisions.length - 1) % divisions.length) },
    { id: 'next', label: '▶', rect: { x: 1006, y: 135, w: 94, h: 88 }, act: () => select((index + 1) % divisions.length) },
    { id: 'close', label: '走行設定に戻る', rect: { x: 510, y: 747, w: 580, h: 89 }, act: () => showRanking(false) },
  ] : []
  function option(id: string, label: string, act: () => void, y: number) {
    buttons.push({ id, label, rect: { x: 510, y, w: 580, h: 75 }, act })
  }
  if (orders) {
    option('prev', '▲　前の依頼', () => chooseJob((jobIndex + jobIds.length - 1) % jobIds.length), 128)
    option('next', '▼　次の依頼', () => chooseJob((jobIndex + 1) % jobIds.length), 480)
    const locked = job === 'army' && profile.high < thresholds.S
    option('accept', locked ? 'Sランクで決戦を解放' : 'この依頼を受ける', () => {
      if (!locked) {
        configure({ ...setup, job, style: job === 'army' ? 'duel' : setup.style === 'reverse' ? 'normal' : setup.style })
        showOrders(false)
      }
    }, 580)
    option('cancel', '依頼なしで走る', () => { configure({ ...setup, job: undefined }); showOrders(false) }, 680)
    option('return', '戻る', () => showOrders(false), 775)
  } else if (!ranking) {
    option('style', '走行　' + styles[setup.style] + (profile.high < thresholds.S ? '　Sで決戦解放' : ' ▶'), () => {
      if (profile.high < thresholds.S) return
      const choices = availableStyles(profile)
      const style = choices[(choices.indexOf(setup.style) + 1) % choices.length]
      configure({ ...setup, style, job: style === 'reverse' || setup.job === 'army' ? undefined : setup.job })
    }, 157)
    option('paint', profile.high < thresholds.C ? 'C で解放　ボディカラー' : '塗装　' + paints[setup.paint].name + '  ▶', () => {
      if (profile.high >= thresholds.C) configure({ ...setup, paint: (setup.paint + 1) % (paints.length - (profile.titles.includes('神殺し') ? 0 : 1)) })
    }, 250)
    option('music', profile.high < thresholds.B ? 'B で解放　走行BGM' : '♪  ' + (setup.remix ? '真夜中弾丸行' : 'IGNITION') + '  ▶', () => {
      if (profile.high >= thresholds.B) configure({ ...setup, remix: !setup.remix })
    }, 343)
    const contract = setup.job ? jobs[setup.job][0] : '特別依頼'
    option('orders', profile.high < thresholds.A ? 'A で解放　特別依頼' : contract + '　' + profile.jobs.length + '/' + jobIds.length + ' ▶', () => {
      if (profile.high >= thresholds.A) {
        chooseJob(setup.job ? jobIds.indexOf(setup.job) : 0)
        showOrders(true)
      }
    }, 436)
    option('rank', '部門別ランキング', () => showRanking(true), 612)
    option('back', '決定して店頭へ', close, 750)
  }
  const texture = useMemo(() => {
    const c = surface(posterSize.width, posterSize.height)
    plate(c, 0, 0, 1600, 880, ink)
    for (let i = 0; i < 12; i++) {
      plate(c, 40 + 30 * i, 0, 10, 880, '#103344')
      plate(c, 1220 + 30 * i, 0, 10, 880, '#321431')
    }
    if (orders) {
      const [name, condition, line] = jobs[job]
      const complete = profile.jobs.includes(job)
      text(c, 'アフター・ピリオドからの依頼', 800, 71, 40, aqua, 580, true)
      text(c, (complete ? '✓ ' : '') + name, 800, 270, 48, ice, 580, true)
      text(c, condition, 800, 340, 31, rose, 580, true)
      text(c, complete ? line : '達成すると専用通信を解放', 800, 412, 28, mist, 580, true)
    } else if (ranking) {
      text(c, 'KAZE   /   TIME ATTACK', 800, 78, 48, aqua, 580, true)
      text(c, category, 800, 178, 48, ice, 380, true)
      const best = career.profile.best[category]
      text(c, '自己ベスト　' + (best ? formatTime(best.total) : '—'), 800, 283, 34, rose, 580, true)
      const rows = career.board.filter((r) => r.category === category)
      for (let i = 0; i < 5; i++) {
        const r = rows[i]
        const y = 364 + 60 * i
        plate(c, 510, y - 27, 580, 53, i ? '#122438' : '#214956', 8)
        text(c, '0' + (i + 1), 528, y, 29, aqua)
        text(c, r?.name ?? '—', 609, y, 29, ice, 257)
        if (r) text(c, formatTime(r.ms), 887, y, 32, ice, 182)
      }
      text(c, career.status, 800, 685, 26, mist, 580, true)
    } else {
      text(c, 'KAZE   /   GARAGE', 800, 65, 46, ice, 580, true)
      if (profile.high >= thresholds.A) {
        text(c, availableStyles(profile).includes('fessler') ? '公国正門　開通' : '公国正門　NEURO ＋ 全依頼達成', 800, 722, 25, mist, 580, true)
      }
      text(c, profile.titles.join('　'), 800, 540, 24, ice, 580, true)
      if (profile.titles.includes('生還者')) {
        text(c, '軍の追跡記録　鳴雷が空港まで追尾。AX5の確保に失敗。', 800, 582, 22, aqua, 580, true)
      }
      text(c, '最高精算額   ' + profile.high + ' C', 800, 122, 30, rose, 580, true)
    }
    for (const { label, rect: { x, y, w, h } } of buttons) {
      plate(c, x, y, w, h, aqua, 8)
      text(c, label, x + w / 2, y + h / 2, 36, ink, w - 12, true)
    }
    const map = new CanvasTexture(c.canvas)
    map.colorSpace = SRGBColorSpace
    return map
  }, [job, orders, category, career.board, profile, setup, ranking, career.status])
  useEffect(() => () => texture.dispose(), [texture])
  return <group position-z={0.04}>
    <mesh>
      <planeGeometry args={[posterSize.width * metre, posterSize.height * metre]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
    {buttons.map(({ id, ...button }) => <Hotspot key={id} id={'kaze-' + id} {...button} />)}
  </group>
}
