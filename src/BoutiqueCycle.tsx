import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Mesh, type Group } from 'three'

const interval = 10

// Pavement clones the groups, but shares their materials. Each collection
// owns its materials, so one switch also updates the reflected display.
function show(group: Group, visible: boolean) {
  group.traverse((node) => {
    if (node instanceof Mesh) node.material.visible = visible
  })
}

export function BoutiqueCycle({ first, second }: { first: ReactNode; second: ReactNode }) {
  const front = useRef<Group>(null)
  const back = useRef<Group>(null)
  const time = useRef(0)
  useLayoutEffect(() => {
    if (front.current && back.current) {
      show(front.current, time.current < interval)
      show(back.current, time.current >= interval)
    }
  }, [first, second])
  useFrame((_, delta) => {
    if (!front.current || !back.current) return
    const wasFirst = time.current < interval
    time.current = (time.current + delta) % (interval * 2)
    const isFirst = time.current < interval
    if (wasFirst === isFirst) return
    show(front.current, isFirst)
    show(back.current, !isFirst)
  })
  return (
    <>
      <group ref={front}>{first}</group>
      <group ref={back}>{second}</group>
    </>
  )
}
