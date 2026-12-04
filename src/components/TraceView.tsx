import { formatMs, formatValue, type StepTrace } from '../api'

interface Props {
  steps: StepTrace[]
  selectedRule: string | null
  onSelectRule: (rule: string | null) => void
}

/** The evaluation's trace: one row per rule, indented by depth, in the order they ran. */
export function TraceView({ steps, selectedRule, onSelectRule }: Props) {
  return (
    <section className="card" aria-label="Trace">
      <div className="card__head">
        <h3 className="card__title">Trace</h3>
        <span className="muted small">depth first, in the order rules ran</span>
      </div>
      <ol className="trace">
        {steps.map((s, i) => (
          <li
            key={i}
            className={`trace__step trace__step--${s.status}`}
            style={{ marginLeft: `${(s.path.length - 1) * 16}px` }}
            aria-current={s.rule === selectedRule ? 'true' : undefined}
          >
            <button type="button" className="trace__head" onClick={() => onSelectRule(s.rule)}>
              <span className="trace__rule">{s.rule}</span>
              <span className="muted small">{s.type}</span>
              <span className="trace__spacer" />
              <span className="muted small">{formatMs(s.duration_ms)}</span>
            </button>
            <div className="trace__body">
              {s.status === 'ok' ? (
                <>
                  <code className="value">{formatValue(s.value)}</code>{' '}
                  {s.outcome === 'result' ? (
                    <span className="outcome outcome--result">result</span>
                  ) : (
                    <span className="outcome outcome--sub">
                      branch <code>{s.branch}</code> → {(s.sub_rules ?? []).join(', ')}
                    </span>
                  )}
                </>
              ) : (
                <span className={`status status--${s.status}`}>{s.status}</span>
              )}
              {s.error && <p className="trace__error">{s.error}</p>}
              {s.logs && s.logs.length > 0 && (
                <ul className="logs">
                  {s.logs.map((l, j) => (
                    <li key={j} className={`log log--${l.level}`}>
                      <span className="log__level">{l.level}</span> {l.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
