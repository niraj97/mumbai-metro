import type { LineStatus } from './types'

export interface StatusStyle {
  status: LineStatus
  label: string
  /** Dash pattern in multiples of line width. Null draws a solid line. */
  dash: [number, number] | null
  glow: boolean
}

export const statusStyles: StatusStyle[] = [
  { status: 'operational', label: 'Operational', dash: null, glow: true },
  { status: 'under-construction', label: 'Under construction', dash: [3, 2], glow: false },
  { status: 'approved', label: 'Approved', dash: [0, 2], glow: false },
  { status: 'proposed', label: 'Proposed', dash: [0, 3.5], glow: false },
]
