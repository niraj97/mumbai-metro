const R = 6371.0088
const rad = (deg) => (deg * Math.PI) / 180

export function distanceKm([lng1, lat1], [lng2, lat2]) {
  const x = rad(lng2 - lng1) * Math.cos(rad((lat1 + lat2) / 2))
  return R * Math.hypot(x, rad(lat2 - lat1))
}

export const lengthKm = (path) =>
  path.slice(1).reduce((sum, point, i) => sum + distanceKm(path[i], point), 0)

/** Nearest position on a path: segment index, point on that segment, and distance in km. */
export function nearestOnPath(path, target) {
  const scale = Math.cos(rad(target[1]))
  let best = { index: 0, point: path[0], km: Infinity }
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const [dx, dy] = [(b[0] - a[0]) * scale, b[1] - a[1]]
    const [px, py] = [(target[0] - a[0]) * scale, target[1] - a[1]]
    const squared = dx * dx + dy * dy
    const t = squared === 0 ? 0 : Math.min(1, Math.max(0, (px * dx + py * dy) / squared))
    const point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const km = distanceKm(point, target)
    if (km < best.km) best = { index: i, point, km }
  }
  return best
}
