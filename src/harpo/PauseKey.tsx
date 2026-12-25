import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

/** KeyboardEvent.code values the active game can handle on PC. */
const claimable = ['KeyP', 'KeyF', 'Space', 'Backspace'] as const
export type GameKey = (typeof claimable)[number]
/** What each claimed key does. Keys left out stay with the platform (Space jumps or stands up from a seat) */
export type GameKeys = Partial<Record<GameKey, () => void>> & {
  withCtrl?: (code: GameKey) => boolean
  held?: { down(event: KeyboardEvent): void; up(code: string): void; clear(): void }
}

const KeysContext = createContext<RefObject<GameKeys | null> | null>(null)

const isClaimable = (code: string): code is GameKey => (claimable as readonly string[]).includes(code)

// Install before the host's movement effect handles the keys: the dev environment's player takes every key in the
// window's capture phase, so a listener added later (by a game) would never hear them. Only the keys of the game
// that is playing are claimed; with no game, or for any other key, the event goes on untouched.
export function PauseKey({ children }: { children: ReactNode }) {
  const keys = useRef<GameKeys | null>(null)
  useLayoutEffect(() => {
    function press(event: KeyboardEvent) {
      const table = keys.current
      if (!table || event.defaultPrevented || event.isComposing || event.altKey || event.metaKey) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, button, [role="textbox"], [data-xrift-dev-overlay]'))
      )
        return
      table.held?.down(event)
      if (!isClaimable(event.code) || (event.ctrlKey && !table.withCtrl?.(event.code))) return
      const handler = table[event.code]
      if (!handler) return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) handler()
    }
    // Always accept releases, even if Ctrl is down or focus moved to a text field.
    const release = (event: KeyboardEvent) => keys.current?.held?.up(event.code)
    const clear = () => keys.current?.held?.clear()
    const visibility = () => {
      if (document.hidden) clear()
    }
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', release, true)
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('keyup', release, true)
      window.removeEventListener('blur', clear)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  return <KeysContext.Provider value={keys}>{children}</KeysContext.Provider>
}

/** Claim these keys while the caller is mounted (null claims none). Pass a stable object (useMemo) */
export function useGameKeys(table: GameKeys | null) {
  const keys = useContext(KeysContext)
  // A parent render can replace the action callbacks while the same keys are still down.
  const held = table?.held
  useLayoutEffect(() => () => held?.clear(), [held])
  useLayoutEffect(() => {
    if (!keys || !table) return
    keys.current = table
    return () => {
      if (keys.current === table) keys.current = null
    }
  }, [keys, table])
}
