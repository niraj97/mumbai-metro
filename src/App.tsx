import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Inspector } from './components/Inspector'
import { MapMessage } from './components/MapMessage'
import { Sidebar } from './components/Sidebar'
import {
  ALL_YEARS,
  FIRST_YEAR,
  isPhaseShown,
  reveal,
  selectionServices,
  selectionName,
  type MapFilter,
  type Selection,
} from './lib/network'
import { readView, writeView } from './lib/url-state'

const MapView = lazy(() =>
  import('./components/MapView').catch((error: unknown) => {
    console.error('Could not load the map', error)
    return { default: MapUnavailable }
  }),
)
const Timeline = lazy(() => import('./components/Timeline'))

const SITE_TITLE = 'Mumbai Metro Map'

function MapUnavailable() {
  return <MapMessage>The map could not load. Check your connection and reload the page.</MapMessage>
}

export function App() {
  const [initial] = useState(() => readView(window.location.search))
  const [filter, setFilter] = useState(initial.filter)
  const [selection, setSelection] = useState(initial.selection)
  const [highlightInterchanges, setHighlightInterchanges] = useState(initial.highlightInterchanges)
  const [playing, setPlaying] = useState(false)
  const openerRef = useRef<Element | null>(null)

  const select = useCallback(
    (next: Selection) => {
      if (!selection) openerRef.current = document.activeElement
      setSelection(next)
      setPlaying(false)
      // Inspecting something hidden would highlight nothing, so bring it back.
      setFilter((current) => reveal(current, next))
    },
    [selection],
  )

  const changeFilter = (next: MapFilter) => {
    setFilter(next)
    if (selection && !selectionServices(selection).some((s) => isPhaseShown(next, s))) {
      setSelection(null)
    }
  }

  const changeYear = (throughYear: number) => changeFilter({ ...filter, throughYear })

  const togglePlaying = (next: boolean) => {
    if (next && filter.throughYear === ALL_YEARS) changeYear(FIRST_YEAR)
    setPlaying(next)
  }

  useEffect(() => {
    const query = writeView({ filter, selection, highlightInterchanges })
    window.history.replaceState(null, '', `${window.location.pathname}${query}`)
  }, [filter, selection, highlightInterchanges])

  const name = selection && selectionName(selection)
  useEffect(() => {
    document.title = name ? `${name} | ${SITE_TITLE}` : SITE_TITLE
  }, [name])

  const isOpen = selection !== null
  useEffect(() => {
    if (!isOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelection(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      // The timeline can close the inspector while it has focus itself.
      const focusLost = document.activeElement === document.body
      if (focusLost && openerRef.current instanceof HTMLElement) {
        openerRef.current.focus({ preventScroll: true })
      }
    }
  }, [isOpen])

  return (
    <div className="relative h-dvh overflow-hidden md:flex">
      <a
        href="#map"
        className="sr-only z-30 rounded bg-raised px-4 py-3 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to map
      </a>
      <Sidebar
        filter={filter}
        onFilterChange={changeFilter}
        onSelect={select}
        highlightInterchanges={highlightInterchanges}
        onHighlightInterchanges={setHighlightInterchanges}
        covered={isOpen}
      />
      {selection && (
        <Inspector selection={selection} onSelect={select} onClose={() => setSelection(null)} />
      )}
      {/* On mobile the map stops at the collapsed sheet, so attribution stays visible. */}
      <main
        id="map"
        tabIndex={-1}
        className={`absolute flex flex-col inset-x-0 top-0 bottom-(--sheet-peek) md:relative md:inset-auto md:min-w-0 md:flex-1 ${
          isOpen ? 'md:max-xl:ml-80' : ''
        }`}
      >
        <div className="relative min-h-0 flex-1">
          <Suspense fallback={<MapMessage>Loading map…</MapMessage>}>
            <MapView
              filter={filter}
              selection={selection}
              highlightInterchanges={highlightInterchanges}
              onSelect={select}
            />
          </Suspense>
        </div>
        <Suspense>
          <Timeline
            filter={filter}
            onYearChange={changeYear}
            playing={playing}
            onPlayingChange={togglePlaying}
            className={isOpen ? 'max-md:hidden' : ''}
          />
        </Suspense>
      </main>
    </div>
  )
}
