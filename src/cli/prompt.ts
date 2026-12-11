import * as readline from 'node:readline/promises'
import { stdin as input, stdout as output } from 'node:process'
import { isCancel, select } from '@clack/prompts'
import { MONTH_OPTIONS } from './months'

let rl: readline.Interface | null = null

function getInterface(): readline.Interface {
  if (!rl) {
    rl = readline.createInterface({ input, output })
  }
  return rl
}

export async function closePrompt(): Promise<void> {
  if (rl) {
    rl.close()
    rl = null
  }
}

export async function askLine(question: string): Promise<string> {
  const answer = await getInterface().question(question)
  return answer.trim()
}

export async function askNumber(
  label: string,
  options: {
    min: number
    max?: number
    exclusiveMin?: boolean
    exclusiveMax?: boolean
    allowDecimal?: boolean
    defaultValue?: number
    invalidMessage: string
  },
): Promise<number> {
  const defaultHint =
    options.defaultValue != null ? ` [${options.defaultValue}]` : ''

  for (;;) {
    const raw = await askLine(`${label}${defaultHint}: `)
    if (raw === '' && options.defaultValue != null) {
      return options.defaultValue
    }

    const value = Number(raw)
    const isValidType = options.allowDecimal
      ? Number.isFinite(value)
      : Number.isInteger(value)
    const withinMin =
      isValidType &&
      (options.exclusiveMin ? value > options.min : value >= options.min)
    const withinMax =
      options.max == null ||
      (isValidType &&
        (options.exclusiveMax ? value < options.max : value <= options.max))

    if (withinMin && withinMax) {
      return value
    }

    console.log(options.invalidMessage)
  }
}

export async function askMonthSelect(defaultValue?: number): Promise<number> {
  const month = await select({
    message: 'Pilih bulan',
    options: MONTH_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
    })),
    initialValue: defaultValue,
  })

  if (isCancel(month)) {
    console.log('Dibatalkan.')
    process.exit(0)
  }

  return month
}
