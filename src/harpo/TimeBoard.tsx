import { useEffect, useMemo, useState } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { useJobVoice } from '../cannonball/audio'
import { jobIds } from '../cannonball/jobs'
import type { Career } from '../cannonball/useCareer'
import { metre, posterSize, type MenuPage } from './howto'
import { paintMenu } from './menu'
import { Hotspot } from './Hotspot'

type Props = { page: MenuPage; portrait: boolean; career: Career; sound: boolean; close: () => void }

export function TimeBoard({ page, portrait, career, sound, close }: Props) {
  const { setup, configure, profile, board, status, unread } = career
  const [job, chooseJob] = useState(setup.job ?? jobIds[0])
  const [index, select] = useState(0)
  useJobVoice(sound, page === 'orders' && profile.jobs.includes(job) ? job : undefined)
  const { texture, buttons } = useMemo(() => {
    const { canvas, buttons } = paintMenu({
      page, portrait, setup, configure, profile, board, status, unread, job, chooseJob, index, select, close,
    })
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return { texture, buttons }
  }, [page, portrait, setup, configure, profile, board, status, unread, job, index, close])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <group position-z={0.04}>
      <mesh>
        <planeGeometry args={[posterSize.width * metre, posterSize.height * metre]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {buttons.map(({ id, ...button }) => <Hotspot key={id} id={'kaze-' + id} {...button} />)}
    </group>
  )
}
