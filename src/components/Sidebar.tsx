import { useState } from 'react'
import { lines } from '../data/lines'
import type { MetroLine } from '../data/types'
import {
  interchangesShown,
  lineLabel,
  openStationCount,
  type MapFilter,
  type Selection,
} from '../lib/network'
import { toggled } from '../lib/toggled'
import { LineBadge } from './LineBadge'
import { Search } from './Search'
import { StatusKey } from './StatusKey'

interface SidebarProps {
  filter: MapFilter
  onFilterChange: (filter: MapFilter) => void
  onSelect: (selection: Selection) => void
  highlightInterchanges: boolean
  onHighlightInterchanges: (on: boolean) => void
  /** True while the inspector is open. It covers the sidebar except on wide screens. */
  covered: boolean
}

const networks: { id: MetroLine['network']; label: string }[] = [
  { id: 'mumbai', label: 'Mumbai lines' },
  { id: 'navi-mumbai', label: 'Navi Mumbai lines' },
]

function stationSummary(line: MetroLine) {
  const total = line.officialStationCount
  const open = openStationCount(line)
  if (open === 0) return `${total} stations, none open`
  return open === total ? `${total} stations` : `${open} of ${total} stations open`
}

export function Sidebar({
  filter,
  onFilterChange,
  onSelect,
  highlightInterchanges,
  onHighlightInterchanges,
  covered,
}: SidebarProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <aside
      aria-label="Network"
      className={`${covered ? 'max-xl:hidden' : ''} absolute inset-x-0 bottom-0 z-10 flex flex-col overflow-hidden rounded-t-xl border-t border-rule bg-panel transition-[height] duration-200 md:static md:h-full md:w-80 md:shrink-0 md:rounded-none md:border-t-0 md:border-r ${
        expanded ? 'h-[60dvh]' : 'h-(--sheet-peek)'
      }`}
    >
      <header className="flex h-18 shrink-0 items-center justify-between gap-4 px-5 md:h-auto md:pt-6 md:pb-5">
        <div>
          <h1 className="text-xl leading-tight font-semibold md:text-2xl">Mumbai Metro</h1>
          <p className="text-sm text-muted">2014 to 2031 and beyond</p>
        </div>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="network-panel"
          onClick={() => setExpanded((open) => !open)}
          className="h-11 rounded bg-raised px-4 text-sm font-medium md:hidden"
        >
          {expanded ? 'Hide' : 'Lines and search'}
        </button>
      </header>

      <div
        id="network-panel"
        className={`min-h-0 flex-1 space-y-7 overflow-y-auto px-5 pt-1 pb-6 md:visible ${
          expanded ? '' : 'invisible'
        }`}
      >
        <Search onSelect={onSelect} />
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <span className="flex-1">
            <span className="block">Highlight interchanges</span>
            <span className="block text-sm text-muted">
              {interchangesShown(filter)} stations on the map
            </span>
          </span>
          <span className="flex w-11 shrink-0 justify-center">
            <input
              type="checkbox"
              checked={highlightInterchanges}
              onChange={(event) => onHighlightInterchanges(event.target.checked)}
              className="size-5 cursor-pointer accent-ink"
            />
          </span>
        </label>
        {networks.map((network) => (
          <section key={network.id}>
            <h2 className="mb-1 font-semibold">{network.label}</h2>
            <ul>
              {lines
                .filter((line) => line.network === network.id)
                .map((line) => (
                  <li key={line.id} className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onSelect({ type: 'line', id: line.id })}
                      className="group flex min-h-14 min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <LineBadge line={line} />
                      <span className="min-w-0">
                        <span className="block group-hover:underline">{line.name}</span>
                        <span className="block text-sm text-muted">{stationSummary(line)}</span>
                      </span>
                    </button>
                    <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        checked={filter.lineIds.has(line.id)}
                        onChange={() =>
                          onFilterChange({ ...filter, lineIds: toggled(filter.lineIds, line.id) })
                        }
                        aria-label={`Show ${lineLabel(line)} on the map`}
                        className="size-5 cursor-pointer accent-ink"
                      />
                    </label>
                  </li>
                ))}
            </ul>
          </section>
        ))}
        <section>
          <h2 className="mb-1 font-semibold">Line status</h2>
          <StatusKey
            shown={filter.statuses}
            onToggle={(status) =>
              onFilterChange({ ...filter, statuses: toggled(filter.statuses, status) })
            }
          />
        </section>
      </div>
    </aside>
  )
}
