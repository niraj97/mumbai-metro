import type { MetroLine, Station } from '../data/types'

export const lineQuery = (line: MetroLine) =>
  `"${line.network === 'navi-mumbai' ? 'Navi Mumbai Metro' : 'Mumbai Metro'}" "Line ${line.code}"`

// Unquoted, because news sites spell and punctuate station names in many ways.
export const stationQuery = (station: Station) => `${station.name} metro station Mumbai`

export const googleSearchUrl = (query: string) =>
  `https://www.google.com/search?${new URLSearchParams({ q: query })}`

export const googleNewsUrl = (query: string) =>
  `https://news.google.com/search?${new URLSearchParams({
    q: query,
    hl: 'en-IN',
    gl: 'IN',
    ceid: 'IN:en',
  })}`
