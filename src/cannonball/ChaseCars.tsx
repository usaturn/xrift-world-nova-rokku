import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { course } from './course'
import { useModel } from './models'
import { roadPoint } from './types'
import type { Chase } from './reverse'

export function ChaseCars({ chase }: { chase: Chase }) {
  const target = useModel('player')
  const ally = useModel('police')
  const ax5 = useRef<Group>(null)
  const wing = useRef<Group>(null)
  const exhaust = useRef<Group>(null)
  const pulse = useRef<Group>(null)
  const frame = useMemo(() => ({ x: 0, y: 0, z: 0, yaw: 0 }), [])
  useFrame(() => {
    function place(group: Group | null, car: Chase['ax5']) {
      if (!group) return
      roadPoint(course, car.s, car.x, 0, frame, group.position)
      group.rotation.y = frame.yaw
    }
    place(ax5.current, chase.ax5)
    place(wing.current, chase.wing)
    if (exhaust.current) exhaust.current.visible = chase.burning
    if (pulse.current) pulse.current.visible = chase.emp > 0
  })
  return <group>
    <group ref={ax5}>
      <mesh geometry={target.geometry} material={target.material} dispose={null} />
      <mesh position={[0, 2.6, 0]}>
        <coneGeometry args={[0.55, 0.75, 4]} />
        <meshBasicMaterial color="#ff365c" toneMapped={false} />
      </mesh>
      <group ref={exhaust}>
        {[-0.45, 0.45].map(x => <mesh key={x} position={[x, 0.4, 3]} rotation-x={Math.PI / 2}>
          <coneGeometry args={[0.18, 2.3, 10]} />
          <meshBasicMaterial color="#47e8ff" toneMapped={false} />
        </mesh>)}
      </group>
      <group ref={pulse}>
        <mesh rotation-x={Math.PI / 2} position-y={1}>
          <torusGeometry args={[2.7, 0.09, 6, 32]} />
          <meshBasicMaterial color="#c978ff" toneMapped={false} />
        </mesh>
      </group>
    </group>
    <group ref={wing}>
      <mesh geometry={ally.geometry} material={ally.material} dispose={null} />
    </group>
  </group>
}
