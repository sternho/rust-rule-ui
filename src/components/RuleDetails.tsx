import { formatCondition, type RuleSetDefinition } from '../api'
import { RuleLink } from './RuleLink'

interface Props {
  definition: RuleSetDefinition
  ruleId: string | null
  onSelectRule: (rule: string | null) => void
}

/** Side panel: the selected rule, or the list of all rules when none is selected. */
export function RuleDetails({ definition, ruleId, onSelectRule }: Props) {
  const rule = ruleId ? definition.rules[ruleId] : undefined

  if (!ruleId || !rule) {
    return (
      <aside className="panel" aria-label="Rules">
        <h3>Rules</h3>
        <p className="muted small">In evaluation order. Select one, here or in the graph, to see its details.</p>
        <ol className="rule-list">
          {definition.order
            .filter((id) => id in definition.rules)
            .map((id) => (
              <li key={id}>
                <RuleLink id={id} onSelect={onSelectRule} />
                <span className="muted small"> {definition.rules[id].type}</span>
              </li>
            ))}
        </ol>
      </aside>
    )
  }

  const entryIndex = definition.entry.indexOf(ruleId)
  const branches = Object.entries(rule.branches ?? {})
  const incoming = definition.edges.filter((e) => e.to === ruleId)
  const params = JSON.stringify(rule.params, null, 2)

  return (
    <aside className="panel" aria-label={`Rule ${ruleId}`}>
      <div className="panel__head">
        <h3>{ruleId}</h3>
        <button type="button" className="icon-button" onClick={() => onSelectRule(null)} aria-label="Close rule details">
          ×
        </button>
      </div>
      {rule.description && <p>{rule.description}</p>}

      <dl className="facts">
        <dt>Type</dt>
        <dd>
          <code>{rule.type}</code>
        </dd>
        {entryIndex >= 0 && (
          <>
            <dt>Entry</dt>
            <dd>Runs {ordinal(entryIndex + 1)} of the top-level rules.</dd>
          </>
        )}
        {definition.unreachable?.includes(ruleId) && (
          <>
            <dt>Reachable</dt>
            <dd className="warn">No entry rule leads here.</dd>
          </>
        )}
      </dl>

      <h4>When</h4>
      {(rule.when ?? []).length === 0 ? (
        <p className="muted small">Always runs.</p>
      ) : (
        <>
          <p className="muted small">Skipped unless all of these hold:</p>
          <ul className="plain">
            {rule.when!.map((c, i) => (
              <li key={i}>
                <code>{formatCondition(c)}</code>
              </li>
            ))}
          </ul>
        </>
      )}

      <h4>Params</h4>
      {params === '{}' ? <p className="muted small">None.</p> : <pre className="code">{params}</pre>}

      <h4>Output</h4>
      {branches.length === 0 ? (
        <p className="muted small">Every value is a final result.</p>
      ) : (
        <>
          <table className="routes">
            <thead>
              <tr>
                <th scope="col">When the value is</th>
                <th scope="col">Run sub-rules</th>
              </tr>
            </thead>
            <tbody>
              {branches.map(([branch, subs]) => (
                <tr key={branch}>
                  <td>
                    <code>{branch}</code>
                  </td>
                  <td>
                    {subs.map((s, i) => (
                      <span key={s}>
                        {i > 0 && ', '}
                        <RuleLink id={s} onSelect={onSelectRule} />
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">Any other value is a final result.</p>
        </>
      )}

      <h4>Comes from</h4>
      {incoming.length === 0 ? (
        <p className="muted small">{entryIndex >= 0 ? 'A top-level rule.' : 'No rule.'}</p>
      ) : (
        <ul className="plain">
          {incoming.map((e) => (
            <li key={`${e.from}-${e.branch}`}>
              <RuleLink id={e.from} onSelect={onSelectRule} />{' '}
              <span className="muted small">when it gives {e.branch}</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  )
}

function ordinal(n: number): string {
  const suffix = n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'
  return `${n}${suffix}`
}
