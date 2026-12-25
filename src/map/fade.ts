import type { ExpressionSpecification, Map as MapLibreMap } from 'maplibre-gl'

const FADE_MS = 900

/** From 0 to 1 while a feature fades in. Kept as feature state, which redraws cheaply. */
const APPEARED: ExpressionSpecification = ['coalesce', ['feature-state', 'appeared'], 1]

export const fading = (opacity: number | ExpressionSpecification): ExpressionSpecification => [
  '*',
  opacity,
  APPEARED,
]

interface Fades {
  shown: Set<string>
  startedAt: Map<string, number>
  frame: number
}

const fadesBySource = new WeakMap<MapLibreMap, Map<string, Fades>>()

/** Call before giving a source new data, so features that are new to it start out invisible. */
export function fadeInNew(map: MapLibreMap, source: string, ids: string[]) {
  const sources = fadesBySource.get(map) ?? new Map<string, Fades>()
  fadesBySource.set(map, sources)
  const next = new Set(ids)
  const fades = sources.get(source)
  if (!fades) {
    // The first data is drawn at once.
    sources.set(source, { shown: next, startedAt: new Map(), frame: 0 })
    return
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  for (const id of fades.shown) {
    if (next.has(id)) continue
    fades.startedAt.delete(id)
    map.removeFeatureState({ source, id })
  }
  for (const id of next) {
    if (fades.shown.has(id) || reduceMotion) continue
    fades.startedAt.set(id, performance.now())
    map.setFeatureState({ source, id }, { appeared: 0 })
  }
  fades.shown = next

  const step = (now: number) => {
    // The map may have been removed since the last frame.
    if (!map.style || !map.getSource(source)) return
    for (const [id, start] of fades.startedAt) {
      const progress = Math.min(1, Math.max(0, (now - start) / FADE_MS))
      map.setFeatureState({ source, id }, { appeared: progress })
      if (progress === 1) fades.startedAt.delete(id)
    }
    fades.frame = fades.startedAt.size > 0 ? requestAnimationFrame(step) : 0
  }
  if (fades.startedAt.size > 0 && fades.frame === 0) fades.frame = requestAnimationFrame(step)
}
