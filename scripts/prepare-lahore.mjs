import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { buildLahoreDemo, verifyLahoreDemo } from '../src/scenario/lahoreDemo.ts'
import { extractOsmNetwork, lahoreBounds, lahoreSourceUrl } from '../src/scenario/osm.ts'

const input = process.argv[2]
const bundle = new URL('../src/scenario/lahore.bundle.json', import.meta.url)
try {
  if (process.argv.length > 3) throw new Error('Usage: npm run prepare:lahore -- [osm-snapshot.json | --verify]')
  let definition
  if (input === '--verify') {
    definition = JSON.parse(await readFile(bundle, 'utf8'))
    verifyLahoreDemo(definition)
  } else {
    let raw
    if (input) {
      raw = await readFile(input, 'utf8')
    } else {
      const response = await fetch(lahoreSourceUrl, {
        headers: { 'User-Agent': 'Flood Relief Dispatch Optimizer development extract' },
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) throw new Error(`OpenStreetMap API returned HTTP ${response.status}`)
      raw = await response.text()
    }
    const snapshot = JSON.parse(raw.replace(/^\uFEFF/, ''))
    if (!Array.isArray(snapshot.elements)) throw new Error('Expected OpenStreetMap API or Overpass JSON with an elements array.')
    definition = buildLahoreDemo(extractOsmNetwork(snapshot, lahoreBounds))
    verifyLahoreDemo(definition)
    const bounds = snapshot.bounds
    const sourceBounds = bounds && [bounds.minlon, bounds.minlat, bounds.maxlon, bounds.maxlat]
    const source = sourceBounds?.every(Number.isFinite)
      ? `https://api.openstreetmap.org/api/0.6/map.json?bbox=${sourceBounds.join(',')}`
      : lahoreSourceUrl
    const metadata = {
      source,
      clippedBounds: lahoreBounds,
      input: input ? 'Supplied OSM snapshot' : 'OpenStreetMap API',
      inputSha256: createHash('sha256').update(raw).digest('hex'),
      osmTimestamp: snapshot.osm3s?.timestamp_osm_base,
      license: 'https://opendatacommons.org/licenses/odbl/1-0/',
      prepared: new Date().toISOString(),
    }
    await writeFile(bundle, JSON.stringify({ ...definition, metadata }) + '\n')
  }
  const { network } = definition
  const segment = network.segments.find((item) => item.id === definition.demo.segmentId)
  console.log(JSON.stringify({
    nodes: network.nodes.length,
    segments: network.segments.length,
    oneWaySegments: 2 * network.segments.length - network.edges.length,
    close: segment.label,
    ...definition.demo,
  }, null, 2))
} catch (error) {
  console.error(`Lahore ${input === '--verify' ? 'verification' : 'preparation'} failed. ${error.message}`)
  if (error.cause?.code) console.error(error.cause.code)
  process.exitCode = 1
}
