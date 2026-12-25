import type { FeatureCollection, Point } from 'geojson'
import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
} from 'maplibre-gl'
import { lineGeometry } from '../data/geometry'
import { stations } from '../data/stations'
import { statusStyles } from '../data/status'
import {
  getLine,
  isInterchangeShown,
  isPhaseShown,
  servicesAt,
  type MapFilter,
  type Selection,
} from '../lib/network'
import { fadeInNew, fading } from './fade'

const LINE_SOURCE = 'metro-lines'
const STATION_SOURCE = 'metro-stations'

/** Invisible, wider shapes that make thin lines and small dots easy to tap. */
export const LINE_HIT_LAYER = 'metro-line-hit'
export const STATION_HIT_LAYER = 'metro-station-hit'

const LINE_WIDTH: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['zoom'],
  9,
  2.5,
  13,
  5,
  16,
  8,
]
const LABEL_LAYER = 'metro-station-label'
const INTERCHANGE_LAYERS = ['metro-interchange-halo', 'metro-interchange-label']
const IS_INTERCHANGE: ExpressionSpecification = ['get', 'interchange']
const FADED = 0.3
const FADED_LINE = 0.4
const GLOW_OPACITY = 0.5
const LINE_OPACITY: ExpressionSpecification = ['case', ['get', 'approximate'], 0.65, 1]
/** Stations that are not open yet look fainter. */
const STATION_OPACITY: ExpressionSpecification = ['case', ['get', 'open'], 1, 0.65]
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }
const NOTHING: FilterSpecification = ['==', ['get', 'id'], '']

function lineData(shown: MapFilter): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: lineGeometry
      .flatMap((collection) => collection.features)
      .flatMap((feature) => {
        const line = getLine(feature.properties.lineId)
        const phase = line?.phases.find((p) => p.id === feature.properties.phaseId)
        if (!line || !phase || !isPhaseShown(shown, { line, phase })) return []
        return [
          {
            ...feature,
            properties: {
              id: line.id,
              phaseId: phase.id,
              color: line.color,
              status: phase.status,
              approximate: phase.approximate,
            },
          },
        ]
      }),
  }
}

function stationData(shown: MapFilter): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: stations.flatMap((station) => {
      const services = servicesAt(station.id).filter((service) => isPhaseShown(shown, service))
      const first = services[0]
      if (!first) return []
      // Only a place to change once another line there is on the map too.
      const interchange = isInterchangeShown(shown, station)
      return [
        {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: station.coordinates },
          properties: {
            id: station.id,
            name: station.approximate ? `${station.name} (approx.)` : station.name,
            open: services.some(({ phase }) => phase.status === 'operational'),
            color: interchange ? '#eceef0' : first.line.color,
            interchange,
          },
        },
      ]
    }),
  }
}

