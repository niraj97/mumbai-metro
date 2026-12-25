import { Fragment, useEffect, useRef, type ReactNode } from 'react'
import { statusStyles } from '../data/status'
import type { LinePhase, LineStatus, MetroLine, Station } from '../data/types'
import { formatDate, formatKm } from '../lib/format'
import { googleNewsUrl, googleSearchUrl, lineQuery, stationQuery } from '../lib/links'
import {
  getLine,
  getStation,
  isInterchange,
  servicesAt,
  openStationCount,
  lineLabel,
  type Selection,
} from '../lib/network'
import { LineBadge } from './LineBadge'
import { WikipediaCard } from './WikipediaCard'

interface InspectorProps {
  selection: Selection
  onSelect: (selection: Selection) => void
  onClose: () => void
}

/**
 * Bottom sheet on mobile, in place of the sidebar on medium screens, and a right-hand
 * column on wide ones.
 */
export function Inspector({ selection, onSelect, onClose }: InspectorProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    scrollRef.current?.scrollTo({ top: 0 })
  }, [selection])

  const line = selection.type === 'line' ? getLine(selection.id) : undefined
  const station = selection.type === 'station' ? getStation(selection.id) : undefined
  if (!line && !station) return null

  return (
    <aside
      id="inspector"
      aria-label="Details"
      className="absolute inset-x-0 bottom-0 z-20 flex h-[55dvh] flex-col rounded-t-xl border-t border-rule bg-panel md:inset-y-0 md:right-auto md:h-full md:w-80 md:rounded-none md:border-t-0 md:border-r xl:static xl:order-last xl:w-88 xl:shrink-0 xl:border-r-0 xl:border-l"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-3 md:pt-6">
        <div className="flex min-w-0 items-start gap-3">
          {line && <LineBadge line={line} />}
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-xl leading-7 font-semibold text-balance outline-none"
          >
            {line ? lineTitle(line) : station?.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mt-1 h-11 shrink-0 rounded bg-raised px-4 text-sm font-medium hover:bg-rule md:h-9"
        >
          Close
        </button>
      </header>
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
      >
        {line && <LineDetails line={line} onSelect={onSelect} />}
        {station && <StationDetails station={station} onSelect={onSelect} />}
      </div>
    </aside>
  )
}

const lineStyles: Record<LineStatus, string> = {
  operational: '',
  'under-construction': 'border-dashed',
  approved: 'border-dotted',
  proposed: 'border-dotted',
}

/** Leaves out the name where it only repeats the number. */
const lineTitle = (line: MetroLine) =>
  line.name === `Line ${line.code}` ? lineLabel(line) : `${lineLabel(line)}, ${line.name}`

/** Stations that are named by the sources but could not be put on the map. */
function UnplacedStations({ phase, after }: { phase: LinePhase; after: string | null }) {
  return phase.unplacedStations
    ?.filter((station) => station.after === after)
    .map(({ name }) => (
      <li key={name} className="relative flex min-h-10 items-center gap-3">
        <span
          aria-hidden="true"
          className="size-3 shrink-0 rounded-full border-2 border-dotted border-muted bg-panel"
        />
        <span>{name}</span>
        <span className="shrink-0 text-sm text-muted">not on map</span>
      </li>
    ))
}

