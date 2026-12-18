import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

/** The keys a game may claim from the platform (PC): Space and Backspace */
const claimable = ['Space', 'Backspace'] as const
export type GameKey = (typeof claimable)[number]
/** What each claimed key does. Keys left out stay with the platform (Space jumps or stands up from a seat) */
export type GameKeys = Partial<Record<GameKey, () => void>>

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
      if (!table || event.defaultPrevented || !isClaimable(event.code) || event.isComposing || event.altKey || event.metaKey || event.ctrlKey)
        return
      const handler = table[event.code]
      if (!handler) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, button, [role="textbox"], [data-xrift-dev-overlay]'))
      )
        return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) handler()
    }
    window.addEventListener('keydown', press, true)
    return () => window.removeEventListener('keydown', press, true)
  }, [])
  return <KeysContext.Provider value={keys}>{children}</KeysContext.Provider>
}

/** Claim these keys while the caller is mounted (null claims none). Pass a stable object (useMemo) */
export function useGameKeys(table: GameKeys | null) {
  const keys = useContext(KeysContext)
  useLayoutEffect(() => {
    if (!keys || !table) return
    keys.current = table
    return () => {
      if (keys.current === table) keys.current = null
    }
  }, [keys, table])
}
