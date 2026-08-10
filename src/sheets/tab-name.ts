import { monthNumberToLabel } from '../cli/months'
import { SHEET_MAPPING } from './mapping'

export function buildMonthlyTabName(month: number, year: number): string {
  const monthLabel = monthNumberToLabel(month)
  return SHEET_MAPPING.tasks.tabNamePattern
    .replace('{monthLabel}', monthLabel)
    .replace('{year}', String(year))
}
