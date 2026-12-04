// Client for the rust-rule-engine HTTP API. Types mirror the engine's OpenAPI
// document (GET /api-docs/openapi.json).

/** What a rule evaluates to. */
export type RuleValue = string | number | boolean

export type Op =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'not_in'
  | 'contains'
  | 'exists'
  | 'missing'

export interface Condition {
  field: string
  op: Op
  value?: unknown
}

export interface RuleConfig {
  type: string
  description?: string
  when?: Condition[]
  params: Record<string, unknown>
  /** Rule value (as text) -> sub-rules that run when the rule gives it. */
  branches?: Record<string, string[]>
}

export interface RuleSetInfo {
  name: string
  description?: string
  timeout_ms: number
  entry: string[]
  rules: string[]
}

export interface RuleEdge {
  from: string
  to: string
  branch: string
}

export interface RuleSetDefinition {
  name: string
  description?: string
  timeout_ms: number
  entry: string[]
  order: string[]
  unreachable?: string[]
  rules: Record<string, RuleConfig>
  edges: RuleEdge[]
}

export interface RuleResult {
  rule: string
  path: string[]
  value: RuleValue
}

export type StepStatus = 'ok' | 'skipped' | 'failed'
export type StepOutcome = 'result' | 'sub_rules'
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogEntry {
  level: LogLevel
  message: string
  at_ms: number
}

export interface StepTrace {
  rule: string
  type: string
  path: string[]
  status: StepStatus
  start_ms: number
  duration_ms: number
  value?: RuleValue
  outcome?: StepOutcome
  branch?: string
  sub_rules?: string[]
  logs?: LogEntry[]
  error?: string
}

export interface EvaluationTrace {
  trace_id?: string
  started_at_unix_ms: number
  duration_ms: number
  steps: StepTrace[]
}

/** What `POST /evaluate` answered: results, or an error with the results so far. */
export interface Evaluation {
  /** HTTP status: 200, or 404 / 500 / 504 with `error` set. */
  status: number
  rule_set: string
  results: RuleResult[]
  error?: string
  trace: EvaluationTrace
}

/** Where the engine is. In development `/api` is proxied by Vite (see vite.config.ts). */
export const ENGINE_URL: string = (import.meta.env.VITE_ENGINE_URL ?? '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status?: number

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function send(
  method: string,
  path: string,
  { signal, body }: { signal?: AbortSignal; body?: unknown } = {},
): Promise<{ res: Response; data: unknown }> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  let res: Response
  try {
    res = await fetch(`${ENGINE_URL}${path}`, {
      method,
      signal,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(`Cannot reach the rule engine at ${ENGINE_URL}`)
  }
  const data: unknown = await res.json().catch(() => undefined)
  return { res, data }
}

function errorMessage(res: Response, data: unknown): string {
  return data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
    ? data.error
    : `${res.status} ${res.statusText}`.trim()
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const { res, data } = await send('GET', path, { signal })
  if (!res.ok) throw new ApiError(errorMessage(res, data), res.status)
  if (data === undefined) throw new ApiError(`Invalid JSON from ${path}`, res.status)
  return data as T
}

export async function listRuleSets(signal?: AbortSignal): Promise<RuleSetInfo[]> {
  const body = await get<{ rule_sets: RuleSetInfo[] }>('/rule-sets', signal)
  return body.rule_sets
}

export function getRuleSet(name: string, signal?: AbortSignal): Promise<RuleSetDefinition> {
  return get<RuleSetDefinition>(`/rule-sets/${encodeURIComponent(name)}`, signal)
}

/**
 * Evaluates a rule set. A failed evaluation (404, 500, 504) still resolves,
 * with `error` and the trace up to the failure; only a malformed request
 * (400) or an unreachable engine throws.
 */
export async function evaluate(ruleSet: string, request: unknown, signal?: AbortSignal): Promise<Evaluation> {
  const { res, data } = await send('POST', '/evaluate', { signal, body: { rule_set: ruleSet, request } })
  const body = data as Partial<Evaluation> | undefined
  if (body && typeof body === 'object' && body.trace) {
    return {
      status: res.status,
      rule_set: body.rule_set ?? ruleSet,
      results: body.results ?? [],
      error: res.ok ? undefined : errorMessage(res, data),
      trace: body.trace,
    }
  }
  throw new ApiError(errorMessage(res, data), res.status)
}

/** A rule value as shown in the UI: strings quoted, so `"true"` and `true` differ. */
export function formatValue(value: RuleValue | undefined): string {
  if (value === undefined) return '—'
  return typeof value === 'string' ? JSON.stringify(value) : String(value)
}

/** A condition as text, e.g. `applicant.age gte 18`. */
export function formatCondition(c: Condition): string {
  return c.value === undefined || c.value === null ? `${c.field} ${c.op}` : `${c.field} ${c.op} ${JSON.stringify(c.value)}`
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms} ms`
  const s = ms / 1000
  if (s < 60) return `${Number.isInteger(s) ? s : s.toFixed(1)} s`
  const m = Math.floor(s / 60)
  const rest = Math.round(s % 60)
  return rest ? `${m} min ${rest} s` : `${m} min`
}

/** Milliseconds from the trace, shown with a sensible precision. */
export function formatMs(ms: number): string {
  if (ms < 1) return `${ms.toFixed(3)} ms`
  if (ms < 100) return `${ms.toFixed(1)} ms`
  return formatDuration(Math.round(ms))
}
