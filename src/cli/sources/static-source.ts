import type { PeriodDefaults, PeriodDefaultsSource } from './types'

const jakartaFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: 'numeric',
})

function currentJakartaPeriod(): PeriodDefaults {
  const parts = jakartaFormatter.formatToParts(new Date())
  const year = Number(parts.find((part) => part.type === 'year')?.value)
  const month = Number(parts.find((part) => part.type === 'month')?.value)
  return { month, year }
}

export class StaticPeriodDefaultsSource implements PeriodDefaultsSource {
  async suggest(): Promise<PeriodDefaults> {
    return currentJakartaPeriod()
  }
}
