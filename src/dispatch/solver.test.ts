import { describe, expect, it } from 'vitest'
import { testNetwork, testRequests, testVans } from '../scenario/fixture'
import { makePathFinder } from './shortestPaths'
import { solveDispatch } from './solver'

describe('dispatch solver', () => {
  it('finds the exact seeded open-ended plan with a stable tie break', () => {
    const plan = solveDispatch(testNetwork, testVans, testRequests)
    expect(plan.routes.map((route) => route.stops.map((stop) => stop.requestId))).toEqual([
      ['a', 'c', 'e'], ['b', 'd'],
    ])
    expect(plan.routes.map((route) => route.meters)).toEqual([400, 330])
    expect(plan.meters).toBe(730)
    expect(plan.unserved).toEqual([{ requestId: 'f', reason: 'deferred' }])
    expect(solveDispatch(testNetwork, [...testVans].reverse(), [...testRequests].reverse())).toEqual(plan)
  })

  it('keeps requests whole and uses onboard kits rather than maximum capacity or combined stock', () => {
    const vans = testVans.map((van) => ({ ...van, capacity: 20, kits: 4 }))
    const plan = solveDispatch(testNetwork, vans, testRequests.slice(0, 1))
    expect(plan.routes.every((route) => route.stops.length === 0)).toBe(true)
    expect(plan.unserved).toEqual([{ requestId: 'a', reason: 'stock' }])
  })

  it('prefers one high-priority stop to two lower-priority stops', () => {
    const vans = [{ ...testVans[0], kits: 6 }]
    const requests = testRequests.filter((request) => ['a', 'c', 'e'].includes(request.id))
    expect(solveDispatch(testNetwork, vans, requests).routes[0].stops.map((stop) => stop.requestId)).toEqual(['a'])
  })

  it('prefers one medium-priority stop to two low-priority stops', () => {
    const vans = [{ ...testVans[0], kits: 4 }]
    const requests = testRequests.filter((request) => ['c', 'e', 'f'].includes(request.id))
    expect(solveDispatch(testNetwork, vans, requests).routes[0].stops.map((stop) => stop.requestId)).toEqual(['c'])
  })

  it('routes around a closed segment in either direction with exact edge IDs', () => {
    const findPath = makePathFinder(testNetwork, ['junction-b'])
    expect(findPath('junction', 'b')).toEqual({ meters: 500, edgeIds: ['junction-d:forward', 'b-d:reverse'] })
    expect(findPath('b', 'junction')).toEqual({ meters: 500, edgeIds: ['b-d:forward', 'junction-d:reverse'] })
  })

  it('honors one-way edges', () => {
    const network = { ...testNetwork, edges: testNetwork.edges.filter((edge) => edge.id !== 'depot-junction:reverse') }
    const findPath = makePathFinder(network, [])
    expect(findPath('depot', 'a')?.meters).toBe(200)
    expect(findPath('a', 'depot')).toBeUndefined()
  })

  it('identifies unreachable requests and recognizes a van already at an isolated site', () => {
    const plan = solveDispatch(testNetwork, testVans, testRequests, ['depot-junction'])
    expect(plan.meters).toBe(0)
    expect(plan.unserved).toHaveLength(6)
    expect(plan.unserved.every(({ reason }) => reason === 'unreachable')).toBe(true)
    const onSite = solveDispatch(testNetwork, [{ ...testVans[0], nodeId: 'f' }], testRequests, ['e-f'])
    expect(onSite.routes[0].stops).toEqual([{ requestId: 'f', kits: 2, meters: 0, edgeIds: [] }])
  })

  it('reports stock when the only van that can reach a request is short on kits', () => {
    const vans = [{ ...testVans[0], nodeId: 'f', kits: 1 }, testVans[1]]
    const plan = solveDispatch(testNetwork, vans, testRequests.slice(-1), ['e-f'])
    expect(plan.unserved).toEqual([{ requestId: 'f', reason: 'stock' }])
  })
})
