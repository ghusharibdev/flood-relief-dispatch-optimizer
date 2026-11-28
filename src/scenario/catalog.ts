import type { ScenarioDefinition } from './definition'
import { testScenario } from './fixture'

const bundles = import.meta.glob<ScenarioDefinition>('./lahore.bundle.json', { eager: true, import: 'default' })
const lahore = bundles['./lahore.bundle.json']

export const scenarioCatalog = lahore ? [lahore, testScenario] : [testScenario]
