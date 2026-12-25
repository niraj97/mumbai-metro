import { lines } from '../data/lines'
import { stations } from '../data/stations'
import type { MetroLine } from '../data/types'
import { lineLabel, servicesAt, type Selection } from './network'

export interface SearchResult {
  key: string
  label: string
  /** Says why a result matched or what choosing it opens, where that is not obvious. */
  detail?: string
  lines: MetroLine[]
  selection: Selection
}

const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

const lineEntries = lines.map((line) => {
  const label = lineLabel(line)
  const result: SearchResult = {
    key: line.id,
    label: line.name === `Line ${line.code}` ? label : `${label}, ${line.name}`,
    lines: [line],
    selection: { type: 'line', id: line.id },
  }
  return { result, names: [result.label] }
})

const stationEntries = stations.map((station) => {
  const result: SearchResult = {
    key: station.id,
    label: station.name,
    lines: servicesAt(station.id).map(({ line }) => line),
    selection: { type: 'station', id: station.id },
  }
  return { result, names: [station.name, ...(station.alternateNames ?? [])] }
})

// These have no place on the map, so they lead to the line that lists them.
const unplacedEntries = lines.flatMap((line) =>
  line.phases.flatMap((phase) =>
    (phase.unplacedStations ?? []).map(({ name }) => {
      const result: SearchResult = {
        key: `${phase.id}/${name}`,
        label: name,
        detail: `Not on map, opens ${lineLabel(line)}`,
        lines: [line],
        selection: { type: 'line', id: line.id },
      }
      return { result, names: [name] }
    }),
  ),
)

const index = [...lineEntries, ...stationEntries, ...unplacedEntries].map(({ result, names }) => ({
  result,
  names: names.map((name) => ({ name, words: words(name) })),
}))

/** Every result in which each typed word starts a word of one of its names. Best match first. */
export function search(query: string): SearchResult[] {
  const typed = words(query)
  if (typed.length === 0) return []
  return index
    .flatMap(({ result, names }) => {
      const match = names.findIndex((name) =>
        typed.every((term) => name.words.some((word) => word.startsWith(term))),
      )
      const matched = names[match]
      if (!matched) return []
      const exact = typed.every((term) => matched.words.includes(term))
      const inOrder = typed.every((term, i) => matched.words[i]?.startsWith(term))
      return [
        {
          score: (exact ? 0 : 2) + (inOrder ? 0 : 1) + (match === 0 ? 0 : 4),
          result: match === 0 ? result : { ...result, detail: `Also known as ${matched.name}` },
        },
      ]
    })
    .sort((a, b) => a.score - b.score)
    .map(({ result }) => result)
}
