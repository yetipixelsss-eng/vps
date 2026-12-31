import type { ReactNode } from 'react'
import type { DataPage } from '../types'

export type RecordItem = Record<string, unknown>

export function toDataPage(value: unknown): DataPage {
  if (Array.isArray(value)) return { items: value.filter(isRecord) }
  if (!isRecord(value)) return { items: [] }
  const candidate = value.items ?? value.data ?? value.records
  if (Array.isArray(candidate)) {
    return { items: candidate.filter(isRecord), ...(typeof value.total === 'number' ? { total: value.total } : {}) }
  }
  return { items: [value] }
}

export function isRecord(value: unknown): value is RecordItem {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function getIdentifier(record: RecordItem): string | null {
  for (const key of ['id', 'company_id', 'product_id', 'key', 'slug']) {
    if (typeof record[key] === 'string' && record[key]) return record[key]
  }
  return null
}

export function getProductIdentifier(record?: RecordItem): string | null {
  for (const key of ['product_id', 'productId']) {
    const value = record?.[key]
    if (typeof value === 'string' && value) return value
  }
  return null
}

export function hasIdentifierPlaceholder(endpoint: string): boolean {
  return /:(?:id|key|productId|idOrSlug)(?:\/|$)/.test(endpoint)
}

export function inferColumns(items: RecordItem[]): string[] {
  const first = items[0]
  if (!first) return []
  return Object.keys(first)
    .filter((key) => !/(password|token|secret|hash|metadata|permissions|history|items|versions|content)/i.test(key))
    .filter((key) => first[key] === null || ['string', 'number', 'boolean'].includes(typeof first[key]))
    .slice(0, 7)
}

export function renderCell(value: unknown): ReactNode {
  if (value === null || value === undefined || value === '') return <span className="muted-cell">—</span>
  if (typeof value === 'boolean') return <span className={`boolean-pill ${value ? 'true' : 'false'}`}>{value ? 'Yes' : 'No'}</span>
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }
  const text = String(value)
  return <span title={text}>{text.length > 52 ? `${text.slice(0, 49)}…` : text}</span>
}

export function humanize(value: string): string {
  return value.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

export function safeRecord(value: unknown): RecordItem | null {
  if (Array.isArray(value)) return { items: value.map(sanitizeValue) }
  if (isRecord(value)) return sanitizeRecord(value)
  return { value }
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeValue)
  if (isRecord(value)) return sanitizeRecord(value)
  return value
}

function sanitizeRecord(value: RecordItem): RecordItem {
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !/(password|token|secret|hash)/i.test(key))
    .map(([key, child]) => [key, sanitizeValue(child)]))
}
