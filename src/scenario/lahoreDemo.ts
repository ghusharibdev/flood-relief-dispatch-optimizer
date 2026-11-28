import type { Coordinate, DispatchPlan, RoadNetwork, RoadNode } from '../dispatch/types'
import type { ScenarioDefinition } from './definition'
import { testScenario } from './fixture.ts'
import { groundMeters, lahoreCenter } from './osm.ts'
import { createScenario, scenarioReducer } from './state.ts'

function reachable(network: RoadNetwork, start: string, reverse: boolean) {
  const neighbors = new Map<string, string[]>()
  for (const edge of network.edges) {
    const [from, to] = reverse ? [edge.to, edge.from] : [edge.from, edge.to]
    const adjacent = neighbors.get(from) ?? []
    adjacent.push(to)
    neighbors.set(from, adjacent)
  }
  const visited = new Set([start])
  const queue = [start]
  for (const node of queue) {
    for (const next of neighbors.get(node) ?? []) {
      if (visited.has(next)) continue
      visited.add(next)
      queue.push(next)
    }
  }
  return visited
}

function nearest(nodes: RoadNode[], target: Coordinate) {
  return nodes.reduce<RoadNode | undefined>((best, node) =>
    !best || groundMeters(target, node.coordinate) < groundMeters(target, best.coordinate) ? node : best, undefined)
}

const routes = (plan: DispatchPlan) => plan.routes.map((route) => route.stops.map((stop) => stop.requestId))
const edges = (plan: DispatchPlan) => plan.routes.map((route) => route.stops.flatMap((stop) => stop.edgeIds))

export function buildLahoreDemo(network: RoadNetwork): ScenarioDefinition {
  const depot = nearest(network.nodes, lahoreCenter)
  if (!depot || groundMeters(depot.coordinate, lahoreCenter) > 150) {
    throw new Error('The extract has no drivable OSM node near Lakshmi Chowk.')
  }
  const out = reachable(network, depot.id, false)
  const back = reachable(network, depot.id, true)
  const connected = network.nodes.filter((node) => out.has(node.id) && back.has(node.id))
  const nodesById = new Map(network.nodes.map((node) => [node.id, node]))
  const edgesById = new Map(network.edges.map((edge) => [edge.id, edge]))
  let alternate: ScenarioDefinition | undefined

  for (const rotation of [0, 15, 30, 45]) {
    const sites: RoadNode[] = []
    for (let index = 0; index < 6; index++) {
      const angle = (rotation + index * 60) * Math.PI / 180
      const target: Coordinate = [lahoreCenter[0] + 0.0023 * Math.cos(angle), lahoreCenter[1] + 0.0018 * Math.sin(angle)]
      const choices = connected.filter((node) => [depot, ...sites].every((chosen) =>
        groundMeters(chosen.coordinate, node.coordinate) >= 75))
      const site = nearest(choices, target)
      if (site) sites.push(site)
    }
    if (sites.length !== 6) continue

    const definition: ScenarioDefinition = {
      id: 'lahore',
      label: 'Lakshmi Chowk, Lahore',
      network,
      attribution: { label: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright' },
      vans: testScenario.vans.map((van) => ({ ...van, nodeId: depot.id })),
      requests: testScenario.requests.map((request, index) => ({ ...request, nodeId: sites[index].id })),
    }
    const initial = scenarioReducer(createScenario(definition), { type: 'generate' }, definition)
    const firstRoute = initial.plan?.routes.find((route) => route.stops.length > 0)
    const firstStop = firstRoute?.stops[0]
    if (!firstRoute || !firstStop || !initial.plan) continue
    const delivered = scenarioReducer(initial, { type: 'deliver', vanId: firstRoute.vanId, requestId: firstStop.requestId }, definition)
    const before = delivered.plan!
    const candidates = new Set(edges(before).flat().map((id) => edgesById.get(id)!.segmentId))
    for (const segmentId of candidates) {
      const closed = scenarioReducer(delivered, { type: 'road', segmentId, closed: true }, definition)
      const after = scenarioReducer(closed, { type: 'generate' }, definition).plan!
      const sameService = after.unserved.map((item) => item.requestId).join(',') === before.unserved.map((item) => item.requestId).join(',')
      if (!sameService || after.meters <= before.meters || JSON.stringify(edges(after)) === JSON.stringify(edges(before))) continue
      const marked = indexDemoLocations(definition, depot, sites, nodesById)
      marked.demo = {
        segmentId,
        vanId: firstRoute.vanId,
        requestId: firstStop.requestId,
        initialMeters: initial.plan.meters,
        beforeMeters: before.meters,
        afterMeters: after.meters,
        beforeOrders: routes(before),
        afterOrders: routes(after),
      }
      if (JSON.stringify(marked.demo.beforeOrders) !== JSON.stringify(marked.demo.afterOrders)) return marked
      alternate ??= marked
    }
  }
  if (alternate) return alternate
  throw new Error('The extract did not yield a six-site demo with a longer feasible detour. Review the source coverage.')
}

export function verifyLahoreDemo(definition: ScenarioDefinition) {
  const { demo, network } = definition
  if (definition.id !== 'lahore' || !demo || definition.vans.length !== 2 || definition.requests.length !== 6) {
    throw new Error('Expected the two-van, six-request Lahore demo.')
  }
  const initial = scenarioReducer(createScenario(definition), { type: 'generate' }, definition)
  const delivered = scenarioReducer(initial, { type: 'deliver', vanId: demo.vanId, requestId: demo.requestId }, definition)
  const closed = scenarioReducer(delivered, { type: 'road', segmentId: demo.segmentId, closed: true }, definition)
  const revised = scenarioReducer(closed, { type: 'generate' }, definition)
  const before = delivered.plan
  const after = revised.plan
  const segmentEdges = new Set(network.edges.filter((edge) => edge.segmentId === demo.segmentId).map((edge) => edge.id))

  if (delivered === initial || !closed.stale || !before || !after ||
      initial.plan?.meters !== demo.initialMeters ||
      before.meters !== demo.beforeMeters || after.meters !== demo.afterMeters ||
      after.meters <= before.meters ||
      JSON.stringify(routes(before)) !== JSON.stringify(demo.beforeOrders) ||
      JSON.stringify(routes(after)) !== JSON.stringify(demo.afterOrders) ||
      !edges(before).flat().some((id) => segmentEdges.has(id)) ||
      edges(after).flat().some((id) => segmentEdges.has(id)) ||
      revised.vans !== delivered.vans || revised.requests !== delivered.requests ||
      revised.comparison?.before !== before) {
    throw new Error('Lahore demo did not reproduce its expected distance, route change, or post-delivery state.')
  }
}

function indexDemoLocations(definition: ScenarioDefinition, depot: RoadNode, sites: RoadNode[], nodesById: Map<string, RoadNode>) {
  const labels = new Map([[depot.id, 'Simulated depot'], ...sites.map((site, index) =>
    [site.id, `${definition.requests[index].label} · ${nodesById.get(site.id)!.label}`] as const)])
  return {
    ...definition,
    network: {
      ...definition.network,
      nodes: definition.network.nodes.map((node) => ({
        ...node,
        label: labels.get(node.id) ?? node.label,
      })),
    },
  }
}
