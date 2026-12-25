import { lineGeometry } from '../data/geometry'
import { lines } from '../data/lines'
import { isPhaseShown, lineLabel, openingYear, type MapFilter } from './network'

export interface NetworkTotals {
  km: number
  stations: number
}

const EARTH_RADIUS_KM = 6371
const radians = (degrees: number) => (degrees * Math.PI) / 180

function pathKm(path: number[][]) {
  return path.slice(1).reduce((sum, [lng = 0, lat = 0], i) => {
    const [fromLng = 0, fromLat = 0] = path[i] ?? []
    const x = radians(lng - fromLng) * Math.cos(radians((lat + fromLat) / 2))
    return sum + EARTH_RADIUS_KM * Math.hypot(x, radians(lat - fromLat))
  }, 0)
}

/** Stands in for the published length where a phase has none. */
const drawnKm = new Map(
  lineGeometry
    .flatMap((collection) => collection.features)
    .map(({ properties, geometry }) => {
      const paths = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates
      return [properties.phaseId, paths.reduce((sum, path) => sum + pathKm(path), 0)]
    }),
)

/**
 * Totals for everything the filter shows. A station shared by several lines counts once, and
 * counts as open as soon as one of them is.
 */
export function totalsFor(filter: MapFilter): { open: NetworkTotals; projected: NetworkTotals } {
  const shown = lines.flatMap((line) =>
    line.phases.filter((phase) => isPhaseShown(filter, { line, phase })),
  )
  const openPhases = shown.filter((phase) => phase.status === 'operational')
  const projectedPhases = shown.filter((phase) => phase.status !== 'operational')
  const openIds = new Set(openPhases.flatMap((phase) => phase.stationIds))
  const projectedIds = new Set(
    projectedPhases.flatMap((phase) => phase.stationIds).filter((id) => !openIds.has(id)),
  )
  const sum = (phases: typeof shown, ids: Set<string>): NetworkTotals => ({
    km: phases.reduce((km, phase) => km + (phase.lengthKm ?? drawnKm.get(phase.id) ?? 0), 0),
    stations: phases.reduce(
      (count, phase) =>
        count + (phase.unplacedStations?.length ?? 0) + (phase.unnamedStationCount ?? 0),
      ids.size,
    ),
  })
  return { open: sum(openPhases, openIds), projected: sum(projectedPhases, projectedIds) }
}

/** Lines with a section that opens, or is due to open, in the given year. */
export const linesOpeningIn = (year: number, filter: MapFilter) =>
  lines
    .filter((line) =>
      line.phases.some(
        (phase) => openingYear(phase) === year && isPhaseShown(filter, { line, phase }),
      ),
    )
    .map(lineLabel)
