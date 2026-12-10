import { useCallback, useRef, useState } from 'react'

/** A floating "+N MEOWCOINS" / "+N XP" / "+N WORMS". */
export interface Gain {
  id: number
  kind: 'coins' | 'xp' | 'worms'
  amount: number
}

/** Short-lived gain texts: showGain adds one, it removes itself after the animation. */
export function useGains() {
  const [gains, setGains] = useState<Gain[]>([])
  const nextId = useRef(0)

  const showGain = useCallback((kind: Gain['kind'], amount: number) => {
    const id = ++nextId.current
    setGains((g) => [...g, { id, kind, amount }])
    window.setTimeout(() => setGains((g) => g.filter((x) => x.id !== id)), 1700)
  }, [])

  return { gains, showGain }
}
