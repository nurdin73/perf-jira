import type { KpiSummary, TaskMetric } from '../types'

export type SheetConfig = {
  spreadsheetId: string
  summaryTabName: string
  credentialsPath: string
}

export type SheetWriteResult = {
  status: 'skipped' | 'verified' | 'written'
  message: string
}

export interface KpiSheetWriter {
  isConfigured(): boolean
  verifyConnection(): Promise<void>
  write(summary: KpiSummary, tasks: TaskMetric[]): Promise<SheetWriteResult>
}
