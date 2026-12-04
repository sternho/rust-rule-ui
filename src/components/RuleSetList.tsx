import { useMemo, useState } from 'react'
import { formatDuration, type RuleSetInfo } from '../api'
import type { AsyncState } from '../useAsync'

const NONE: RuleSetInfo[] = []

interface Props {
  state: AsyncState<RuleSetInfo[]> | null
  selected: string | null
  onSelect: (name: string) => void
  onReload: () => void
}

export function RuleSetList({ state, selected, onSelect, onReload }: Props) {
  const [query, setQuery] = useState('')
  const ruleSets = state?.status === 'ok' ? state.data : NONE
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? ruleSets.filter((r) => r.name.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q))
      : ruleSets
  }, [ruleSets, query])

  return (
    <nav className="sidebar" aria-label="Rule sets">
      <div className="sidebar__head">
        <h2>Rule sets</h2>
        <button type="button" className="icon-button" onClick={onReload} title="Reload" aria-label="Reload rule sets">
          ↻
        </button>
      </div>
      <input
        type="search"
        className="search"
        placeholder="Filter…"
        aria-label="Filter rule sets"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {state?.status === 'loading' && <p className="muted">Loading…</p>}
      {state?.status === 'error' && (
        <div className="notice notice--error" role="alert">
          <p>{state.error.message}</p>
          <button type="button" onClick={onReload}>
            Retry
          </button>
        </div>
      )}
      {state?.status === 'ok' && ruleSets.length === 0 && <p className="muted">The engine has no rule sets.</p>}
      {state?.status === 'ok' && ruleSets.length > 0 && shown.length === 0 && (
        <p className="muted">No rule set matches “{query}”.</p>
      )}

      <ul className="item-list">
        {shown.map((r) => (
          <li key={r.name}>
            <button
              type="button"
              className="item"
              aria-current={r.name === selected ? 'page' : undefined}
              onClick={() => onSelect(r.name)}
            >
              <span className="item__name">{r.name}</span>
              {r.description && <span className="item__desc">{r.description}</span>}
              <span className="item__meta">
                {r.rules.length} {r.rules.length === 1 ? 'rule' : 'rules'} · {r.entry.length} entry · timeout{' '}
                {formatDuration(r.timeout_ms)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
