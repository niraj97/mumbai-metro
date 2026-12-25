import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import type { Selection } from '../lib/network'
import { search, type SearchResult } from '../lib/search'
import { LineBadge } from './LineBadge'

export function Search({ onSelect }: { onSelect: (selection: Selection) => void }) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = useMemo(() => search(query), [query])
  const isOpen = query.trim() !== ''
  const optionId = (i: number) => `${id}-option-${i}`

  const changeQuery = (next: string) => {
    setQuery(next)
    setActive(0)
  }

  const choose = (result: SearchResult) => {
    changeQuery('')
    onSelect(result.selection)
  }

  const moveTo = (i: number) => {
    const next = (i + results.length) % results.length
    setActive(next)
    document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' })
  }

  const handleKey = (event: KeyboardEvent) => {
    // An input method uses these keys while composing.
    if (!isOpen || event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      // Only clears the search, rather than closing the inspector too.
      event.stopPropagation()
      changeQuery('')
      return
    }
    const result = results[active]
    if (!result) return
    if (event.key === 'ArrowDown') moveTo(active + 1)
    else if (event.key === 'ArrowUp') moveTo(active - 1)
    else if (event.key === 'Enter') choose(result)
    else return
    event.preventDefault()
  }

  return (
    <div role="search">
      <label htmlFor={`${id}-input`} className="mb-1 block font-semibold">
        Find a station or line
      </label>
      <div className="relative">
        <input
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`${id}-results`}
          aria-autocomplete="list"
          aria-activedescendant={isOpen && results.length > 0 ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={handleKey}
          className="h-11 w-full rounded border border-rule bg-ground px-3 pr-16 text-base"
        />
        {query !== '' && (
          <button
            type="button"
            onClick={() => {
              changeQuery('')
              document.getElementById(`${id}-input`)?.focus()
            }}
            className="absolute inset-y-0 right-0 px-3 text-sm text-muted hover:text-ink"
          >
            Clear
          </button>
        )}
      </div>
      <p role="status" className="mt-1 text-sm text-muted empty:hidden">
        {isOpen &&
          (results.length === 0
            ? 'No station or line has that name.'
            : `${results.length} ${results.length === 1 ? 'match' : 'matches'}`)}
      </p>
      <ul
        id={`${id}-results`}
        role="listbox"
        aria-label="Matches"
        hidden={!isOpen || results.length === 0}
        className="mt-1 max-h-72 overflow-y-auto rounded border border-rule bg-ground"
      >
        {results.map((result, i) => (
          <li
            key={result.key}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            // Keeps focus, and the on-screen keyboard, in the search box.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(result)}
            className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 px-3 py-1.5 hover:bg-raised ${
              i === active ? 'bg-raised' : ''
            }`}
          >
            <span className="min-w-0">
              <span className="block">{result.label}</span>
              {result.detail && <span className="block text-sm text-muted">{result.detail}</span>}
            </span>
            <span className="flex shrink-0 gap-1">
              {result.lines.map((line) => (
                <LineBadge key={line.id} line={line} />
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
