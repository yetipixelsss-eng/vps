export type Role =
  | 'super_admin'
  | 'admin'
  | 'sales_manager'
  | 'merchandiser'
  | 'procurement_manager'
  | 'qc_staff'
  | 'logistics_staff'
  | 'buyer'
  | 'supplier'

export type FieldKind =
  | 'text'
  | 'email'
  | 'tel'
  | 'phone'
  | 'password'
  | 'number'
  | 'date'
  | 'checkbox'
  | 'select'
  | 'reference'
  | 'category'
  | 'textarea'
  | 'json'
  | 'string-array'
  | 'image'

export type FieldOption = { value: string; label: string; roles?: Role[] }

export type FieldLookup = {
  path: string
  valueField: string
  labelField: string
  detailField?: string
  searchParam?: string
  countriesPath?: string
  countryParam?: string
  filter?: { field: string; value: string | boolean }
  emptyMessage: string
}

export type FieldSpec = {
  name: string
  label: string
  kind?: FieldKind
  required?: boolean
  min?: number
  step?: number | 'any'
  minLength?: number
  placeholder?: string
  help?: string
  options?: FieldOption[]
  lookup?: FieldLookup
  visibleWhen?: { field: string; values: string[] }
  initial?: string | number | boolean
  sourceKey?: string
}

export type OperationSpec = {
  id: string
  label: string
  endpoint: string
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  fields?: FieldSpec[]
  roles?: Role[]
  confirm?: string
  wrapKey?: string
  successMessage?: string
}

export type DownloadSpec = {
  label: string
  endpoint: string
  filename: string
  roles?: Role[]
}

export type UploadSpec = {
  label: string
  endpoint: string
  accept: string
  roles?: Role[]
}

export type Resource = {
  id: string
  label: string
  path: string
  roles: Role[]
  description: string
  detailPath?: string
  create?: OperationSpec
  createActions?: OperationSpec[]
  operations?: OperationSpec[]
  downloads?: DownloadSpec[]
  upload?: UploadSpec
  pagination?: boolean
}

export type DataPage = {
  items: Record<string, unknown>[]
  total?: number
}

export type OperationState = { spec: OperationSpec; record?: Record<string, unknown> }

export type WorkspaceProfile = {
  id: string
  email: string
  full_name: string
  role: Role
  role_name?: string
  company_name?: string | null
  supplier_id?: string | null
  two_factor_enabled: boolean
}

export type DashboardMetrics = {
  totalBuyers: number
  newBuyers: number
  totalRfqs: number
  pendingRfqs: number
  quotationsSent: number
  pendingQuotations: number
  approvedQuotations: number
  activeOrders: number
  pendingProduction: number
  pendingInspection: number
  shipmentsDispatched: number
}