export function addNetworkLayers(map: MapLibreMap, shown: MapFilter) {
  map.addSource(LINE_SOURCE, { type: 'geojson', data: EMPTY, promoteId: 'phaseId' })
  map.addSource(STATION_SOURCE, { type: 'geojson', data: EMPTY, promoteId: 'id' })
  setMapFilter(map, shown)

  map.addLayer({
    id: 'metro-line-selected',
    type: 'line',
    source: LINE_SOURCE,
    filter: NOTHING,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#eceef0',
      // Faint enough that the gaps in dashed track still read as gaps.
      'line-opacity': 0.35,
      'line-width': ['interpolate', ['linear'], ['zoom'], 9, 8, 13, 13, 16, 18],
    },
  })

  for (const { status, dash, glow } of statusStyles) {
    const filter: FilterSpecification = ['==', ['get', 'status'], status]
    if (glow) {
      map.addLayer({
        id: `metro-line-glow-${status}`,
        type: 'line',
        source: LINE_SOURCE,
        filter,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 9, 12, 13, 20, 16, 30],
          'line-blur': ['interpolate', ['linear'], ['zoom'], 9, 9, 13, 15, 16, 22],
          'line-opacity': fading(GLOW_OPACITY),
        },
      })
    }
    map.addLayer({
      id: `metro-line-${status}`,
      type: 'line',
      source: LINE_SOURCE,
      filter,
      layout: { 'line-cap': dash && dash[0] > 0 ? 'butt' : 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': LINE_WIDTH,
        'line-opacity': fading(LINE_OPACITY),
        ...(dash ? { 'line-dasharray': dash } : {}),
      },
    })
  }

  map.addLayer({
    id: LINE_HIT_LAYER,
    type: 'line',
    source: LINE_SOURCE,
    paint: { 'line-width': 22, 'line-opacity': 0 },
  })

  map.addLayer({
    id: 'metro-station-selected',
    type: 'circle',
    source: STATION_SOURCE,
    filter: NOTHING,
    paint: {
      'circle-radius': 14,
      'circle-color': '#eceef0',
      'circle-opacity': 0.25,
      'circle-stroke-color': '#eceef0',
      'circle-stroke-width': 2,
    },
  })

  map.addLayer({
    id: 'metro-interchange-halo',
    type: 'circle',
    source: STATION_SOURCE,
    filter: IS_INTERCHANGE,
    layout: { visibility: 'none' },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 8, 13, 15, 16, 20],
      'circle-color': '#eceef0',
      'circle-opacity': fading(0.3),
    },
  })

  map.addLayer({
    id: 'metro-station',
    type: 'circle',
    source: STATION_SOURCE,
    layout: { 'circle-sort-key': ['case', ['get', 'interchange'], 1, 0] },
    paint: {
      'circle-radius': [
        'interpolate',
        ['linear'],
        ['zoom'],
        9,
        ['case', ['get', 'interchange'], 3.5, 2],
        13,
        ['case', ['get', 'interchange'], 7, 5],
        16,
        ['case', ['get', 'interchange'], 10, 8],
      ],
      'circle-color': '#0c0c0d',
      'circle-stroke-color': ['get', 'color'],
      'circle-opacity': fading(1),
      'circle-stroke-opacity': fading(STATION_OPACITY),
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 1.25, 13, 2.5],
    },
  })

  map.addLayer({
    id: STATION_HIT_LAYER,
    type: 'circle',
    source: STATION_SOURCE,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6, 12, 16],
      'circle-opacity': 0,
    },
  })

  map.addLayer({
    id: LABEL_LAYER,
    type: 'symbol',
    source: STATION_SOURCE,
    minzoom: 11.5,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 11, 15, 14],
      'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
      'text-radial-offset': 0.9,
      'text-justify': 'auto',
      'text-max-width': 9,
      'symbol-sort-key': ['case', ['get', 'interchange'], 0, 1],
    },
    paint: {
      'text-color': ['case', ['get', 'open'], '#eceef0', '#a3a9b0'],
      'text-halo-color': '#0c0c0d',
      'text-halo-width': 1.5,
      'text-opacity': fading(1),
    },
  })

  map.addLayer({
    id: 'metro-interchange-label',
    type: 'symbol',
    source: STATION_SOURCE,
    filter: IS_INTERCHANGE,
    layout: {
      visibility: 'none',
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 11.5, 11, 15, 14],
      'text-variable-anchor': ['left', 'right', 'top', 'bottom'],
      'text-radial-offset': 0.9,
      'text-justify': 'auto',
      'text-max-width': 9,
    },
    paint: {
      'text-color': ['case', ['get', 'open'], '#eceef0', '#a3a9b0'],
      'text-halo-color': '#0c0c0d',
      'text-halo-width': 1.5,
      'text-opacity': fading(1),
    },
  })
}

/** Fades everything except the interchanges, and names them at every zoom level. */
export function setInterchangesHighlighted(map: MapLibreMap, on: boolean) {
  for (const layer of INTERCHANGE_LAYERS) {
    map.setLayoutProperty(layer, 'visibility', on ? 'visible' : 'none')
  }
  map.setFilter(LABEL_LAYER, on ? ['!', IS_INTERCHANGE] : null)
  for (const { status, glow } of statusStyles) {
    map.setPaintProperty(
      `metro-line-${status}`,
      'line-opacity',
      fading(on ? FADED_LINE : LINE_OPACITY),
    )
    if (glow) {
      map.setPaintProperty(
        `metro-line-glow-${status}`,
        'line-opacity',
        fading(on ? 0 : GLOW_OPACITY),
      )
    }
  }
  map.setPaintProperty(
    'metro-station',
    'circle-stroke-opacity',
    fading(on ? ['case', IS_INTERCHANGE, 1, FADED] : STATION_OPACITY),
  )
}

export function setMapFilter(map: MapLibreMap, shown: MapFilter) {
  const lines = lineData(shown)
  const stops = stationData(shown)
  fadeInNew(
    map,
    LINE_SOURCE,
    lines.features.map((feature) => String(feature.properties?.phaseId)),
  )
  fadeInNew(
    map,
    STATION_SOURCE,
    stops.features.map((feature) => String(feature.properties?.id)),
  )
  map.getSource<GeoJSONSource>(LINE_SOURCE)?.setData(lines)
  map.getSource<GeoJSONSource>(STATION_SOURCE)?.setData(stops)
}

export function setSelected(map: MapLibreMap, selection: Selection | null) {
  const filterFor = (type: Selection['type']): FilterSpecification =>
    selection?.type === type ? ['==', ['get', 'id'], selection.id] : NOTHING
  map.setFilter('metro-line-selected', filterFor('line'))
  map.setFilter('metro-station-selected', filterFor('station'))
}

export function lineBounds(lineId: string): [number, number, number, number] | null {
  const points = lineGeometry
    .flatMap((collection) => collection.features)
    .filter((feature) => feature.properties.lineId === lineId)
    .flatMap(({ geometry }) =>
      geometry.type === 'LineString' ? geometry.coordinates : geometry.coordinates.flat(),
    )
  if (points.length === 0) return null
  const lngs = points.map((p) => p[0]!)
  const lats = points.map((p) => p[1]!)
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)]
}
