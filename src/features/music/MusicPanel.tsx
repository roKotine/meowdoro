import { useSyncExternalStore, type CSSProperties } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { ATMOSPHERE_LABELS, ATMOSPHERES, getState, music, SONGS, subscribe } from './musicPlayer'

const icon = (name: string) => spriteUrl(`music/${name}.png`)

// Full URL on purpose: a relative url() inside a CSS variable is resolved
// from the stylesheet's folder (assets/) in the built site, not the page.
const KNOB_CSS = `url("${new URL(icon('knob'), document.baseURI).href}")`

const formatTime = (s: number) => {
  if (!Number.isFinite(s) || s < 0) s = 0
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

/** Home-page music player (wireframe: disc + song + bar, controls, atmospheres). */
export function MusicPanel() {
  const s = useSyncExternalStore(subscribe, getState)
  const current = s.songIndex !== null ? SONGS[s.songIndex] : null
  const hasSongs = SONGS.length > 0
  const activeAtmos = ATMOSPHERES.filter((a) => s.atmospheres[a].on)

  return (
    <section className="pixel-box flex flex-col" aria-label="Music and atmosphere">
      {/* Disc + song */}
      <div className="flex items-center gap-4 p-3">
        <img
          src={icon('disc')}
          alt=""
          draggable={false}
          // Smooth scaling while spinning (crisp pixels look jagged when rotated),
          // crisp pixel art when it's standing still.
          className={`disc-spin size-24 shrink-0 select-none sm:size-32 ${s.playing ? '' : 'pixelated'}`}
          style={{ animationPlayState: s.playing ? 'running' : 'paused' }}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="truncate text-sm font-bold" aria-live="polite">
            {current ? current.title.toUpperCase() : hasSongs ? 'PRESS PLAY FOR LOFI' : 'NO SONGS YET'}
          </div>
          <PixelRange
            label="Song position"
            value={s.currentTime}
            max={s.duration || 1}
            step={1}
            disabled={!current || !s.duration}
            onChange={(v) => music.seek(v)}
          />
          <div className="text-muted flex justify-between text-[10px] tabular-nums">
            <span>{formatTime(s.currentTime)}</span>
            <span>{formatTime(s.duration)}</span>
          </div>
        </div>
      </div>

      {/* Controls + atmospheres */}
      <div className="bg-panel-alt border-line flex flex-wrap items-center gap-3 border-t-3 p-2">
        <div className="flex items-center gap-1">
          <IconButton
            src={icon(s.playing ? 'pause' : 'play')}
            label={s.playing ? 'Pause' : 'Play'}
            onClick={() => (s.playing ? music.pause() : music.play())}
            disabled={!hasSongs}
          />
          <IconButton src={icon('skip')} label="Skip song" onClick={() => music.next()} disabled={!hasSongs} />
        </div>
        <div className="flex w-28 items-center gap-2">
          <span className="text-muted text-[10px]">VOL</span>
          <PixelRange label="Music volume" value={s.volume} max={1} step={0.01} onChange={(v) => music.setVolume(v)} />
        </div>

        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Atmosphere sounds">
          {ATMOSPHERES.map((a) => {
            const st = s.atmospheres[a]
            return (
              <IconButton
                key={a}
                src={icon(a)}
                label={`${ATMOSPHERE_LABELS[a]} sound`}
                pressed={st.on}
                dim={!st.on}
                disabled={!st.available}
                onClick={() => music.toggleAtmosphere(a)}
              />
            )
          })}
        </div>
      </div>

      {/* One volume slider per atmosphere that's on */}
      {activeAtmos.length > 0 && (
        <div className="border-line grid gap-x-4 gap-y-2 border-t-3 p-3 sm:grid-cols-2">
          {activeAtmos.map((a) => (
            <div key={a} className="flex items-center gap-2">
              <img src={icon(a)} alt="" className="pixelated size-4" />
              <span className="w-16 text-[10px] font-bold">{ATMOSPHERE_LABELS[a].toUpperCase()}</span>
              <PixelRange
                label={`${ATMOSPHERE_LABELS[a]} volume`}
                value={s.atmospheres[a].volume}
                max={1}
                step={0.01}
                onChange={(v) => music.setAtmosphereVolume(a, v)}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function IconButton({
  src,
  label,
  onClick,
  disabled,
  pressed,
  dim = false,
}: {
  src: string
  label: string
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  dim?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={disabled && pressed !== undefined ? `${label} - file not added yet` : label}
      className="rounded-[3px] p-0.5 transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className={`pixelated size-8 select-none ${dim ? 'opacity-45 grayscale' : ''}`}
      />
    </button>
  )
}

function PixelRange({
  label,
  value,
  max,
  step,
  disabled,
  onChange,
}: {
  label: string
  value: number
  max: number
  step: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  const fill = max > 0 ? (Math.min(value, max) / max) * 100 : 0
  return (
    <input
      type="range"
      className="pixel-range w-full"
      aria-label={label}
      min={0}
      max={max}
      step={step}
      value={Math.min(value, max)}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ '--fill': `${fill}%`, '--knob': KNOB_CSS } as CSSProperties}
    />
  )
}
