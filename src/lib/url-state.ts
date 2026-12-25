import { lines } from '../data/lines'
import type { LineStatus } from '../data/types'
import {
  ALL_YEARS,
  FIRST_YEAR,
  getLine,
  getStation,
  LAST_YEAR,
  reveal,
  statusesInUse,
  type MapFilter,
  type Selection,
} from './network'

/** Everything a shared link brings back. The address leaves out whatever is at its default. */
export interface ViewState {
  filter: MapFilter
  selection: Selection | null
  highlightInterchanges: boolean
}

const allLineIds = lines.map((line) => line.id)

function without<T extends string>(all: Iterable<T>, hidden: string | null): Set<T> {
  const names = new Set(hidden?.split(','))
  return new Set([...all].filter((name) => !names.has(name)))
}

function readSelection(params: URLSearchParams): Selection | null {
  const station = params.get('station')
  if (station && getStation(station)) return { type: 'station', id: station }
  const line = params.get('line')
  if (line && getLine(line)) return { type: 'line', id: line }
  return null
}

/** Ignores anything it does not recognise, so an old or mistyped link still opens the map. */
export function readView(query: string): ViewState {
  const params = new URLSearchParams(query)
  const year = Number(params.get('year'))
  const selection = readSelection(params)
  const filter: MapFilter = {
    lineIds: without(allLineIds, params.get('hide')),
    statuses: without<LineStatus>(statusesInUse, params.get('hide-status')),
    throughYear:
      Number.isInteger(year) && year >= FIRST_YEAR && year <= LAST_YEAR ? year : ALL_YEARS,
  }
  return {
    filter: selection ? reveal(filter, selection) : filter,
    selection,
    highlightInterchanges: params.get('interchanges') === '1',
  }
}

export function writeView({ filter, selection, highlightInterchanges }: ViewState): string {
  const params = new URLSearchParams()
  if (selection) params.set(selection.type, selection.id)
  if (filter.throughYear !== ALL_YEARS) params.set('year', String(filter.throughYear))
  const hiddenLines = allLineIds.filter((id) => !filter.lineIds.has(id))
  if (hiddenLines.length > 0) params.set('hide', hiddenLines.join(','))
  const hiddenStatuses = [...statusesInUse].filter((status) => !filter.statuses.has(status))
  if (hiddenStatuses.length > 0) params.set('hide-status', hiddenStatuses.join(','))
  if (highlightInterchanges) params.set('interchanges', '1')
  // Commas are safe in a query and keep the link readable.
  const query = params.toString().replaceAll('%2C', ',')
  return query ? `?${query}` : ''
}
