export type PeriodDefaults = {
  month?: number
  year?: number
}

export interface PeriodDefaultsSource {
  /** Optional pre-fill for prompts (e.g. from Google Sheet later) */
  suggest(): Promise<PeriodDefaults>
}
