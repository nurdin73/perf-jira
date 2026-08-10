import type { KpiSummary } from '../types'

export type SummaryMetricKey =
  | 'storyPointPercentage'
  | 'averageLeadTimeDays'
  | 'totalFeedbackCount'

export function formatSummaryValue(
  key: SummaryMetricKey,
  summary: KpiSummary,
): string {
  switch (key) {
    case 'storyPointPercentage':
      return `${summary.storyPointPercentage.toFixed(1)}%`
    case 'averageLeadTimeDays':
      return summary.averageLeadTimeDays == null
        ? 'N/A'
        : summary.averageLeadTimeDays.toFixed(1)
    case 'totalFeedbackCount':
      return String(summary.totalFeedbackCount)
  }
}
