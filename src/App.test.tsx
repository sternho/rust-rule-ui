import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { evaluationFailed, evaluationOk, loanApproval, ruleSetList, shippingFee } from './test/fixtures'

type Reply = { status: number; body: unknown } | 'network-error'
type Handler = (path: string, init?: RequestInit) => Reply

let handler: Handler
const posts: unknown[] = []

const withoutStatus = ({ status: _status, ...rest }: { status: number }) => rest

const engine: Handler = (path, init) => {
  if (path === '/api/rule-sets') return { status: 200, body: { rule_sets: ruleSetList } }
  if (path === '/api/rule-sets/loan_approval') return { status: 200, body: loanApproval }
  if (path === '/api/rule-sets/shipping_fee') return { status: 200, body: shippingFee }
  if (path === '/api/evaluate') {
    const body = JSON.parse(String(init?.body))
    posts.push(body)
    return body.request?.applicant?.credit_score === undefined
      ? { status: 500, body: withoutStatus(evaluationFailed) }
      : { status: 200, body: withoutStatus(evaluationOk) }
  }
  return { status: 404, body: { error: `unknown rule set \`${decodeURIComponent(path.split('/').pop()!)}\`` } }
}

beforeEach(() => {
  handler = engine
  posts.length = 0
  try {
    localStorage.clear()
  } catch {
    // ignore
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const res = handler(url, init)
      if (res === 'network-error') throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify(res.body), {
        status: res.status,
        headers: { 'content-type': 'application/json' },
      })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

async function openLoanApproval() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /loan_approval/ }))
  const details = await screen.findByRole('region', { name: 'Rule set loan_approval' })
  return { user, details }
}

