import type { ReactNode } from 'react'

export function MapMessage({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ground p-6 text-center text-muted"
    >
      {children}
    </div>
  )
}
