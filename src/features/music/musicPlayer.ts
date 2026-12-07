/**
 * Lofi music + atmosphere sounds.
 *
 * Songs are every audio file in src/assets/music/ (found at build time, so
 * adding a song = dropping a file in). Atmospheres are fixed: one loop each in
 * src/assets/atmosphere/.
 *
 * This lives outside React so music keeps playing while you switch tabs.
 * Components read it through useMusic().
 */

export interface Song {
  title: string
  url: string
}

export const ATMOSPHERES = ['fireplace', 'windy', 'night', 'rain'] as const
export type Atmosphere = (typeof ATMOSPHERES)[number]

export const ATMOSPHERE_LABELS: Record<Atmosphere, string> = {
  fireplace: 'Fireplace',
  windy: 'Windy',
  night: 'Night',
  rain: 'Rain',
}

const songFiles = import.meta.glob('../../assets/music/*.{mp3,ogg,m4a,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const atmosphereFiles = import.meta.glob('../../assets/atmosphere/*.{mp3,ogg,m4a,wav}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

/**
 * "late_night-study.mp3" -> "Late Night Study"
 * "Artist - Song.mp3"    -> "Artist - Song" (a spaced dash is kept)
 */
export function titleFromFile(path: string): string {
  const base = path.split('/').pop() ?? path
  return base
    .replace(/\.[^.]+$/, '')
    .replace(/_+|(?<=\S)-(?=\S)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export const SONGS: Song[] = Object.entries(songFiles)
  .map(([path, url]) => ({ title: titleFromFile(path), url }))
  .sort((a, b) => a.title.localeCompare(b.title))

const atmosphereUrl = (name: Atmosphere) =>
  Object.entries(atmosphereFiles).find(([path]) => path.split('/').pop()?.replace(/\.[^.]+$/, '') === name)?.[1]

/** Shuffled song order that never starts with `avoid` (no instant repeats). */
export function shuffledOrder(count: number, avoid: number | null, rng: () => number = Math.random): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  if (count > 1 && order[0] === avoid) [order[0], order[1]] = [order[1], order[0]]
  return order
}

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

export interface MusicState {
  songIndex: number | null
  playing: boolean
  currentTime: number
  duration: number
  volume: number
  atmospheres: Record<Atmosphere, { on: boolean; volume: number; available: boolean }>
}

const SETTINGS_KEY = 'meowdoro:music'

interface Saved {
  volume?: number
  atmo?: Partial<Record<Atmosphere, number>>
}

function loadSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Saved
  } catch {
    return {}
  }
}

const saved = loadSaved()

let state: MusicState = {
  songIndex: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  volume: saved.volume ?? 0.6,
  atmospheres: Object.fromEntries(
    ATMOSPHERES.map((a) => [a, { on: false, volume: saved.atmo?.[a] ?? 0.5, available: !!atmosphereUrl(a) }]),
  ) as MusicState['atmospheres'],
}

const listeners = new Set<() => void>()

function set(patch: Partial<MusicState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

function save() {
  const data: Saved = {
    volume: state.volume,
    atmo: Object.fromEntries(ATMOSPHERES.map((a) => [a, state.atmospheres[a].volume])),
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(data))
}

export const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const getState = () => state

// -----------------------------------------------------------------------------
// Audio elements (created lazily, on first use)
// -----------------------------------------------------------------------------

let songAudio: HTMLAudioElement | null = null
let queue: number[] = []
const atmoAudio = new Map<Atmosphere, HTMLAudioElement>()

function song(): HTMLAudioElement {
  if (songAudio) return songAudio
  const a = new Audio()
  a.preload = 'metadata'
  a.volume = state.volume
  a.addEventListener('timeupdate', () => set({ currentTime: a.currentTime }))
  a.addEventListener('loadedmetadata', () => set({ duration: a.duration || 0 }))
  a.addEventListener('ended', () => next())
  a.addEventListener('play', () => set({ playing: true }))
  a.addEventListener('pause', () => set({ playing: false }))
  songAudio = a
  return a
}

function load(index: number) {
  const a = song()
  a.src = SONGS[index].url
  set({ songIndex: index, currentTime: 0, duration: 0 })
}

function startPlaying() {
  song()
    .play()
    .catch(() => set({ playing: false }))
}

export const music = {
  play() {
    if (SONGS.length === 0) return
    if (state.songIndex === null) {
      queue = shuffledOrder(SONGS.length, null)
      load(queue.shift()!)
    }
    startPlaying()
  },

  pause() {
    songAudio?.pause()
  },

  /** Next song in the shuffle; a fresh shuffle once every song has played. */
  next() {
    next()
  },

  seek(seconds: number) {
    const a = songAudio
    if (!a || !Number.isFinite(a.duration)) return
    a.currentTime = Math.min(Math.max(0, seconds), a.duration)
    set({ currentTime: a.currentTime })
  },

  setVolume(volume: number) {
    if (songAudio) songAudio.volume = volume
    set({ volume })
    save()
  },

  toggleAtmosphere(name: Atmosphere) {
    const cur = state.atmospheres[name]
    const url = atmosphereUrl(name)
    if (!url) return
    let a = atmoAudio.get(name)
    if (!a) {
      a = new Audio(url)
      a.loop = true
      atmoAudio.set(name, a)
    }
    a.volume = cur.volume
    if (cur.on) a.pause()
    else void a.play().catch(() => undefined)
    set({ atmospheres: { ...state.atmospheres, [name]: { ...cur, on: !cur.on } } })
  },

  /** Silence everything (used on log out). */
  stopAll() {
    songAudio?.pause()
    atmoAudio.forEach((a) => a.pause())
    set({
      playing: false,
      atmospheres: Object.fromEntries(
        ATMOSPHERES.map((a) => [a, { ...state.atmospheres[a], on: false }]),
      ) as MusicState['atmospheres'],
    })
  },

  setAtmosphereVolume(name: Atmosphere, volume: number) {
    const a = atmoAudio.get(name)
    if (a) a.volume = volume
    set({ atmospheres: { ...state.atmospheres, [name]: { ...state.atmospheres[name], volume } } })
    save()
  },
}

function next() {
  if (SONGS.length === 0) return
  if (queue.length === 0) queue = shuffledOrder(SONGS.length, state.songIndex)
  load(queue.shift()!)
  startPlaying()
}
