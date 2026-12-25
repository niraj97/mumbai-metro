import { lines } from '../data/lines'
import { stations } from '../data/stations'
import type { LinePhase, LineStatus, MetroLine, Station } from '../data/types'

export type Selection = { type: 'line' | 'station'; id: string }

const lineById = new Map(lines.map((line) => [line.id, line]))
const stationById = new Map(stations.map((station) => [station.id, station]))

export const getLine = (id: string) => lineById.get(id)
export const getStation = (id: string) => stationById.get(id)

export interface StationService {
  line: MetroLine
  phase: LinePhase
}

/**
 * Every line that serves a station, with the phase that opened it there. Includes lines that
 * only start or end at a station counted under another line.
 */
export function servicesAt(stationId: string): StationService[] {
  return lines.flatMap((line) => {
    const phase =
      line.phases.find((p) => p.stationIds.includes(stationId)) ??
      line.phases.find((p) => p.endpoints.includes(stationId))
    return phase ? [{ line, phase }] : []
  })
}

/** How to refer to a line in full. Both networks have a Line 1 and a Line 2. */
export const lineLabel = (line: MetroLine) =>
  line.network === 'navi-mumbai' ? `Navi Mumbai Line ${line.code}` : `Line ${line.code}`

export const isInterchange = (station: Station) =>
  servicesAt(station.id).length > 1 || (station.interchangeWith?.length ?? 0) > 0

/** Whether two or more of the lines on the map meet at a station. */
export function isInterchangeShown(filter: MapFilter, station: Station) {
  const shownAt = (id: string) => servicesAt(id).filter((service) => isPhaseShown(filter, service))
  const here = shownAt(station.id).length
  return (
    here > 1 || (here === 1 && (station.interchangeWith ?? []).some((id) => shownAt(id).length > 0))
  )
}

export const interchangesShown = (filter: MapFilter) =>
  stations.filter((station) => isInterchangeShown(filter, station)).length

export const openStationCount = (line: MetroLine) =>
  line.phases
    .filter((phase) => phase.status === 'operational')
    .reduce((sum, phase) => sum + phase.stationIds.length, 0)

/** What the user has left switched on in the sidebar. */
export interface MapFilter {
  lineIds: ReadonlySet<string>
  statuses: ReadonlySet<LineStatus>
  /** Shows only what opens by the end of this year. `ALL_YEARS` adds plans with no date. */
  throughYear: number
}

export const ALL_YEARS = Infinity

/** Year of the opening, or of the target. Phases with no date fall after every year. */
export const openingYear = ({ opening }: LinePhase) =>
  opening === null ? ALL_YEARS : Number(opening.slice(0, 4))

const allPhases = lines.flatMap((line) => line.phases)
const datedYears = allPhases.map(openingYear).filter((year) => year !== ALL_YEARS)
export const FIRST_YEAR = Math.min(...datedYears)
export const LAST_YEAR = Math.max(...datedYears)
/** Every later year on the timeline is a projection. */
export const LAST_OPEN_YEAR = Math.max(
  ...allPhases.filter((phase) => phase.status === 'operational').map(openingYear),
)

export const isPhaseShown = (filter: MapFilter, { line, phase }: StationService) =>
  filter.lineIds.has(line.id) &&
  filter.statuses.has(phase.status) &&
  openingYear(phase) <= filter.throughYear

/** The line and phase pairs that a selection stands for. */
export function selectionServices({ type, id }: Selection): StationService[] {
  if (type === 'station') return servicesAt(id)
  const line = getLine(id)
  return line ? line.phases.map((phase) => ({ line, phase })) : []
}

/** The filter, widened if it would otherwise hide the whole selection. */
export function reveal(filter: MapFilter, selection: Selection): MapFilter {
  const services = selectionServices(selection)
  if (services.some((service) => isPhaseShown(filter, service))) return filter
  return {
    lineIds: new Set([...filter.lineIds, ...services.map(({ line }) => line.id)]),
    statuses: new Set([...filter.statuses, ...services.map(({ phase }) => phase.status)]),
    throughYear: Math.max(
      filter.throughYear,
      Math.min(...services.map(({ phase }) => openingYear(phase))),
    ),
  }
}

export const statusesInUse: ReadonlySet<LineStatus> = new Set(
  lines.flatMap((line) => line.phases.map((phase) => phase.status)),
)

export function selectionName({ type, id }: Selection): string | undefined {
  if (type === 'station') return getStation(id)?.name
  const line = getLine(id)
  return line && lineLabel(line)
}
