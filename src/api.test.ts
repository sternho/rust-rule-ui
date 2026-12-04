import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, evaluate, formatCondition, formatMs, formatValue, getRuleSet, listRuleSets } from './api'
import { evaluationFailed, loanApproval, ruleSetList } from './test/fixtures'

function respond(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api', () => {
  it('lists rule sets and gets one', async () => {
    respond(200, { rule_sets: ruleSetList })
    expect(await listRuleSets()).toEqual(ruleSetList)
    const fetchMock = respond(200, loanApproval)
    expect(await getRuleSet('a b')).toEqual(loanApproval)
    expect(fetchMock).toHaveBeenCalledWith('/api/rule-sets/a%20b', expect.anything())
  })

  it('turns engine errors into ApiError', async () => {
    respond(404, { error: 'unknown rule set `x`' })
    await expect(getRuleSet('x')).rejects.toEqual(new ApiError('unknown rule set `x`', 404))
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(listRuleSets()).rejects.toThrow('Cannot reach the rule engine at /api')
  })

  it('posts the request and returns results', async () => {
    const { status: _status, ...body } = evaluationFailed
    const fetchMock = respond(500, body)
    const e = await evaluate('loan_approval', { a: 1 })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/evaluate',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ rule_set: 'loan_approval', request: { a: 1 } }) }),
    )
    // A failed evaluation still gives its trace and results.
    expect(e.status).toBe(500)
    expect(e.error).toBe(body.error)
    expect(e.results).toHaveLength(1)
    expect(e.trace.steps.at(-1)!.status).toBe('failed')
  })

  it('throws on a malformed evaluate request', async () => {
    respond(400, { error: 'invalid evaluate request: missing field `rule_set`' })
    await expect(evaluate('x', null)).rejects.toThrow('missing field `rule_set`')
  })

  it('formats values, conditions and times', () => {
    expect(formatValue('true')).toBe('"true"')
    expect(formatValue(true)).toBe('true')
    expect(formatValue(42)).toBe('42')
    expect(formatValue(undefined)).toBe('—')
    expect(formatCondition({ field: 'a.b', op: 'in', value: ['HK', 'SG'] })).toBe('a.b in ["HK","SG"]')
    expect(formatCondition({ field: 'a', op: 'exists' })).toBe('a exists')
    expect(formatMs(0.0123)).toBe('0.012 ms')
    expect(formatMs(12.34)).toBe('12.3 ms')
    expect(formatMs(2500)).toBe('2.5 s')
  })
})
