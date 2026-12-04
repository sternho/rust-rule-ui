import { describe, expect, it } from 'vitest'
import { edgeId, layoutRuleSet, NODE_WIDTH, runOverlay } from './layout'
import { evaluationOk, loanApproval } from './test/fixtures'

describe('layoutRuleSet', () => {
  const { nodes, edges } = layoutRuleSet(loanApproval)
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))

  it('makes one node per rule, with its type and flags', () => {
    expect(nodes.map((n) => n.id).sort()).toEqual(Object.keys(loanApproval.rules).sort())
    expect(byId.eligibility.data).toMatchObject({ type: 'match', entryIndex: 0, isLeaf: false })
    expect(byId.credit_grade.data.entryIndex).toBe(1)
    expect(byId.income_check.data).toMatchObject({ entryIndex: null, conditional: true, isLeaf: false })
    expect(byId.max_amount_b.data).toMatchObject({ isLeaf: true, conditional: false, unreachable: false })
  })

  it('places sub-rules below the rules that lead to them', () => {
    const y = (id: string) => byId[id].position.y
    expect(y('credit_grade')).toBeLessThan(y('income_check'))
    expect(y('income_check')).toBeLessThan(y('require_guarantor'))
    const sameRank = nodes.filter((n) => n.position.y === y('income_check'))
    const xs = sameRank.map((n) => n.position.x).sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(NODE_WIDTH)
  })

  it('labels each edge with its branch', () => {
    expect(edges).toHaveLength(loanApproval.edges.length)
    const e = edges.find((e) => e.source === 'credit_grade' && e.target === 'income_check')!
    expect(e.label).toBe('= B')
    expect(e.id).toBe(edgeId('credit_grade', 'income_check', 'B'))
  })

  it('marks unreachable rules and skips duplicate edges', () => {
    const { nodes, edges } = layoutRuleSet({
      name: 's',
      timeout_ms: 1000,
      entry: ['a'],
      order: ['a', 'b', 'orphan'],
      unreachable: ['orphan'],
      rules: {
        a: { type: 'constant', params: { value: 1 }, branches: { '1': ['b', 'b'] } },
        b: { type: 'constant', params: { value: 2 } },
        orphan: { type: 'constant', params: { value: 3 } },
      },
      edges: [
        { from: 'a', to: 'b', branch: '1' },
        { from: 'a', to: 'b', branch: '1' },
      ],
    })
    expect(nodes.find((n) => n.id === 'orphan')!.data.unreachable).toBe(true)
    expect(edges).toHaveLength(1)
  })
})

describe('runOverlay', () => {
  it('groups steps by rule and lists the branches followed', () => {
    const { rules, taken } = runOverlay(evaluationOk.trace.steps)
    expect([...rules.keys()]).toEqual(evaluationOk.trace.steps.map((s) => s.rule))
    expect(rules.get('credit_grade')!.steps[0].value).toBe('B')
    expect([...taken].sort()).toEqual(
      [
        edgeId('credit_grade', 'income_check', 'B'),
        edgeId('credit_grade', 'max_amount_b', 'B'),
        edgeId('income_check', 'require_guarantor', 'income_low'),
      ].sort(),
    )
  })

  it('counts a rule that ran more than once', () => {
    const step = evaluationOk.trace.steps[4]
    const { rules } = runOverlay([step, step])
    expect(rules.get(step.rule)!.steps).toHaveLength(2)
  })
})
