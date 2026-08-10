export function isValidMonth(month: number): boolean {
  return Number.isInteger(month) && month >= 1 && month <= 12
}

export function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year >= 2000
}

export function parseMonthFlag(value: string): number | undefined {
  const month = Number(value)
  return isValidMonth(month) ? month : undefined
}

export function parseYearFlag(value: string): number | undefined {
  const year = Number(value)
  return isValidYear(year) ? year : undefined
}
