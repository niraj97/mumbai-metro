import { useEffect, useState } from 'react'

export interface WikipediaSummary {
  title: string
  extract: string
  url: string
}

const TIMEOUT_MS = 10_000
const cache = new Map<string, WikipediaSummary>()

/** Wikipedia's public REST API. It needs no key and allows requests from any site. */
async function fetchSummary(title: string, signal: AbortSignal): Promise<WikipediaSummary> {
  const page = encodeURIComponent(title.replaceAll(' ', '_'))
  const response = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${page}`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  })
  if (!response.ok) throw new Error(`Wikipedia returned ${response.status} for ${title}`)
  const body = await response.json()
  const summary = {
    title: body.title,
    extract: body.extract,
    url: body.content_urls?.desktop?.page,
  }
  if (!summary.title || !summary.extract || !summary.url) {
    throw new Error(`Wikipedia sent no summary for ${title}`)
  }
  return summary
}

type SummaryState = WikipediaSummary | 'loading' | 'failed'

export function useWikipediaSummary(title: string): { summary: SummaryState; retry: () => void } {
  const [result, setResult] = useState<{ title: string; summary: SummaryState } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (cache.has(title)) return
    const controller = new AbortController()
    setResult({ title, summary: 'loading' })
    fetchSummary(title, controller.signal).then(
      (summary) => {
        cache.set(title, summary)
        setResult({ title, summary })
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        console.warn('Could not load the Wikipedia summary', error)
        setResult({ title, summary: 'failed' })
      },
    )
    return () => controller.abort()
  }, [title, attempt])

  const current = result?.title === title ? result.summary : 'loading'
  return { summary: cache.get(title) ?? current, retry: () => setAttempt((n) => n + 1) }
}
