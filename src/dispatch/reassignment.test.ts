import { describe, expect, it } from 'vitest'
import { testNetwork, testRequests, testScenario, testVans } from '../scenario/fixture'
import { createScenario, scenarioReducer } from '../scenario/state'
import { reassignRequest } from './reassignment'
import { solveDispatch } from './solver'

describe('manual reassignment', () => {
  it('rejects a move when the target cannot carry all assigned stops', () => {
    const state = scenarioReducer(createScenario(), { type: 'generate' })
    const result = reassignRequest(testNetwork, state.vans, state.requests, [], state.plan!, 'a', 'van-b')
    expect(result.error).toBe('Van B needs 14 kits for these stops and has 8 onboard.')
    expect(scenarioReducer(state, { type: 'reassign', requestId: 'a', vanId: 'van-b' })).toBe(state)
  })

  it('checks closed paths even when an idle van has enough kits', () => {
    const vans = [{ ...testVans[0], nodeId: 'f' }, testVans[1]]
    const requests = testRequests.slice(0, 1)
    const plan = solveDispatch(testNetwork, vans, requests, ['e-f'])
    const result = reassignRequest(testNetwork, vans, requests, ['e-f'], plan, 'a', 'van-a')
    expect(result.error).toBe('Van A cannot reach all of these stops in one route on the open roads.')
  })

  it('rejects a pair of stops that can each be reached but cannot share one directed route', () => {
    const network = { ...testNetwork, edges: testNetwork.edges.filter((edge) =>
      !['junction-a:reverse', 'junction-b:reverse', 'b-d:reverse', 'junction-d:reverse'].includes(edge.id)) }
    const requests = testRequests.slice(0, 2)
    const plan = solveDispatch(network, testVans, requests)
    const result = reassignRequest(network, testVans, requests, [], plan, 'b', 'van-a')
    expect(result.error).toBe('Van A cannot reach all of these stops in one route on the open roads.')
  })

  it('moves a feasible stop, retains the other assignments and preserves vehicle state', () => {
    const definition = { ...testScenario, vans: [{ ...testVans[0], kits: 13, capacity: 13 }, testVans[1]],
      requests: testRequests.slice(0, 4) }
    const seeded = scenarioReducer(createScenario(definition), { type: 'generate' }, definition)
    const revised = scenarioReducer(seeded, { type: 'reassign', requestId: 'd', vanId: 'van-a' }, definition)
    expect(revised.vans).toBe(seeded.vans)
    expect(revised.requests).toBe(seeded.requests)
    expect(revised.plan?.routes.map((route) => route.stops.map((stop) => stop.requestId))).toEqual([['a', 'c', 'd'], ['b']])
    expect(revised.comparison?.before).toBe(seeded.plan)
    expect(revised.comparison?.kind).toBe('reassignment')
    const stale = scenarioReducer(revised, { type: 'road', segmentId: 'junction-b', closed: true }, definition)
    expect(scenarioReducer(stale, { type: 'reassign', requestId: 'd', vanId: 'van-b' }, definition)).toBe(stale)
  })
})
