export type Coordinate = [longitude: number, latitude: number]

export interface RoadNode {
  id: string
  label: string
  coordinate: Coordinate
}

export interface RoadSegment {
  id: string
  label: string
}

export interface RoadEdge {
  id: string
  segmentId: string
  from: string
  to: string
  meters: number
  geometry: Coordinate[]
}

export interface RoadNetwork {
  nodes: RoadNode[]
  segments: RoadSegment[]
  edges: RoadEdge[]
}

export interface Van {
  id: string
  label: string
  nodeId: string
  capacity: number
  kits: number
}

export const priorities = ['high', 'medium', 'low'] as const
export type Priority = typeof priorities[number]

export interface DeliveryRequest {
  id: string
  label: string
  nodeId: string
  kits: number
  priority: Priority
  completed: boolean
}

export interface Path {
  meters: number
  edgeIds: string[]
}

export interface PlanStop extends Path {
  requestId: string
  kits: number
}

export interface VanRoute {
  vanId: string
  stops: PlanStop[]
  meters: number
}

export type UnservedReason = 'unreachable' | 'stock' | 'deferred'

export interface DispatchPlan {
  routes: VanRoute[]
  unserved: { requestId: string; reason: UnservedReason }[]
  meters: number
}
