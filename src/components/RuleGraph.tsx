import { useMemo } from 'react'
import { Background, BackgroundVariant, Controls, ReactFlow } from '@xyflow/react'
import '@xyflow/react/style.css'
import type { RuleSetDefinition } from '../api'
import { layoutRuleSet, type RunOverlay } from '../layout'
import { nodeTypes } from './nodeTypes'

interface Props {
  definition: RuleSetDefinition
  selectedRule: string | null
  onSelectRule: (rule: string | null) => void
  /** An evaluation to draw on the graph. */
  run?: RunOverlay | null
}

export function RuleGraph({ definition, selectedRule, onSelectRule, run }: Props) {
  const layout = useMemo(() => layoutRuleSet(definition), [definition])

  const nodes = useMemo(
    () =>
      layout.nodes.map((n) => ({
        ...n,
        selected: n.id === selectedRule,
        data: run ? { ...n.data, run: run.rules.get(n.id) ?? null } : n.data,
      })),
    [layout, selectedRule, run],
  )
  const edges = useMemo(
    () =>
      layout.edges.map((e) => {
        const classes = [e.className]
        if (run?.taken.has(e.id)) classes.push('flow-edge--taken')
        else if (run) classes.push('flow-edge--idle')
        if (selectedRule !== null && (e.source === selectedRule || e.target === selectedRule)) {
          classes.push('flow-edge--active')
        }
        return { ...e, className: classes.join(' '), animated: !!run?.taken.has(e.id) }
      }),
    [layout, selectedRule, run],
  )

  return (
    <div className="graph" aria-label={`Rules of ${definition.name}`}>
      <ReactFlow
        // Re-fit when a different rule set is shown.
        key={definition.name}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
        minZoom={0.2}
        nodesDraggable={false}
        nodesConnectable={false}
        edgesFocusable={false}
        onNodeClick={(_, node) => onSelectRule(node.id)}
        onPaneClick={() => onSelectRule(null)}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
