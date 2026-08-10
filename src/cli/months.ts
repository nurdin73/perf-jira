export type MonthOption = {
  value: number
  label: string
}

export const MONTH_OPTIONS: readonly MonthOption[] = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
] as const

const labelByValue = new Map(
  MONTH_OPTIONS.map((option) => [option.value, option.label]),
)

export function monthNumberToLabel(month: number): string {
  return labelByValue.get(month) ?? String(month)
}
