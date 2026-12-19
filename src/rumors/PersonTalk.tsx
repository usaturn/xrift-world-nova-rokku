import { Interactable } from '@xrift/world-components'
import type { Dispatch } from 'react'
import { Mesh, type Intersection, type Raycaster } from 'three'
import type { Point } from '../layout'
import type { Action, Page } from './dialogue'
import { people, type Person } from './people'
import { Speech } from './Speech'

export type Conversation = { page: Page | null; dispatch: Dispatch<Action> }

type Props = Conversation & { person: Person; position?: Point; height?: number; available?: () => boolean }

// Attach to the speaker's feet so the hit area and balloon follow the same transform.
export function PersonTalk({ person, position, page, dispatch, height = 1.8, available }: Props) {
  const active = page?.story === person
  const lines = people[person]
  const label = !active
    ? lines[0][0] + 'に話しかける'
    : page.index + 1 === lines.length ? '会話を閉じる' : '続きを聞く'

  // Raycasters can still hit invisible meshes while a walker fades out at the end of a lane.
  function hit(this: Mesh, ray: Raycaster, hits: Intersection[]) {
    if (!available || available()) Mesh.prototype.raycast.call(this, ray, hits)
  }

  return (
    <group name={'speaker-' + person} position={position}>
      <Interactable id={'rokku-person-' + person} interactionText={label} onInteract={() => dispatch(person)}>
        <mesh position-y={height * 0.53} raycast={hit}>
          <boxGeometry args={[0.67, height, 0.59]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      </Interactable>
      {active && (
        <Speech
          key={page.index}
          page={page}
          origin={[0, height, 0]}
          next={() => dispatch('next')}
          close={() => dispatch('close')}
        />
      )}
    </group>
  )
}
