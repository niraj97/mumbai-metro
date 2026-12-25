// Fails the build when line, station or geometry data is incomplete or inconsistent.
import { readFile } from 'node:fs/promises'
import { lines } from '../src/data/lines.ts'
import { stations } from '../src/data/stations.ts'
import { lengthKm, nearestOnPath } from './geo.mjs'

const MAX_STATION_OFFSET_KM = 0.1
const MAX_LENGTH_DIFFERENCE = 0.1
/** Published lengths can include track beyond the end stations, which matters on short lines. */
const LENGTH_SLACK_KM = 0.5
const MAX_PARTIAL_SHORTFALL = 0.4

const errors = []
const check = (ok, message) => ok || errors.push(message)
const duplicates = (ids) => ids.filter((id, i) => ids.indexOf(id) !== i)

const stationById = new Map(stations.map((s) => [s.id, s]))
check(duplicates(stations.map((s) => s.id)).length === 0, 'Duplicate station ids')
check(duplicates(lines.map((l) => l.id)).length === 0, 'Duplicate line ids')

for (const station of stations) {
  check(!station.approximate || station.locationNote, `${station.id}: approximate without a note`)
  for (const id of station.interchangeWith ?? []) {
    check(
      stationById.get(id)?.interchangeWith?.includes(station.id),
      `${station.id}: interchange with ${id} is not mutual`,
    )
  }
}

const used = new Set()
for (const line of lines) {
  const ids = line.phases.flatMap((p) => p.stationIds)
  ids.forEach((id) => used.add(id))
  const listed = line.phases.reduce(
    (sum, p) => sum + (p.unplacedStations?.length ?? 0) + (p.unnamedStationCount ?? 0),
    ids.length,
  )
  check(duplicates(ids).length === 0, `${line.id}: station listed twice`)
  check(
    listed === line.officialStationCount || line.stationListNote,
    `${line.id}: ${listed} stations, expected ${line.officialStationCount}`,
  )
  for (const { id, status, opening } of line.phases) {
    check(status !== 'operational' || opening, `${id}: operational without an opening date`)
    check(opening === null || /^\d{4}(-\d{2}){0,2}$/.test(opening), `${id}: bad date ${opening}`)
  }
  check(line.sources.length > 0, `${line.id}: no sources`)

  const file = new URL(`../src/data/geometry/${line.id}.json`, import.meta.url)
  const { features } = JSON.parse(await readFile(file, 'utf8'))
  const drawnPhases = line.phases.filter((p) => p.osmTrack)
  check(features.length === drawnPhases.length, `${line.id}: geometry and phases do not match`)

  let drawnKm = 0
  for (const phase of line.phases) {
    check(!phase.approximate || phase.alignmentNote, `${phase.id}: approximate without a note`)
    for (const { name, after } of phase.unplacedStations ?? []) {
      check(
        after === null || phase.stationIds.includes(after),
        `${phase.id}: ${name} follows ${after}`,
      )
    }
    if (!phase.osmTrack) {
      check(phase.approximate, `${phase.id}: undrawn but not approximate`)
      continue
    }
    const feature = features.find((f) => f.properties.phaseId === phase.id)
    if (!feature) {
      errors.push(`${phase.id}: no geometry`)
      continue
    }
    const { type, coordinates } = feature.geometry
    const paths = type === 'MultiLineString' ? coordinates : [coordinates]
    for (const id of [...phase.stationIds, ...phase.endpoints]) {
      const station = stationById.get(id)
      if (!station) {
        errors.push(`${phase.id}: unknown station ${id}`)
        continue
      }
      const km = Math.min(...paths.map((p) => nearestOnPath(p, station.coordinates).km))
      check(km <= MAX_STATION_OFFSET_KM, `${id}: ${Math.round(km * 1000)} m from ${phase.id}`)
    }
    if (paths.length === 1) {
      const along = phase.stationIds.map((id) => {
        const { index, point } = nearestOnPath(paths[0], stationById.get(id).coordinates)
        return lengthKm([...paths[0].slice(0, index + 1), point])
      })
      check(
        along.every((km, i) => i === 0 || km >= along[i - 1]),
        `${phase.id}: stations are not in track order`,
      )
    }
    const measured = paths.reduce((sum, p) => sum + lengthKm(p), 0)
    console.log(
      `${phase.id}: ${measured.toFixed(2)} km drawn, ${phase.lengthKm ?? '?'} km published`,
    )
    drawnKm += measured
  }

  // Compared per line because official phase boundaries do not fall exactly at stations.
  if (line.lengthKm !== null) {
    const difference = drawnKm - line.lengthKm
    const slack = Math.max(LENGTH_SLACK_KM, line.lengthKm * MAX_LENGTH_DIFFERENCE)
    // Straight lines and routes with an undrawn end are shorter than the real track.
    const partial = line.phases.some(
      (p) => !p.osmTrack || 'straightLines' in p.osmTrack || p.unplacedStations,
    )
    const shortfall = partial ? line.lengthKm * MAX_PARTIAL_SHORTFALL : slack
    check(
      difference <= slack && difference >= -shortfall,
      `${line.id}: ${drawnKm.toFixed(2)} km drawn, ${line.lengthKm} km published`,
    )
  }
}
for (const { id } of stations) check(used.has(id), `${id}: not on any line`)

if (errors.length > 0) {
  console.error(`\nData check failed:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
console.log(`Data check passed: ${lines.length} lines, ${stations.length} stations.`)
