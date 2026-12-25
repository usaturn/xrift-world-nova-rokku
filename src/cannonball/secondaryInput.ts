import type { SeatControlInput } from '@xrift/world-components'
import type { Controls } from './run'
import type { RunView } from './types'

const boostKeys = ['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight']
const wasd = ['KeyW', 'KeyS', 'KeyA', 'KeyD']
const directions = [...wasd, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

type KeyboardLock = { lock(codes: string[]): Promise<void>; unlock(): void }

/** Browsers can close the tab before Ctrl+W reaches keydown. Reserve only WASD
 * while the game is in API fullscreen, including when boarding in fullscreen. */
export function watchDriveLock(canvas: HTMLCanvasElement, view: Pick<RunView, 'keyLock'>) {
  const doc = canvas.ownerDocument
  const host = doc.defaultView?.navigator as (Navigator & { keyboard?: KeyboardLock }) | undefined
  const keyboard = host?.keyboard
  if (!keyboard?.lock || !keyboard.unlock) return

  let request: Promise<void> | undefined
  const release = () => {
    if (request) keyboard.unlock()
    request = undefined
    view.keyLock = undefined
  }
  const update = async () => {
    if (!doc.fullscreenElement?.contains(canvas)) {
      release()
      if (!doc.fullscreenElement && doc.fullscreenEnabled) view.keyLock = 'available'
      return
    }
    if (request) return
    view.keyLock = undefined
    // Ignore delayed results after leaving fullscreen or the seat.
    let attempt: Promise<void> | undefined
    try {
      attempt = keyboard.lock(wasd)
      request = attempt
      await attempt
      if (request === attempt) view.keyLock = 'locked'
    } catch {
      if (request === attempt) request = undefined
    }
  }
  doc.addEventListener('fullscreenchange', update)
  update()
  return () => {
    doc.removeEventListener('fullscreenchange', update)
    release()
  }
}

/** The seat maps Shift to secondary, but never Ctrl. DevEnvironment also ignores releases
 * while Ctrl is down, so it can leave both Shift and steering stuck after a boost. */
export function createDriveKeys(isPC: () => boolean) {
  const held = new Set<string>()
  const boosting = () => boostKeys.some(code => held.has(code))
  const axis = (key: string, arrow: string) => Number(held.has(key) || held.has(arrow))

  return {
    clear: () => held.clear(),
    up: (code: string) => held.delete(code),
    down(event: KeyboardEvent) {
      if (!isPC()) return
      const { code } = event
      if (boostKeys.includes(code)) {
        if (!event.repeat) held.add(code)
        return
      }
      if (!directions.includes(code)) return
      // Keep Ctrl + driving keys in the game. Accept repeats when holding W across a retry.
      event.preventDefault()
      event.stopImmediatePropagation()
      held.add(code)
    },
    apply(controls: Controls, input?: SeatControlInput) {
      const pc = isPC()
      // In the dev environment secondary only carries Shift. On XRift it also carries gamepad B.
      const secondary = !(pc && import.meta.env.DEV) && !!input?.buttons?.secondary
      controls.nitro = secondary || (pc && boosting())
      if (pc && directions.some(code => held.has(code))) {
        const forward = axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown')
        const right = axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft')
        const length = Math.max(1, Math.hypot(forward, right))
        controls.forward = forward / length
        controls.right = right / length
      } else {
        controls.forward = input?.forward ?? 0
        controls.right = input?.right ?? 0
      }
    },
  }
}
