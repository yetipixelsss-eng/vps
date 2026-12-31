import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { apiRequest, downloadFile } from '../../../shared/api/client'
import { SiteIcon } from '../../../shared/components/icons/SiteIcon'
import OperationDialog from '../components/OperationDialog'
import RecordDetailsDialog from '../components/RecordDetailsDialog'
import type { DataPage, OperationSpec, OperationState, Resource, Role } from '../types'
import { collectOperationPayload } from '../utils/operationPayload'
import { compressProductImage } from '../utils/compressProductImage'
import {
  getIdentifier,
  getProductIdentifier,
  hasIdentifierPlaceholder,
  humanize,
  inferColumns,
  renderCell,
  safeRecord,
  toDataPage,
} from '../utils/records'
import type { RecordItem } from '../utils/records'

export default function ResourcePage({ resource, role }: { resource: Resource; role: Role }) {
  const [result, setResult] = useState<{ key: string; data: DataPage } | null>(null)
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [reload, setReload] = useState(0)
  const [operation, setOperation] = useState<OperationState | null>(null)
  const [detail, setDetail] = useState<RecordItem | null>(null)
  const [detailError, setDetailError] = useState('')
  const [detailBusy, setDetailBusy] = useState(false)
  const [notice, setNotice] = useState(() => {
    if (resource.id !== 'buyer-saved') return ''
    const params = new URLSearchParams(window.location.search)
    if (params.get('saved') === '1') return 'Product saved to your shortlist.'
    if (params.get('saveError') === '1') return 'We could not save that product to your shortlist. Try again from the product page.'
    return ''
  })
  const [noticeError, setNoticeError] = useState(() => (
    resource.id === 'buyer-saved' && new URLSearchParams(window.location.search).get('saveError') === '1'
  ))
  const [transferBusy, setTransferBusy] = useState('')

  const requestPath = useMemo(() => {
    if (resource.pagination === false) return resource.path
    const endpoint = new URL(resource.path, 'http://local')
    endpoint.searchParams.set('page', String(page))
    endpoint.searchParams.set('limit', '10')
    return `${endpoint.pathname}${endpoint.search}`
  }, [page, resource.path, resource.pagination])
  const requestKey = `${requestPath}:${reload}`
  const data = result?.key === requestKey ? result.data : { items: [] }
  const error = failure?.key === requestKey ? failure.message : ''
  const loading = result?.key !== requestKey && failure?.key !== requestKey
  const availableOperations = (resource.operations ?? []).filter((item) => !item.roles || item.roles.includes(role))
  const createOperations = [resource.create, ...(resource.createActions ?? [])]
    .filter((spec): spec is OperationSpec => Boolean(spec && (!spec.roles || spec.roles.includes(role))))
  const downloads = (resource.downloads ?? []).filter((item) => !item.roles || item.roles.includes(role))
  const upload = resource.upload && (!resource.upload.roles || resource.upload.roles.includes(role))
    ? resource.upload
    : null

  useEffect(() => {
    let active = true
    apiRequest<unknown>(requestPath)
      .then((response) => {
        if (active) setResult({ key: requestKey, data: toDataPage(response) })
      })
      .catch((cause: unknown) => {
        if (active) setFailure({ key: requestKey, message: cause instanceof Error ? cause.message : 'Could not load records.' })
      })
    return () => { active = false }
  }, [requestKey, requestPath])

  const items = data.items.filter((item) => JSON.stringify(item).toLowerCase().includes(search.toLowerCase()))
  const columns = inferColumns(items)
  const totalPages = data.total ? Math.max(1, Math.ceil(data.total / 10)) : 1
  const hasRowActions = Boolean(resource.detailPath || availableOperations.length)

  const refresh = () => {
    setNotice('')
    setNoticeError(false)
    setReload((value) => value + 1)
  }

  const canRunOperation = (spec: OperationSpec, record?: RecordItem) => {
    if (!hasIdentifierPlaceholder(spec.endpoint) || (record && getIdentifier(record)) || getProductIdentifier(record)) return true
    setNotice('This record does not include an identifier required for the requested action.')
    return false
  }

  const openDetails = async (record: RecordItem) => {
    const identifier = getIdentifier(record)
    if (!resource.detailPath || !identifier) {
      setDetail(safeRecord(record))
      setDetailError('')
      return
    }
    setDetail(null)
    setDetailError('')
    setDetailBusy(true)
    try {
      const path = resource.detailPath
        .replace(':idOrSlug', encodeURIComponent(String(record.slug ?? record.id ?? identifier)))
        .replace(':id', encodeURIComponent(identifier))
    setDetail(safeRecord(await apiRequest<unknown>(path)))
    } catch (cause) {
      setDetailError(cause instanceof Error ? cause.message : 'Could not load record details.')
    } finally {
      setDetailBusy(false)
    }
  }

  const runOperation = async (spec: OperationSpec, record?: RecordItem) => {
    if (spec.confirm && !window.confirm(spec.confirm)) return
    if (!spec.fields?.length) {
      if (!canRunOperation(spec, record)) return
      try {
        await submitOperation(spec, record, {})
      } catch (cause) {
        setNotice(cause instanceof Error ? cause.message : `${spec.label} failed.`)
        setNoticeError(true)
      }
      return
    }
    startOperation(spec, record)
  }

  const submitOperation = async (spec: OperationSpec, record: RecordItem | undefined, body: Record<string, unknown>) => {
    const identifier = record ? getIdentifier(record) : null
    const endpoint = spec.endpoint
      .replace(':idOrSlug', encodeURIComponent(String(record?.slug ?? record?.id ?? identifier ?? '')))
      .replace(':id', encodeURIComponent(identifier ?? ''))
      .replace(':key', encodeURIComponent(String(record?.key ?? identifier ?? '')))
      .replace(':productId', encodeURIComponent(getProductIdentifier(record) ?? ''))
    await apiRequest(endpoint, {
      method: spec.method,
      ...(spec.method === 'DELETE' ? {} : { body: JSON.stringify(spec.wrapKey ? { [spec.wrapKey]: body.value } : body) }),
    })
    setOperation(null)
    setNotice(spec.successMessage ?? `${spec.label} completed.`)
    setNoticeError(false)
    setDetail(null)
    setReload((value) => value + 1)
  }

  const handleOperationSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!operation) return
    try {
      const formData = new FormData(event.currentTarget)
      const body = collectOperationPayload(formData, operation.spec.fields ?? [])
      const selectedImage = formData.get('productImage')
      const isProductCreate = operation.spec.id === 'product-create'
      const isProductImageAdd = operation.spec.id === 'product-add-image'
      if ((isProductCreate || isProductImageAdd) && selectedImage instanceof File && selectedImage.size > 0) {
        const compressedImage = await compressProductImage(selectedImage)
        const upload = new FormData()
        upload.append('file', compressedImage)
        const uploadedImage = await apiRequest<{ url: string }>('/storage/upload?folder=products', {
          method: 'POST',
          body: upload,
        })
        if (!uploadedImage.url) throw new Error('The image upload did not return a URL.')
        if (isProductCreate) {
          const additionalImageUrls = Array.isArray(body.imageUrls) ? body.imageUrls : []
          body.imageUrls = [uploadedImage.url, ...additionalImageUrls]
        } else {
          body.imageUrl = uploadedImage.url
        }
      }
      if (isProductImageAdd && (typeof body.imageUrl !== 'string' || !body.imageUrl.trim())) {
        throw new Error('Enter an image URL or upload an image.')
      }
      if (operation.spec.id === 'user-create' && body.role === 'buyer' && !body.companyId) {
        throw new Error('A buyer account must be linked to an existing buyer company UUID.')
      }
      if (operation.spec.id === 'user-create' && body.role === 'supplier' && !body.supplierId) {
        throw new Error('A supplier account must be linked to an existing supplier UUID.')
      }
      if (Object.keys(body).length === 0 && !operation.spec.wrapKey) {
        throw new Error('Enter at least one field before submitting.')
      }
      await submitOperation(operation.spec, operation.record, body)
    } catch (cause) {
      const formError = cause instanceof Error ? cause.message : 'The request could not be submitted.'
      setOperationError(formError)
    }
  }

  const [operationError, setOperationError] = useState('')
  const startOperation = (spec: OperationSpec, record?: RecordItem) => {
    if (!canRunOperation(spec, record)) return
    setOperationError('')
    setOperation({ spec, record })
  }
  const handleDownload = async (endpoint: string, filename: string) => {
    setTransferBusy(filename)
    setNotice('')
    try {
      await downloadFile(endpoint, filename)
      setNotice(`${filename} downloaded.`)
      setNoticeError(false)
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'The download could not be completed.')
      setNoticeError(true)
    } finally {
      setTransferBusy('')
    }
  }
  const handleUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || !upload) return
    const payload = new FormData()
    payload.append('file', file)
    setTransferBusy('upload')
    setNotice('')
    try {
      const result = await apiRequest<{
        count?: number
        imagesLinked?: number
        missingImageSkus?: string[]
        imageLookupSkipped?: boolean
      }>(upload.endpoint, { method: 'POST', body: payload })
      const messages = [`Imported ${result.count ?? 0} products.`]
      if (result.imageLookupSkipped) {
        messages.push('Cloudinary image lookup was skipped because Cloudinary is not configured.')
      } else {
        messages.push(`${result.imagesLinked ?? 0} Cloudinary images linked.`)
        const missingSkus = result.missingImageSkus ?? []
        if (missingSkus.length > 0) {
          const shownSkus = missingSkus.slice(0, 5).join(', ')
          const remaining = missingSkus.length > 5 ? ` and ${missingSkus.length - 5} more` : ''
          messages.push(`No matching Cloudinary image found for: ${shownSkus}${remaining}.`)
        }
      }
      setNotice(messages.join(' '))
      setNoticeError(Boolean(result.imageLookupSkipped || result.missingImageSkus?.length))
      setReload((value) => value + 1)
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'The import could not be completed.')
      setNoticeError(true)
    } finally {
      setTransferBusy('')
    }
  }

  return (
    <section className="content-area resource-content">
      <div className="resource-heading">
        <div>
          <div className="date-label">{role === 'buyer' ? 'BUYER WORKSPACE / RECORDS' : 'VPS WORKSPACE / RECORDS'}</div>
          <h1>{resource.label}</h1>
          <p className="page-subtitle">{resource.description}.</p>
        </div>
        <div className="resource-heading-actions">
          {createOperations.map((spec) => <button className="primary-button compact-primary" type="button" key={spec.id} onClick={() => startOperation(spec)}><SiteIcon name="add" size={17} /> {spec.label}</button>)}
          {upload && <label className="secondary-button upload-button">{transferBusy === 'upload' ? 'Importing…' : upload.label}<input type="file" accept={upload.accept} onChange={(event) => void handleUpload(event)} disabled={Boolean(transferBusy)} /></label>}
          {downloads.map((item) => <button className="secondary-button" type="button" key={item.filename} onClick={() => void handleDownload(item.endpoint, item.filename)} disabled={Boolean(transferBusy)}>{transferBusy === item.filename ? 'Preparing…' : item.label}</button>)}
          <button className="secondary-button" type="button" onClick={refresh} disabled={loading}><span className={loading ? 'rotate' : ''}><SiteIcon name="refresh" size={16} /></span> Refresh</button>
        </div>
      </div>
      {notice && <div className={`success-notice ${noticeError ? 'notice-error' : ''}`} role={noticeError ? 'alert' : 'status'}><span>{noticeError ? '!' : '✓'}</span>{notice}<button type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
      <section className="panel records-panel">
        <div className="records-toolbar">
          <div><h2>{resource.id === 'buyer-profile' ? 'Company profile' : `All ${resource.label.toLowerCase()}`}</h2><span className="records-count">{data.total === undefined ? `${items.length} records shown` : `${data.total} records`}</span></div>
          <label className="search-box"><SiteIcon name="search" size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${resource.label.toLowerCase()}…`} /></label>
        </div>
        {error ? (
          <div className="empty-state error-state"><div className="empty-icon">!</div><strong>Couldn’t load {resource.label.toLowerCase()}</strong><p>{error}</p><button className="secondary-button" type="button" onClick={refresh}>Try again</button></div>
        ) : loading ? (
          <div className="table-loading"><span className="loader" />Loading records…</div>
        ) : items.length === 0 ? (
          <div className="empty-state"><div className="empty-icon"><SiteIcon name={search ? 'search' : 'grid'} size={20} /></div><strong>{search ? 'No matching records' : `No ${resource.label.toLowerCase()} yet`}</strong><p>{search ? 'Try a different search term.' : 'Records will appear here when they are available to your account.'}</p></div>
        ) : (
          <div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{humanize(column)}</th>)}{hasRowActions && <th className="actions-heading">Actions</th>}</tr></thead><tbody>
            {items.map((item, index) => (
              <tr key={String(getIdentifier(item) ?? index)}>
                {columns.map((column) => <td key={column}>{renderCell(item[column])}</td>)}
                {hasRowActions && <td className="table-actions">
                  {resource.detailPath && <button className="text-action" type="button" onClick={() => void openDetails(item)}>Details</button>}
                  {!(role === 'admin' && item.role === 'super_admin') && availableOperations.map((spec) => <button className="text-action" type="button" key={spec.id} onClick={() => spec.fields?.length ? startOperation(spec, item) : void runOperation(spec, item)}>{spec.label}</button>)}
                </td>}
              </tr>
            ))}
          </tbody></table></div>
        )}
        {resource.pagination !== false && <div className="records-pagination"><span>Page {page}{totalPages > 1 ? ` of ${totalPages}` : ''}</span><div><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page === 1 || loading}><SiteIcon name="arrowLeft" size={14} /> Previous</button><button type="button" onClick={() => setPage((value) => value + 1)} disabled={loading || (data.total !== undefined ? page >= totalPages : data.items.length < 10)}>Next <SiteIcon name="arrowRight" size={14} /></button></div></div>}
      </section>
      <footer className="page-footer"><span>VPS OPERATIONS</span><span>{role === 'buyer' ? 'Your account can access its own records.' : 'Read and write access is enforced by the backend.'}</span><span>Times shown in your local timezone</span></footer>

      {operation && <OperationDialog state={operation} role={role} error={operationError} onClose={() => setOperation(null)} onSubmit={handleOperationSubmit} />}
      {(detail || detailBusy || detailError) && (
        <RecordDetailsDialog
          label={resource.label}
          record={detail}
          loading={detailBusy}
          error={detailError}
          onClose={() => { setDetail(null); setDetailError('') }}
        />
      )}
    </section>
  )
}
