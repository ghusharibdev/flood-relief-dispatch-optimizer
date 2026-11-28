import type { ScenarioDefinition } from '../scenario/definition'
import type { ScenarioState } from '../scenario/state'
import { distance } from './format'

export function DriverSheets({ definition, state }: { definition: ScenarioDefinition; state: ScenarioState }) {
  if (state.stale || !state.plan) return null
  const { network } = definition
  const plan = state.plan

  return (
    <div className="driver-sheets">
      {state.vans.map((van) => {
        const route = plan.routes.find((item) => item.vanId === van.id)
        if (!route?.stops.length) return null
        const start = network.nodes.find((node) => node.id === van.nodeId)
        const kitsToDeliver = route.stops.reduce((sum, stop) => sum + stop.kits, 0)
        return (
          <section className="driver-sheet" key={van.id}>
            <header>
              <p>Relief Dispatch · {definition.label}</p>
              <h1>{van.label} driver sheet</h1>
              <p>Simulated deliveries, van load, and road closures</p>
            </header>
            <dl className="driver-facts">
              <div><dt>Start</dt><dd>{start?.label}</dd></div>
              <div><dt>Onboard</dt><dd>{van.kits} kits</dd></div>
              <div><dt>To deliver</dt><dd>{kitsToDeliver} kits</dd></div>
              <div><dt>Remaining distance</dt><dd>{distance(route.meters)}</dd></div>
            </dl>
            <table>
              <thead><tr><th scope="col">Stop</th><th scope="col">Delivery site</th><th scope="col">Kits</th><th scope="col">Leg</th></tr></thead>
              <tbody>{route.stops.map((stop, index) => {
                const request = state.requests.find((item) => item.id === stop.requestId)
                const node = network.nodes.find((item) => item.id === request?.nodeId)
                return (
                  <tr key={stop.requestId}>
                    <td>{index + 1}</td>
                    <th scope="row">
                      {request?.label}
                      {node && node.label !== request?.label && <span className="driver-location">{node.label}</span>}
                    </th>
                    <td>{stop.kits}</td><td>{distance(stop.meters)}</td>
                  </tr>
                )
              })}</tbody>
            </table>
            {state.closedSegments.length > 0 && <p className="driver-closures">Simulated closures · {
              state.closedSegments.map((id) => network.segments.find((segment) => segment.id === id)?.label ?? id).join(', ')
            }</p>}
            {definition.attribution && <p className="driver-closures">Road data · {definition.attribution.label} · {definition.attribution.url}</p>}
          </section>
        )
      })}
    </div>
  )
}
