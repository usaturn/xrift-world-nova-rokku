import { Interactable } from '@xrift/world-components'
import type { Dispatch } from 'react'
import { side } from '../build'
import { KioskBody } from '../Colliders'
import { guitarOrigin } from '../guitars'
import { eyeShop, ghostSeats, kiosks, shopCenter, type Point } from '../layout'
import { streetCast } from '../performers'
import { CashCounter, ControlGlow, EyeMonitor, PinkEyes, useShopSound } from './Cues'
import { type Action, type FixedStory, type Visit, stories } from './dialogue'
import { isPerson } from './people'
import { PersonTalk } from './PersonTalk'
import { Graffiti, Speech } from './Speech'

// Attach recessed targets to their own housing so the user can point at
// the actual prop, even from the side. The colliders stay during games.
const changeZ = shopCenter(4)
const call: Point = [5.36, 1.719, changeZ - 0.34]
const origins: Record<FixedStory, Point> = {
  guitar: [guitarOrigin[0] + 1.808, 0.89, guitarOrigin[2] + 0.195],
  baker: [4.4, 1.86, 3.65 - 0.513],
  guests: [8.31, 1.55, -2],
  busy: call,
  exchange: call,
  eye: [-5.74, 1.58, shopCenter(eyeShop.bay) - 1.187],
}

type TriggerProps = {
  id: string
  at: Point
  size: Point
  label: string
  press: () => void
}

function Trigger({ id, at, size, label, press }: TriggerProps) {
  return (
    <Interactable id={'rokku-' + id} interactionText={label} onInteract={press}>
      <mesh position={at}>
        <boxGeometry args={size} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </Interactable>
  )
}

type Props = {
  visit: Visit
  dispatch: Dispatch<Action>
  online: boolean
  sound: boolean
  playing: boolean
}

export function StreetRumors({ visit, dispatch, online, sound, playing }: Props) {
  const { page, orders, examined } = visit
  const story = page?.story
  useShopSound(story, sound && !playing)
  const hint = (id: FixedStory, verb: string) =>
    page?.story !== id ? verb : page.index + 1 < stories[id].length ? '続きを聞く' : '会話を閉じる'
  return (
    <group name="street-rumors">
      {!playing &&
        online &&
        streetCast.map(([x, z, , scale, , person]) => (
          <PersonTalk
            key={person}
            person={person}
            position={[x, 0, z]}
            height={1.84 * scale}
            page={page}
            dispatch={dispatch}
          />
        ))}
      <KioskBody id="workbench">
        {!playing && (
          <Trigger
            id="pedal"
            at={origins.guitar}
            size={[0.24, 0.17, 0.19]}
            label={hint('guitar', 'エフェクターを試す')}
            press={() => dispatch('guitar')}
          />
        )}
      </KioskBody>
      <group position={[guitarOrigin[0] + 1.822, 0.919, origins.guitar[2]]}>
        <mesh>
          <sphereGeometry args={[0.021, 12, 8]} />
          <meshBasicMaterial color="#afffc6" toneMapped={false} />
        </mesh>
        {!playing && <ControlGlow color="#26ff85" size={0.42} active={story === 'guitar'} />}
      </group>

      {orders >= 3 && <PinkEyes />}
      <KioskBody id="cart">
        {!playing && orders >= 4 && (
          <Trigger
            id="baker"
            at={origins.baker}
            size={[0.13, 0.61, 0.76]}
            label={hint('baker', '昔話を聞く')}
            press={() => dispatch('baker')}
          />
        )}
      </KioskBody>

      {!playing &&
        online &&
        ghostSeats.map(({ x, z }, i) => (
          <Trigger
            key={i}
            id={'guest-' + i}
            at={[x, 1.1, z]}
            size={[1.16, 0.96, 1.18]}
            label={hint('guests', '会話に聞き耳を立てる')}
            press={() => dispatch('guests')}
          />
        ))}

      <group position={call} rotation-y={-side}>
        <mesh position-z={-0.049} rotation-x={side}>
          <cylinderGeometry args={[0.094, 0.105, 0.16, 24]} />
          <meshBasicMaterial color="#a87844" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.078, 20, 12]} />
          <meshBasicMaterial color={visit.called ? '#ffc35a' : '#f44f48'} toneMapped={false} />
        </mesh>
        {!playing && (
          <group position-z={0.06}>
            <ControlGlow color="#ffbf45" size={0.56} active={story === 'exchange'} prompt={story === 'busy'} />
          </group>
        )}
      </group>
      {!playing && (
        <Trigger
          id="call"
          at={call}
          size={[0.17, 0.29, 0.29]}
          label={hint('exchange', '係員を呼ぶ')}
          press={() => dispatch('exchange')}
        />
      )}
      {story === 'exchange' && <CashCounter />}

      <KioskBody id="examination">
        {!playing && examined && (
          <group name="examination-record">
            <EyeMonitor active={story === 'eye'} />
            <Trigger
              id="record"
              at={origins.eye}
              size={[0.13, 0.62, 0.94]}
              label={hint('eye', '前回の検眼記録を再生')}
              press={() => dispatch('eye')}
            />
            <Trigger
              id="monitor"
              at={[-5.944, 1.16, shopCenter(eyeShop.bay) - 1.884]}
              size={[0.13, 0.42, 0.66]}
              label={hint('eye', '前回の検眼記録を再生')}
              press={() => dispatch('eye')}
            />
          </group>
        )}
      </KioskBody>
      {!playing && page && !isPerson(page.story) && (
        <Speech
          key={page.story + page.index}
          page={page}
          origin={origins[page.story]}
          next={() => dispatch('next')}
          close={() => dispatch('close')}
        />
      )}
    </group>
  )
}

export function StreetGraffiti() {
  return (
    <group name="street-graffiti">
      <mesh position={[4.87, 0.245, shopCenter(5) + 1.985]}>
        <boxGeometry args={[0.72, 0.49, 0.13]} />
        <meshBasicMaterial color="#283043" />
      </mesh>
      <Graffiti
        position={[4.87, 0.271, shopCenter(5) + 2.053]}
        yaw={0}
        width={0.71}
        color="#ffaebf"
        lines={['この店の裏技なら、', 'この店以外で聞きな。']}
      />
      <Graffiti
        position={[kiosks.ad[0], 0.33, kiosks.ad[2] - 0.2]}
        yaw={Math.PI}
        width={1.04}
        color="#8ffce2"
        lines={['星は浮気者が嫌いらしいぜ。', '余計な灯りは消しときな。']}
      />
    </group>
  )
}
