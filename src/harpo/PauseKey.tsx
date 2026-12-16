import { createContext, useContext, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

type Handler = () => void
const PauseContext = createContext<RefObject<Handler | null> | null>(null)

// Install before the host's movement effect handles Space. Only claim it while a game is active.
export function PauseKey({ children }: { children: ReactNode }) {
  const handler = useRef<Handler | null>(null)
  useLayoutEffect(() => {
    function space(event: KeyboardEvent) {
      if (
        !handler.current ||
        event.defaultPrevented ||
        event.code !== 'Space' ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest('input, textarea, select, button, [role="textbox"], [data-xrift-dev-overlay]'))
      )
        return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (!event.repeat) handler.current()
    }
    window.addEventListener('keydown', space, true)
    return () => window.removeEventListener('keydown', space, true)
  }, [])
  return <PauseContext.Provider value={handler}>{children}</PauseContext.Provider>
}

export function usePauseKey(toggle: Handler) {
  const handler = useContext(PauseContext)
  useLayoutEffect(() => {
    if (!handler) return
    handler.current = toggle
    return () => {
      handler.current = null
    }
  }, [handler, toggle])
}
