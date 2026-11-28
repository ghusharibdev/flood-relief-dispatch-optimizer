import { ArrowLeftRight, Check, Pencil, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { reassignRequest } from '../dispatch/reassignment'
import { priorities, type DeliveryRequest, type Priority, type RoadNetwork } from '../dispatch/types'
import { validKitQuantity, type ScenarioAction, type ScenarioState } from '../scenario/state'
import { reasonLabels } from './format'

type EditAction = Extract<ScenarioAction, { type: 'edit' }>
type ReassignAction = Extract<ScenarioAction, { type: 'reassign' }>

function RequestEditor({ request, onSave, onCancel }: {
  request: DeliveryRequest
  onSave: (action: EditAction) => void
  onCancel: () => void
}) {
  const [quantity, setQuantity] = useState(String(request.kits))
  const [priority, setPriority] = useState(request.priority)
  const [invalid, setInvalid] = useState(false)
  const quantityId = `quantity-${request.id}`

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const kits = Number(quantity)
    if (!validKitQuantity(kits)) {
      setInvalid(true)
      return
    }
    onSave({ type: 'edit', requestId: request.id, kits, priority })
  }

  return (
    <form className="request-editor" noValidate onSubmit={submit}>
      <label htmlFor={quantityId}>Kits
        <input id={quantityId} type="number" inputMode="numeric" min="1" step="1" required value={quantity}
          aria-invalid={invalid} aria-describedby={invalid ? `error-${request.id}` : undefined}
          onChange={(event) => { setQuantity(event.target.value); setInvalid(false) }} />
      </label>
      <label htmlFor={`priority-${request.id}`}>Priority
        <select id={`priority-${request.id}`} value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>
          {priorities.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </label>
      {invalid && <p className="field-error" id={`error-${request.id}`} role="alert">Enter a positive whole number of kits.</p>}
      <div className="editor-actions">
        <button className="button button-quiet" type="button" onClick={onCancel}>Cancel</button>
        <button className="button button-secondary" type="submit">Save request</button>
      </div>
    </form>
  )
}

function ReassignmentEditor({ request, state, network, assignedVanId, onSave, onCancel }: {
  request: DeliveryRequest
  state: ScenarioState
  network: RoadNetwork
  assignedVanId?: string
  onSave: (action: ReassignAction) => void
  onCancel: () => void
}) {
  const [vanId, setVanId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputId = `assign-van-${request.id}`

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!state.plan || state.stale) return
    const result = reassignRequest(network, state.vans, state.requests, state.closedSegments, state.plan, request.id, vanId)
    if (!result.plan) {
      setError(result.error)
      return
    }
    onSave({ type: 'reassign', requestId: request.id, vanId })
  }

  return (
    <form className="request-editor reassignment-editor" onSubmit={submit}>
      <label htmlFor={inputId}>Assign {request.label} to
        <select id={inputId} value={vanId} required aria-invalid={Boolean(error)}
          aria-describedby={error ? `assign-error-${request.id}` : undefined}
          onChange={(event) => { setVanId(event.target.value); setError(null) }}>
          <option value="">Choose a van</option>
          {state.vans.filter((van) => van.id !== assignedVanId).map((van) =>
            <option key={van.id} value={van.id}>{van.label} · {van.kits} kits onboard</option>)}
        </select>
      </label>
      {error && <p className="field-error" id={`assign-error-${request.id}`} role="alert">{error}</p>}
      <div className="editor-actions">
        <button className="button button-quiet" type="button" onClick={onCancel}>Cancel</button>
        <button className="button button-secondary" type="submit">Apply assignment</button>
      </div>
    </form>
  )
}

export function Requests({ state, network, onEdit, onReassign }: {
  state: ScenarioState
  network: RoadNetwork
  onEdit: (action: EditAction) => void
  onReassign: (action: ReassignAction) => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [assigning, setAssigning] = useState<string | null>(null)
  const activePlan = state.stale ? null : state.plan

  function closeEditor(requestId: string) {
    setEditing(null)
    requestAnimationFrame(() => document.getElementById(`edit-${requestId}`)?.focus())
  }

  function closeAssignment(requestId: string) {
    setAssigning(null)
    requestAnimationFrame(() => document.getElementById(`assign-${requestId}`)?.focus())
  }

  return (
    <ul className="request-list">
      {state.requests.map((request) => {
        const assignment = activePlan?.routes.find((route) => route.stops.some((stop) => stop.requestId === request.id))
        const van = state.vans.find((item) => item.id === assignment?.vanId)
        const unserved = activePlan?.unserved.find((item) => item.requestId === request.id)
        return (
          <li className="request-item" key={request.id}>
            <div className="request-row">
              <div>
                <div className="request-title">
                  <h3>{request.label}</h3><span className={`priority priority-${request.priority}`}>{request.priority}</span>
                </div>
                <div className={`request-status ${unserved ? 'is-unserved' : ''}`}>
                  {request.completed ? <><Check size={15} aria-hidden="true" />Completed</> :
                    unserved ? reasonLabels[unserved.reason] : van ? `Assigned to ${van.label}` : 'Awaiting plan'}
                </div>
              </div>
              <span className="request-quantity">{request.kits} kits</span>
              {!request.completed && <div className="request-actions">
                {activePlan && <button className="icon-button edit-button" id={`assign-${request.id}`} type="button"
                  aria-label={`Assign ${request.label} manually`} title="Assign manually"
                  aria-expanded={assigning === request.id}
                  onClick={() => { setEditing(null); setAssigning(assigning === request.id ? null : request.id) }}>
                  <ArrowLeftRight size={16} aria-hidden="true" />
                </button>}
                <button className="icon-button edit-button" id={`edit-${request.id}`} type="button"
                  aria-label={editing === request.id ? `Close editor for ${request.label}` : `Edit ${request.label}`}
                  title="Edit request" aria-expanded={editing === request.id}
                  onClick={() => { setAssigning(null); setEditing(editing === request.id ? null : request.id) }}>
                  {editing === request.id ? <X size={16} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
                </button>
              </div>}
            </div>
            {editing === request.id && <RequestEditor request={request} onCancel={() => closeEditor(request.id)}
              onSave={(action) => { onEdit(action); closeEditor(request.id) }} />}
            {assigning === request.id && activePlan && !request.completed &&
              <ReassignmentEditor request={request} state={state} network={network} assignedVanId={van?.id}
                onCancel={() => closeAssignment(request.id)} onSave={(action) => { onReassign(action); closeAssignment(request.id) }} />}
          </li>
        )
      })}
    </ul>
  )
}
