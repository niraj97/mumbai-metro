// Rebuilds src/data/geometry/ from OpenStreetMap. Run with `npm run data:fetch`.
import { readFile, writeFile } from 'node:fs/promises'
import { lines } from '../src/data/lines.ts'
import { stations } from '../src/data/stations.ts'
import { distanceKm, nearestOnPath } from './geo.mjs'

// Hand-mapped ways can stop a few metres short of each other.
const JOIN_TOLERANCE_KM = 0.02
const stationById = new Map(stations.map((s) => [s.id, s]))
const phases = lines.flatMap((line) => line.phases)

async function fetchTracks() {
  // Pass a saved Overpass response to work offline.
  if (process.argv[2]) return JSON.parse(await readFile(process.argv[2], 'utf8')).elements
  const tracks = phases.flatMap((phase) => phase.osmTrack ?? [])
  const relationIds = new Set(tracks.flatMap((t) => ('relationId' in t ? t.relationId : [])))
  const wayIds = new Set(tracks.flatMap((t) => ('wayIds' in t ? t.wayIds : [])))
  const parts = [
    relationIds.size > 0 && `relation(id:${[...relationIds]});`,
    wayIds.size > 0 && `way(id:${[...wayIds]});`,
  ].filter(Boolean)
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'metro-map-build/0.1' },
    body: new URLSearchParams({ data: `[out:json][timeout:60];(${parts.join('')});out geom;` }),
  })
  if (!response.ok) throw new Error(`Overpass returned ${response.status}. Try again shortly.`)
  return (await response.json()).elements
}

const elements = await fetchTracks()

function find(type, id) {
  const element = elements.find((e) => e.type === type && e.id === id)
  if (!element) throw new Error(`OpenStreetMap ${type} ${id} missing from the response`)
  return element
}

function waysOf(track) {
  const ways =
    'wayIds' in track
      ? track.wayIds.map((id) => find('way', id))
      : find('relation', track.relationId).members.filter(
          (m) => m.type === 'way' && !m.role.startsWith('platform'),
        )
  return ways.map((way) => way.geometry.map(({ lon, lat }) => [lon, lat]))
}

function join(ways, label) {
  const near = (a, b) => distanceKm(a, b) <= JOIN_TOLERANCE_KM
  const [first, ...rest] = ways
  const path = [...first]
  const next = rest[0]
  // The first way has nothing before it, so its direction comes from the one after.
  if (next && !near(path.at(-1), next[0]) && !near(path.at(-1), next.at(-1))) path.reverse()
  rest.forEach((way, i) => {
    const forward = near(path.at(-1), way[0])
    if (!forward && !near(path.at(-1), way.at(-1))) {
      throw new Error(`${label}: gap before way ${i + 2}`)
    }
    path.push(...(forward ? way : way.toReversed()).slice(1))
  })
  return path
}

function trackOf({ id, osmTrack, approximate, endpoints, stationIds }) {
  if ('straightLines' in osmTrack) {
    if (!approximate) throw new Error(`${id}: straight lines must be approximate`)
    return [...new Set([endpoints[0], ...stationIds, endpoints[1]])].map(
      (stationId) => stationById.get(stationId).coordinates,
    )
  }
  const track = join(waysOf(osmTrack), id)
  if (!('extendTo' in osmTrack)) return track
  if (!approximate) throw new Error(`${id}: an extended track must be approximate`)
  return [...track, stationById.get(osmTrack.extendTo).coordinates]
}

function slice(path, from, to) {
  let start = nearestOnPath(path, from)
  let end = nearestOnPath(path, to)
  const reversed = start.index > end.index
  if (reversed) [start, end] = [end, start]
  const part = [start.point, ...path.slice(start.index + 1, end.index + 1), end.point]
  return reversed ? part.reverse() : part
}

for (const line of lines) {
  const drawn = line.phases.filter((phase) => phase.osmTrack)
  const features = drawn.map((phase) => {
    const [from, to] = phase.endpoints.map((id) => stationById.get(id).coordinates)
    const coordinates = slice(trackOf(phase), from, to).map((p) =>
      p.map((n) => Number(n.toFixed(6))),
    )
    return {
      type: 'Feature',
      properties: { lineId: line.id, phaseId: phase.id },
      geometry: { type: 'LineString', coordinates },
    }
  })
  const file = new URL(`../src/data/geometry/${line.id}.json`, import.meta.url)
  await writeFile(file, `${JSON.stringify({ type: 'FeatureCollection', features })}\n`)
  console.log(
    `${line.id}: ${features.map((f) => f.geometry.coordinates.length).join(' + ')} points`,
  )
}
