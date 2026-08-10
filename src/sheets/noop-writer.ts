import type { KpiSummary, TaskMetric } from '../types'
import type { KpiSheetWriter, SheetWriteResult } from './types'

export class NoopSheetWriter implements KpiSheetWriter {
  isConfigured(): boolean {
    return false
  }

  async verifyConnection(): Promise<void> {
    return
  }

  async write(
    _summary: KpiSummary,
    _tasks: TaskMetric[],
  ): Promise<SheetWriteResult> {
    return {
      status: 'skipped',
      message: 'Google Sheets not configured.',
    }
  }
}
