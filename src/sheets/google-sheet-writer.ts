import type { KpiSummary, TaskMetric } from '../types'
import { monthNumberToLabel } from '../cli/months'
import { getSheetsClient } from './client'
import { buildSummaryUpdates } from './summary-writer'
import { listTabTitles } from './sheet-tabs'
import { buildMonthlyTabName } from './tab-name'
import { writeTasksTab } from './task-writer'
import type { KpiSheetWriter, SheetConfig, SheetWriteResult } from './types'

export class GoogleSheetWriter implements KpiSheetWriter {
  constructor(private config: SheetConfig) {}

  isConfigured(): boolean {
    return true
  }

  async verifyConnection(): Promise<void> {
    const sheets = getSheetsClient(this.config.credentialsPath)
    const tabTitles = await listTabTitles(sheets, this.config.spreadsheetId)

    if (!tabTitles.includes(this.config.summaryTabName)) {
      throw new Error(
        `Summary tab "${this.config.summaryTabName}" not found in spreadsheet "${this.config.spreadsheetId}". Available tabs: ${tabTitles.join(', ') || '(none)'}`,
      )
    }
  }

  async write(
    summary: KpiSummary,
    tasks: TaskMetric[],
  ): Promise<SheetWriteResult> {
    await this.verifyConnection()

    const sheets = getSheetsClient(this.config.credentialsPath)
    const summaryUpdates = buildSummaryUpdates(
      this.config.summaryTabName,
      summary,
    )

    if (summaryUpdates.length > 0) {
      await sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: this.config.spreadsheetId,
        requestBody: {
          valueInputOption: 'USER_ENTERED',
          data: summaryUpdates.map(({ range, values }) => ({ range, values })),
        },
      })
    }

    const taskTabName = buildMonthlyTabName(summary.month, summary.year)
    const taskResult = await writeTasksTab(
      sheets,
      this.config.spreadsheetId,
      taskTabName,
      tasks,
    )

    const parts: string[] = []
    if (summaryUpdates.length > 0) {
      const monthLabel = monthNumberToLabel(summary.month)
      const cells = summaryUpdates.map((update) => update.cell).join(', ')
      parts.push(
        `Summary: ${summaryUpdates.length} cell(s) on "${this.config.summaryTabName}" (${monthLabel} → ${cells})`,
      )
    }
    parts.push(
      `tasks: ${taskResult.rowCount} row(s) on "${taskTabName}"${taskResult.created ? ' (new tab)' : ''}`,
    )

    return {
      status: 'written',
      message: parts.join('; '),
    }
  }
}
