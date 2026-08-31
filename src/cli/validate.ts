export function isValidMonth(month: number): boolean {
  return Number.isInteger(month) && month >= 1 && month <= 12
}

export function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year >= 2000
}

export function isValidCapacity(capacity: number): boolean {
  return Number.isInteger(capacity) && capacity >= 1
}

export function isValidDeduction(
  deduction: number,
  capacity: number,
): boolean {
  return Number.isInteger(deduction) && deduction >= 0 && deduction < capacity
}

export function parseMonthFlag(value: string): number | undefined {
  const month = Number(value)
  return isValidMonth(month) ? month : undefined
}

export function parseYearFlag(value: string): number | undefined {
  const year = Number(value)
  return isValidYear(year) ? year : undefined
}

export function parseCapacityFlag(value: string): number | undefined {
  const capacity = Number(value)
  return isValidCapacity(capacity) ? capacity : undefined
}

export function parseDeductionFlag(value: string): number | undefined {
  const deduction = Number(value)
  return Number.isInteger(deduction) && deduction >= 0 ? deduction : undefined
}
