import { solveDispatch } from './solver.ts'
import type { DeliveryRequest, DispatchPlan, RoadNetwork, Van } from './types'

type ReassignmentResult = { plan: DispatchPlan; error?: never } | { plan?: never; error: string }

export function reassignRequest(
  network: RoadNetwork,
  vans: Van[],
  requests: DeliveryRequest[],
  closedSegments: string[],
  plan: DispatchPlan,
  requestId: string,
  targetVanId: string,
): ReassignmentResult {
  const request = requests.find((item) => item.id === requestId && !item.completed)
  const target = vans.find((van) => van.id === targetVanId)
  const targetRoute = plan.routes.find((route) => route.vanId === targetVanId)
  const sourceRoute = plan.routes.find((route) => route.stops.some((stop) => stop.requestId === requestId))
  if (!request || !target || !targetRoute) return { error: 'Choose a pending request and a van from the current plan.' }
  if (sourceRoute?.vanId === targetVanId) return { error: `This request is already assigned to ${target.label}.` }

  const assignedKits = targetRoute.stops.reduce((sum, stop) => sum + stop.kits, 0)
  const availableKits = target.kits - assignedKits
  if (request.kits > availableKits) {
    const requiredKits = assignedKits + request.kits
    return { error: Number.isSafeInteger(requiredKits)
      ? `${target.label} needs ${requiredKits} kits for these stops and has ${target.kits} onboard.`
      : `${target.label} has too few kits for this request after its assigned stops.` }
  }

  const targetIds = new Set([...targetRoute.stops.map((stop) => stop.requestId), requestId])
  const targetRequests = requests.filter((item) => targetIds.has(item.id))
  const revisedTarget = solveDispatch(network, [target], targetRequests, closedSegments).routes[0]
  if (revisedTarget.stops.length !== targetRequests.length) {
    return { error: `${target.label} cannot reach all of these stops in one route on the open roads.` }
  }

  const revisedRoutes = plan.routes.map((route) => {
    if (route === targetRoute) return revisedTarget
    if (route !== sourceRoute) return route
    const source = vans.find((van) => van.id === route.vanId)!
    const remaining = new Set(route.stops.filter((stop) => stop.requestId !== requestId).map((stop) => stop.requestId))
    return solveDispatch(network, [source], requests.filter((item) => remaining.has(item.id)), closedSegments).routes[0]
  })

  return {
    plan: {
      routes: revisedRoutes,
      meters: revisedRoutes.reduce((sum, route) => sum + route.meters, 0),
      unserved: plan.unserved.filter((item) => item.requestId !== requestId),
    },
  }
}