describe('App', () => {
  it('lists the rule sets from the engine', async () => {
    render(<App />)
    const nav = screen.getByRole('navigation', { name: 'Rule sets' })
    const loan = await within(nav).findByRole('button', { name: /loan_approval/ })
    expect(loan).toHaveTextContent('Decide a loan application')
    expect(loan).toHaveTextContent('7 rules · 2 entry · timeout 5 s')
    expect(within(nav).getByRole('button', { name: /shipping_fee/ })).toHaveTextContent('1 rule · 1 entry · timeout 30 s')
    expect(screen.getByText('Select a rule set to see its rules or evaluate it.')).toBeInTheDocument()
  })

  it('filters the list', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByRole('button', { name: /loan_approval/ })
    await user.type(screen.getByRole('searchbox', { name: 'Filter rule sets' }), 'ship')
    expect(screen.queryByRole('button', { name: /loan_approval/ })).not.toBeInTheDocument()
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText('No rule set matches “shipzzz”.')).toBeInTheDocument()
  })

  it('shows an error and retries when the engine is down', async () => {
    const user = userEvent.setup()
    handler = () => 'network-error'
    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the rule engine at /api')
    handler = engine
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('button', { name: /loan_approval/ })).toBeInTheDocument()
  })

  it('shows the rule tree and the selected rule', async () => {
    const { user, details } = await openLoanApproval()
    expect(details).toHaveTextContent('Rules7')
    expect(details).toHaveTextContent('Timeout5 s')
    expect(window.location.search).toBe('?rule_set=loan_approval')
    expect(await screen.findByTestId('rule-node-credit_grade')).toHaveTextContent('entry 2')
    expect(screen.getByTestId('rule-node-income_check')).toHaveTextContent('when')
    expect(screen.getByTestId('rule-node-max_amount_b')).toHaveTextContent('result')

    // fireEvent: React Flow's d3 drag handler needs a real window on mousedown.
    fireEvent.click(screen.getByTestId('rule-node-income_check'))
    const panel = screen.getByRole('complementary', { name: 'Rule income_check' })
    expect(panel).toHaveTextContent('applicant.employed eq true')
    expect(panel).toHaveTextContent('income_lowrequire_guarantor')
    expect(panel).toHaveTextContent('credit_grade when it gives B')
    expect(window.location.search).toBe('?rule_set=loan_approval&rule=income_check')

    // Links in the panel select other rules.
    await user.click(within(panel).getByRole('button', { name: 'require_guarantor' }))
    expect(screen.getByRole('complementary', { name: 'Rule require_guarantor' })).toHaveTextContent(
      'Every value is a final result.',
    )
    await user.click(screen.getByRole('button', { name: 'Close rule details' }))
    expect(screen.getByRole('complementary', { name: 'Rules' })).toBeInTheDocument()
  })

  it('evaluates with the example request and draws the run', async () => {
    const { user } = await openLoanApproval()
    await user.click(screen.getByRole('tab', { name: 'Evaluate' }))
    expect(window.location.search).toBe('?rule_set=loan_approval&tab=evaluate')

    const textarea = screen.getByRole('textbox', { name: 'Request' })
    expect(JSON.parse((textarea as HTMLTextAreaElement).value)).toMatchObject({ applicant: { credit_score: 750 } })
    await user.click(screen.getByRole('button', { name: 'Evaluate' }))

    const results = await screen.findByRole('region', { name: 'Results' })
    expect(posts[0]).toMatchObject({ rule_set: 'loan_approval', request: { loan_type: 'personal' } })
    expect(results).toHaveTextContent('200')
    const rows = within(results).getAllByRole('row').slice(1)
    expect(rows.map((r) => r.textContent)).toEqual([
      'eligibilitytrueeligibility',
      'require_guarantortruecredit_grade › income_check › require_guarantor',
      'max_amount_b300000credit_grade › max_amount_b',
    ])

    const trace = screen.getByRole('region', { name: 'Trace' })
    expect(within(trace).getAllByRole('listitem').filter((li) => li.classList.contains('trace__step'))).toHaveLength(5)
    expect(trace).toHaveTextContent('branch income_low → require_guarantor')
    expect(trace).toHaveTextContent('applicant.monthly_income gte 20000 -> false (actual: 15000)')

    // The graph shows what each rule gave; rules that did not run are dimmed.
    expect(screen.getByTestId('rule-run-credit_grade')).toHaveTextContent('"B" → B')
    expect(screen.getByTestId('rule-run-max_amount_b')).toHaveTextContent('300000 → result')
    expect(screen.getByTestId('rule-node-max_amount_a')).toHaveClass('rule-node--not-run')

    // Clicking a trace step selects the rule.
    await user.click(within(trace).getByRole('button', { name: /income_check/ }))
    expect(window.location.search).toContain('rule=income_check')
  })

  it('shows a failed evaluation with its trace', async () => {
    const { user } = await openLoanApproval()
    await user.click(screen.getByRole('tab', { name: 'Evaluate' }))
    const textarea = screen.getByRole('textbox', { name: 'Request' })
    await user.clear(textarea)
    await user.click(textarea)
    await user.paste('{"applicant": {"age": 20, "country": "SG"}}')
    await user.click(screen.getByRole('button', { name: 'Evaluate' }))

    const results = await screen.findByRole('region', { name: 'Results' })
    expect(results).toHaveTextContent('500')
    expect(within(results).getByRole('alert')).toHaveTextContent(
      'rule `credit_grade` failed: field `applicant.credit_score` is missing',
    )
    expect(screen.getByTestId('rule-node-credit_grade')).toHaveClass('rule-node--failed')
  })

  it('keeps invalid JSON from being sent and remembers the draft', async () => {
    const { user } = await openLoanApproval()
    await user.click(screen.getByRole('tab', { name: 'Evaluate' }))
    const textarea = screen.getByRole('textbox', { name: 'Request' })
    await user.clear(textarea)
    await user.type(textarea, '{{nope')
    expect(screen.getByText(/Not valid JSON/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Evaluate' })).toBeDisabled()
    expect(localStorage.getItem('rust-rule-ui.request.loan_approval')).toBe('{nope')

    await user.click(screen.getByRole('button', { name: 'Example' }))
    expect(screen.getByRole('button', { name: 'Evaluate' })).toBeEnabled()
    expect(localStorage.getItem('rust-rule-ui.request.loan_approval')).toBeNull()
    expect(posts).toHaveLength(0)
  })

  it('opens what the URL names and follows Back', async () => {
    window.history.replaceState(null, '', '/?rule_set=shipping_fee&tab=json')
    render(<App />)
    const json = await screen.findByLabelText('Rule set definition JSON')
    expect(JSON.parse(json.textContent!)).toEqual(shippingFee)

    window.history.pushState(null, '', '/?rule_set=loan_approval&rule=credit_grade')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => expect(screen.getByRole('complementary', { name: 'Rule credit_grade' })).toBeInTheDocument())
  })

  it('shows an unknown rule set as an error', async () => {
    window.history.replaceState(null, '', '/?rule_set=nope')
    render(<App />)
    expect(await screen.findByText(/unknown rule set `nope`/)).toBeInTheDocument()
  })
})
