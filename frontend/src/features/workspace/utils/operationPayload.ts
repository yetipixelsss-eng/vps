import type { FieldSpec } from '../types'

export function collectOperationPayload(form: FormData, fields: FieldSpec[]): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const field of fields) {
    if (field.visibleWhen) {
      const selectedValue = String(form.get(field.visibleWhen.field) ?? '')
      if (!field.visibleWhen.values.includes(selectedValue)) continue
    }
    if (field.kind === 'image') continue
    if (field.kind === 'checkbox') {
      payload[field.name] = form.get(field.name) === 'on'
      continue
    }
    const raw = String(form.get(field.name) ?? '').trim()
    if (!raw) {
      if (field.required) throw new Error(`${field.label} is required.`)
      continue
    }
    if (field.kind === 'json') {
      try {
        payload[field.name] = JSON.parse(raw) as unknown
      } catch {
        throw new Error(`${field.label} must contain valid JSON.`)
      }
    } else if (field.kind === 'number') {
      const value = Number(raw)
      if (!Number.isFinite(value) || (field.min !== undefined && value < field.min)) {
        throw new Error(`${field.label} must be a valid number${field.min === undefined ? '' : ` of at least ${field.min}`}.`)
      }
      payload[field.name] = value
    } else if (field.kind === 'string-array') {
      payload[field.name] = raw.split(',').map((value) => value.trim()).filter(Boolean)
    } else {
      payload[field.name] = raw
    }
  }
  return payload
}
