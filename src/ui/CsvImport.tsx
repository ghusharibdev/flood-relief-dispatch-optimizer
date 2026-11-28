import { FileUp } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type { DeliveryRequest, RoadNetwork } from '../dispatch/types'
import { maxCsvSize, previewRequestsCsv, requestsCsvTemplate } from '../scenario/csv'
import { maxPendingRequests, type RequestDraft } from '../scenario/requests'

export function CsvImport({ network, requests, onImport }: {
  network: RoadNetwork
  requests: DeliveryRequest[]
  onImport: (drafts: RequestDraft[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [source, setSource] = useState('')
  const [previewed, setPreviewed] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const readVersion = useRef(0)
  const toggle = useRef<HTMLButtonElement>(null)
  const preview = previewed ? previewRequestsCsv(source, network, requests) : null
  const sites = new Map(network.nodes.map((node) => [node.id, node.label]))
  const sampleSites = [...new Set(requests.map((request) => request.nodeId))]
  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(requestsCsvTemplate(sampleSites[0] ?? network.nodes[0].id))}`
  const available = maxPendingRequests - requests.filter((request) => !request.completed).length

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    const version = ++readVersion.current
    setFileError(null)
    setPreviewed(false)
    setSource('')
    if (file.size > maxCsvSize) {
      setFileError('Use a CSV file no larger than 64 KB.')
      return
    }
    try {
      const text = await file.text()
      if (version === readVersion.current) setSource(text)
    } catch {
      if (version === readVersion.current) setFileError('Could not read the file. Choose it again or paste the CSV.')
    }
  }

  function showPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPreviewed(true)
    setFileError(null)
  }

  function commit() {
    if (!preview || preview.error) return
    const drafts = preview.rows.flatMap((row) => row.draft ? [row.draft] : [])
    if (!drafts.length || drafts.length !== preview.rows.length) return
    onImport(drafts)
    setSource('')
    setPreviewed(false)
    setOpen(false)
    toggle.current?.focus()
  }

  return (
    <div className="csv-import">
      <button type="button" className="button button-secondary" ref={toggle} aria-expanded={open}
        aria-controls={open ? 'csv-import-panel' : undefined} onClick={() => {
          readVersion.current++
          setOpen(!open)
        }}>
        <FileUp size={16} aria-hidden="true" /> Import CSV
      </button>
      {open && (
        <section id="csv-import-panel" className="csv-panel" aria-label="Import delivery requests">
          <p>{available > 0 ? `Space for ${available} more pending ${available === 1 ? 'request' : 'requests'}.` :
            'Complete a delivery to make room for another request.'}</p>
          <a href={template} download="relief-requests-template.csv">Download CSV template</a>
          <details>
            <summary>Sample site IDs</summary>
            <ul>{sampleSites.map((id) => <li key={id}><code>{id}</code> · {sites.get(id)}</li>)}</ul>
          </details>
          <form onSubmit={showPreview}>
            <label htmlFor="csv-file">Choose a CSV file</label>
            <input id="csv-file" type="file" accept=".csv,text/csv" onChange={(event) => { void readFile(event) }} />
            <label htmlFor="csv-text">CSV contents</label>
            <textarea id="csv-text" rows={4} value={source} placeholder="site_id,label,kits,priority"
              onChange={(event) => {
                readVersion.current++
                setSource(event.target.value)
                setPreviewed(false)
                setFileError(null)
              }} />
            <button className="button button-secondary" type="submit">Preview import</button>
          </form>
          {fileError && <p className="field-error" role="alert">{fileError}</p>}
          {preview?.error && <p className="field-error" role="alert">{preview.error}</p>}
          {preview && preview.rows.length > 0 && (
            <div className="csv-preview" aria-label="CSV preview">
              <ul>{preview.rows.map((row) => (
                <li key={row.line} className={row.errors.length ? 'csv-invalid' : undefined}>
                  <strong>Line {row.line} · {row.label || 'Missing label'}</strong>
                  <p>{sites.get(row.siteId) ?? (row.siteId || 'Missing site')} · {row.kits || '—'} kits · {row.priority || '—'}</p>
                  {row.errors.length > 0 && <p className="field-error">{row.errors.join(' ')}</p>}
                </li>
              ))}</ul>
              <button type="button" className="button button-secondary"
                disabled={Boolean(preview.error) || preview.rows.some((row) => row.errors.length > 0)} onClick={commit}>
                Import {preview.rows.length} {preview.rows.length === 1 ? 'request' : 'requests'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
