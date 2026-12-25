import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { formatKm } from '../lib/format'
import { ALL_YEARS, FIRST_YEAR, LAST_OPEN_YEAR, LAST_YEAR, type MapFilter } from '../lib/network'
import { linesOpeningIn, totalsFor, type NetworkTotals } from '../lib/timeline'

interface TimelineProps {
  filter: MapFilter
  onYearChange: (year: number) => void
  playing: boolean
  onPlayingChange: (playing: boolean) => void
  className?: string
}

/** The slider's last stop, after every dated year, adds plans that have no date. */
const LAST_STOP = LAST_YEAR + 1
const YEAR_DURATION_MS = 1200
/** Keeps playback from leaping ahead after the tab was in the background. */
const MAX_FRAME_MS = 100
const fraction = (stop: number) => (stop - FIRST_YEAR) / (LAST_STOP - FIRST_YEAR)

function describe(year: number, filter: MapFilter) {
  if (year === ALL_YEARS) return 'Includes plans with no confirmed date'
  const opening = linesOpeningIn(year, filter)
  const projected = year > LAST_OPEN_YEAR
  if (opening.length === 0) return projected ? 'Nothing due this year' : 'No openings this year'
  return `${projected ? 'Due' : 'Opened'}: ${opening.join(', ')}`
}

export default function Timeline({
  filter,
  onYearChange,
  playing,
  onPlayingChange,
  className = '',
}: TimelineProps) {
  const year = filter.throughYear
  const all = year === ALL_YEARS
  const { open, projected } = useMemo(() => totalsFor(filter), [filter])
  const stop = all ? LAST_STOP : year

  // The thumb can rest between two years. That only counts while the year it belongs to is
  // still the current one, so a year set from elsewhere always wins.
  const [thumb, setThumb] = useState({ position: stop, stop })
  const position = thumb.stop === stop ? thumb.position : stop

  const moveTo = (nextPosition: number, nextStop: number) => {
    setThumb({ position: nextPosition, stop: nextStop })
    if (nextStop !== stop) onYearChange(nextStop === LAST_STOP ? ALL_YEARS : nextStop)
  }

  const currentPosition = useEffectEvent(() => position)
  const playTo = useEffectEvent((next: number) => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const reached = Math.min(LAST_STOP, Math.floor(next))
    moveTo(reduceMotion ? reached : Math.min(LAST_STOP, next), reached)
    if (reached === LAST_STOP) onPlayingChange(false)
  })
  useEffect(() => {
    if (!playing) return
    let next = currentPosition()
    let last = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      next += Math.min(MAX_FRAME_MS, Math.max(0, now - last)) / YEAR_DURATION_MS
      last = now
      playTo(next)
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const handleKey = (event: KeyboardEvent) => {
    // Without whole steps the browser's own keys would move by a fraction of a year.
    const target = {
      ArrowLeft: Math.ceil(position) - 1,
      ArrowDown: Math.ceil(position) - 1,
      ArrowRight: Math.floor(position) + 1,
      ArrowUp: Math.floor(position) + 1,
      PageDown: stop - 5,
      PageUp: stop + 5,
      Home: FIRST_YEAR,
      End: LAST_STOP,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    onPlayingChange(false)
    const next = Math.min(LAST_STOP, Math.max(FIRST_YEAR, target))
    moveTo(next, next)
  }

  const title = all ? 'All plans' : String(year)
  const isProjection = !all && year > LAST_OPEN_YEAR

  return (
    <section
      aria-label="Timeline"
      className={`shrink-0 border-t border-rule bg-panel px-4 pt-3 pb-2 [@media(max-height:30rem)]:pt-2 [@media(max-height:30rem)]:pb-0 md:px-5 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 [@media(max-height:30rem)]:gap-y-0.5">
        <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
          <button
            type="button"
            onClick={() => onPlayingChange(!playing)}
            className="h-11 w-18 shrink-0 rounded bg-raised text-sm font-medium ring-1 ring-rule hover:bg-rule"
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <div className="min-w-0">
            <p className="flex items-baseline gap-2 leading-tight">
              <span className="text-xl font-semibold tabular-nums">{title}</span>
              {isProjection && <span className="text-sm font-medium">Projection</span>}
            </p>
            <p className="truncate text-sm text-muted">{describe(year, filter)}</p>
          </div>
        </div>
        <dl className="flex gap-6 text-sm">
          <Total label="Open" totals={open} />
          <Total label={all ? 'Planned' : 'Projected'} totals={projected} prefix="+" />
        </dl>
      </div>

      <div
        className="timeline-slider"
        style={{ '--open': fraction(LAST_OPEN_YEAR) } as CSSProperties}
      >
        <input
          type="range"
          min={FIRST_YEAR}
          max={LAST_STOP}
          step="any"
          value={position}
          onChange={(event) => {
            const next = Number(event.target.value)
            onPlayingChange(false)
            moveTo(next, Math.round(next))
          }}
          // Settles on the year once the thumb is let go.
          onPointerUp={() => setThumb({ position: stop, stop })}
          onKeyDown={handleKey}
          aria-label="Year"
          aria-valuetext={isProjection ? `${title}, projection` : title}
        />
      </div>
      <div
        aria-hidden="true"
        className="relative mx-2.5 h-5 [@media(max-height:30rem)]:hidden text-xs text-muted tabular-nums"
      >
        <span className="absolute left-0 -ml-2.5">{FIRST_YEAR}</span>
        <span
          className="absolute -translate-x-1/2"
          style={{ left: `${fraction(LAST_OPEN_YEAR) * 100}%` }}
        >
          {LAST_OPEN_YEAR}
        </span>
        <span className="absolute right-0 -mr-2.5">All plans</span>
      </div>
    </section>
  )
}

function Total({
  label,
  totals: { km, stations },
  prefix = '',
}: {
  label: string
  totals: NetworkTotals
  prefix?: string
}) {
  return (
    <div className="min-w-32">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium tabular-nums">
        {km === 0 && stations === 0
          ? 'None'
          : `${prefix}${formatKm(km)}, ${stations} ${stations === 1 ? 'station' : 'stations'}`}
      </dd>
    </div>
  )
}
