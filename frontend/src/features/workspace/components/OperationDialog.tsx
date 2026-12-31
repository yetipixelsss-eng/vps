import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { getCountries, getCountryCallingCode } from 'libphonenumber-js'
import type { CountryCode } from 'libphonenumber-js'
import { apiRequest } from '../../../shared/api/client'
import type { FieldLookup, FieldSpec, OperationState, Role } from '../types'
import type { RecordItem } from '../utils/records'

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
const phoneCountries = getCountries()
  .map((country) => ({
    code: country,
    name: countryNames.of(country) ?? country,
    callingCode: `+${getCountryCallingCode(country)}`,
  }))
  .sort((left, right) => left.name.localeCompare(right.name))

export default function OperationDialog({
  state,
  role,
  error,
  onClose,
  onSubmit,
}: {
  state: OperationState
  role: Role
  error: string
  onClose: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const fields = state.spec.fields ?? []
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => Object.fromEntries(
    fields.map((field) => {
      const raw = state.record?.[field.sourceKey ?? field.name] ?? field.initial ?? ''
      return [field.name, String(raw)]
    }),
  ))
  const visibleFields = fields.filter((field) => (
    !field.visibleWhen
    || field.visibleWhen.values.includes(fieldValues[field.visibleWhen.field] ?? '')
  ))
  const preventAutofill = state.spec.id === 'user-create'
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    setSaving(true)
    await onSubmit(event)
    setSaving(false)
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose() }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="operation-title">
        <div className="modal-heading">
          <div><div className="panel-kicker">{state.record ? 'UPDATE RECORD' : state.spec.id === 'user-create' ? 'TEAM ACCOUNT' : 'NEW WORKFLOW'}</div><h2 id="operation-title">{state.spec.label}</h2></div>
          <button className="modal-close" type="button" aria-label="Close form" onClick={onClose} disabled={saving}>×</button>
        </div>
        <form className="operation-form" autoComplete={preventAutofill ? 'off' : undefined} onSubmit={(event) => void submit(event)}>
          {visibleFields.map((field) => (
            <OperationField
              field={field}
              record={state.record}
              role={role}
              preventAutofill={preventAutofill}
              selectedValue={fieldValues[field.name]}
              onValueChange={(name, value) => setFieldValues((current) => ({ ...current, [name]: value }))}
              key={field.name}
            />
          ))}
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="modal-footer">
            <button className="secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="primary-button compact-primary" type="submit" disabled={saving}>
              {saving ? <><span className="button-spinner" />Saving…</> : state.record ? 'Save changes' : state.spec.label}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function OperationField({
  field,
  record,
  role,
  preventAutofill,
  selectedValue,
  onValueChange,
}: {
  field: FieldSpec
  record?: RecordItem
  role: Role
  preventAutofill: boolean
  selectedValue?: string
  onValueChange: (name: string, value: string) => void
}) {
  const raw = record?.[field.sourceKey ?? field.name] ?? field.initial ?? ''
  const shouldSerialize = raw !== '' && raw !== null && (field.kind === 'json' || typeof raw === 'object')
  const value = shouldSerialize ? JSON.stringify(raw, null, 2) ?? '' : String(raw)
  const common = {
    id: `field-${field.name}`,
    name: field.name,
    required: field.required,
    placeholder: field.placeholder,
    defaultValue: value,
    min: field.min,
    minLength: field.minLength,
  }

  if (field.kind === 'checkbox') {
    return <label className="form-checkbox"><input id={common.id} name={common.name} type="checkbox" defaultChecked={raw === true || raw === 'true'} required={field.required} /><span>{field.label}</span>{field.help && <small>{field.help}</small>}</label>
  }
  if (field.kind === 'category') {
    return <CategoryField field={field} value={value} />
  }
  if (field.kind === 'reference') {
    if (!field.lookup) {
      return <div className="form-field"><span>{field.label}</span><small role="alert">This account field is missing its lookup configuration.</small></div>
    }
    return <ReferenceField field={field} lookup={field.lookup} value={value} preventAutofill={preventAutofill} />
  }
  if (field.kind === 'phone') {
    return <PhoneField field={field} value={value} preventAutofill={preventAutofill} />
  }

  const autoComplete = preventAutofill
    ? field.kind === 'password' ? 'new-password' : 'off'
    : undefined
  let input: ReactNode
  if (field.kind === 'image') {
    input = <input id={common.id} name={common.name} type="file" accept="image/jpeg,image/png,image/webp" required={field.required} />
  } else if (field.kind === 'textarea' || field.kind === 'json') {
    input = <textarea {...common} autoComplete={autoComplete} rows={field.kind === 'json' ? 6 : 3} spellCheck={field.kind !== 'json'} />
  } else if (field.kind === 'select') {
    const options = (field.options ?? []).filter((option) => !option.roles || option.roles.includes(role))
    const currentValue = options.some((option) => option.value === selectedValue) ? selectedValue : ''
    input = <select id={common.id} name={common.name} autoComplete={autoComplete} required={field.required} value={currentValue} onChange={(event) => onValueChange(field.name, event.target.value)}><option value="">Select {field.label.toLowerCase()}…</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
  } else {
    const inputValue = field.kind === 'date' ? value.slice(0, 10) : value
    input = <input {...common} autoComplete={autoComplete} defaultValue={inputValue} step={field.kind === 'number' ? field.step ?? 1 : undefined} type={field.kind === 'email' || field.kind === 'tel' || field.kind === 'password' || field.kind === 'number' || field.kind === 'date' ? field.kind : 'text'} />
  }
  return <label className="form-field" htmlFor={common.id}><span>{field.label}{field.required && <b> *</b>}</span>{input}{field.help && <small>{field.help}</small>}</label>
}

