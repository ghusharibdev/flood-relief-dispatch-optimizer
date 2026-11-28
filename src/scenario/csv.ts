import { priorities, type DeliveryRequest, type Priority, type RoadNetwork } from '../dispatch/types.ts'
import { maxPendingRequests, maxRequestLabelLength, requestLabelKey, validKitQuantity, type RequestDraft } from './requests.ts'

interface CsvRecord {
  line: number
  fields: string[]
}

export interface CsvPreviewRow {
  line: number
  siteId: string
  label: string
  kits: string
  priority: string
  errors: string[]
  draft?: RequestDraft
}

export interface CsvPreview {
  rows: CsvPreviewRow[]
  error?: string
}

const header = 'site_id,label,kits,priority'
export const maxCsvSize = 64 * 1024
const maxRowsToPreview = 50

function parseCsv(source: string): { records: CsvRecord[]; error?: string } {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const records: CsvRecord[] = []
  let line = 1
  let recordLine = 1
  let field = ''
  let fields: string[] = []
  let mode: 'start' | 'plain' | 'quoted' | 'closed' = 'start'

  function finishRecord() {
    if (fields.length > 0 || field.trim()) records.push({ line: recordLine, fields: [...fields, field] })
    fields = []
    field = ''
  }

  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (mode === 'quoted') {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index++
      } else if (character === '"') {
        mode = 'closed'
      } else {
        field += character
        if (character === '\n') line++
      }
    } else if (character === ',' || character === '\n') {
      if (character === ',') {
        fields.push(field)
        field = ''
      } else {
        finishRecord()
        recordLine = ++line
      }
      mode = 'start'
    } else if (character === '"' && mode === 'start') {
      mode = 'quoted'
    } else if (mode === 'closed' || character === '"') {
      return { records, error: `Line ${line}: invalid quotes. Quote the entire field and double any quote inside it.` }
    } else {
      field += character
      mode = 'plain'
    }
  }
  if (mode === 'quoted') return { records, error: `Line ${recordLine}: close the quoted field.` }
  finishRecord()
  return { records }
}

export function previewRequestsCsv(source: string, network: RoadNetwork, requests: DeliveryRequest[]): CsvPreview {
  if (source.length > maxCsvSize || new TextEncoder().encode(source).length > maxCsvSize) {
    return { rows: [], error: 'Use a CSV file no larger than 64 KB.' }
  }
  const parsed = parseCsv(source)
  const [first, ...records] = parsed.records
  if (!first || first.fields.map((field) => field.trim().toLowerCase()).join(',') !== header) {
    return { rows: [], error: parsed.error ?? 'Use the template header: site_id, label, kits, priority.' }
  }
  if (!records.length) return { rows: [], error: parsed.error ?? 'Add at least one request row.' }
  if (records.length > maxRowsToPreview) return { rows: [], error: `Use at most ${maxRowsToPreview} rows per file.` }

  const sites = new Set(network.nodes.map((node) => node.id))
  const labels = new Set(requests.map((request) => requestLabelKey(request.label)))
  let available = maxPendingRequests - requests.filter((request) => !request.completed).length
  const rows = records.map(({ line, fields }): CsvPreviewRow => {
    const [siteId = '', label = '', kits = '', priorityText = ''] = fields.map((field) => field.trim())
    const priority = priorityText.toLowerCase() as Priority
    const errors: string[] = []
    if (fields.length !== 4) errors.push('Expected four fields.')
    if (!sites.has(siteId)) errors.push('Use a site ID from this road network.')
    if (!label || label.length > maxRequestLabelLength) errors.push(`Enter a label of 1–${maxRequestLabelLength} characters.`)
    else if (labels.has(requestLabelKey(label))) errors.push('This request label is already in use.')
    if (!/^\d+$/.test(kits) || !validKitQuantity(Number(kits))) errors.push('Kits must be a positive whole number.')
    if (!priorities.includes(priority)) errors.push('Priority must be high, medium, or low.')
    if (!errors.length && available <= 0) errors.push(`This scenario allows ${maxPendingRequests} pending requests.`)
    const row: CsvPreviewRow = { line, siteId, label, kits, priority: priorityText, errors }
    if (!errors.length) {
      row.draft = { label, nodeId: siteId, kits: Number(kits), priority }
      labels.add(requestLabelKey(label))
      available--
    }
    return row
  })
  return { rows, error: parsed.error }
}

export function requestsCsvTemplate(siteId: string) {
  return `${header}\r\n"${siteId.replaceAll('"', '""')}",Extra relief request,2,medium\r\n`
}
