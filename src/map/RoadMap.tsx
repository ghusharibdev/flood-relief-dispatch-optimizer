import { LocateFixed, Minus, Plus } from 'lucide-react'
import { LngLatBounds, Map as LibreMap, Marker, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'
import type { FeatureCollection } from 'geojson'
import type { RoadNetwork } from '../dispatch/types'
import type { ScenarioState } from '../scenario/state'
import { closureMarkerCoordinates, roadFeatures, routeFeatures, vanColors } from './mapData'
import backdrop from './test-backdrop.json'

setWorkerUrl(workerUrl)

const style: StyleSpecification = {
  version: 8,
  sources: {
    backdrop: { type: 'geojson', data: backdrop as FeatureCollection },
    roads: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    routes: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#edf1e9' } },
    { id: 'blocks', type: 'fill', source: 'backdrop', paint: {
      'fill-color': ['match', ['get', 'kind'], 'green', '#dfe9dc', 'built', '#e6ece2',
        'building', '#dfe7dc', 'water', '#d7e8e7', '#e9ede5'],
    } },
    { id: 'local-streets', type: 'line', source: 'backdrop',
      filter: ['in', ['get', 'kind'], ['literal', ['street', 'avenue']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fbfcf9', 'line-width': ['match', ['get', 'kind'], 'avenue', 4, 2] },
    },
    { id: 'road-casing', type: 'line', source: 'roads',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#fafbf7', 'line-width': 10 },
    },
    { id: 'road-open', type: 'line', source: 'roads', filter: ['==', ['get', 'closed'], false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#a2b2a7', 'line-width': 3 },
    },
    { id: 'route-casing', type: 'line', source: 'routes',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#f8faf6', 'line-width': 8, 'line-offset': ['get', 'offset'] },
    },
    { id: 'van-routes', type: 'line', source: 'routes',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ['get', 'color'], 'line-width': 4.5, 'line-offset': ['get', 'offset'] },
    },
    { id: 'road-selected', type: 'line', source: 'roads', filter: ['==', ['get', 'selected'], true],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': '#1f593c', 'line-width': 14, 'line-opacity': 0.25 },
    },
    { id: 'road-closed', type: 'line', source: 'roads', filter: ['==', ['get', 'closed'], true],
      layout: { 'line-join': 'round' },
      paint: { 'line-color': '#a13f32', 'line-width': 4, 'line-dasharray': [1.6, 1.25] },
    },
    { id: 'road-target', type: 'line', source: 'roads', paint: { 'line-width': 18, 'line-opacity': 0 } },
  ],
}

function fitNetwork(map: LibreMap, network: RoadNetwork, duration = 0) {
  const bounds = new LngLatBounds()
  for (const node of network.nodes) bounds.extend(node.coordinate)
  for (const edge of network.edges) for (const coordinate of edge.geometry) bounds.extend(coordinate)
  const padding = map.getContainer().clientWidth < 480 ? 43 : 68
  map.fitBounds(bounds, { padding, maxZoom: 16.5, duration })
}

function addMarkers(map: LibreMap, network: RoadNetwork, state: ScenarioState, synthetic: boolean) {
  const plan = state.stale ? null : state.plan
  const visibleNodes = synthetic ? network.nodes : network.nodes.filter((node) =>
    state.vans.some((van) => van.nodeId === node.id) || state.requests.some((request) => request.nodeId === node.id) ||
    node.label === 'Simulated depot')
  return visibleNodes.map((node) => {
    const requests = state.requests.filter((request) => request.nodeId === node.id)
    const request = requests.find((item) => plan?.routes.some((route) => route.stops.some((stop) => stop.requestId === item.id))) ??
      requests.find((item) => !item.completed) ?? requests[0]
    const occupants = state.vans.map((van, index) => ({ van, index })).filter(({ van }) => van.nodeId === node.id)
    const assignment = plan?.routes.find((route) => route.stops.some((stop) => stop.requestId === request?.id))
    const stopNumber = assignment && assignment.stops.findIndex((stop) => stop.requestId === request?.id) + 1
    const unserved = plan?.unserved.some((item) => item.requestId === request?.id)
    const vanIndex = state.vans.findIndex((van) => van.id === assignment?.vanId)
    const element = document.createElement('div')
    element.className = 'map-node'
    element.setAttribute('aria-hidden', 'true')
    const pin = document.createElement('span')
    pin.className = 'node-pin'
    if (request?.completed) {
      pin.classList.add('pin-complete')
      pin.textContent = '✓'
    } else if (stopNumber) {
      pin.style.setProperty('--pin-color', vanColors[vanIndex % vanColors.length])
      pin.classList.add('pin-assigned')
      pin.textContent = String(stopNumber)
    } else if (unserved) {
      pin.classList.add('pin-unserved')
      pin.textContent = '!'
    } else if (request) {
      pin.textContent = request.id.length === 1 ? request.id.toUpperCase() : '•'
    } else {
      const depot = node.label === 'Depot' || node.label === 'Simulated depot' || occupants.length > 0
      pin.classList.add(depot ? 'pin-depot' : 'pin-junction')
      if (depot) pin.textContent = '◆'
    }

    const label = document.createElement('span')
    label.className = `node-label${request?.id === 'd' ? ' label-left' : ''}`
    label.textContent = request?.label ?? node.label
    if (occupants.length) {
      const fleet = document.createElement('span')
      fleet.className = 'node-fleet'
      for (const { van, index } of occupants) {
        const dot = document.createElement('span')
        dot.className = 'vehicle-dot'
        dot.title = van.label
        dot.style.background = vanColors[index % vanColors.length]
        dot.textContent = van.label.split(' ').at(-1) ?? ''
        fleet.append(dot)
      }
      label.append(fleet)
    }
    element.append(pin, label)
    return new Marker({ element, anchor: 'center' }).setLngLat(node.coordinate).addTo(map)
  })
}

export function RoadMap({ network, synthetic, state, selection, onSelect }: {
  network: RoadNetwork
  synthetic: boolean
  state: ScenarioState
  selection: string | null
  onSelect: (segmentId: string) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<LibreMap | null>(null)
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    if (!container.current) return
    let map: LibreMap
    try {
      map = new LibreMap({
        container: container.current,
        style: synthetic ? style : {
          ...style,
          sources: { roads: style.sources.roads, routes: style.sources.routes },
          layers: style.layers.filter((layer) => layer.id !== 'blocks' && layer.id !== 'local-streets'),
        },
        center: network.nodes[0].coordinate,
        zoom: 15,
        minZoom: 12,
        maxZoom: 19,
        attributionControl: false,
        scrollZoom: false,
        dragRotate: false,
        pitchWithRotate: false,
        renderWorldCopies: false,
      })
    } catch {
      setUnavailable(true)
      return
    }
    mapRef.current = map
    map.touchZoomRotate.disableRotation()
    map.on('load', () => {
      fitNetwork(map, network)
      setReady(true)
    })
    map.on('mouseenter', 'road-target', () => { map.getCanvas().style.cursor = 'pointer' })
    map.on('mouseleave', 'road-target', () => { map.getCanvas().style.cursor = '' })
    map.on('click', 'road-target', (event) => {
      const id: unknown = event.features?.[0]?.properties.id
      if (typeof id === 'string') onSelect(id)
    })
    let width = container.current.clientWidth
    const resize = new ResizeObserver(() => {
      const nextWidth = map.getContainer().clientWidth
      map.resize()
      if (map.loaded() && nextWidth !== width) fitNetwork(map, network)
      width = nextWidth
    })
    resize.observe(container.current)

    return () => {
      resize.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [network, synthetic, onSelect])

  useEffect(() => {
    if (!ready || !mapRef.current) return
    const roads = mapRef.current.getSource<GeoJSONSource>('roads')
    roads?.setData(roadFeatures(network, state.closedSegments, selection))
  }, [network, ready, selection, state.closedSegments])

  useEffect(() => {
    const map = mapRef.current
    if (!ready || !map) return
    map.getSource<GeoJSONSource>('routes')?.setData(routeFeatures(network, state))
    const markers = addMarkers(map, network, state, synthetic)
    for (const coordinate of closureMarkerCoordinates(network, state.closedSegments)) {
      const element = document.createElement('div')
      element.className = 'closure-marker'
      element.setAttribute('aria-hidden', 'true')
      markers.push(new Marker({ element, anchor: 'center' }).setLngLat(coordinate).addTo(map))
    }
    return () => { markers.forEach((marker) => marker.remove()) }
  }, [network, ready, state, synthetic])

  return (
    <>
      <div ref={container} className="map-canvas" aria-label={synthetic ? 'Interactive test road map' : 'Interactive Lakshmi Chowk road map'} />
      {unavailable && <div className="map-unavailable" role="status">Map unavailable. Use the road list to manage closures.</div>}
      {ready && <div className="map-controls" aria-label="Map controls">
        <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn()}><Plus size={19} /></button>
        <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut()}><Minus size={19} /></button>
        <button type="button" className="icon-button" aria-label="Fit road network" onClick={() => {
          if (mapRef.current) fitNetwork(mapRef.current, network, 240)
        }}><LocateFixed size={18} /></button>
      </div>}
    </>
  )
}
