/**
 * Sound effects.
 *
 * Drop audio files into public/sounds/ named after a SoundName below,
 * e.g. public/sounds/click.mp3 (.mp3, .ogg or .wav). A missing file is
 * simply silent, so sounds can be added one at a time.
 *
 * Uses the Web Audio API so short sounds (reel ticks) can overlap and play
 * with no delay.
 */

export const SOUNDS = {
  click: 'any button press',
  'reel-tick': 'each card passing the marker while the reel spins',
  'box-open': 'the box pops open when the reel stops',
  'level-up': 'your cat reaches a new level',
  'session-complete': 'a focus session finishes, and a break runs out',
  'fish-hooked': 'a fish bites (the ! appears)',
  reeling: 'loops while the fish is inside the catch zone',
  'fish-caught': 'you land a fish',
  // Optional extras - silent until a file is added.
  cast: 'the line is cast',
  'fish-escaped': 'the fish gets away',
  'fish-sold': 'fish sold for MeowCoins',
} as const

export type SoundName = keyof typeof SOUNDS

const EXTENSIONS = ['mp3', 'ogg', 'wav']
const MUTE_KEY = 'meowdoro:muted'
const VOLUME: Partial<Record<SoundName, number>> = { 'reel-tick': 0.5, reeling: 0.6 }

let ctx: AudioContext | null = null
const buffers = new Map<SoundName, AudioBuffer | null>()
let muted = localStorage.getItem(MUTE_KEY) === '1'

function audio(): AudioContext {
  ctx ??= new AudioContext()
  return ctx
}

async function load(name: SoundName): Promise<AudioBuffer | null> {
  for (const ext of EXTENSIONS) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.${ext}`)
      // Vite's dev server answers unknown paths with index.html, so check the type.
      if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) continue
      return await audio().decodeAudioData(await res.arrayBuffer())
    } catch {
      // try the next extension
    }
  }
  return null
}

/** Fetch every sound once, in the background. Safe to call repeatedly. */
export function preloadSounds() {
  for (const name of Object.keys(SOUNDS) as SoundName[]) {
    if (buffers.has(name)) continue
    buffers.set(name, null)
    void load(name).then((b) => buffers.set(name, b))
  }
}

export function playSound(name: SoundName) {
  if (muted) return
  const buffer = buffers.get(name)
  if (!buffer) return
  const ac = audio()
  // Browsers start audio paused until the first click/tap.
  if (ac.state === 'suspended') void ac.resume()
  const src = ac.createBufferSource()
  src.buffer = buffer
  const gain = ac.createGain()
  gain.gain.value = VOLUME[name] ?? 1
  src.connect(gain).connect(ac.destination)
  src.start()
}

/**
 * Start a looping sound (e.g. reeling). Returns a stop function.
 * Safe to call when the file is missing or sound is muted.
 */
export function playLoop(name: SoundName): () => void {
  const buffer = buffers.get(name)
  if (muted || !buffer) return () => {}
  const ac = audio()
  if (ac.state === 'suspended') void ac.resume()
  const src = ac.createBufferSource()
  src.buffer = buffer
  src.loop = true
  const gain = ac.createGain()
  gain.gain.value = VOLUME[name] ?? 1
  src.connect(gain).connect(ac.destination)
  src.start()
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    try {
      src.stop()
    } catch {
      // already stopped
    }
  }
}

export const isMuted = () => muted

export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem(MUTE_KEY, value ? '1' : '0')
}

/** Every <button> click plays "click" (one listener for the whole app). */
export function installClickSound() {
  const onClick = (e: MouseEvent) => {
    const button = (e.target as Element | null)?.closest('button')
    if (button && !button.disabled) playSound('click')
  }
  document.addEventListener('click', onClick, true)
  return () => document.removeEventListener('click', onClick, true)
}
