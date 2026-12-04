import { describe, expect, it } from 'vitest'
import { sampleRequest } from './sample'
import { loanApproval, shippingFee } from './test/fixtures'

describe('sampleRequest', () => {
  it('fills every field the rules read, with values from the rules', () => {
    expect(sampleRequest(loanApproval)).toEqual({
      applicant: {
        age: 18,
        country: 'HK',
        credit_score: 750,
        employed: true,
        monthly_income: 20000,
      },
      loan_type: 'personal',
    })
    expect(sampleRequest(shippingFee)).toEqual({ region: 'local' })
  })

  it('handles each operator and unknown rule types', () => {
    const req = sampleRequest({
      name: 's',
      timeout_ms: 1,
      entry: ['a'],
      order: ['a', 'b', 'c', 'd'],
      rules: {
        a: {
          type: 'match',
          params: {
            any: [
              { field: 'tags', op: 'contains', value: 'vip' },
              { field: 'x.y', op: 'exists' },
              { field: 'gone', op: 'missing' },
            ],
          },
        },
        b: { type: 'lookup', params: { field: 'flag', table: { true: 'yes' } } },
        c: { type: 'my_rule', params: { field: 'custom' } },
        d: { type: 'lookup', params: { field: 'n', table: { '7': 'seven' } } },
      },
      edges: [],
    })
    expect(req).toEqual({ tags: 'vip', x: { y: null }, flag: true, custom: null, n: 7 })
  })
})
