import dagre from '@dagrejs/dagre'
import { MarkerType, type Edge, type Node } from '@xyflow/react'
import type { RuleSetDefinition, StepTrace } from './api'

export const NODE_WIDTH = 220
export const NODE_HEIGHT = 72

/** How a rule fared in the evaluation being shown. */
export interface RuleRun {
  /** Every time the rule ran (a shared sub-rule can run more than once). */
  steps: StepTrace[]
}

export interface RuleNodeData extends Record<string, unknown> {
  id: string
  type: string
  /** Position in `entry` (0-based), or null for a sub-rule. */
  entryIndex: number | null
  /** The rule has `when` conditions. */
  conditional: boolean
  /** No `branches`: whatever the rule gives is a final result. */
  isLeaf: boolean
  unreachable: boolean
  /** Set when an evaluation is shown: how the rule fared, or null if it did not run. */
  run?: RuleRun | null
}

export interface BranchEdgeData extends Record<string, unknown> {
  branch: string
}

export type RuleNode = Node<RuleNodeData, 'rule'>
export type BranchEdge = Edge<BranchEdgeData>

export function edgeId(from: string, to: string, branch: string): string {
  return `${from}->${to}:${branch}`
}

/** Turns a rule set definition into positioned React Flow nodes and edges, top to bottom. */
export function layoutRuleSet(def: RuleSetDefinition): { nodes: RuleNode[]; edges: BranchEdge[] } {
  const g = new dagre.graphlib.Graph({ multigraph: true })
  g.setGraph({ rankdir: 'TB', nodesep: 40, ranksep: 80, edgesep: 24 })
  g.setDefaultEdgeLabel(() => ({}))

  // `order` is breadth-first from `entry`, so dagre places rules in evaluation order.
  const ids = def.order.filter((id) => id in def.rules)
  for (const id of Object.keys(def.rules)) if (!ids.includes(id)) ids.push(id)
  for (const id of ids) g.setNode(id, { width: NODE_WIDTH, height: NODE_HEIGHT })

  const edges: BranchEdge[] = []
  for (const e of def.edges) {
    if (!(e.from in def.rules) || !(e.to in def.rules)) continue
    const id = edgeId(e.from, e.to, e.branch)
    if (edges.some((x) => x.id === id)) continue
    // Labels get space in the layout so they do not sit on top of nodes.
    g.setEdge(e.from, e.to, { width: e.branch.length * 7 + 16, height: 20 }, id)
    edges.push({
      id,
      source: e.from,
      target: e.to,
      label: `= ${e.branch}`,
      data: { branch: e.branch },
      className: 'flow-edge',
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
    })
  }

  dagre.layout(g)

  const unreachable = new Set(def.unreachable ?? [])
  const nodes: RuleNode[] = ids.map((id) => {
    const { x, y } = g.node(id)
    const rule = def.rules[id]
    const entryIndex = def.entry.indexOf(id)
    return {
      id,
      type: 'rule',
      // dagre gives centres; React Flow wants the top-left corner.
      position: { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 },
      data: {
        id,
        type: rule.type,
        entryIndex: entryIndex >= 0 ? entryIndex : null,
        conditional: (rule.when ?? []).length > 0,
        isLeaf: Object.keys(rule.branches ?? {}).length === 0,
        unreachable: unreachable.has(id),
      },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    }
  })

  return { nodes, edges }
}

/** What an evaluation did, by rule and by edge, for drawing it on the graph. */
export interface RunOverlay {
  rules: Map<string, RuleRun>
  /** Ids (see `edgeId`) of the branches that were followed. */
  taken: Set<string>
}

export function runOverlay(steps: StepTrace[]): RunOverlay {
  const rules = new Map<string, RuleRun>()
  const taken = new Set<string>()
  for (const step of steps) {
    const run = rules.get(step.rule) ?? { steps: [] }
    run.steps.push(step)
    rules.set(step.rule, run)
    if (step.outcome === 'sub_rules' && step.branch !== undefined) {
      for (const sub of step.sub_rules ?? []) taken.add(edgeId(step.rule, sub, step.branch))
    }
  }
  return { rules, taken }
}
