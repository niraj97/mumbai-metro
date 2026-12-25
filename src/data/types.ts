import type { FeatureCollection, LineString, MultiLineString } from 'geojson'

export type LineStatus = 'operational' | 'under-construction' | 'approved' | 'proposed'

/** ISO date at whatever precision the source supports: `2014`, `2014-06` or `2014-06-08`. */
export type PartialDate = string

export type LngLat = [longitude: number, latitude: number]

export interface Source {
  label: string
  url: string
}

export interface Station {
  id: string
  name: string
  coordinates: LngLat
  /** OpenStreetMap stop nodes the coordinates come from. Several nodes are averaged. */
  osmNodeIds: number[]
  /** Earlier, sponsored or variant names that appear in official or map sources. */
  alternateNames?: string[]
  /** Separate metro stations linked by a walkway. */
  interchangeWith?: string[]
  /** Title of its own English Wikipedia article. Left out when there is none. */
  wikipedia?: string
  /** Suburban railway lines at the same place. */
  railConnections?: string[]
  /** True when the exact site is not finalised or could not be confirmed. */
  approximate: boolean
  /** How an approximate position was chosen. */
  locationNote?: string
}

/** Track on OpenStreetMap: a whole route relation, or an ordered run of ways. */
export type OsmTrack =
  | { relationId: number }
  | {
      wayIds: number[]
      /** Station to reach with a straight line where the rest of the track is unmapped. */
      extendTo?: string
    }
  /** No mapped track: straight lines between the placed stations. Must be approximate. */
  | { straightLines: true }

/** A station that sources name but whose site could not be found. Listed, never drawn. */
export interface UnplacedStation {
  name: string
  /** The placed station it follows, or null when it comes before the first one. */
  after: string | null
}

/** A section of a line that opens, or is planned to open, as one unit. */
export interface LinePhase {
  id: string
  name: string
  status: LineStatus
  /**
   * Inauguration date if operational, otherwise the reported target. Null when there is
   * no target or sources disagree.
   */
  opening: PartialDate | null
  /** Stations that opened with this phase, in running order. */
  stationIds: string[]
  /** Stations of this phase that have no known position, in running order. */
  unplacedStations?: UnplacedStation[]
  /** Planned stations whose names are not published. */
  unnamedStationCount?: number
  /** Where the track of this phase starts and ends. May include a station of the previous phase. */
  endpoints: [fromStationId: string, toStationId: string]
  /** True when the alignment is not finalised or could not be confirmed. */
  approximate: boolean
  /** What is uncertain about an approximate alignment. */
  alignmentNote?: string
  /** Published length. Null when it is not published for this phase, or sources disagree. */
  lengthKm: number | null
  /** Null when there is too little information to draw the phase. */
  osmTrack: OsmTrack | null
}

export interface MetroLine {
  id: string
  /** Short label for badges, such as `2A`. */
  code: string
  name: string
  color: string
  /** Text colour that stays readable on `color`. */
  onColor: string
  network: 'mumbai' | 'navi-mumbai'
  operator: string
  phases: LinePhase[]
  /** Station count from the sources, used to catch missing entries. */
  officialStationCount: number
  /** Why the listed stations do not match the official count. */
  stationListNote?: string
  /** Published length of the whole line, open or not. */
  lengthKm: number | null
  /** Title of the English Wikipedia article that covers it. Left out when there is none. */
  wikipedia?: string
  sources: Source[]
  /** ISO date on which the entry was last checked against its sources. */
  lastVerified: string
}

export interface LineGeometryProperties {
  lineId: string
  phaseId: string
}

export type LineGeometry = FeatureCollection<LineString | MultiLineString, LineGeometryProperties>