function PhoneField({ field, value, preventAutofill }: { field: FieldSpec; value: string; preventAutofill: boolean }) {
  const [country, setCountry] = useState<CountryCode | ''>('')
  const [number, setNumber] = useState(value)
  const selectedCountry = phoneCountries.find((option) => option.code === country)
  const trimmedNumber = number.trim()
  const submittedNumber = trimmedNumber && selectedCountry
    ? `${selectedCountry.callingCode} ${trimmedNumber}`
    : ''

  return (
    <div className="form-field">
      <span>{field.label}{field.required && <b> *</b>}</span>
      <span>Country calling code</span>
      <select
        id={`phone-country-${field.name}`}
        aria-label="Phone country calling code"
        autoComplete={preventAutofill ? 'off' : undefined}
        value={country}
        required={field.required || Boolean(trimmedNumber)}
        onChange={(event) => {
          if (!event.target.value) {
            setCountry('')
            return
          }
          const option = phoneCountries.find((item) => item.code === event.target.value)
          if (option) setCountry(option.code)
        }}
      >
        <option value="">Select a country calling code…</option>
        {phoneCountries.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name} ({option.callingCode})
          </option>
        ))}
      </select>
      <span>Phone number</span>
      <input
        id={`phone-number-${field.name}`}
        type="tel"
        aria-label="Phone number"
        autoComplete={preventAutofill ? 'off' : undefined}
        placeholder={field.placeholder}
        value={number}
        required={field.required}
        onChange={(event) => setNumber(event.target.value)}
      />
      <input type="hidden" name={field.name} value={submittedNumber} />
      {field.help && <small>{field.help}</small>}
    </div>
  )
}

