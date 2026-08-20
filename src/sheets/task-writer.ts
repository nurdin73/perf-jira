import type { sheets_v4 } from 'googleapis'
import { toCsvRows } from '../csv'
import type { TaskMetric } from '../types'
import { columnIndexToLetter } from './column-letters'
import { SHEET_MAPPING } from './mapping'
import { ensureMonthlyTab } from './sheet-tabs'

function quoteSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`
}

export function buildTaskSheetValues(tasks: TaskMetric[]): string[][] {
  const header = [...SHEET_MAPPING.tasks.columns]
  const rows = toCsvRows(tasks).map((row) =>
    SHEET_MAPPING.tasks.columns.map((column) => row[column]),
  )
  return [header, ...rows]
}

export async function writeTasksTab(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabName: string,
  tasks: TaskMetric[],
): Promise<{ created: boolean; rowCount: number }> {
  const { created } = await ensureMonthlyTab(sheets, spreadsheetId, tabName)
  const values = buildTaskSheetValues(tasks)
  const lastColumn = columnIndexToLetter(SHEET_MAPPING.tasks.columns.length)
  const quotedTab = quoteSheetTitle(tabName)

  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${quotedTab}!A:${lastColumn}`,
  })

  if (values.length === 0) {
    return { created, rowCount: 0 }
  }

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${quotedTab}!A1`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values },
  })

  return { created, rowCount: tasks.length }
}
