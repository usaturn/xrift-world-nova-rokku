import { Box3, Vector3, type Ray } from 'three'
import { walls } from '../layout.ts'

export type Ground = { x: number; z: number }
const floors = walls.filter(([, y]) => y < 0)
const scenery = walls
  .filter(([, y]) => y >= 0)
  .map(
    ([x, y, z, w, h, d]) =>
      new Box3(new Vector3(x - w / 2, y - h / 2, z - d / 2), new Vector3(x + w / 2, y + h / 2, z + d / 2)),
  )

export function rangeToWall(ray: Ray) {
  let range = Infinity
  const hit = new Vector3()
  for (const box of scenery) {
    if (ray.intersectBox(box, hit)) range = Math.min(range, hit.distanceTo(ray.origin))
  }
  return range
}

// Leave room for shoulders, including when rounding a corner at a shop entrance.
const radius = 0.28
const obstacles = scenery.filter((box) => box.min.y < 1.8).map((box) => box.clone().expandByScalar(radius))
function blocked(x: number, z: number) {
  return obstacles.some(({ min, max }) => x >= min.x && x <= max.x && z >= min.z && z <= max.z)
}

// One breadth-first search from the player supplies a route for the entire crowd.
// Border cells outside the walkable floors are always closed.
const step = 0.25
const left = Math.min(...floors.map(([x, , , w]) => x - w / 2)) - step
const top = Math.min(...floors.map(([, , z, , , d]) => z - d / 2)) - step
const width = Math.ceil((Math.max(...floors.map(([x, , , w]) => x + w / 2)) - left) / step) + 2
const height = Math.ceil((Math.max(...floors.map(([, , z, , , d]) => z + d / 2)) - top) / step) + 2
const cell = ({ x, z }: Ground) => Math.round((x - left) / step) + width * Math.round((z - top) / step)

function grid() {
  return Array.from({ length: width * height }, (_, i) => {
    const x = left + (i % width) * step
    const z = top + Math.floor(i / width) * step
    if (blocked(x, z)) return
    if (floors.some(([a, , b, w, , d]) => Math.abs(x - a) <= w / 2 && Math.abs(z - b) <= d / 2)) return { x, z }
  })
}

export function streets() {
  const tiles = grid()
  const queue = new Int32Array(tiles.length)
  const next = new Int32Array(tiles.length)
  const distance = new Int32Array(tiles.length)
  const offsets = [1, -1, width, -width]
  let goal = -1
  let count = 0
  function follow(player: Ground) {
    let start = cell(player)
    if (goal === start) return
    // A player can jump onto low scenery or brush the very edge of a collider.
    if (!tiles[start]) {
      let nearest = Infinity
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i]
        if (!tile) continue
        const d = (player.x - tile.x) ** 2 + (player.z - tile.z) ** 2
        if (d < nearest) {
          nearest = d
          start = i
        }
      }
    }
    if (goal === start) return
    next.fill(-1)
    distance[start] = 0
    goal = queue[0] = next[start] = start
    count = 1
    for (let head = 0; head < count; head++) {
      const at = queue[head]
      for (const offset of offsets) {
        const to = at + offset
        if (tiles[to] && next[to] === -1) {
          distance[to] = distance[at] + 1
          next[to] = at
          queue[count++] = to
        }
      }
    }
  }
  function spawn(random: () => number) {
    return tiles[queue[Math.floor(random() * count)]]!
  }
  function canReach(a: Ground, b: Ground) {
    const dx = b.x - a.x
    const dz = b.z - a.z
    for (const { min, max } of obstacles) {
      if (
        (a.x < min.x && b.x < min.x) ||
        (a.x > max.x && b.x > max.x) ||
        (a.z < min.z && b.z < min.z) ||
        (a.z > max.z && b.z > max.z)
      )
        continue
      // Clip the segment against the two slabs of the expanded obstacle.
      if (!dx || !dz) return false
      const x1 = (min.x - a.x) / dx,
        x2 = (max.x - a.x) / dx
      const z1 = (min.z - a.z) / dz,
        z2 = (max.z - a.z) / dz
      if (Math.max(Math.min(x1, x2), Math.min(z1, z2)) <= Math.min(Math.max(x1, x2), Math.max(z1, z2))) return false
    }
    return true
  }
  function waypoint(from: Ground, player: Ground) {
    if (canReach(from, player)) return player
    let i = cell(from)
    // Beside an edge the rounded cell can be inside a wall even when the
    // actual position is clear. Join the shortest visible neighbouring route.
    const rounded = tiles[i]
    if (!rounded || !canReach(from, rounded)) {
      let best = Infinity
      const center = i
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const j = center + dz * width + dx
          const tile = tiles[j]
          if (tile && next[j] >= 0 && distance[j] < best && canReach(from, tile)) {
            best = distance[j]
            i = j
          }
        }
      }
    }
    let target = tiles[i] ?? from
    // Cut corners only when the whole segment is clear.
    for (let n = 0; n < 8 && i !== goal; n++) {
      i = next[i]
      const tile = tiles[i]
      if (!tile || !canReach(from, tile)) break
      target = tile
    }
    return target
  }
  function move(from: Ground, dx: number, dz: number) {
    const x = from.x + dx,
      z = from.z + dz
    if (blocked(x, z)) return false
    from.x = x
    from.z = z
    return true
  }
  return { follow, spawn, waypoint, move, canReach }
}
