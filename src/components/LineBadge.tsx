import type { MetroLine } from '../data/types'

export function LineBadge({ line }: { line: MetroLine }) {
  return (
    <span
      className="inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded px-1.5 text-sm font-semibold"
      style={{ backgroundColor: line.color, color: line.onColor }}
    >
      {line.code}
    </span>
  )
}
