import { describe, expect, it } from 'vitest'
import type { ScenarioDefinition } from '../scenario/definition'
import lahoreBundle from '../scenario/lahore.bundle.json' with { type: 'json' }
import { createScenario, scenarioReducer, type ScenarioAction, type ScenarioState } from '../scenario/state'
import { replanSummary } from './replanSummary'

describe('replan summary', () => {
  it('shows the Lahore reroute and its signed delta only after replanning', () => {
    const definition = lahoreBundle as unknown as ScenarioDefinition
    const { vanId, requestId, segmentId } = definition.demo!
    const act = (state: ScenarioState, action: ScenarioAction) => scenarioReducer(state, action, definition)
    const planned = act(createScenario(definition), { type: 'generate' })
    const delivered = act(planned, { type: 'deliver', vanId, requestId })
    const closed = act(delivered, { type: 'road', segmentId, closed: true })
    const replanned = act(closed, { type: 'generate' })
    const reopened = act(replanned, { type: 'road', segmentId, closed: false })

    expect(replanSummary(planned)).toBeNull()
    expect(replanSummary(closed)).toBeNull()
    expect(replanSummary(replanned)).toEqual({ message: 'Van B now visits A before F', distance: '+313 m remaining' })
    expect(replanSummary(act(reopened, { type: 'generate' }))).toEqual({
      message: 'Van B now visits F before A', distance: '−313 m remaining',
    })
  })
})
