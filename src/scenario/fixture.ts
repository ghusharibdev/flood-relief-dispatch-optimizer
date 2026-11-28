import type { Coordinate, DeliveryRequest, RoadNetwork, Van } from '../dispatch/types'
import type { ScenarioDefinition } from './definition'

// Fixture geometry is drawn for readability. Edge weights are the demo distances.
export function coordinate(x: number, y: number): Coordinate {
  return [74.3 + x * 0.000012, 31.6 - y * 0.00001]
}

const nodes: RoadNetwork['nodes'] = [
  { id: 'depot', label: 'Depot', coordinate: coordinate(446, 425) },
  { id: 'junction', label: 'Junction', coordinate: coordinate(446, 292) },
  { id: 'a', label: 'Site A', coordinate: coordinate(310, 222) },
  { id: 'b', label: 'Site B', coordinate: coordinate(590, 221) },
  { id: 'c', label: 'Site C', coordinate: coordinate(235, 138) },
  { id: 'd', label: 'Site D', coordinate: coordinate(690, 150) },
  { id: 'e', label: 'Site E', coordinate: coordinate(172, 265) },
  { id: 'f', label: 'Site F', coordinate: coordinate(126, 368) },
]

interface SegmentDefinition {
  from: string
  to: string
  meters: number
  bends?: [number, number][]
}

const definitions: SegmentDefinition[] = [
  { from: 'depot', to: 'junction', meters: 100, bends: [[446, 367]] },
  { from: 'junction', to: 'a', meters: 100, bends: [[391, 292], [367, 278]] },
  { from: 'a', to: 'c', meters: 100, bends: [[310, 181], [283, 154]] },
  { from: 'c', to: 'e', meters: 100, bends: [[193, 158], [172, 190]] },
  { from: 'e', to: 'f', meters: 100, bends: [[172, 313], [148, 337]] },
  { from: 'junction', to: 'b', meters: 130, bends: [[510, 292], [556, 246]] },
  { from: 'b', to: 'd', meters: 100, bends: [[620, 216], [652, 181]] },
  { from: 'junction', to: 'd', meters: 400, bends: [[446, 212], [466, 192], [523, 192], [561, 152], [561, 110], [582, 88], [653, 88], [690, 117]] },
]

export const testNetwork: RoadNetwork = {
  nodes,
  segments: [],
  edges: [],
}

for (const { from, to, meters, bends = [] } of definitions) {
  const start = nodes.find((node) => node.id === from)!
  const end = nodes.find((node) => node.id === to)!
  const id = `${from}-${to}`
  const geometry = [start.coordinate, ...bends.map(([x, y]) => coordinate(x, y)), end.coordinate]
  testNetwork.segments.push({ id, label: `${start.label} – ${end.label}` })
  testNetwork.edges.push(
    { id: `${id}:forward`, segmentId: id, from, to, meters, geometry },
    { id: `${id}:reverse`, segmentId: id, from: to, to: from, meters, geometry: [...geometry].reverse() },
  )
}

export const testVans: Van[] = [
  { id: 'van-a', label: 'Van A', nodeId: 'depot', capacity: 12, kits: 12 },
  { id: 'van-b', label: 'Van B', nodeId: 'depot', capacity: 8, kits: 8 },
]

export const testRequests: DeliveryRequest[] = [
  { id: 'a', label: 'Site A', nodeId: 'a', kits: 6, priority: 'high', completed: false },
  { id: 'b', label: 'Site B', nodeId: 'b', kits: 5, priority: 'high', completed: false },
  { id: 'c', label: 'Site C', nodeId: 'c', kits: 4, priority: 'medium', completed: false },
  { id: 'd', label: 'Site D', nodeId: 'd', kits: 3, priority: 'medium', completed: false },
  { id: 'e', label: 'Site E', nodeId: 'e', kits: 2, priority: 'low', completed: false },
  { id: 'f', label: 'Site F', nodeId: 'f', kits: 2, priority: 'low', completed: false },
]

export const testScenario: ScenarioDefinition = {
  id: 'test',
  label: 'Test road network',
  network: testNetwork,
  vans: testVans,
  requests: testRequests,
  demo: {
    segmentId: 'junction-b',
    vanId: 'van-a',
    requestId: 'a',
    initialMeters: 730,
    beforeMeters: 530,
    afterMeters: 800,
    beforeOrders: [['c', 'e'], ['b', 'd']],
    afterOrders: [['c', 'e'], ['d', 'b']],
  },
}
