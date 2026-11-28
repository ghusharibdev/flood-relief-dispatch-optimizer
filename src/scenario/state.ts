import { solveDispatch } from '../dispatch/solver.ts'
import { reassignRequest } from '../dispatch/reassignment.ts'
import { priorities, type DeliveryRequest, type DispatchPlan, type Priority, type Van } from '../dispatch/types.ts'
import type { ScenarioDefinition } from './definition'
import { testScenario } from './fixture.ts'
import { maxPendingRequests, requestLabelKey, validDraft, validKitQuantity, type RequestDraft } from './requests.ts'

export { validKitQuantity } from './requests.ts'

export interface PlanComparison {
  before: DispatchPlan
  after: DispatchPlan
  kind?: 'reassignment'
}

export interface ScenarioState {
  vans: Van[]
  requests: DeliveryRequest[]
  closedSegments: string[]
  plan: DispatchPlan | null
  stale: boolean
  comparison: PlanComparison | null
}

export type ScenarioAction =
  | { type: 'generate' }
  | { type: 'deliver'; vanId: string; requestId: string }
  | { type: 'road'; segmentId: string; closed: boolean }
  | { type: 'edit'; requestId: string; kits: number; priority: Priority }
  | { type: 'reassign'; requestId: string; vanId: string }
  | { type: 'import'; drafts: RequestDraft[] }
  | { type: 'reset' }

export function createScenario(definition: ScenarioDefinition = testScenario): ScenarioState {
  return {
    vans: definition.vans.map((van) => ({ ...van })),
    requests: definition.requests.map((request) => ({ ...request })),
    closedSegments: [],
    plan: null,
    stale: false,
    comparison: null,
  }
}

export function scenarioReducer(
  state: ScenarioState,
  action: ScenarioAction,
  definition: ScenarioDefinition = testScenario,
): ScenarioState {
  switch (action.type) {
    case 'generate': {
      if (state.plan && !state.stale) return state
      const plan = solveDispatch(definition.network, state.vans, state.requests, state.closedSegments)
      return { ...state, plan, stale: false, comparison: state.plan ? { before: state.plan, after: plan } : null }
    }

    case 'deliver': {
      if (!state.plan || state.stale) return state
      const { plan } = state
      const route = plan.routes.find((route) => route.vanId === action.vanId)
      const stop = route?.stops[0]
      const van = state.vans.find((van) => van.id === action.vanId)
      const request = state.requests.find((request) => request.id === action.requestId)
      if (!route || !stop || stop.requestId !== action.requestId || !van || !request ||
          request.completed || request.kits !== stop.kits || van.kits < stop.kits) return state

      return {
        ...state,
        vans: state.vans.map((item) => item.id === van.id
          ? { ...item, kits: item.kits - stop.kits, nodeId: request.nodeId } : item),
        requests: state.requests.map((item) => item.id === request.id ? { ...item, completed: true } : item),
        plan: {
          ...plan,
          meters: plan.meters - stop.meters,
          routes: plan.routes.map((item) => item.vanId === van.id
            ? { ...item, meters: item.meters - stop.meters, stops: item.stops.slice(1) } : item),
        },
        comparison: null,
      }
    }

    case 'road': {
      if (!definition.network.segments.some((segment) => segment.id === action.segmentId) ||
          state.closedSegments.includes(action.segmentId) === action.closed) return state
      const closedSegments = action.closed
        ? [...state.closedSegments, action.segmentId]
        : state.closedSegments.filter((id) => id !== action.segmentId)
      return { ...state, closedSegments, stale: Boolean(state.plan), comparison: null }
    }

    case 'edit': {
      const request = state.requests.find((item) => item.id === action.requestId)
      if (!request || request.completed || !validKitQuantity(action.kits) || !priorities.includes(action.priority) ||
          (request.kits === action.kits && request.priority === action.priority)) return state
      return {
        ...state,
        requests: state.requests.map((item) => item.id === request.id
          ? { ...item, kits: action.kits, priority: action.priority } : item),
        stale: Boolean(state.plan),
        comparison: null,
      }
    }

    case 'reassign': {
      if (!state.plan || state.stale) return state
      const result = reassignRequest(definition.network, state.vans, state.requests, state.closedSegments, state.plan,
        action.requestId, action.vanId)
      if (!result.plan) return state
      return { ...state, plan: result.plan, comparison: { before: state.plan, after: result.plan, kind: 'reassignment' } }
    }

    case 'import': {
      const pending = state.requests.filter((request) => !request.completed).length
      if (!action.drafts.length || pending + action.drafts.length > maxPendingRequests) return state
      const nodes = new Set(definition.network.nodes.map((node) => node.id))
      const labels = new Set(state.requests.map((request) => requestLabelKey(request.label)))
      const requests = [...state.requests]
      const ids = new Set(requests.map((request) => request.id))
      let sequence = 1
      for (const draft of action.drafts) {
        const label = requestLabelKey(draft.label)
        if (!validDraft(draft) || !nodes.has(draft.nodeId) || labels.has(label)) return state
        while (ids.has(`import-${sequence}`)) sequence++
        requests.push({ ...draft, label: draft.label.trim(), id: `import-${sequence++}`, completed: false })
        labels.add(label)
      }
      return { ...state, requests, stale: Boolean(state.plan), comparison: null }
    }

    case 'reset':
      return createScenario(definition)
  }
}
