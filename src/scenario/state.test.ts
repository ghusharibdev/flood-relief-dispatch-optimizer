import { describe, expect, it } from 'vitest'
import { loadScenario, saveScenario } from './persistence'
import { createScenario, scenarioReducer } from './state'

describe('scenario workflow', () => {
  const initial = createScenario()
  const planned = scenarioReducer(initial, { type: 'generate' })
  const delivery = { type: 'deliver', vanId: 'van-a', requestId: 'a' } as const
  const delivered = scenarioReducer(planned, delivery)
  const closure = { type: 'road', segmentId: 'junction-b', closed: true } as const
  const closed = scenarioReducer(delivered, closure)

  it('generates without modifying stock or completion and deducts only the confirmed next stop', () => {
    expect(planned.vans).toBe(initial.vans)
    expect(planned.requests).toBe(initial.requests)
    expect(scenarioReducer(planned, { ...delivery, requestId: 'c' })).toBe(planned)
    expect(delivered.vans[0]).toMatchObject({ kits: 6, capacity: 12, nodeId: 'a' })
    expect(delivered.vans[1]).toBe(planned.vans[1])
    expect(delivered.requests[0].completed).toBe(true)
    expect(delivered.plan?.meters).toBe(530)
    expect(scenarioReducer(delivered, delivery)).toBe(delivered)
  })

  it('replans and compares from the same current positions and stock', () => {
    expect(closed.stale).toBe(true)
    expect(scenarioReducer(closed, { ...delivery, requestId: 'c' })).toBe(closed)
    const revised = scenarioReducer(closed, { type: 'generate' })
    expect(revised.vans).toBe(delivered.vans)
    expect(revised.requests).toBe(delivered.requests)
    expect(revised.plan?.meters).toBe(800)
    expect(revised.plan?.routes.map((route) => route.stops.map((stop) => stop.requestId))).toEqual([['c', 'e'], ['d', 'b']])
    expect(revised.comparison?.before.meters).toBe(530)
    expect(revised.comparison?.after.meters).toBe(800)
    expect(revised.plan?.unserved).toEqual([{ requestId: 'f', reason: 'deferred' }])
    expect(revised.plan?.routes.flatMap((route) => route.stops.flatMap((stop) => stop.edgeIds)))
      .not.toContain('junction-b:forward')

    const reopened = scenarioReducer(revised, { ...closure, closed: false })
    expect(scenarioReducer(reopened, { type: 'generate' }).plan?.meters).toBe(530)
    expect(scenarioReducer(revised, { type: 'reset' })).toEqual(initial)
  })

  it('only marks a plan stale after a valid, meaningful edit', () => {
    const edit = { type: 'edit', requestId: 'f', kits: 2, priority: 'low' } as const
    for (const kits of [0, -1, 2.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
      expect(scenarioReducer(planned, { ...edit, kits })).toBe(planned)
    }
    expect(scenarioReducer(planned, edit)).toBe(planned)
    expect(scenarioReducer(delivered, { ...edit, requestId: 'a', kits: 2 })).toBe(delivered)
    const edited = scenarioReducer(planned, { ...edit, kits: 3, priority: 'high' })
    expect(edited.stale).toBe(true)
    expect(edited.requests.at(-1)).toMatchObject({ kits: 3, priority: 'high' })
    expect(scenarioReducer(edited, { type: 'generate' }).plan?.unserved).not.toContainEqual({
      requestId: 'f', reason: 'deferred',
    })
  })

  it('restores progress, a stale plan, and the comparison, and handles malformed storage', () => {
    let data = ''
    const storage = { getItem: () => data, setItem: (_key: string, value: string) => { data = value } }
    expect(saveScenario(closed, storage)).toBe(true)
    expect(loadScenario(storage)).toEqual(closed)
    const revised = scenarioReducer(closed, { type: 'generate' })
    saveScenario(revised, storage)
    expect(loadScenario(storage)).toEqual(revised)
    data = JSON.stringify({ ...revised, plan: { routes: [] } })
    expect(loadScenario(storage)).toEqual(initial)
    data = '{'
    expect(loadScenario(storage)).toEqual(initial)
  })
})
