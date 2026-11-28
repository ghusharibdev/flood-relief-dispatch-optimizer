import { describe, expect, it } from 'vitest'
import type { ScenarioDefinition } from '../scenario/definition'
import lahoreBundle from '../scenario/lahore.bundle.json' with { type: 'json' }
import { createScenario, scenarioReducer } from '../scenario/state'
import { closureMarkerCoordinates, roadFeatures, routeFeatures } from './mapData'

describe('map route data', () => {
  it('marks the selected real segment closed and drops its geometry from replanned routes', () => {
    const definition = lahoreBundle as unknown as ScenarioDefinition
    const { demo, network } = definition
    const act = (state: ReturnType<typeof createScenario>, action: Parameters<typeof scenarioReducer>[1]) =>
      scenarioReducer(state, action, definition)
    const planned = act(createScenario(definition), { type: 'generate' })
    const delivered = act(planned, { type: 'deliver', vanId: demo!.vanId, requestId: demo!.requestId })
    const segmentId = demo!.segmentId
    const closed = act(delivered, { type: 'road', segmentId, closed: true })
    const revised = act(closed, { type: 'generate' })
    const road = roadFeatures(network, closed.closedSegments, segmentId).features
      .find((feature) => feature.properties?.id === segmentId)!
    const geometry = JSON.stringify(road.geometry)
    const routeIncludes = (state: typeof closed) => routeFeatures(network, state).features
      .some((feature) => JSON.stringify(feature.geometry) === geometry ||
        JSON.stringify([...feature.geometry.coordinates].reverse()) === JSON.stringify(road.geometry.coordinates))

    expect(road.properties).toMatchObject({ closed: true, selected: true })
    const [[west, south], [east, north]] = road.geometry.coordinates
    expect(closureMarkerCoordinates(network, closed.closedSegments)).toEqual([[(west + east) / 2, (south + north) / 2]])
    const reopened = act(revised, { type: 'road', segmentId, closed: false })
    expect(closureMarkerCoordinates(network, reopened.closedSegments)).toEqual([])
    expect(routeIncludes(delivered)).toBe(true)
    expect(routeFeatures(network, closed).features).toEqual([])
    expect(routeIncludes(revised)).toBe(false)
    expect(routeFeatures(network, revised).features.length > 0).toBe(true)
  })
})
