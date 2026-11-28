import type { Path, RoadEdge, RoadNetwork } from './types'

export function makePathFinder(network: RoadNetwork, closedSegments: readonly string[]) {
  const closed = new Set(closedSegments)
  const outgoing = new Map<string, RoadEdge[]>()

  for (const edge of [...network.edges].sort((a, b) => a.id.localeCompare(b.id, 'en'))) {
    if (closed.has(edge.segmentId)) continue
    const edges = outgoing.get(edge.from) ?? []
    edges.push(edge)
    outgoing.set(edge.from, edges)
  }

  const cache = new Map<string, Map<string, Path>>()

  return function findPath(from: string, to: string): Path | undefined {
    let paths = cache.get(from)
    if (!paths) {
      paths = new Map([[from, { meters: 0, edgeIds: [] }]])
      const frontier = new Set([from])
      while (frontier.size) {
        let closest: string | undefined
        for (const node of frontier) {
          if (closest === undefined || paths.get(node)!.meters < paths.get(closest)!.meters) {
            closest = node
          }
        }
        if (closest === undefined) break
        frontier.delete(closest)
        const path = paths.get(closest)!
        for (const edge of outgoing.get(closest) ?? []) {
          const meters = path.meters + edge.meters
          if (meters >= (paths.get(edge.to)?.meters ?? Infinity)) continue
          paths.set(edge.to, { meters, edgeIds: [...path.edgeIds, edge.id] })
          frontier.add(edge.to)
        }
      }
      cache.set(from, paths)
    }
    return paths.get(to)
  }
}
