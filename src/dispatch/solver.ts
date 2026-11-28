import { makePathFinder } from './shortestPaths.ts'
import { priorities, type DeliveryRequest, type DispatchPlan, type PlanStop, type RoadNetwork, type Van, type VanRoute } from './types.ts'

interface Candidate {
  route: VanRoute
  served: Set<string>
}

function routesForVan(van: Van, pending: DeliveryRequest[], findPath: ReturnType<typeof makePathFinder>) {
  const shortestBySubset = new Map<string, Candidate>()
  const shortestByEnd = new Map<string, Map<string, number>>()

  function visit(nodeId: string, kitsLeft: number, stops: PlanStop[], meters: number, served: Set<string>) {
    const key = JSON.stringify([...served].sort())
    // The same subset and endpoint have the same load and remaining choices.
    const endDistances = shortestByEnd.get(key) ?? new Map<string, number>()
    if (meters >= (endDistances.get(nodeId) ?? Infinity)) return
    endDistances.set(nodeId, meters)
    shortestByEnd.set(key, endDistances)

    const best = shortestBySubset.get(key)
    // Preserve the first order encountered in stable request ID order on a distance tie.
    if (!best || meters < best.route.meters) {
      shortestBySubset.set(key, { route: { vanId: van.id, stops, meters }, served })
    }

    for (const request of pending) {
      if (served.has(request.id) || request.kits > kitsLeft) continue
      const leg = findPath(nodeId, request.nodeId)
      if (!leg) continue
      visit(request.nodeId, kitsLeft - request.kits,
        [...stops, { ...leg, requestId: request.id, kits: request.kits }],
        meters + leg.meters, new Set([...served, request.id]))
    }
  }

  visit(van.nodeId, van.kits, [], 0, new Set())
  return [...shortestBySubset.values()]
}

function wins(score: number[], current: number[]) {
  const firstDifference = score.findIndex((value, index) => value !== current[index])
  return firstDifference !== -1 && score[firstDifference] > current[firstDifference]
}

export function solveDispatch(
  network: RoadNetwork,
  vans: readonly Van[],
  requests: readonly DeliveryRequest[],
  closedSegments: readonly string[] = [],
): DispatchPlan {
  const pending = requests.filter((request) => !request.completed)
    .sort((a, b) => a.id.localeCompare(b.id, 'en'))
  const orderedVans = [...vans].sort((a, b) => a.id.localeCompare(b.id, 'en'))
  const findPath = makePathFinder(network, closedSegments)
  const candidates = orderedVans.map((van) => routesForVan(van, pending, findPath))
  let bestScore = [-1, -1, -1, -Infinity]
  let bestRoutes: VanRoute[] = []
  let bestServed = new Set<string>()

  function combine(index: number, routes: VanRoute[], served: Set<string>, meters: number) {
    if (index === candidates.length) {
      const counts = priorities.map((priority) =>
        pending.filter((request) => request.priority === priority && served.has(request.id)).length)
      const score = [...counts, -meters]
      if (wins(score, bestScore)) {
        bestScore = score
        bestRoutes = routes
        bestServed = served
      }
      return
    }
    for (const option of candidates[index]) {
      if ([...option.served].some((id) => served.has(id))) continue
      combine(index + 1, [...routes, option.route], new Set([...served, ...option.served]), meters + option.route.meters)
    }
  }

  combine(0, [], new Set(), 0)

  const unserved: DispatchPlan['unserved'] = pending
    .filter((request) => !bestServed.has(request.id))
    .map((request) => {
      const reachableVans = orderedVans.filter((van) => findPath(van.nodeId, request.nodeId))
      if (!reachableVans.length) return { requestId: request.id, reason: 'unreachable' }
      if (!reachableVans.some((van) => van.kits >= request.kits)) return { requestId: request.id, reason: 'stock' }
      return { requestId: request.id, reason: 'deferred' }
    })

  return { routes: bestRoutes, unserved, meters: bestRoutes.reduce((sum, route) => sum + route.meters, 0) }
}
