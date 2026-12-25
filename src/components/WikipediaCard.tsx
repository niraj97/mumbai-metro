import { useWikipediaSummary } from '../lib/wikipedia'

/** The article's introduction. Its title is shown because some articles cover several lines. */
export function WikipediaCard({ title }: { title: string }) {
  const { summary, retry } = useWikipediaSummary(title)
  return (
    <section>
      <h3 className="mb-1 font-semibold">From Wikipedia</h3>
      <div aria-live="polite" className="text-sm">
        {summary === 'loading' && <p className="text-muted">Loading summary…</p>}
        {summary === 'failed' && (
          <p className="text-muted">
            The summary could not load.{' '}
            <button
              type="button"
              onClick={retry}
              className="py-1 text-ink underline underline-offset-2"
            >
              Try again
            </button>
          </p>
        )}
        {typeof summary === 'object' && (
          <>
            <p className="leading-relaxed">{summary.extract}</p>
            <p className="mt-1 text-muted">
              <a
                href={summary.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block py-1 underline underline-offset-2 hover:text-ink"
              >
                {summary.title}
              </a>
              ,{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block py-1 underline underline-offset-2 hover:text-ink"
              >
                CC BY-SA 4.0
              </a>
            </p>
          </>
        )}
      </div>
    </section>
  )
}
