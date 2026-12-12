import { Box3, BufferGeometry, Frustum, Matrix4 } from 'three'

// A wide, shallow piece of riverbank has a bounding sphere that reaches the
// other bank. Test the tighter bounds of both the object and its reflection.
// The two meshes share geometry, so set the draw range once for both passes.
export function visibility(batches: Record<string, BufferGeometry>) {
  const areas = Object.values(batches).map((geometry) => {
    geometry.computeBoundingBox()
    const box = new Box3().copy(geometry.boundingBox!).expandByScalar(0.02)
    if (geometry === batches.grove) box.expandByScalar(1.2)
    if (geometry === batches.web || geometry === batches.shield) box.expandByScalar(0.1)
    const mirror = box.clone()
    mirror.max.y = -box.min.y
    mirror.min.y = -box.max.y
    return { geometry, box, mirror }
  })
  const frustum = new Frustum()
  const local = new Matrix4()
  return (view: Matrix4, projection: Matrix4, world: Matrix4, stereo: boolean) => {
    local.multiplyMatrices(projection, view).multiply(world)
    frustum.setFromProjectionMatrix(local)
    for (const { geometry, box, mirror } of areas) {
      const visible = stereo || frustum.intersectsBox(box) || frustum.intersectsBox(mirror)
      geometry.setDrawRange(0, visible ? Infinity : 0)
    }
  }
}
