import { CircleCheck, Clock3, MapPin, Route } from 'lucide-react'
import type { ScenarioState } from '../scenario/state'
import { distance } from './format'

export function PlanMetrics({ state }: { state: ScenarioState }) {
  const { plan, requests } = state
  const planned = plan?.routes.reduce((sum, route) => sum + route.stops.length, 0)
  const metrics = [
    { label: 'Planned deliveries', value: planned, icon: MapPin, tone: 'green' },
    { label: 'Completed deliveries', value: requests.filter((request) => request.completed).length, icon: CircleCheck, tone: 'teal' },
    { label: 'Unserved requests', value: plan?.unserved.length, icon: Clock3, tone: 'amber' },
    { label: 'Planned distance', value: plan ? distance(plan.meters) : undefined, icon: Route, tone: 'indigo' },
  ]

  return (
    <dl className="metrics" aria-label="Dispatch metrics">
      {metrics.map(({ label, value, icon: Icon, tone }) => (
        <div className="metric panel" key={label}>
          <span className={`metric-icon tone-${tone}`} aria-hidden="true"><Icon size={19} strokeWidth={1.8} /></span>
          <dt>{label}</dt>
          <dd>{value ?? <span aria-label="No plan yet">—</span>}</dd>
        </div>
      ))}
    </dl>
  )
}
