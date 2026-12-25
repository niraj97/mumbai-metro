import { statusStyles } from '../data/status'
import type { LineStatus } from '../data/types'
import { statusesInUse } from '../lib/network'

const STROKE = 4

interface StatusKeyProps {
  shown: ReadonlySet<LineStatus>
  onToggle: (status: LineStatus) => void
}

/** Doubles as the map key and the status filter. */
export function StatusKey({ shown, onToggle }: StatusKeyProps) {
  return (
    <ul>
      {statusStyles.map(({ status, label, dash, glow }) => {
        const inUse = statusesInUse.has(status)
        return (
          <li key={status}>
            <label
              className={`flex min-h-11 items-center gap-3 ${inUse ? 'cursor-pointer' : 'text-muted'}`}
            >
              <svg width="48" height="12" aria-hidden="true" className="shrink-0 overflow-visible">
                <line
                  x1="3"
                  y1="6"
                  x2="45"
                  y2="6"
                  stroke="currentColor"
                  strokeWidth={STROKE}
                  strokeLinecap={dash && dash[0] > 0 ? 'butt' : 'round'}
                  strokeDasharray={dash?.map((n) => n * STROKE).join(' ')}
                  style={glow ? { filter: 'drop-shadow(0 0 4px currentColor)' } : undefined}
                />
              </svg>
              <span className="flex-1">{label}</span>
              {inUse ? (
                <span className="flex w-11 shrink-0 justify-center">
                  <input
                    type="checkbox"
                    checked={shown.has(status)}
                    onChange={() => onToggle(status)}
                    className="size-5 cursor-pointer accent-ink"
                  />
                </span>
              ) : (
                <span className="text-sm">None yet</span>
              )}
            </label>
          </li>
        )
      })}
    </ul>
  )
}
