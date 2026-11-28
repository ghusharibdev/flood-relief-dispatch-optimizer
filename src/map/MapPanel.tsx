import { List, Lock, Map as MapIcon, Unlock, X } from 'lucide-react'
import { useState } from 'react'
import type { ScenarioDefinition } from '../scenario/definition'
import type { ScenarioState } from '../scenario/state'
import { distance } from '../ui/format'
import { RoadMap } from './RoadMap'

export function MapPanel({ definition, state, selection, onSelect, onRoadChange }: {
  definition: ScenarioDefinition
  state: ScenarioState
  selection: string | null
  onSelect: (id: string | null) => void
  onRoadChange: (segmentId: string, closed: boolean) => void
}) {
  const [listOpen, setListOpen] = useState(false)
  const { network, attribution, demo } = definition
  const featured = network.segments.find((segment) => segment.id === demo?.segmentId)
  const roadList = featured && attribution ? [featured, ...network.segments.filter((segment) => segment !== featured)] : network.segments
  const selected = network.segments.find((segment) => segment.id === selection)
  const directions = network.edges.filter((edge) => edge.segmentId === selected?.id)
  const edge = directions[0]
  const closed = Boolean(selected && state.closedSegments.includes(selected.id))

  return (
    <section className="panel map-panel" aria-labelledby="map-title">
      <header className="panel-heading">
        <div className="section-heading">
          <span className="section-icon"><MapIcon size={19} strokeWidth={1.8} aria-hidden="true" /></span>
          <div>
            <h2 id="map-title">Road network</h2>
            <p>{network.segments.length} segments <span aria-hidden="true">·</span> {state.closedSegments.length} closed</p>
          </div>
        </div>
        <button type="button" className="button button-secondary road-toggle"
          aria-expanded={listOpen} aria-controls={listOpen ? 'road-list' : undefined} onClick={() => setListOpen(!listOpen)}>
          <List size={17} aria-hidden="true" /> Road list
        </button>
      </header>
      {listOpen && (
        <div className="road-list" id="road-list">
          <label htmlFor="road-select">Select a road segment</label>
          <select id="road-select" value={selection ?? ''} onChange={(event) => onSelect(event.target.value || null)}>
            <option value="">Choose a segment</option>
            {roadList.map((segment) => (
              <option key={segment.id} value={segment.id}>
                {segment.label}{attribution && (segment === featured ? ' · Demo closure' : ` · ${segment.id}`)}
                {' '}({state.closedSegments.includes(segment.id) ? 'closed' : 'open'})
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="map-stage">
        <RoadMap network={network} synthetic={!attribution} state={state} selection={selection} onSelect={onSelect} />
        {selected && (
          <div className="road-detail panel" role="region" aria-label="Selected road">
            <div className="road-detail-heading">
              <h3>{selected.label}</h3>
              <button className="icon-button" type="button" aria-label="Dismiss selected road"
                onClick={() => {
                  onSelect(null)
                  if (listOpen) document.getElementById('road-select')?.focus()
                }}><X size={17} /></button>
            </div>
            <p><span className={closed ? 'road-closed' : 'road-open'}>{closed ? 'Closed (simulated)' : 'Open'}</span>
              {edge && <> <span aria-hidden="true">·</span> {distance(edge.meters)} · {directions.length === 1 ? 'One way' : 'Two way'}</>}</p>
            {attribution && edge && <p>{selected.id}</p>}
            <button type="button" className={`button ${closed ? 'button-secondary' : 'button-danger'}`}
              onClick={() => onRoadChange(selected.id, !closed)}>
              {closed ? <Unlock size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
              {closed ? 'Reopen road' : 'Close road'}
            </button>
          </div>
        )}
      </div>
      <div className="map-caption">
        <ul className="map-legend" aria-label="Map legend">
          <li><span className="legend-line legend-a" />Van A</li>
          <li><span className="legend-line legend-b" />Van B</li>
          <li><span className="legend-closed" aria-hidden="true" />Closed road</li>
          <li><span className="legend-dot" aria-hidden="true">!</span>Unserved site</li>
        </ul>
        {attribution && <a className="map-attribution" href={attribution.url} target="_blank" rel="noreferrer">{attribution.label}</a>}
      </div>
    </section>
  )
}
