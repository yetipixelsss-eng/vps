import type { RecordItem } from '../utils/records'

export default function RecordDetailsDialog({
  label,
  record,
  loading,
  error,
  onClose,
}: {
  label: string
  record: RecordItem | null
  loading: boolean
  error: string
  onClose: () => void
}) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="modal-card detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="modal-heading">
          <div><div className="panel-kicker">RECORD DETAILS</div><h2 id="detail-title">{label} record</h2></div>
          <button className="modal-close" type="button" aria-label="Close details" onClick={onClose}>×</button>
        </div>
        {loading
          ? <div className="table-loading"><span className="loader" />Loading record…</div>
          : error
            ? <div className="form-error" role="alert">{error}</div>
            : <pre className="detail-json">{JSON.stringify(record, null, 2)}</pre>}
        <div className="modal-footer"><button className="secondary-button" type="button" onClick={onClose}>Close</button></div>
      </section>
    </div>
  )
}
