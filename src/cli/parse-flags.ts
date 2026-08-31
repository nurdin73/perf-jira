import {
  parseCapacityFlag,
  parseDeductionFlag,
  parseMonthFlag,
  parseYearFlag,
} from './validate'

export type ParsedFlags = {
  month?: number
  year?: number
  out?: string
  storyPointCapacity?: number
  capacityDeduction?: number
  help?: boolean
}

export function parseFlags(argv: string[]): ParsedFlags {
  const args = [...argv]
  const flags: ParsedFlags = {}

  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    const value = args[i + 1]

    if (flag === '--help' || flag === '-h') {
      flags.help = true
      continue
    }
    if (flag === '--month' && value) {
      flags.month = parseMonthFlag(value)
      i++
      continue
    }
    if (flag === '--year' && value) {
      flags.year = parseYearFlag(value)
      i++
      continue
    }
    if (flag === '--out' && value) {
      flags.out = value
      i++
      continue
    }
    if (flag === '--capacity' && value) {
      flags.storyPointCapacity = parseCapacityFlag(value)
      i++
      continue
    }
    if (flag === '--deduction' && value) {
      flags.capacityDeduction = parseDeductionFlag(value)
      i++
      continue
    }
  }

  return flags
}
