import type { DeliveryRequest, RoadNetwork, Van } from '../dispatch/types'

export interface ScenarioDefinition {
  id: string
  label: string
  network: RoadNetwork
  vans: Van[]
  requests: DeliveryRequest[]
  attribution?: { label: string; url: string }
  demo?: {
    segmentId: string
    vanId: string
    requestId: string
    initialMeters: number
    beforeMeters: number
    afterMeters: number
    beforeOrders: string[][]
    afterOrders: string[][]
  }
}
