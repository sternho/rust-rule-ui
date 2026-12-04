import { useCallback, useMemo, useState } from 'react'
import { formatDuration, getRuleSet, type Evaluation, type RuleSetDefinition } from '../api'
import { runOverlay } from '../layout'
import { sampleRequest } from '../sample'
import { useAsync } from '../useAsync'
import { EvaluatePanel } from './EvaluatePanel'
import { RuleDetails } from './RuleDetails'
import { RuleGraph } from './RuleGraph'
import { RuleLink } from './RuleLink'

export type Tab = 'rules' | 'evaluate' | 'json'

const TABS: { id: Tab; label: string }[] = [
  { id: 'rules', label: 'Rules' },
  { id: 'evaluate', label: 'Evaluate' },
  { id: 'json', label: 'JSON' },
]

interface Props {
  name: string
  tab: Tab
  onTab: (tab: Tab) => void
  selectedRule: string | null
  onSelectRule: (rule: string | null) => void
}

export function RuleSetDetails({ name, tab, onTab, selectedRule, onSelectRule }: Props) {
  const [state, reload] = useAsync<RuleSetDefinition>(name, getRuleSet)

  if (!state || state.status === 'loading') {
    return <section className="details muted">Loading {name}…</section>
  }
  if (state.status === 'error') {
    return (
      <section className="details">
        <div className="notice notice--error" role="alert">
          <p>
            Could not load <strong>{name}</strong>: {state.error.message}
          </p>
          <button type="button" onClick={reload}>
            Retry
          </button>
        </div>
      </section>
    )
  }
  return <Loaded def={state.data} tab={tab} onTab={onTab} selectedRule={selectedRule} onSelectRule={onSelectRule} />
}

function Loaded({
  def,
  tab,
  onTab,
  selectedRule,
  onSelectRule,
}: Omit<Props, 'name'> & { def: RuleSetDefinition }) {
  const example = useMemo(() => JSON.stringify(sampleRequest(def), null, 2), [def])
  const [request, setRequest] = useState(() => loadDraft(def.name) ?? example)
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null)
  const overlay = useMemo(() => (evaluation ? runOverlay(evaluation.trace.steps) : null), [evaluation])
  const changeRequest = useCallback(
    (text: string) => {
      setRequest(text)
      saveDraft(def.name, text === example ? null : text)
    },
    [def.name, example],
  )

  return (
    <section className="details" aria-label={`Rule set ${def.name}`}>
      <header className="details__head">
        <div>
          <h2>{def.name}</h2>
          {def.description && <p className="muted">{def.description}</p>}
          <dl className="summary">
            <div>
              <dt>Entry</dt>
              <dd>
                {def.entry.map((id, i) => (
                  <span key={id}>
                    {i > 0 && ' → '}
                    <RuleLink id={id} onSelect={onSelectRule} />
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Rules</dt>
              <dd>{Object.keys(def.rules).length}</dd>
            </div>
            <div>
              <dt>Timeout</dt>
              <dd>{formatDuration(def.timeout_ms)}</dd>
            </div>
          </dl>
        </div>
        <div className="tabs" role="tablist" aria-label="View">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className="tab"
              onClick={() => onTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {def.unreachable && def.unreachable.length > 0 && (
        <div className="notice notice--warn" role="status">
          No entry rule leads to: {def.unreachable.join(', ')}.
        </div>
      )}

      {tab === 'rules' && (
        <div className="flow">
          <RuleGraph definition={def} selectedRule={selectedRule} onSelectRule={onSelectRule} />
          <RuleDetails definition={def} ruleId={selectedRule} onSelectRule={onSelectRule} />
        </div>
      )}
      {tab === 'evaluate' && (
        <div className="flow evaluate">
          <EvaluatePanel
            ruleSet={def.name}
            request={request}
            onRequestChange={changeRequest}
            onResetRequest={() => changeRequest(example)}
            evaluation={evaluation}
            onEvaluation={setEvaluation}
            selectedRule={selectedRule}
            onSelectRule={onSelectRule}
          />
          <RuleGraph definition={def} selectedRule={selectedRule} onSelectRule={onSelectRule} run={overlay} />
        </div>
      )}
      {tab === 'json' && (
        <pre className="code code--full" aria-label="Rule set definition JSON">
          {JSON.stringify(def, null, 2)}
        </pre>
      )}
    </section>
  )
}

// The request typed for each rule set is kept in this browser, so it is
// still there after a reload. Storage may be unavailable; then it is not.
const draftKey = (name: string) => `rust-rule-ui.request.${name}`

function loadDraft(name: string): string | null {
  try {
    return localStorage.getItem(draftKey(name))
  } catch {
    return null
  }
}

function saveDraft(name: string, text: string | null) {
  try {
    if (text === null) localStorage.removeItem(draftKey(name))
    else localStorage.setItem(draftKey(name), text)
  } catch {
    // Storage blocked: the draft only lasts until reload.
  }
}
