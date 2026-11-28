import type { Feature, FeatureCollection, LineString } from 'geojson'
import type { Coordinate, RoadNetwork } from '../dispatch/types'
import type { ScenarioState } from '../scenario/state'

export const vanColors = ['#087e76', '#5555a8']

export function closureMarkerCoordinates(network: RoadNetwork, closed: string[]): Coordinate[] {
  return closed.flatMap((id): Coordinate[] => {
    const geometry = network.edges.find((edge) => edge.segmentId === id)?.geometry
    if (!geometry?.length) return []

    const middle = Math.floor(geometry.length / 2)
    if (geometry.length % 2 === 1) return [geometry[middle]]

    const [left, right] = [geometry[middle - 1], geometry[middle]]
    return [[(left[0] + right[0]) / 2, (left[1] + right[1]) / 2]]
  })
}

export function roadFeatures(network: RoadNetwork, closed: string[], selection: string | null): FeatureCollection<LineString> {
  return {
    type: 'FeatureCollection',
    features: network.segments.flatMap((segment): Feature<LineString>[] => {
      const edge = network.edges.find((edge) => edge.segmentId === segment.id)
      if (!edge) return []
      return [{
        type: 'Feature',
        properties: { id: segment.id, closed: closed.includes(segment.id), selected: selection === segment.id },
        geometry: { type: 'LineString', coordinates: edge.geometry },
      }]
    }),
  }
}

export function routeFeatures(network: RoadNetwork, state: ScenarioState): FeatureCollection<LineString> {
  const features: Feature<LineString>[] = []
  if (state.stale || !state.plan) return { type: 'FeatureCollection', features }

  const edges = new Map(network.edges.map((edge) => [edge.id, edge]))
  const roadsByVan = state.vans.map((van) => {
    const route = state.plan?.routes.find((route) => route.vanId === van.id)
    const roads = new Map<string, RoadNetwork['edges'][number]>()
    for (const edgeId of route?.stops.flatMap((stop) => stop.edgeIds) ?? []) {
      const edge = edges.get(edgeId)
      if (edge) roads.set(edge.segmentId, edge)
    }
    return roads
  })

  roadsByVan.forEach((roads, vanIndex) => {
    for (const [segmentId, edge] of roads) {
      const canonical = network.edges.find((item) => item.segmentId === segmentId)
      const shared = roadsByVan.filter((roads) => roads.has(segmentId)).length > 1
      const coordinates = canonical?.from === edge.from ? edge.geometry : [...edge.geometry].reverse()
      features.push({
        type: 'Feature',
        properties: { color: vanColors[vanIndex % vanColors.length], offset: shared ? (vanIndex === 0 ? -3 : 3) : 0 },
        geometry: { type: 'LineString', coordinates },
      })
    }
  })

  return { type: 'FeatureCollection', features }
}
