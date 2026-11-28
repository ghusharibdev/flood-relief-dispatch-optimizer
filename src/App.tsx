import { AlertCircle, Check, Database, FlaskConical, GitCompareArrows, Package, RotateCcw, Route, Truck } from 'lucide-react'
import { useEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react'
import { MapPanel } from './map/MapPanel'
import { scenarioCatalog } from './scenario/catalog'
import type { ScenarioDefinition } from './scenario/definition'
import { loadScenario, saveScenario } from './scenario/persistence'
import { scenarioReducer, type ScenarioAction, type ScenarioState } from './scenario/state'
import { Comparison } from './ui/Comparison'
import { CsvImport } from './ui/CsvImport'
import { DriverSheets } from './ui/DriverSheets'
import { PlanMetrics } from './ui/PlanMetrics'
import { replanSummary } from './ui/replanSummary'
import { Requests } from './ui/Requests'
import { VanPlans } from './ui/VanPlans'

const tabs = [
  { id: 'vans', label: 'Vans', icon: Truck },
  { id: 'requests', label: 'Requests', icon: Package },
] as const

export default function App() {
  const [scenarioId, setScenarioId] = useState(() => {
    try { return localStorage.getItem('relief-dispatch:active-scenario') ?? scenarioCatalog[0].id }
    catch { return scenarioCatalog[0].id }
  })
  const definition = scenarioCatalog.find((item) => item.id === scenarioId) ?? scenarioCatalog[0]

  function switchScenario(id: string) {
    setScenarioId(id)
    try { localStorage.setItem('relief-dispatch:active-scenario', id) }
    catch { /* Scenario switching works in memory. */ }
  }

  return <Workspace key={definition.id} definition={definition} onSwitch={switchScenario} />
}

function Workspace({ definition, onSwitch }: { definition: ScenarioDefinition; onSwitch: (id: string) => void }) {
  const [state, dispatch] = useReducer(
    (state: ScenarioState, action: ScenarioAction) => scenarioReducer(state, action, definition),
    definition,
    (scenario) => loadScenario(undefined, scenario),
  )
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('vans')
  const [selection, setSelection] = useState<string | null>(null)
  const [stored, setStored] = useState(true)
  const [resetCount, setResetCount] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const summary = replanSummary(state)

  useEffect(() => { setStored(saveScenario(state, undefined, definition)) }, [state, definition])

  function handleTabKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break
      case 'ArrowRight': next = (index + 1) % tabs.length; break
      case 'Home': next = 0; break
      case 'End': next = tabs.length - 1; break
      default: return
    }
    event.preventDefault()
    setTab(tabs[next].id)
    tabRefs.current[next]?.focus()
  }

  function reset() {
    dispatch({ type: 'reset' })
    setSelection(null)
    setTab('vans')
    setResetCount((count) => count + 1)
    setAnnouncement('Test scenario reset.')
  }

  return (
    <>
      <header className="app-header">
        <div className="shell header-content">
          <div className="brand">
            <span className="brand-icon" aria-hidden="true"><Route size={23} strokeWidth={2.1} /></span>
            <span>Relief Dispatch</span>
          </div>
          <div className="header-actions">
            {scenarioCatalog.length > 1 ? (
              <select className="scenario-select" aria-label="Scenario" value={definition.id}
                onChange={(event) => onSwitch(event.target.value)}>
                {scenarioCatalog.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            ) : <span className="scenario-label"><FlaskConical size={15} aria-hidden="true" /> {definition.label}</span>}
            <button className="button button-secondary reset-button" type="button" onClick={reset}>
              <RotateCcw size={16} aria-hidden="true" /> Reset
            </button>
            {state.plan && !state.stale ? (
              <span className="plan-status"><Check size={14} aria-hidden="true" /> Plan ready</span>
            ) : (
              <button className="button button-primary" type="button" onClick={(event) => {
                dispatch({ type: 'generate' })
                setAnnouncement(state.plan ? 'Plan revised.' : 'Plan generated.')
                if (event.detail === 0) tabRefs.current[tab === 'vans' ? 0 : 1]?.focus()
              }}>
                <Route size={17} aria-hidden="true" /> {state.stale ? 'Replan' : 'Generate Plan'}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="shell workspace">
        <div className="workspace-heading">
          <h1>Dispatch overview</h1>
          <p>{state.vans.length} vans <span aria-hidden="true">·</span> {state.requests.length} requests</p>
        </div>
        <PlanMetrics state={state} />
        {state.stale && (
          <div className="notice" role="status">
            <AlertCircle size={19} aria-hidden="true" />
            <span><strong>Plan out of date.</strong> Replan to update routes before completing deliveries.</span>
          </div>
        )}
        <div className="dispatch-layout">
          <MapPanel key={resetCount} definition={definition} state={state} selection={selection} onSelect={setSelection}
            onRoadChange={(segmentId, closed) => {
              dispatch({ type: 'road', segmentId, closed })
              setAnnouncement(closed ? 'Road closed.' : 'Road reopened.')
            }} />
          <section className="panel dispatch-panel" aria-label="Dispatch plans and requests">
            <div className="tabs" role="tablist" aria-label="Dispatch details">
              {tabs.map(({ id, label, icon: Icon }, index) => (
                <button className="tab" key={id} ref={(element) => { tabRefs.current[index] = element }}
                  type="button" role="tab" aria-selected={tab === id} id={`tab-${id}`} aria-controls={`panel-${id}`}
                  tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)} onKeyDown={(event) => handleTabKeys(event, index)}>
                  <Icon size={17} strokeWidth={1.8} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
            {summary && (
              <p className="replan-summary">
                <GitCompareArrows size={17} aria-hidden="true" />
                <span><strong>{summary.message}</strong> · <span className="replan-distance">{summary.distance}</span></span>
              </p>
            )}
            <div className="tab-content" role="tabpanel" id="panel-vans" aria-labelledby="tab-vans" hidden={tab !== 'vans'}>
              <VanPlans network={definition.network} state={state} onDeliver={(vanId, requestId) => {
                dispatch({ type: 'deliver', vanId, requestId })
                setAnnouncement(`${state.requests.find((request) => request.id === requestId)?.label} completed.`)
              }} />
            </div>
            <div className="tab-content" role="tabpanel" id="panel-requests" aria-labelledby="tab-requests" hidden={tab !== 'requests'}>
              {tab === 'requests' && <>
                <CsvImport network={definition.network} requests={state.requests} onImport={(drafts) => {
                  dispatch({ type: 'import', drafts })
                  setAnnouncement(`${drafts.length} ${drafts.length === 1 ? 'request' : 'requests'} imported.`)
                }} />
                <Requests state={state} network={definition.network} onEdit={(action) => {
                  dispatch(action)
                  setAnnouncement('Request saved.')
                }} onReassign={(action) => {
                  dispatch(action)
                  setAnnouncement('Assignment updated.')
                }} />
              </>}
            </div>
          </section>
        </div>
        <Comparison state={state} />
        <footer className="workspace-footer">
          <span>{definition.attribution ? 'Simulated deliveries, van loads, and road closures' : 'Simulated roads, requests, and van loads'}</span>
          <span><Database size={14} aria-hidden="true" /> {stored ? 'Saved on this device' : 'Local storage unavailable'}</span>
        </footer>
        <p className="sr-only" role="status">{announcement}</p>
      </main>
      <DriverSheets definition={definition} state={state} />
    </>
  )
}