type ReferenceOption = { value: string; label: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function buildLookupPath(lookup: FieldLookup, search: string, country: string): string {
  const [path, query = ''] = lookup.path.split('?')
  const params = new URLSearchParams(query)
  params.set('page', '1')
  params.set('limit', '100')
  if (lookup.searchParam && search.trim()) params.set(lookup.searchParam, search.trim())
  else if (lookup.searchParam) params.delete(lookup.searchParam)
  if (lookup.countryParam && country) params.set(lookup.countryParam, country)
  else if (lookup.countryParam) params.delete(lookup.countryParam)
  return `${path}?${params.toString()}`
}

function ReferenceField({ field, lookup, value, preventAutofill }: { field: FieldSpec; lookup: FieldLookup; value: string; preventAutofill: boolean }) {
  const [options, setOptions] = useState<ReferenceOption[]>([])
  const [selected, setSelected] = useState(value)
  const [search, setSearch] = useState('')
  const [countries, setCountries] = useState<string[]>([])
  const [country, setCountry] = useState('')
  const [countryLoading, setCountryLoading] = useState(Boolean(lookup.countriesPath))
  const [countryError, setCountryError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!lookup.countriesPath) return
    let active = true
    apiRequest<unknown>(lookup.countriesPath)
      .then((response) => {
        if (!Array.isArray(response) || !response.every((item) => typeof item === 'string')) {
          throw new Error('The country list returned an unexpected response.')
        }
        if (active) setCountries(response)
      })
      .catch((cause: unknown) => {
        if (active) setCountryError(cause instanceof Error ? cause.message : 'Could not load countries.')
      })
      .finally(() => {
        if (active) setCountryLoading(false)
      })
    return () => { active = false }
  }, [lookup.countriesPath])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(() => {
      apiRequest<unknown>(buildLookupPath(lookup, search, country))
        .then((response) => {
          const records = Array.isArray(response)
            ? response
            : isRecord(response) && Array.isArray(response.items) ? response.items : null
          if (!records || !records.every(isRecord)) {
            throw new Error('The account lookup returned an unexpected response.')
          }

          const results: ReferenceOption[] = []
          for (const record of records) {
            if (lookup.filter && record[lookup.filter.field] !== lookup.filter.value) continue
            const optionValue = record[lookup.valueField]
            const label = record[lookup.labelField]
            if (typeof optionValue !== 'string' || typeof label !== 'string') {
              throw new Error('The account lookup returned an unexpected record.')
            }
            const detail = lookup.detailField ? record[lookup.detailField] : undefined
            results.push({
              value: optionValue,
              label: typeof detail === 'string' && detail ? `${label} — ${detail}` : label,
            })
          }
          if (active) setOptions(results)
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : 'Could not load account options.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 200)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [lookup, search, country])

  const id = `field-${field.name}`
  return (
    <div className="form-field">
      <span>{field.label}{field.required && <b> *</b>}</span>
      {lookup.countriesPath && (
        <>
          <span>Company country</span>
          <select
            aria-label="Country"
            value={country}
            onChange={(event) => {
              setCountry(event.target.value)
              setSelected('')
              setLoading(true)
              setError('')
            }}
            disabled={countryLoading || Boolean(countryError)}
          >
            <option value="">{countryLoading ? 'Loading countries…' : 'Any country'}</option>
            {countries.map((countryName) => <option key={countryName} value={countryName}>{countryName}</option>)}
          </select>
          {countryError && <small role="alert">{countryError}</small>}
        </>
      )}
      {lookup?.searchParam && (
        <input
          type="search"
          aria-label={`Search ${field.label.toLowerCase()}`}
          autoComplete={preventAutofill ? 'off' : undefined}
          placeholder={`Search ${field.label.toLowerCase()}…`}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setLoading(true)
            setError('')
          }}
        />
      )}
      <select id={id} name={field.name} aria-label={field.label} autoComplete={preventAutofill ? 'off' : undefined} required={field.required} value={selected} onChange={(event) => setSelected(event.target.value)} disabled={loading || Boolean(error)}>
        <option value="">{loading ? 'Loading options…' : `Select ${field.label.toLowerCase()}…`}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {error ? <small role="alert">{error}</small> : options.length === 0 && !loading ? <small>{lookup?.emptyMessage}</small> : field.help && <small>{field.help}</small>}
    </div>
  )
}

type CategoryOption = { id: string; label: string }

function isCategoryRecord(value: unknown): value is { id: string; name: string; subcategories?: unknown } {
  return typeof value === 'object'
    && value !== null
    && 'id' in value
    && typeof value.id === 'string'
    && 'name' in value
    && typeof value.name === 'string'
}

function CategoryField({ field, value }: { field: FieldSpec; value: string }) {
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [selected, setSelected] = useState(value)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    apiRequest<unknown>('/catalogue/categories')
      .then((response) => {
        if (!Array.isArray(response) || !response.every(isCategoryRecord)) {
          throw new Error('The category list returned an unexpected response.')
        }

        const options: CategoryOption[] = []
        for (const category of response) {
          options.push({ id: category.id, label: category.name })
          if (category.subcategories !== undefined) {
            if (!Array.isArray(category.subcategories) || !category.subcategories.every(isCategoryRecord)) {
              throw new Error('The category list returned an unexpected response.')
            }
            options.push(...category.subcategories.map((subcategory) => ({
              id: subcategory.id,
              label: `${category.name} / ${subcategory.name}`,
            })))
          }
        }
        if (options.length === 0) throw new Error('No active categories found. Add a category first.')
        if (active) {
          setCategories(options)
          setSelected(value)
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load categories.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [value])

  const id = `field-${field.name}`
  return (
    <label className="form-field" htmlFor={id}>
      <span>{field.label}{field.required && <b> *</b>}</span>
      <select id={id} name={field.name} required={field.required} value={selected} onChange={(event) => setSelected(event.target.value)} disabled={loading || Boolean(error)}>
        <option value="">{loading ? 'Loading categories…' : `Select ${field.label.toLowerCase()}…`}</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
      </select>
      {error ? <small role="alert">{error}</small> : field.help && <small>{field.help}</small>}
    </label>
  )
}
