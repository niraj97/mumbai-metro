import type { PartialDate } from '../data/types'

/** Formats a date without implying more precision than the source gives. */
export function formatDate(value: PartialDate): string {
  const [year, month, day] = value.split('-').map(Number)
  if (year === undefined || month === undefined) return value
  return new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    month: 'long',
    day: day === undefined ? undefined : 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(year, month - 1, day ?? 1))
}

export const formatKm = (km: number) => `${km.toFixed(1)} km`
