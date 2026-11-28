import type { Coordinate, RoadNetwork } from '../dispatch/types'

export const lahoreBounds = [74.3208, 31.5641, 74.3284, 31.5703] as const
export const lahoreCenter: Coordinate = [74.324484, 31.5670606]
export const lahoreSourceUrl = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${lahoreBounds.join(',')}`

interface OsmNode {
  type: 'node'
  id: number
  lat: number
  lon: number
}

interface OsmWay {
  type: 'way'
  id: number
  nodes: number[]
  tags?: Record<string, string>
}

export interface OsmSnapshot {
  elements: (OsmNode | OsmWay | { type: 'relation'; id: number })[]
}

const drivable = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link', 'living_street', 'service',
])
const restricted = new Set(['no', 'private', 'customers', 'delivery', 'agricultural', 'forestry', 'permit'])

export function groundMeters([lon1, lat1]: Coordinate, [lon2, lat2]: Coordinate) {
  const radians = Math.PI / 180
  const a = Math.sin((lat2 - lat1) * radians / 2) ** 2 +
    Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin((lon2 - lon1) * radians / 2) ** 2
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, a)))
}

export function extractOsmNetwork(snapshot: OsmSnapshot, bounds: readonly [number, number, number, number]): RoadNetwork {
  const [west, south, east, north] = bounds
  const coordinates = new Map<number, Coordinate>()
  const labels = new Map<number, Set<string>>()
  const network: RoadNetwork = { nodes: [], segments: [], edges: [] }
  for (const element of snapshot.elements) {
    if (element.type === 'node' && element.lon >= west && element.lon <= east &&
        element.lat >= south && element.lat <= north) {
      coordinates.set(element.id, [element.lon, element.lat])
    }
  }

  for (const way of snapshot.elements) {
    if (way.type !== 'way' || !way.tags) continue
    const tags = way.tags
    const access = tags.motorcar ?? tags.motor_vehicle ?? tags.vehicle ?? tags.access
    if (!drivable.has(tags.highway) || (access && restricted.has(access))) continue
    const direction = tags['oneway:motorcar'] ?? tags['oneway:motor_vehicle'] ?? tags.oneway ??
      (tags.junction === 'roundabout' || tags.highway === 'motorway' || tags.highway === 'motorway_link' ? 'yes' : 'no')
    if (!['yes', '1', 'true', '-1', 'no', '0', 'false'].includes(direction)) continue
    const label = tags['name:en'] || tags.name || tags.ref || 'Unnamed road'

    for (let index = 1; index < way.nodes.length; index++) {
      const startId = way.nodes[index - 1]
      const endId = way.nodes[index]
      const start = coordinates.get(startId)
      const end = coordinates.get(endId)
      if (!start || !end || startId === endId) continue
      const segmentId = `osm-${way.id}-${index}`
      const meters = Math.max(1, Math.round(groundMeters(start, end)))
      network.segments.push({ id: segmentId, label })
      if (direction !== '-1') {
        network.edges.push({ id: `${segmentId}:forward`, segmentId, from: String(startId), to: String(endId), meters, geometry: [start, end] })
      }
      if (!['yes', '1', 'true'].includes(direction)) {
        network.edges.push({ id: `${segmentId}:reverse`, segmentId, from: String(endId), to: String(startId), meters, geometry: [end, start] })
      }
      for (const id of [startId, endId]) {
        const names = labels.get(id) ?? new Set<string>()
        names.add(label)
        labels.set(id, names)
      }
    }
  }

  network.nodes = [...labels.keys()].sort((a, b) => a - b).map((id) => ({
    id: String(id),
    label: [...labels.get(id)!].filter((label) => label !== 'Unnamed road').sort().slice(0, 2).join(' / ') || `Road node ${id}`,
    coordinate: coordinates.get(id)!,
  }))
  return network
}
