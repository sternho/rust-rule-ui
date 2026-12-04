import { Handle, Position, type NodeProps } from '@xyflow/react'
import { formatValue } from '../api'
import type { RuleNode } from '../layout'

export function RuleNodeView({ data, selected }: NodeProps<RuleNode>) {
  // With an evaluation shown, the last time this rule ran decides its look.
  const last = data.run?.steps.at(-1)
  const count = data.run?.steps.length ?? 0
  const classes = [
    'rule-node',
    data.entryIndex !== null && 'rule-node--entry',
    data.unreachable && 'rule-node--unreachable',
    data.run === null && 'rule-node--not-run',
    last && `rule-node--${last.status}`,
    last?.outcome === 'result' && 'rule-node--result',
    selected && 'rule-node--selected',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <div className={classes} data-testid={`rule-node-${data.id}`}>
      {data.entryIndex === null && <Handle type="target" position={Position.Top} isConnectable={false} />}
      <div className="rule-node__badges">
        {data.entryIndex !== null && <span className="badge badge--entry">entry {data.entryIndex + 1}</span>}
        {data.conditional && (
          <span className="badge badge--when" title="Has `when` conditions">
            when
          </span>
        )}
        {data.isLeaf && <span className="badge badge--leaf">result</span>}
        {data.unreachable && <span className="badge badge--warn">unreachable</span>}
      </div>
      <div className="rule-node__id">{data.id}</div>
      <div className="rule-node__type">{data.type}</div>
      {last && (
        <div className="rule-node__run" data-testid={`rule-run-${data.id}`}>
          {last.status === 'ok' ? (
            <>
              <code>{formatValue(last.value)}</code>
              <span className="muted"> {last.outcome === 'result' ? '→ result' : `→ ${last.branch}`}</span>
            </>
          ) : (
            <span className={`status status--${last.status}`}>{last.status}</span>
          )}
          {count > 1 && <span className="muted"> ×{count}</span>}
        </div>
      )}
      {!data.isLeaf && <Handle type="source" position={Position.Bottom} isConnectable={false} />}
    </div>
  )
}