function LineDetails({
  line,
  onSelect,
}: {
  line: MetroLine
  onSelect: InspectorProps['onSelect']
}) {
  const total = line.officialStationCount
  const open = openStationCount(line)
  return (
    <>
      <SearchLinks query={lineQuery(line)} />
      <dl className="space-y-2">
        <Fact label="Length">
          {line.lengthKm === null ? 'Not published' : formatKm(line.lengthKm)}
        </Fact>
        <Fact label="Stations">
          {open === total ? total : `${total}, ${open === 0 ? 'none' : open} open`}
        </Fact>
        <Fact label="Operator">{line.operator}</Fact>
      </dl>
      {line.stationListNote && <p className="text-sm text-muted">{line.stationListNote}</p>}
      {line.phases.map((phase) => (
        <section key={phase.id}>
          <h3 className="font-semibold">{phase.name}</h3>
          <p className="mt-0.5 text-sm text-muted">
            <Opening phase={phase} />
          </p>
          {phase.approximate && (
            <ApproximateNote>{phase.alignmentNote ?? 'Alignment not finalised'}</ApproximateNote>
          )}
          <ol className="relative mt-2">
            <span
              aria-hidden="true"
              className={`absolute top-5 bottom-5 left-[5px] border-l-2 ${
                lineStyles[phase.status]
              }`}
              style={{ borderColor: line.color }}
            />
            <UnplacedStations phase={phase} after={null} />
            {phase.stationIds.map((id) => {
              const station = getStation(id)
              if (!station) return null
              return (
                <Fragment key={id}>
                  <li>
                    <button
                      type="button"
                      onClick={() => onSelect({ type: 'station', id })}
                      className="group flex min-h-10 w-full items-center gap-3 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className="relative size-3 shrink-0 rounded-full border-2 bg-panel"
                        style={{ borderColor: isInterchange(station) ? '#eceef0' : line.color }}
                      />
                      <span className="group-hover:underline">{station.name}</span>
                      {station.approximate && <span className="text-sm text-muted">approx.</span>}
                    </button>
                  </li>
                  <UnplacedStations phase={phase} after={id} />
                </Fragment>
              )
            })}
          </ol>
        </section>
      ))}
      {line.wikipedia && <WikipediaCard title={line.wikipedia} />}
      <section className="text-sm text-muted">
        <h3 className="font-semibold text-ink">Sources</h3>
        <ul className="mt-1">
          {line.sources.map(({ label, url }) => (
            <li key={url}>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block py-1 underline underline-offset-2 hover:text-ink"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-1">Last checked {formatDate(line.lastVerified)}</p>
      </section>
    </>
  )
}

function StationDetails({
  station,
  onSelect,
}: {
  station: Station
  onSelect: InspectorProps['onSelect']
}) {
  const linked = (station.interchangeWith ?? []).flatMap((id) => getStation(id) ?? [])
  return (
    <>
      <SearchLinks query={stationQuery(station)} />
      {station.approximate && (
        <ApproximateNote>{station.locationNote ?? 'Location not finalised'}</ApproximateNote>
      )}
      <section>
        <h3 className="mb-1 font-semibold">Lines</h3>
        <ul>
          {servicesAt(station.id).map(({ line, phase }) => (
            <li key={phase.id}>
              <button
                type="button"
                onClick={() => onSelect({ type: 'line', id: line.id })}
                className="group flex min-h-12 w-full items-center gap-3 text-left"
              >
                <LineBadge line={line} />
                <span>
                  <span className="block group-hover:underline">
                    {line.network === 'navi-mumbai' ? lineLabel(line) : line.name}
                  </span>
                  <span className="block text-sm text-muted">
                    <Opening phase={phase} />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {linked.length > 0 && (
        <section>
          <h3 className="mb-1 font-semibold">Change here for</h3>
          <ul>
            {linked.map((other) => (
              <li key={other.id}>
                <button
                  type="button"
                  onClick={() => onSelect({ type: 'station', id: other.id })}
                  className="group flex min-h-12 w-full items-center gap-3 text-left"
                >
                  {servicesAt(other.id).map(({ line }) => (
                    <LineBadge key={line.id} line={line} />
                  ))}
                  <span>
                    <span className="block group-hover:underline">{other.name}</span>
                    {servicesAt(other.id)
                      .filter(({ phase }) => phase.status !== 'operational')
                      .map(({ phase }) => (
                        <span key={phase.id} className="block text-sm text-muted">
                          <Opening phase={phase} />
                        </span>
                      ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <dl className="space-y-2">
        {station.railConnections && (
          <Fact label="Suburban rail">{station.railConnections.join(', ')}</Fact>
        )}
        {station.alternateNames && (
          <Fact label="Also known as">{station.alternateNames.join(', ')}</Fact>
        )}
      </dl>
      {station.wikipedia ? (
        <WikipediaCard title={station.wikipedia} />
      ) : (
        <p className="text-sm text-muted">This station has no Wikipedia article of its own.</p>
      )}
    </>
  )
}

function SearchLinks({ query }: { query: string }) {
  const className =
    'flex h-11 flex-1 items-center justify-center rounded bg-raised px-3 text-sm font-medium ring-1 ring-rule hover:bg-rule'
  return (
    <div className="flex gap-2">
      <a
        href={googleSearchUrl(query)}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        Google Search
      </a>
      <a
        href={googleNewsUrl(query)}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        Google News
      </a>
    </div>
  )
}

function Opening({ phase }: { phase: LinePhase }) {
  if (phase.status === 'operational') {
    return phase.opening ? `Opened ${formatDate(phase.opening)}` : 'Operational'
  }
  const label = statusStyles.find((s) => s.status === phase.status)?.label
  return `${label}, ${phase.opening ? `target ${formatDate(phase.opening)}` : 'no confirmed date'}`
}

function ApproximateNote({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 inline-block rounded border border-dashed border-muted px-2 py-1 text-sm">
      <span className="font-semibold">Approximate.</span> {children}
    </p>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
