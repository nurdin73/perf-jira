import { loadSheetConfig } from './config'
import { GoogleSheetWriter } from './google-sheet-writer'
import { NoopSheetWriter } from './noop-writer'
import type { KpiSheetWriter } from './types'

export function createSheetWriter(): KpiSheetWriter {
  const config = loadSheetConfig()
  return config ? new GoogleSheetWriter(config) : new NoopSheetWriter()
}
