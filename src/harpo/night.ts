import type { StarMode } from '../stars.ts'
import { bladeStats, interval, weaponGrade } from './grades.ts'
import { Ray, Vector3 } from 'three'
import { inSweep, trace, withinBlast } from './hits.ts'
import { rangeToWall, streets, type Ground } from './streets.ts'

export const capacity = 36
export const magazine = 12
export const reloadTime = 1.15
export const attackTime = 0.78
export const gameOverTime = 2.4
export const shotTime = 0.14
export const slashTime = 0.46
const bladePoints = 3
export const specialTitles = { dance: '《死の舞踏》', finisher: '《とどめの一撃》' }
type Special = keyof typeof specialTitles
const specialChance = 0.01
export const specialTime = 1.3
export const danceRadius = 12
const finisherFan = { reach: Infinity, halfAngle: Math.PI / 3 }
const boostTime = 5
export const grenadeGrade = 2
export const grenadeCapacity = 3
export const blastTime = 0.72
export const blastRadius = 4.2
export const titanGrade = 3
export const switchLook = 0.5
export const exitDelay = 0.7
export const exitLook = -0.84
export const dissolve = 0.38
/** Clearing this wave in one run is the game's clear. The run goes on afterwards. */
export const clearWave = 5
/** How long the clear banner shows; the break before the next wave is stretched to match */
export const clearTime = 6
const restTime = 3

const runnerSpeed = 2.13
const walkingReach = 1.22
const types = {
  walker: { speed: 1.02, size: 1, health: 1 },
  runner: { speed: runnerSpeed, size: 0.91, health: 1 },
  brute: { speed: 0.83, size: 1.19, health: 3 },
  titan: { speed: 0.72, size: 1.7, health: (grade: number) => 12 + Math.min(12, 2 * (grade - titanGrade)) },
  armored: { speed: 0.94, size: 1.35, health: (grade: number) => 2 * bladeStats(grade).power },
  dasher: { speed: 2 * runnerSpeed, size: 0.93, health: 1 },
}
export interface Zombie extends Ground {
  id: number
  kind: keyof typeof types
  size: number
  health: number
  maxHealth: number
  yaw: number
  speed: number
  stride: number
  attack: number
  hit: number
  fall: number
  vanish?: Special
}
export const attackDuration = (kind: Zombie['kind']) => (kind === 'armored' ? 0.5 : attackTime)
export const weaponNames = { pistol: 'MP21', grenade: 'G308', blade: '紫電' }
type Weapon = keyof typeof weaponNames

export function specialHint(kind: Special) {
  const name = kind === 'dance' ? weaponNames.blade : weaponNames.pistol
  return name + 'で毎回 ' + specialTitles[kind]
}

export function nextWeapon({ weapon, grenades }: Night): Weapon {
  if (weapon === 'blade') return 'pistol'
  return weapon === 'pistol' && grenades ? 'grenade' : 'blade'
}

type Player = Ground & { y: number }
export type Cue =
  | 'wave'
  | 'shot'
  | 'kill'
  | 'boost'
  | 'hurt'
  | 'ready'
  | 'danger'
  | 'over'
  | 'grade'
  | 'shield'
  | 'switch'
  | 'blast'
  | 'slash'
  | 'slice'
  | 'clear'
  // Not emitted here: DeadSignal plays it when the clear opens a hidden STREAM track.
  | 'unlock'
  | Special
export type Night = ReturnType<typeof createNight>['state']

