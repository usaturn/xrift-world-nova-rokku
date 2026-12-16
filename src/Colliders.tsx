import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { Suspense, type ReactNode } from 'react'
import { kioskWalls, streetWalls, type Wall } from './layout'

function FixedBody({ walls, children }: { walls: Wall[]; children?: ReactNode }) {
  return (
    <RigidBody type="fixed" colliders={false}>
      {walls.map(([x, y, z, w, h, d], i) => (
        <CuboidCollider key={i} position={[x, y, z]} args={[w / 2, h / 2, d / 2]} />
      ))}
      {children}
    </RigidBody>
  )
}

export function StreetPhysics({ children }: { children: ReactNode }) {
  return (
    <>
      <FixedBody walls={streetWalls} />
      {/* Keep the kiosks solid while the world loads its textures and models. */}
      <Suspense fallback={<FixedBody walls={Object.values(kioskWalls)} />}>{children}</Suspense>
    </>
  )
}

// XRift ignores a button's own rigid body when checking the line of sight.
// Keep each housing separate so other terminals and walls can still block it.
export function KioskBody({ id, children }: { id: keyof typeof kioskWalls; children: ReactNode }) {
  return <FixedBody walls={[kioskWalls[id]]}>{children}</FixedBody>
}
