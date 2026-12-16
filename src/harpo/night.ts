import { interval, pistolGrade } from './grades.ts'
import { Ray, Vector3 } from 'three'
import { trace, withinBlast } from './hits.ts'
import { rangeToWall, streets, type Ground } from './streets.ts'

export const capacity = 36
export const magazine = 12
export const reloadTime = 1.15
export const attackTime = 0.78
export const gameOverTime = 2.4
export const shotTime = 0.14
const boostTime = 5
export const grenadeGrade = 2
export const grenadeCapacity = 3
export const blastTime = 0.72
export const blastRadius = 4.2
export const switchLook = 0.5
export const exitDelay = 0.7
const exitLook = -0.84
export const dissolve = 0.38

const types = {
  walker: { speed: 1.02, size: 1, health: 1 },
  runner: { speed: 2.13, size: 0.91, health: 1 },
  brute: { speed: 0.83, size: 1.19, health: 3 },
}
export interface Zombie extends Ground {
  id: number
  kind: keyof typeof types
  size: number
  health: number
  yaw: number
  speed: number
  stride: number
  attack: number
  hit: number
  fall: number
}
type Player = Ground & { y: number }
export type Cue =
  'wave' | 'shot' | 'kill' | 'boost' | 'hurt' | 'ready' | 'danger' | 'over' | 'grade' | 'shield' | 'switch' | 'blast'
export type Night = ReturnType<typeof createNight>['state']

