import { GitCompareArrows } from 'lucide-react'
import type { ScenarioState } from '../scenario/state'
import { distance, reasonLabels, signedDistance } from './format'
import { routeLabels } from './VanPlans'

interface ComparisonRow {
  label: string
  before: string
  after: string
  delta?: number
  pathChanged?: boolean
}

export function Comparison({ state }: { state: ScenarioState }) {
  const comparison = state.comparison
  if (!comparison) return null
  const { before, after } = comparison
  const delta = after.meters - before.meters
  const unserved = (plan: typeof before) => plan.unserved.map(({ requestId, reason }) =>
    `${state.requests.find((request) => request.id === requestId)?.label ?? requestId} · ${reasonLabels[reason]}`).join(', ') || 'None'
  const edgeOrder = (plan: typeof before, vanId: string) =>
    plan.routes.find((route) => route.vanId === vanId)?.stops.flatMap((stop) => stop.edgeIds).join(',')
  const rows: ComparisonRow[] = [
    { label: 'Remaining distance', before: distance(before.meters), after: distance(after.meters), delta },
    ...state.vans.map((van) => ({
      label: van.label, before: routeLabels(before, van.id, state), after: routeLabels(after, van.id, state),
      pathChanged: edgeOrder(before, van.id) !== edgeOrder(after, van.id),
    })),
    { label: 'Unserved requests', before: unserved(before), after: unserved(after) },
  ]

  return (
    <section className="panel comparison" aria-labelledby="comparison-title">
      <header className="section-heading">
        <span className="section-icon"><GitCompareArrows size={19} aria-hidden="true" /></span>
        <div>
          <h2 id="comparison-title">{comparison.kind === 'reassignment' ? 'Reassignment comparison' : 'Replan comparison'}</h2>
          <p>Both plans start from the same van locations and onboard stock.</p>
        </div>
      </header>
      <table>
        <thead><tr><th scope="col">Measure</th><th scope="col">Previous plan</th><th scope="col">Revised plan</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className={row.before !== row.after || row.pathChanged ? 'changed' : undefined}>
              <th scope="row">{row.label}</th><td>{row.before}</td><td>{row.after}
                {row.pathChanged && row.before === row.after && <span className="distance-change">Road path changed</span>}
                {row.delta !== undefined && row.delta !== 0 &&
                  <span className="distance-change">{signedDistance(row.delta)}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
