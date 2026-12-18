// DevEnvironment sends Shift as secondary and may miss a release during Ctrl/Meta,
// IME composition or focus loss. Observe the two physical keys before PhysicsPlayer
// stops propagation. This only gates the seat input, it never triggers a boost.
function createShiftGuard() {
  const held = new Set<string>()
  const clear = () => held.clear()
  const down = (event: KeyboardEvent) => {
    if (event.code !== 'ShiftLeft' && event.code !== 'ShiftRight') return
    if (event.repeat || event.ctrlKey || event.metaKey || event.isComposing) return
    const target = event.target
    if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input,textarea,[data-xrift-dev-overlay]'))) return
    held.add(event.code)
  }
  const up = (event: KeyboardEvent) => {
    held.delete(event.code)
  }
  const visibility = () => {
    if (document.hidden) clear()
  }

  return {
    pressed: () => held.size > 0,
    listen() {
      window.addEventListener('keydown', down, true)
      window.addEventListener('keyup', up, true)
      window.addEventListener('blur', clear)
      document.addEventListener('visibilitychange', visibility)
      return () => {
        window.removeEventListener('keydown', down, true)
        window.removeEventListener('keyup', up, true)
        window.removeEventListener('blur', clear)
        document.removeEventListener('visibilitychange', visibility)
        clear()
      }
    },
  }
}

export const devShift = import.meta.env.DEV ? createShiftGuard() : null
