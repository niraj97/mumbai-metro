import { useEffect, useState } from 'react'

const MESSAGE_MS = 2500

/** Copies the address, which always describes the current view. */
export function CopyLink() {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)

  useEffect(() => {
    if (!result) return
    const timer = setTimeout(() => setResult(null), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [result])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setResult('copied')
    } catch (error) {
      console.warn('Could not copy the link', error)
      setResult('failed')
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="h-10 rounded bg-panel px-3 text-sm font-medium ring-1 ring-rule hover:bg-raised"
      >
        Copy link
      </button>
      <span role="status" className="self-center text-sm">
        {result && (
          <span className="rounded bg-panel px-2 py-1 ring-1 ring-rule">
            {result === 'copied' ? 'Copied' : 'Copy it from the address bar'}
          </span>
        )}
      </span>
    </>
  )
}