// All timers run on simulation time. Paused tabs cannot advance a whole attack in one frame.
export function createNight(
  bank: number,
  cue: (event: Cue) => void,
  random = Math.random,
  invincible = false,
  stock?: number,
) {
  const map = streets()
  const state = {
    zombies: [] as Zombie[],
    wave: 0,
    weapon: 'pistol' as 'pistol' | 'grenade',
    grenades: pistolGrade(bank) >= grenadeGrade ? (stock ?? grenadeCapacity) : 0,
    blast: { center: new Vector3(), time: 0 },
    kills: 0,
    bank,
    invincible,
    shield: 0,
    exitHold: 0,
    upgraded: 0,
    get grade(): number {
      return pistolGrade(this.bank)
    },
    get shotTime(): number {
      return interval(shotTime, this.grade)
    },
    get reloadTime(): number {
      return interval(reloadTime, this.grade)
    },
    reward: 0,
    ammo: magazine,
    reload: 0,
    boost: 0,
    chain: 0,
    intermission: 0,
    intro: 0,
    over: 0,
    flash: 0,
    hit: 0,
  }
  let finished = false
  let leaving = false
  let serial = 0
  let reserve = 0
  let spawnDelay = 0
  let streakTime = 0
  const { zombies } = state

  function summon(player: Player) {
    // The first group comes down the street in view. Later groups can flank the player.
    const opening = state.wave === 1
    for (let attempt = 0; attempt < 100; attempt++) {
      const point = map.spawn(random)
      const dx = player.x - point.x,
        dz = player.z - point.z
      const distance = Math.hypot(dx, dz)
      if (distance < 6 || distance > 24) continue
      if (opening && (dz > -8 || Math.abs(dx) > -dz * 0.48)) continue
      if (serial < 8 && attempt < 85 && (distance > 16 || !map.canReach(point, player))) continue
      if (zombies.some((other) => Math.hypot(point.x - other.x, point.z - other.z) < 1.05)) continue
      const roll = random()
      const kind =
        state.wave >= 2 && roll < 0.16 ? 'brute' : (!opening || distance > 17) && roll > 0.78 ? 'runner' : 'walker'
      const { size, speed, health } = types[kind]
      zombies.push({
        ...point,
        id: serial++,
        kind,
        size,
        health,
        yaw: Math.atan2(dx, dz),
        speed: speed * (0.9 + random() * 0.24 + Math.min(0.85, (state.wave - 1) * 0.07)),
        stride: random() * Math.PI * 2,
        hit: 0,
        attack: 0,
        fall: 0,
      })
      reserve--
      break
    }
  }

  function startWave(player: Player) {
    state.wave++
    state.intro = 2
    state.ammo = magazine
    state.reload = 0
    reserve = Math.min(64, 16 + state.wave * 4)
    const initial = Math.min(capacity, reserve)
    for (let i = 0; i < initial; i++) summon(player)
    cue('wave')
  }

  function kill(z: Zombie) {
    z.attack = 0
    z.fall = dissolve
    state.kills++
    const previous = state.grade
    state.bank++
    if (state.grade !== previous) {
      state.upgraded = 1.7
      if (state.grade >= grenadeGrade) state.grenades = grenadeCapacity
      cue('grade')
    }
    state.reward++
    if (!state.boost) {
      streakTime = 2.6
      if (++state.chain === 5) {
        state.chain = 0
        state.boost = boostTime
        state.reload = 0
        state.ammo = magazine
        cue('boost')
        return
      }
    }
    if (state.reward === 1) cue('kill')
  }

  function fire(ray: Ray) {
    if (finished || leaving || state.over) return
    if (ray.direction.y < exitLook) {
      if (state.exitHold >= exitDelay) leaving = true
      return
    }
    if (ray.direction.y >= switchLook) {
      if (state.grenades) {
        state.weapon = state.weapon === 'grenade' ? 'pistol' : 'grenade'
        cue('switch')
      }
      return
    }
    if (!state.wave || state.intermission || state.flash > 0) return
    const grenade = state.weapon === 'grenade'
    if (grenade ? state.blast.time > 0 || !state.grenades : state.reload > 0) return

    // Resolve the whole shot at its starting grade, even when a kill earns an upgrade.
    const { hits, surface } = trace(ray, zombies, state.grade)
    state.hit = 0
    state.reward = 0
    if (grenade) {
      const distance = hits[0]?.distance ?? surface
      if (!Number.isFinite(distance)) return
      // Keep the centre just outside the wall, so only the exposed side is affected.
      ray.at(Math.max(0, distance - 0.01), state.blast.center)
      state.blast.time = blastTime
      cue('blast')
      // Spend first. A level earned by this same burst must still give a full refill.
      state.grenades--
      for (const z of zombies) {
        if (withinBlast(state.blast.center, blastRadius, z)) kill(z)
      }
      if (state.reward) state.hit = 0.45
      if (!state.grenades) state.weapon = 'pistol'
      return
    }

    cue('shot')
    if (!state.boost) state.ammo--
    const piercing = state.boost > 0
    const damage = state.grade >= 3 ? 2 : 1
    let remaining = piercing ? Infinity : state.grade >= 4 ? 2 : 1
    for (const { z, head } of hits) {
      state.hit = 0.23
      z.attack = 0
      z.hit = 0.2
      z.health -= head || piercing ? 3 : damage
      if (z.health <= 0) kill(z)
      else cue('hurt')
      if (--remaining === 0) break
    }
    state.flash = state.shotTime
    if (!state.ammo) state.reload = state.reloadTime
  }

  const reach = new Ray()
  function chase(z: Zombie, player: Player, dt: number) {
    const dx = player.x - z.x,
      dz = player.z - z.z
    const distance = Math.hypot(dx, dz)
    if (distance <= 1.22 * z.size && player.y < 1.65) {
      reach.origin.set(z.x, 1.28 * z.size, z.z)
      reach.direction.set(dx, player.y + 1.1 - reach.origin.y, dz)
      const length = reach.direction.length()
      reach.direction.normalize()
      if (rangeToWall(reach) >= length) {
        z.yaw = Math.atan2(dx, dz)
        if (!invincible && !z.attack && !zombies.some((other) => other.attack)) cue('danger')
        z.attack += dt
        if (z.attack >= attackTime) {
          if (invincible) {
            // A blocked attack staggers the attacker without granting a free kill.
            z.attack = 0
            z.hit = 0.44
            if (!state.shield) cue('shield')
            state.shield = 0.34
            const d = Math.max(0.001, distance)
            for (let i = 0; i < 12; i++) {
              if (!map.move(z, (-0.1 * dx) / d, (-0.1 * dz) / d)) break
            }
            return
          }
          state.over = gameOverTime
          cue('over')
        }
        return
      }
    }
    z.attack = 0
    const to = map.waypoint(z, player)
    let vx = to.x - z.x,
      vz = to.z - z.z
    const length = Math.hypot(vx, vz)
    if (length < 0.001) return
    z.yaw = Math.atan2(vx, vz)
    const speed = Math.min(z.speed, length / dt)
    vx *= speed / length
    vz *= speed / length
    const forwardX = vx,
      forwardZ = vz
    // Keep the silhouettes distinct as lanes merge at the intersections.
    for (const other of zombies) {
      if (other === z || other.fall) continue
      const x = z.x - other.x,
        gapZ = z.z - other.z
      const d = Math.hypot(x, gapZ)
      if (d < 0.76 && d > 0) {
        const force = ((0.76 - d) * 4) / d
        vx += x * force
        vz += gapZ * force
      }
    }
    // Let a queue squeeze through a narrow gap if separating would push it into a wall.
    if (!map.move(z, vx * dt, vz * dt)) map.move(z, forwardX * dt, forwardZ * dt)
    z.stride += speed * dt * 5
  }

  function advance(player: Player, dt: number) {
    map.follow(player)
    state.blast.time = Math.max(0, state.blast.time - dt)
    state.upgraded = Math.max(0, state.upgraded - dt)
    state.shield = Math.max(0, state.shield - dt)
    state.boost = Math.max(0, state.boost - dt)
    streakTime -= dt
    if (streakTime <= 0) state.chain = 0
    if (state.intermission) {
      state.intermission = Math.max(0, state.intermission - dt)
      if (!state.intermission) startWave(player)
      return
    }
    if (!state.wave) startWave(player)
    state.flash = Math.max(0, state.flash - dt)
    state.hit = Math.max(0, state.hit - dt)
    state.intro = Math.max(0, state.intro - dt)
    if (state.reload) {
      state.reload = Math.max(0, state.reload - dt)
      if (!state.reload) {
        state.ammo = magazine
        cue('ready')
      }
    }
    spawnDelay -= dt
    if (reserve && zombies.length < capacity && spawnDelay <= 0) {
      summon(player)
      spawnDelay = 0.44
    }
    for (let i = zombies.length - 1; i >= 0; i--) {
      const z = zombies[i]
      if (z.fall) {
        z.fall -= dt
        if (z.fall <= 0) zombies.splice(i, 1)
      } else if (z.hit) z.hit = Math.max(0, z.hit - dt)
      else if (state.intro < 1) chase(z, player, dt)
      if (state.over) return
    }
    if (!zombies.length && !reserve) {
      state.intermission = 3
      state.reload = 0
      state.ammo = magazine
    }
  }

  function tick(player: Player, delta: number, lookY = 0) {
    if (finished) return false
    if (leaving) {
      finished = true
      return true
    }
    state.exitHold = lookY < exitLook ? Math.min(exitDelay, state.exitHold + Math.min(delta, 0.15)) : 0
    if (state.over) {
      state.over = Math.max(0, state.over - Math.min(delta, 0.25))
      finished = state.over === 0
      return finished
    }
    let remaining = Math.min(delta, 0.15)
    while (remaining > 0 && !state.over) {
      const dt = Math.min(remaining, 1 / 30)
      advance(player, dt)
      remaining -= dt
    }
    return false
  }
  return { state, tick, fire }
}