// All timers run on simulation time. Paused tabs cannot advance a whole attack in one frame.
export function createNight(
  bank: number,
  cue: (event: Cue) => void,
  random = Math.random,
  mode?: StarMode,
  stock?: number,
) {
  const invincible = mode === 'invincible'
  const map = streets()
  const state = {
    zombies: [] as Zombie[],
    wave: 0,
    paused: false,
    elapsed: 0,
    weapon: 'pistol' as Weapon,
    slash: 0,
    swings: 0,
    grenades: weaponGrade(bank) >= grenadeGrade ? (stock ?? grenadeCapacity) : 0,
    grenadeChange: { spent: false, added: 0, time: 0 },
    blast: { center: new Vector3(), time: 0 },
    kills: 0,
    bank,
    invincible,
    guaranteedSpecial: mode === 'finisher' || mode === 'dance' ? mode : undefined,
    special: null as { kind: Special; time: number; x: number; z: number; yaw: number } | null,
    shield: 0,
    exitHold: 0,
    upgraded: 0,
    get score(): number {
      return this.bank - bank
    },
    get grade(): number {
      return weaponGrade(this.bank)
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
    /** Counts down while the wave-5 clear banner shows */
    clear: 0,
    /** Set by DeadSignal: the STREAM track this clear opened, announced on the banner */
    unlocked: '',
    intro: 0,
    over: 0,
    flash: 0,
    hit: 0,
  }
  let finished = false
  let leaving = false
  let serial = 0
  let reserve = 0
  const reinforcements: Zombie['kind'][] = []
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
      // Leave time to spot a long-range attacker before it can lock on.
      if (distance < (reinforcements[0] === 'armored' ? 10 : 6) || distance > 24) continue
      if (opening && (dz > -8 || Math.abs(dx) > -dz * 0.48)) continue
      if (serial < 8 && attempt < 85 && (distance > 16 || !map.canReach(point, player))) continue
      if (zombies.some((other) => Math.hypot(point.x - other.x, point.z - other.z) < 1.05)) continue
      const roll = random()
      const regular =
        state.wave >= 2 && roll < 0.16 ? 'brute' : (!opening || distance > 17) && roll > 0.78 ? 'runner' : 'walker'
      const kind = reinforcements.shift() ?? regular
      const { size, speed, health: hp } = types[kind]
      const health = typeof hp === 'function' ? hp(state.grade) : hp
      zombies.push({
        ...point,
        id: serial++,
        kind,
        size,
        health,
        maxHealth: health,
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
    // Replace regular spawns at the start of a wave, without increasing the crowd limit.
    const titans = state.grade < titanGrade ? 0 : Math.min(3, 1 + Math.floor((state.grade - titanGrade) / 3))
    for (let i = 0; i < titans; i++) reinforcements.push('titan')
    if (state.wave >= 3) reinforcements.push('armored', 'dasher')
    const initial = Math.min(capacity, reserve)
    for (let i = 0; i < initial; i++) summon(player)
    cue('wave')
  }

  function kill(z: Zombie, vanish?: Special) {
    z.health = 0
    z.vanish = vanish
    z.attack = 0
    z.fall = dissolve
    state.kills++
    const previous = state.grade
    const points = state.weapon === 'blade' ? bladePoints : 1
    state.bank += points
    if (state.grade !== previous) {
      state.upgraded = 1.7
      // Several kills can cross multiple levels in one shot. Only count charges actually added.
      if (state.grade >= grenadeGrade && state.grenades < grenadeCapacity) {
        state.grenadeChange = {
          spent: state.weapon === 'grenade',
          added: grenadeCapacity - state.grenades,
          time: state.upgraded,
        }
        state.grenades = grenadeCapacity
      }
      if (!vanish) cue('grade')
    }
    state.reward += points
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
    if (!vanish && state.reward === points) cue('kill')
  }

  function togglePause() {
    if (finished || leaving || state.over) return
    state.paused = !state.paused
    state.exitHold = 0
  }

  function damageZombie(z: Zombie, damage: number) {
    z.attack = 0
    z.hit = 0.2
    z.health -= damage
    if (z.health <= 0) kill(z)
    else if (state.weapon !== 'blade') cue('hurt')
  }

  // The star bonus only replaces the roll for the matching weapon's special.
  function triggers(kind: Special) {
    return state.guaranteedSpecial === kind || random() < specialChance
  }

  function unleash(kind: Special, ray: Ray) {
    const { x, z } = ray.origin
    const yaw = Math.atan2(ray.direction.x, ray.direction.z)
    state.special = { kind, time: specialTime, x, z, yaw }
    cue(kind)
    for (const target of zombies) {
      if (target.fall) continue
      const inside =
        kind === 'dance' ? Math.hypot(target.x - x, target.z - z) <= danceRadius : inSweep(ray, target, finisherFan)
      if (inside) kill(target, kind)
    }
    if (state.reward) state.hit = 0.55
  }

  function fire(ray: Ray) {
    if (finished || leaving || state.over || state.paused) return
    if (ray.direction.y < exitLook) {
      if (state.exitHold >= exitDelay) leaving = true
      return
    }
    if (ray.direction.y >= switchLook) {
      state.weapon = nextWeapon(state)
      cue('switch')
      return
    }
    if (!state.wave || state.intermission || state.flash > 0) return
    const grenade = state.weapon === 'grenade'
    if (state.weapon === 'blade' && state.slash) return
    if (state.weapon === 'pistol' && state.reload) return
    if (grenade && (state.blast.time || !state.grenades)) return

    // Resolve the whole attack at its starting grade, even when a kill earns an upgrade.
    state.hit = 0
    state.reward = 0
    if (state.weapon === 'blade') {
      state.slash = slashTime
      state.swings++
      if (triggers('dance')) return unleash('dance', ray)
      const stats = bladeStats(state.grade)
      cue('slash')
      for (const z of zombies) {
        if (!inSweep(ray, z, stats)) continue
        // Armor absorbs any extra power earned since this enemy spawned.
        damageZombie(z, z.kind === 'armored' ? z.maxHealth / 2 : stats.power)
        state.hit = slashTime
      }
      if (state.hit) cue('slice')
      return
    }
    if (grenade) {
      const { hits, surface } = trace(ray, zombies, state.grade)
      const distance = hits[0]?.distance ?? surface
      if (!Number.isFinite(distance)) return
      // Keep the centre just outside the wall, so only the exposed side is affected.
      ray.at(Math.max(0, distance - 0.01), state.blast.center)
      state.blast.time = blastTime
      cue('blast')
      // Spend first. A level earned by this same burst must still give a full refill.
      state.grenades--
      state.grenadeChange = { spent: true, added: 0, time: 1.3 }
      for (const z of zombies) {
        if (!withinBlast(state.blast.center, blastRadius, z)) continue
        damageZombie(z, 6)
        state.hit = 0.45
      }
      if (!state.grenades) state.weapon = 'pistol'
      return
    }

    if (!state.boost) state.ammo--
    if (triggers('finisher')) unleash('finisher', ray)
    else {
      cue('shot')
      const { hits } = trace(ray, zombies, state.grade)
      const piercing = state.boost > 0
      const damage = state.grade >= 3 ? 2 : 1
      let remaining = piercing ? Infinity : state.grade >= 4 ? 2 : 1
      for (const { z, head } of hits) {
        state.hit = 0.23
        damageZombie(z, head || piercing ? 3 : damage)
        if (--remaining === 0) break
      }
    }
    state.flash = state.shotTime
    if (!state.ammo) state.reload = state.reloadTime
  }

  const reach = new Ray()
  function chase(z: Zombie, player: Player, dt: number) {
    const dx = player.x - z.x,
      dz = player.z - z.z
    const distance = Math.hypot(dx, dz)
    const range = walkingReach * (z.kind === 'armored' ? 5 : z.size)
    if (distance <= range && player.y < 1.65) {
      reach.origin.set(z.x, 1.28 * z.size, z.z)
      reach.direction.set(dx, player.y + 1.1 - reach.origin.y, dz)
      const length = reach.direction.length()
      reach.direction.normalize()
      if (rangeToWall(reach) >= length) {
        z.yaw = Math.atan2(dx, dz)
        if (!invincible && !z.attack && !zombies.some((other) => other.attack)) cue('danger')
        z.attack += dt
        if (z.attack >= attackDuration(z.kind)) {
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
    if (state.special) {
      state.special.time -= dt
      if (state.special.time <= 0) state.special = null
    }
    state.grenadeChange.time = Math.max(0, state.grenadeChange.time - dt)
    state.slash = Math.max(0, state.slash - dt)
    state.blast.time = Math.max(0, state.blast.time - dt)
    state.upgraded = Math.max(0, state.upgraded - dt)
    state.shield = Math.max(0, state.shield - dt)
    state.boost = Math.max(0, state.boost - dt)
    state.clear = Math.max(0, state.clear - dt)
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
      const cleared = state.wave === clearWave
      state.intermission = cleared ? clearTime : restTime
      state.reload = 0
      state.ammo = magazine
      if (cleared) {
        state.clear = clearTime
        cue('clear')
      }
    }
  }

  function tick(player: Player, delta: number, lookY = 0) {
    if (finished || state.paused) return false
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
    state.elapsed += remaining
    while (remaining > 0 && !state.over) {
      const dt = Math.min(remaining, 1 / 30)
      advance(player, dt)
      remaining -= dt
    }
    return false
  }
  return { state, tick, fire, togglePause }
}
