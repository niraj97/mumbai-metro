import type { LngLatBoundsLike } from 'maplibre-gl'

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark'

/** Colaba to Virar, and the coast to Badlapur. */
export const HOME_BOUNDS: LngLatBoundsLike = [
  [72.78, 18.89],
  [73.25, 19.48],
]

/** Keeps panning within reach of the metropolitan region. */
export const MAX_BOUNDS: LngLatBoundsLike = [
  [71.6, 18.2],
  [74.4, 20.0],
]
