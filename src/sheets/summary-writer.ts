import type { KpiSummary } from '../types'
import { resolveSummaryCell } from './column-letters'
import { SHEET_MAPPING } from './mapping'
import { formatSummaryValue, type SummaryMetricKey } from './summary-values'

export type SheetValueUpdate = {
  range: string
  values: string[][]
  cell: string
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
  const { startColumn, metrics } = SHEET_MAPPING.summary

  for (const [key, mapping] of Object.entries(metrics) as Array<
    [SummaryMetricKey, { row: number }]
  >) {
    const row = mapping.row
    if (!row) continue

    const cell = resolveSummaryCell(startColumn, summary.month, row)
    updates.push({
      range: buildRange(summaryTabName, cell),
      values: [[formatSummaryValue(key, summary)]],
      cell,
    })
  }

  return updates
}
