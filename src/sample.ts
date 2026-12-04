import type { RuleSetDefinition } from './api'

/**
 * A starting request for the Evaluate tab: every field the rules read, set
 * to a value taken from the rules themselves (a condition's value, a lookup
 * table's first key, a band's lower bound), or null when nothing suggests one.
 */
export function sampleRequest(def: RuleSetDefinition): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [field, value] of fieldsOf(def)) setPath(out, field, value)
  return out
}

function fieldsOf(def: RuleSetDefinition): Map<string, unknown> {
  const fields = new Map<string, unknown>()
  const add = (field: unknown, value: unknown) => {
    if (typeof field !== 'string' || !field) return
    // A known value wins over a placeholder.
    if (!fields.has(field) || (fields.get(field) === null && value !== null)) fields.set(field, value)
  }
  const addCondition = (c: unknown) => {
    if (!c || typeof c !== 'object') return
    const { field, op, value } = c as { field?: unknown; op?: unknown; value?: unknown }
    if (op === 'missing') return
    if (op === 'exists') return add(field, null)
    if (Array.isArray(value)) return add(field, op === 'contains' ? [] : (value[0] ?? null))
    if (op === 'contains') return add(field, typeof value === 'string' ? value : [value])
    add(field, value ?? null)
  }

  for (const id of def.order.filter((id) => id in def.rules)) {
    const rule = def.rules[id]
    for (const c of rule.when ?? []) addCondition(c)
    const p = rule.params as Record<string, unknown>
    switch (rule.type) {
      case 'compare':
        addCondition(p)
        break
      case 'match':
        for (const c of [...asArray(p.all), ...asArray(p.any)]) addCondition(c)
        break
      case 'range': {
        const band = asArray(p.bands).find((b) => b && typeof b === 'object' && 'min' in b) as
          | { min?: number }
          | undefined
        add(p.field, band?.min ?? 0)
        break
      }
      case 'lookup': {
        const key = Object.keys((p.table as object | undefined) ?? {})[0]
        add(p.field, key === undefined ? null : parseKey(key))
        break
      }
      default:
        add(p.field, null)
    }
  }
  return fields
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

/** Lookup keys are text; turn `true` / `42` back into JSON values. */
function parseKey(key: string): unknown {
  if (key === 'true') return true
  if (key === 'false') return false
  return /^-?\d+$/.test(key) ? Number(key) : key
}

function setPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.')
  let obj = target
  for (const part of parts.slice(0, -1)) {
    const next = obj[part]
    if (!next || typeof next !== 'object' || Array.isArray(next)) obj[part] = {}
    obj = obj[part] as Record<string, unknown>
  }
  const last = parts[parts.length - 1]
  if (!(last in obj)) obj[last] = value
}
