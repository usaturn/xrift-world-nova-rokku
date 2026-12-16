import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { MathUtils, Mesh, ShaderMaterial, type Group } from 'three'

const interval = 10
const fade = 1
const fadeStart = interval - fade

// The pavement clone shares these materials. Update both views before
// the reflection pass, leaving the hidden collection out of the draw list.
function setCollectionOpacity(group: Group, amount: number, sweep: number) {
  const opacity = MathUtils.smoothstep(amount, 0, 1)
  // The outgoing plate must go dark before the incoming text appears.
  const label = MathUtils.smoothstep(amount, 0.5, 1)
  group.traverse((node) => {
    if (!(node instanceof Mesh)) return
    const material = node.material
    if (material instanceof ShaderMaterial) {
      material.visible = opacity > 0
      material.depthWrite = opacity === 1
      material.uniforms.opacity.value = opacity
      material.uniforms.sweep.value = sweep
    } else {
      material.visible = label > 0
      material.opacity = label
    }
  })
}

function display(first: Group, second: Group, time: number) {
  const progress = Math.max(0, (time % interval - fadeStart) / fade)
  const secondWeight = time < interval ? progress : 1 - progress
  setCollectionOpacity(first, 1 - secondWeight, progress)
  setCollectionOpacity(second, secondWeight, progress)
}

export function BoutiqueCycle({ first, second }: { first: ReactNode; second: ReactNode }) {
  const front = useRef<Group>(null)
  const back = useRef<Group>(null)
  const time = useRef(0)
  useLayoutEffect(() => {
    if (front.current && back.current) display(front.current, back.current, time.current)
  }, [first, second])
  useFrame((_, delta) => {
    if (!front.current || !back.current) return
    const previous = time.current
    time.current = (previous + delta) % (interval * 2)
    // Always settle the new collection after a skipped frame or a suspended tab.
    if (previous % interval + delta >= fadeStart) display(front.current, back.current, time.current)
  }, -1)
  return (
    <>
      <group ref={front}>{first}</group>
      <group ref={back}>{second}</group>
    </>
  )
}
