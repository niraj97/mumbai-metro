import { Map as MapLibreMap, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { getStation, type MapFilter, type Selection } from '../lib/network'
import { HOME_BOUNDS, MAP_STYLE_URL, MAX_BOUNDS } from '../map/config'
import {
  addNetworkLayers,
  LINE_HIT_LAYER,
  lineBounds,
  setInterchangesHighlighted,
  setMapFilter,
  setSelected,
  STATION_HIT_LAYER,
} from '../map/network-layers'
import { CopyLink } from './CopyLink'
import { MapMessage } from './MapMessage'

setWorkerUrl(workerUrl)

const FIT_PADDING = 24
const STATION_ZOOM = 13.5

type LoadState = 'loading' | 'ready' | 'failed'

interface MapViewProps {
  filter: MapFilter
  selection: Selection | null
  highlightInterchanges: boolean
  onSelect: (selection: Selection) => void
}

/** Height of the map hidden behind the mobile inspector sheet. */
function coveredHeight(map: MapLibreMap) {
  const inspector = document.getElementById('inspector')
  if (!inspector || window.matchMedia('(min-width: 48rem)').matches) return 0
  const mapBottom = map.getContainer().getBoundingClientRect().bottom
  return Math.max(0, mapBottom - inspector.getBoundingClientRect().top)
}

export default function MapView({
  filter,
  selection,
  highlightInterchanges,
  onSelect,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [attempt, setAttempt] = useState(0)

  const handleStyleLoad = useEffectEvent((map: MapLibreMap) => {
    addNetworkLayers(map, filter)
    setSelected(map, selection)
    setLoadState('ready')
  })

  const handleSelect = useEffectEvent((next: Selection) => onSelect(next))

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    setLoadState('loading')

    let map: MapLibreMap
    try {
      map = new MapLibreMap({
        container,
        style: MAP_STYLE_URL,
        bounds: HOME_BOUNDS,
        fitBoundsOptions: { padding: FIT_PADDING },
        maxBounds: MAX_BOUNDS,
        attributionControl: { compact: false },
      })
    } catch (error) {
      console.error('Could not create the map', error)
      setLoadState('failed')
      return
    }

    mapRef.current = map
    map.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')

    let styleLoaded = false
    map.once('style.load', () => {
      styleLoaded = true
      handleStyleLoad(map)
    })
    // Single tile errors after the style has loaded are recoverable, so only log those.
    map.on('error', ({ error }) => {
      console.error('Map error', error)
      if (!styleLoaded) setLoadState('failed')
    })

    map.on('click', (event) => {
      if (!styleLoaded) return
      // Stations sit on top of lines, so they win when both are under the pointer.
      for (const [layer, type] of [
        [STATION_HIT_LAYER, 'station'],
        [LINE_HIT_LAYER, 'line'],
      ] as const) {
        const id: unknown = map.queryRenderedFeatures(event.point, { layers: [layer] })[0]
          ?.properties.id
        if (typeof id === 'string') {
          handleSelect({ type, id })
          return
        }
      }
    })
    map.on('mousemove', (event) => {
      if (!styleLoaded) return
      const hits = map.queryRenderedFeatures(event.point, {
        layers: [STATION_HIT_LAYER, LINE_HIT_LAYER],
      })
      map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : ''
    })

    return () => {
      mapRef.current = null
      map.remove()
    }
  }, [attempt])

  useEffect(() => {
    if (loadState === 'ready' && mapRef.current) setMapFilter(mapRef.current, filter)
  }, [filter, loadState])

  useEffect(() => {
    if (loadState === 'ready' && mapRef.current) {
      setInterchangesHighlighted(mapRef.current, highlightInterchanges)
    }
  }, [highlightInterchanges, loadState])

  useEffect(() => {
    const map = mapRef.current
    if (loadState !== 'ready' || !map) return
    setSelected(map, selection)
    if (!selection) return

    // The inspector may just have changed the space available to the map.
    map.resize()
    const covered = coveredHeight(map)
    if (selection.type === 'station') {
      const station = getStation(selection.id)
      if (!station) return
      map.easeTo({
        center: station.coordinates,
        zoom: Math.max(map.getZoom(), STATION_ZOOM),
        offset: [0, -covered / 2],
      })
    } else {
      const bounds = lineBounds(selection.id)
      if (!bounds) return
      map.fitBounds(bounds, {
        padding: { top: 76, left: 48, right: 56, bottom: covered + 40 },
      })
    }
  }, [selection, loadState])

  return (
    <>
      <div ref={containerRef} className="h-full w-full" />
      {loadState === 'ready' && (
        <div className="absolute top-2.5 left-2.5 flex gap-2">
          <button
            type="button"
            onClick={() =>
              mapRef.current?.fitBounds(HOME_BOUNDS, { padding: FIT_PADDING, bearing: 0, pitch: 0 })
            }
            className="h-10 rounded bg-panel px-3 text-sm font-medium ring-1 ring-rule hover:bg-raised"
          >
            Reset view
          </button>
          <CopyLink />
        </div>
      )}
      {loadState === 'loading' && <MapMessage>Loading map…</MapMessage>}
      {loadState === 'failed' && (
        <MapMessage>
          <p>The map could not load. Check your connection and that WebGL is enabled.</p>
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="h-10 rounded bg-raised px-4 text-sm font-medium text-ink ring-1 ring-rule"
          >
            Try again
          </button>
        </MapMessage>
      )}
    </>
  )
}
