import { useEffect, useState } from 'react'

/** level_up.gif: 10 frames x 80ms. It plays twice per level-up. */
export const LEVEL_UP_MS = 1600

let gif: Promise<Blob> | null = null
/** Downloaded once; each play gets its own copy so the GIF starts from frame 1. */
export function loadLevelUpGif(): Promise<Blob> {
  gif ??= fetch(`${import.meta.env.BASE_URL}sprites/ui/level_up.gif`).then((r) => r.blob())
  return gif
}

/**
 * The level-up animation, laid over the cat (same 64x64 grid, so it fits the
 * cat exactly). `at` = when the level-up happened (ms); nothing shows if that
 * was too long ago (e.g. coming back to a tab later).
 */
export function useLevelUp(at: number | null) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (at === null) return
    const left = LEVEL_UP_MS - (Date.now() - at)
    if (left < 300) return
    let alive = true
    let objectUrl: string | null = null
    let timer = 0
    void loadLevelUpGif()
      .then((blob) => {
        if (!alive) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
        timer = window.setTimeout(() => setUrl(null), left)
      })
      .catch(() => {})
    return () => {
      alive = false
      clearTimeout(timer)
      setUrl(null)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [at])

  return url
}
