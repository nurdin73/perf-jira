import type { KpiSummary } from '../types'
import { SHEET_MAPPING } from './mapping'
import { formatSummaryValue, type SummaryMetricKey } from './summary-values'

export type SheetValueUpdate = {
  range: string
  values: string[][]
}

const CELL_PATTERN = /^[A-Z]+[0-9]+$/i

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`
}

function buildRange(tabName: string, cell: string): string {
  if (!CELL_PATTERN.test(cell)) {
    throw new Error(`Invalid summary cell address: "${cell}"`)
  }
  return `${quoteSheetTitle(tabName)}!${cell}`
}

export function buildSummaryUpdates(
  summaryTabName: string,
  summary: KpiSummary,
): SheetValueUpdate[] {
  const updates: SheetValueUpdate[] = []

  for (const [key, mapping] of Object.entries(SHEET_MAPPING.summary) as Array<
    [SummaryMetricKey, { cell: string }]
  >) {
    const cell = mapping.cell?.trim()
    if (!cell) continue

    updates.push({
      range: buildRange(summaryTabName, cell),
      values: [[formatSummaryValue(key, summary)]],
    })
  }

  return updates
}
