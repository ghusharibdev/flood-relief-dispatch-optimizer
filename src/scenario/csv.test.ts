import { describe, expect, it } from 'vitest'
import { previewRequestsCsv, requestsCsvTemplate } from './csv'
import { testNetwork, testRequests } from './fixture'
import { loadScenario, saveScenario } from './persistence'
import { createScenario, scenarioReducer } from './state'

const header = 'site_id,label,kits,priority\n'

describe('request CSV', () => {
  it('previews quoted fields, escaped quotes, CRLF and a UTF-8 BOM', () => {
    const source = '\uFEFFsite_id,label,kits,priority\r\na,"Kitchen, \"\"north\"\"",3,HIGH\r\nb,"Room\r\nTwo",2,medium'
    const result = previewRequestsCsv(source, testNetwork, testRequests)
    expect(result.error).toBeUndefined()
    expect(result.rows.map(({ line, draft }) => ({ line, draft }))).toEqual([
      { line: 2, draft: { nodeId: 'a', label: 'Kitchen, "north"', kits: 3, priority: 'high' } },
      { line: 3, draft: { nodeId: 'b', label: 'Room\nTwo', kits: 2, priority: 'medium' } },
    ])
  })

  it('identifies invalid fields, existing request labels and rows over the solver limit', () => {
    const source = header + 'missing,New request,0,critical\na,site a,4,high\n' +
      Array.from({ length: 5 }, (_, index) => `a,New request ${index},2,low`).join('\n')
    const { rows } = previewRequestsCsv(source, testNetwork, testRequests)
    expect(rows[0].errors).toHaveLength(3)
    expect(rows[1].errors).toEqual(['This request label is already in use.'])
    expect(rows.at(-1)?.errors).toEqual(['This scenario allows 10 pending requests.'])
  })

  it('reports the physical line of malformed quoting', () => {
    const result = previewRequestsCsv(header + 'a,Valid,2,medium\nb,"Unterminated', testNetwork, testRequests)
    expect(result.error).toBe('Line 3: close the quoted field.')
    expect(result.rows).toHaveLength(1)
  })

  it('commits a valid batch atomically and restores stale imported requests from storage', () => {
    const initial = scenarioReducer(createScenario(), { type: 'generate' })
    const draft = previewRequestsCsv(requestsCsvTemplate('a'), testNetwork, testRequests).rows[0].draft!
    const invalid = scenarioReducer(initial, { type: 'import', drafts: [draft, { ...draft, nodeId: 'missing' }] })
    expect(invalid).toBe(initial)
    const imported = scenarioReducer(initial, { type: 'import', drafts: [draft] })
    expect(imported.stale).toBe(true)
    expect(imported.requests.at(-1)).toMatchObject({ id: 'import-1', completed: false, nodeId: 'a' })
    let saved = ''
    const storage = { getItem: () => saved, setItem: (_key: string, value: string) => { saved = value } }
    saveScenario(imported, storage)
    expect(loadScenario(storage)).toEqual(imported)
    const revised = scenarioReducer(imported, { type: 'generate' })
    expect(revised.comparison?.before).toBe(initial.plan)
    expect(revised.plan?.routes.flatMap((route) => route.stops).some((stop) => stop.requestId === 'import-1') ||
      revised.plan?.unserved.some((item) => item.requestId === 'import-1')).toBe(true)
  })
})
