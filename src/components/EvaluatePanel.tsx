import { useState } from 'react'
import { ApiError, evaluate, formatMs, formatValue, type Evaluation } from '../api'
import { RuleLink } from './RuleLink'
import { TraceView } from './TraceView'

interface Props {
  ruleSet: string
  request: string
  onRequestChange: (text: string) => void
  onResetRequest: () => void
  evaluation: Evaluation | null
  onEvaluation: (e: Evaluation | null) => void
  selectedRule: string | null
  onSelectRule: (rule: string | null) => void
}

/** Request editor, the results of the last evaluation, and its trace. */
export function EvaluatePanel({
  ruleSet,
  request,
  onRequestChange,
  onResetRequest,
  evaluation,
  onEvaluation,
  selectedRule,
  onSelectRule,
}: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  let parseError: string | null = null
  let parsed: unknown = null
  try {
    parsed = request.trim() ? JSON.parse(request) : null
  } catch (e) {
    parseError = e instanceof Error ? e.message : String(e)
  }

  async function run() {
    if (parseError) return
    setBusy(true)
    setError(null)
    try {
      onEvaluation(await evaluate(ruleSet, parsed))
    } catch (e) {
      onEvaluation(null)
      setError(e instanceof ApiError || e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="evaluate__side">
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault()
          void run()
        }}
      >
        <div className="card__head">
          <label htmlFor="request" className="card__title">
            Request
          </label>
          <button type="button" className="button button--small" onClick={onResetRequest}>
            Example
          </button>
        </div>
        <textarea
          id="request"
          className="request"
          spellCheck={false}
          value={request}
          aria-invalid={parseError ? true : undefined}
          aria-describedby={parseError ? 'request-error' : undefined}
          onChange={(e) => onRequestChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              void run()
            }
          }}
        />
        {parseError && (
          <p id="request-error" className="field-error">
            Not valid JSON: {parseError}
          </p>
        )}
        <div className="card__foot">
          <span className="muted small">POST /evaluate · Ctrl+Enter</span>
          <button type="submit" className="button button--primary" disabled={busy || !!parseError}>
            {busy ? 'Evaluating…' : 'Evaluate'}
          </button>
        </div>
      </form>

      {error && (
        <div className="notice notice--error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {evaluation && (
        <>
          <section className="card" aria-label="Results">
            <div className="card__head">
              <h3 className="card__title">Results</h3>
              <span className="muted small">
                <span className={`http http--${evaluation.status < 400 ? 'ok' : 'error'}`}>{evaluation.status}</span> ·{' '}
                {formatMs(evaluation.trace.duration_ms)} · {evaluation.trace.steps.length} rules looked at
              </span>
            </div>
            {evaluation.error && (
              <div className="notice notice--error" role="alert">
                <p>{evaluation.error}</p>
              </div>
            )}
            {evaluation.results.length === 0 ? (
              <p className="muted small">No rule gave a final result.</p>
            ) : (
              <table className="results">
                <thead>
                  <tr>
                    <th scope="col">Rule</th>
                    <th scope="col">Value</th>
                    <th scope="col">Path</th>
                  </tr>
                </thead>
                <tbody>
                  {evaluation.results.map((r, i) => (
                    <tr key={`${r.path.join('>')}-${i}`} aria-selected={r.rule === selectedRule}>
                      <td>
                        <RuleLink id={r.rule} onSelect={onSelectRule} />
                      </td>
                      <td>
                        <code className="value">{formatValue(r.value)}</code>
                      </td>
                      <td className="muted small">{r.path.join(' › ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {evaluation.trace.trace_id && (
              <p className="muted small">
                Trace id <code>{evaluation.trace.trace_id}</code>
              </p>
            )}
          </section>

          <TraceView steps={evaluation.trace.steps} selectedRule={selectedRule} onSelectRule={onSelectRule} />
        </>
      )}
    </div>
  )
}
