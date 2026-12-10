import { useEffect, useState } from 'react'

/**
 * Image preloading, so sprites are downloaded and decoded before they're shown
 * (no cat appearing layer by layer on a cold start).
 */

const pending = new Map<string, Promise<void>>()
const loaded = new Set<string>()

/** Give up waiting on one image after this long (slow network): show what we have. */
const MAX_WAIT_MS = 5000

export function preloadImage(url: string): Promise<void> {
  let p = pending.get(url)
  if (!p) {
    const img = new Image()
    img.src = url
    // A missing or broken file must not hold everything else up.
    const decoded = img.decode().catch(() => {})
    const timeout = new Promise<void>((done) => window.setTimeout(done, MAX_WAIT_MS))
    p = Promise.race([decoded, timeout]).then(() => {
      loaded.add(url)
    })
    pending.set(url, p)
  }
  return p
}

export function preloadImages(urls: string[]): Promise<void> {
  return Promise.all(urls.map(preloadImage)).then(() => {})
}

export const isLoaded = (urls: string[]) => urls.every((u) => loaded.has(u))

/** True once every image in `urls` has loaded (immediately if they already have). */
export function useImagesReady(urls: string[]): boolean {
  const key = urls.join('|')
  const [readyKey, setReadyKey] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const list = key ? key.split('|') : []
    void preloadImages(list).then(() => alive && setReadyKey(key))
    return () => {
      alive = false
    }
  }, [key])

  return readyKey === key || isLoaded(urls)
}
