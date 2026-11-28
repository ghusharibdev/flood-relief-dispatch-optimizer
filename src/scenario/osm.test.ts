import { describe, expect, it } from 'vitest'
import { makePathFinder } from '../dispatch/shortestPaths'
import type { ScenarioDefinition } from './definition'
import { testScenario } from './fixture'
import lahoreBundle from './lahore.bundle.json' with { type: 'json' }
import { buildLahoreDemo, verifyLahoreDemo } from './lahoreDemo'
import { extractOsmNetwork, lahoreBounds, lahoreCenter, type OsmSnapshot } from './osm'
import { loadScenario, saveScenario } from './persistence'
import { createScenario, scenarioReducer } from './state'

describe('OSM extraction and scenario storage', () => {
  it('retains shared node IDs, forward and reverse one-way tags, and does not connect crossing geometry', () => {
    const snapshot: OsmSnapshot = {
      elements: [
        { type: 'node', id: 1, lon: 74.324, lat: 31.566 },
        { type: 'node', id: 2, lon: 74.325, lat: 31.566 },
        { type: 'node', id: 3, lon: 74.325, lat: 31.567 },
        { type: 'node', id: 4, lon: 74.3245, lat: 31.565 },
        { type: 'node', id: 5, lon: 74.3245, lat: 31.567 },
        { type: 'node', id: 6, lon: 74.327, lat: 31.568 },
        { type: 'way', id: 11, nodes: [1, 2], tags: { highway: 'residential', oneway: 'yes' } },
        { type: 'way', id: 12, nodes: [3, 2], tags: { highway: 'residential', oneway: '-1' } },
        { type: 'way', id: 13, nodes: [4, 5], tags: { highway: 'residential' } },
        { type: 'way', id: 14, nodes: [3, 6], tags: { highway: 'service', access: 'private' } },
      ],
    }
    const network = extractOsmNetwork(snapshot, [74.32, 31.56, 74.33, 31.57])
    const path = makePathFinder(network, [])
    expect(path('1', '3')?.edgeIds).toEqual(['osm-11-1:forward', 'osm-12-1:reverse'])
    expect(path('3', '1')).toBeUndefined()
    expect(path('1', '4')).toBeUndefined()
    expect(path('3', '6')).toBeUndefined()
    expect(makePathFinder(network, ['osm-12-1'])('1', '3')).toBeUndefined()
  })

  it('saves separate progress per scenario and keeps the existing test key', () => {
    const data = new Map<string, string>()
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value) } }
    const second = { ...testScenario, id: 'secondary-test' }
    const original = scenarioReducer(createScenario(), { type: 'generate' })
    const closed = scenarioReducer(createScenario(second), { type: 'road', segmentId: 'junction-b', closed: true }, second)
    saveScenario(original, storage)
    saveScenario(closed, storage, second)
    expect(data.has('relief-dispatch:test-scenario:v1')).toBe(true)
    expect(loadScenario(storage)).toEqual(original)
    expect(loadScenario(storage, second)).toEqual(closed)
  })

  it('builds and replays a stock-preserving demo detour on a synthetic street grid', () => {
    const elements: OsmSnapshot['elements'] = []
    const id = (row: number, column: number) => row * 7 + column + 1
    for (let row = 0; row < 7; row++) {
      for (let column = 0; column < 7; column++) {
        elements.push({ type: 'node', id: id(row, column),
          lon: lahoreCenter[0] + (column - 3) * 0.0007, lat: lahoreCenter[1] + (row - 3) * 0.0006 })
      }
      elements.push({ type: 'way', id: row + 100, nodes: Array.from({ length: 7 }, (_, column) => id(row, column)),
        tags: { highway: 'residential' } })
    }
    for (let column = 0; column < 7; column++) {
      elements.push({ type: 'way', id: column + 200, nodes: Array.from({ length: 7 }, (_, row) => id(row, column)),
        tags: { highway: 'residential' } })
    }
    const definition = buildLahoreDemo(extractOsmNetwork({ elements }, lahoreBounds))
    expect(verifyLahoreDemo(definition)).toBeUndefined()
    expect(() => verifyLahoreDemo({ ...definition, demo: { ...definition.demo!, afterMeters: 0 } })).toThrow()
  })

  it('replays the bundled Lakshmi Chowk demo and switches Van B from F → A to A → F', () => {
    const definition = lahoreBundle as unknown as ScenarioDefinition
    expect(definition.demo).toMatchObject({
      segmentId: 'osm-572134180-4', vanId: 'van-a', requestId: 'c',
      initialMeters: 2325, beforeMeters: 1784, afterMeters: 2097,
      beforeOrders: [['b', 'd'], ['f', 'a']], afterOrders: [['b', 'd'], ['a', 'f']],
    })
    expect(definition.network.segments).toHaveLength(498)
    expect(2 * definition.network.segments.length - definition.network.edges.length).toBe(81)
    expect(verifyLahoreDemo(definition)).toBeUndefined()
    const planned = scenarioReducer(createScenario(definition), { type: 'generate' }, definition)
    const delivered = scenarioReducer(planned, { type: 'deliver', vanId: 'van-a', requestId: 'c' }, definition)
    expect(delivered.vans[0]).toMatchObject({ kits: 8, nodeId: '12140933722' })
    expect(delivered.requests.find((request) => request.id === 'c')?.completed).toBe(true)
  })
})
