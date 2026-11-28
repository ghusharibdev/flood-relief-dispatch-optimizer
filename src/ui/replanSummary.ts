import type { ScenarioState } from '../scenario/state'
import { signedDistance } from './format'

export function replanSummary(state: ScenarioState) {
  const { comparison } = state
  if (!comparison || comparison.kind === 'reassignment' || state.stale) return null

  const changed = state.vans.flatMap((van) => {
    const before = comparison.before.routes.find((route) => route.vanId === van.id)?.stops ?? []
    const after = comparison.after.routes.find((route) => route.vanId === van.id)?.stops ?? []
    const orderChanged = before.length !== after.length || before.some((stop, index) => stop.requestId !== after[index]?.requestId)
    return orderChanged ? [{ van: van.label, stops: after }] : []
  })

  let message = 'Routes replanned'
  if (changed.length > 1) message = `Stops changed for ${changed.length} vans`
  if (changed.length === 1) {
    const { van, stops } = changed[0]
    const labels = stops.map((stop) => {
      const label = state.requests.find((request) => request.id === stop.requestId)?.label ?? stop.requestId
      return label.replace(/^Site ([A-Z])$/, '$1')
    })
    if (labels.length === 2) message = `${van} now visits ${labels[0]} before ${labels[1]}`
    else if (labels.length === 1) message = `${van} now visits ${labels[0]}`
    else if (labels.length === 0) message = `${van} has no remaining stops`
    else message = `${van}’s stops changed`
  }

  const delta = comparison.after.meters - comparison.before.meters
  return { message, distance: delta === 0 ? 'Same remaining distance' : `${signedDistance(delta)} remaining` }
}
