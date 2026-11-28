import type { DispatchPlan } from '../dispatch/types'
import type { ScenarioDefinition } from './definition'
import { testScenario } from './fixture'
import { maxPendingRequests, requestLabelKey, validDraft, validKitQuantity } from './requests'
import { createScenario, type ScenarioState } from './state'

type ScenarioStorage = Pick<Storage, 'getItem' | 'setItem'>

function storageKey(definition: ScenarioDefinition) {
  return `relief-dispatch:${definition.id}-scenario:v1`
}

function validPlan(plan: DispatchPlan, requestIds: Set<string>, vanIds: Set<string>) {
  return Number.isFinite(plan.meters) && plan.meters >= 0 &&
    Array.isArray(plan.routes) && Array.isArray(plan.unserved) &&
    plan.routes.every((route) => vanIds.has(route.vanId) && Array.isArray(route.stops) && route.stops.every((stop) =>
      requestIds.has(stop.requestId) && validKitQuantity(stop.kits) &&
      Number.isFinite(stop.meters) && stop.meters >= 0 && Array.isArray(stop.edgeIds))) &&
    plan.unserved.every(({ requestId, reason }) => requestIds.has(requestId) &&
      (reason === 'stock' || reason === 'unreachable' || reason === 'deferred'))
}

function validState(state: ScenarioState, { network, vans: seeds, requests: requestSeeds }: ScenarioDefinition) {
  const { vans, requests, closedSegments, plan, stale, comparison } = state
  if (!Array.isArray(requests) || requests.length < requestSeeds.length ||
      requests.filter((request) => !request.completed).length > maxPendingRequests) return false
  const requestIds = new Set(requests.map((request) => request.id))
  const labels = new Set(requests.map((request) => requestLabelKey(request.label)))
  const nodeIds = new Set(network.nodes.map((node) => node.id))
  const vanIds = new Set(seeds.map((van) => van.id))
  return typeof stale === 'boolean' && Array.isArray(closedSegments) &&
    closedSegments.every((id) => network.segments.some((segment) => segment.id === id)) &&
    Array.isArray(vans) && vans.length === seeds.length && vans.every((van, index) =>
      van.id === seeds[index].id && van.capacity === seeds[index].capacity &&
      Number.isSafeInteger(van.kits) && van.kits >= 0 && van.kits <= van.capacity &&
      nodeIds.has(van.nodeId)) &&
    requestIds.size === requests.length && labels.size === requests.length &&
    requests.every((request, index) => {
      const seed = requestSeeds[index]
      const knownId = seed ? request.id === seed.id && request.nodeId === seed.nodeId : /^import-[1-9]\d*$/.test(request.id)
      return knownId && nodeIds.has(request.nodeId) && validDraft(request) && typeof request.completed === 'boolean'
    }) &&
    (plan === null ? !stale : validPlan(plan, requestIds, vanIds)) &&
    (comparison === null || (validPlan(comparison.before, requestIds, vanIds) && validPlan(comparison.after, requestIds, vanIds)))
}

export function loadScenario(storage?: ScenarioStorage, definition: ScenarioDefinition = testScenario): ScenarioState {
  try {
    const saved = (storage ?? window.localStorage).getItem(storageKey(definition))
    if (saved) {
      const state = JSON.parse(saved) as ScenarioState
      if (validState(state, definition)) return state
    }
  } catch {
    // A blocked store or invalid JSON should still allow an in-memory session.
  }
  return createScenario(definition)
}

export function saveScenario(
  state: ScenarioState,
  storage?: ScenarioStorage,
  definition: ScenarioDefinition = testScenario,
): boolean {
  try {
    (storage ?? window.localStorage).setItem(storageKey(definition), JSON.stringify(state))
    return true
  } catch {
    return false
  }
}
