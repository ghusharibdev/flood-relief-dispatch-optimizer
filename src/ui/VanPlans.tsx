import { Check, MapPin, Package, Printer, Truck } from 'lucide-react'
import type { DispatchPlan, RoadNetwork } from '../dispatch/types'
import type { ScenarioState } from '../scenario/state'
import { distance } from './format'

export function VanPlans({ network, state, onDeliver }: {
  network: RoadNetwork
  state: ScenarioState
  onDeliver: (vanId: string, requestId: string) => void
}) {
  return (
    <div className="van-list">
      {!state.plan && <p className="dispatch-hint">Generate a plan to assign delivery stops.</p>}
      {state.vans.map((van, index) => {
        const route = state.plan?.routes.find((item) => item.vanId === van.id)
        const next = route?.stops[0]
        const location = network.nodes.find((node) => node.id === van.nodeId)?.label
        return (
          <article className={`van-card van-${index % 2}`} key={van.id} aria-labelledby={`label-${van.id}`}>
            <div className="van-heading">
              <div className="van-icon"><Truck size={20} strokeWidth={1.8} aria-hidden="true" /></div>
              <h3 id={`label-${van.id}`}>{van.label}</h3>
              {route && <span className="van-distance">{distance(route.meters)}</span>}
            </div>
            <div className="van-facts">
              <span><MapPin size={15} aria-hidden="true" />{location}</span>
              <span><Package size={15} aria-hidden="true" /><strong>{van.kits}</strong> / {van.capacity} kits onboard</span>
            </div>
            {route && (next ? (
              <>
                <ol className="stops">
                  {route.stops.map((stop, position) => (
                    <li key={stop.requestId}>
                      <span className="stop-number" aria-hidden="true">{position + 1}</span>
                      <strong>{state.requests.find((request) => request.id === stop.requestId)?.label}</strong>
                      <span className="stop-stock">{stop.kits} kits</span>
                    </li>
                  ))}
                </ol>
                <button type="button" className="complete-button" disabled={state.stale}
                  aria-label={`Complete ${state.requests.find((item) => item.id === next.requestId)?.label} for ${van.label}`}
                  onClick={(event) => { if (event.detail <= 1) onDeliver(van.id, next.requestId) }}>
                  <Check size={16} aria-hidden="true" /> Complete {state.requests.find((item) => item.id === next.requestId)?.label}
                </button>
              </>
            ) : <p className="van-empty">No remaining stops.</p>)}
          </article>
        )
      })}
      {state.plan && !state.stale && state.plan.unserved.length > 0 &&
        <p className="dispatch-hint"><strong>{state.plan.unserved.length} unserved.</strong> See Requests for details.</p>}
      {state.plan && !state.stale && state.plan.routes.some((route) => route.stops.length > 0) &&
        <button type="button" className="button button-secondary print-button" onClick={() => window.print()}>
          <Printer size={16} aria-hidden="true" /> Print driver sheets
        </button>}
    </div>
  )
}

export function routeLabels(plan: DispatchPlan, vanId: string, state: ScenarioState) {
  return plan.routes.find((route) => route.vanId === vanId)?.stops.map((stop) =>
    state.requests.find((request) => request.id === stop.requestId)?.label ?? stop.requestId).join(' → ') || 'No stops'
}
