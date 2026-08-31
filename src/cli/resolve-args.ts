import { STORY_POINT_CAPACITY } from '../constants'
import type { CliArgs } from '../types'
import { parseFlags, type ParsedFlags } from './parse-flags'
import { closePrompt } from './prompt'
import { StaticPeriodDefaultsSource } from './sources/static-source'
import type { PeriodDefaults } from './sources/types'
import { askCapacityStep } from './steps/capacity-step'
import { askDeductionStep } from './steps/deduction-step'
import { askMonthStep } from './steps/month-step'
import type { PromptContext } from './steps/types'
import { askYearStep } from './steps/year-step'
import {
  isValidCapacity,
  isValidDeduction,
  isValidMonth,
  isValidYear,
} from './validate'

export function printUsage(): void {
  console.log(`Usage:
  bun run start
  bun run start -- --month <1-12> --year <YYYY> [--capacity <n>] [--deduction <n>] [--out <path>]

Examples:
  bun run start
  bun run start -- --month 7 --year 2026
  bun run start -- --month 7 --year 2026 --capacity 350
  bun run start -- --month 7 --year 2026 --capacity 400 --deduction 100
  bun run start -- --month 7 --year 2026 --out ./reports/kpi-2026-07.csv
`)
}

function flagsToContext(flags: ParsedFlags): PromptContext {
  return {
    month: flags.month,
    year: flags.year,
    out: flags.out,
    storyPointCapacity: flags.storyPointCapacity,
    capacityDeduction: flags.capacityDeduction,
  }
}

async function runMissingSteps(
  flags: ParsedFlags,
  defaults: PeriodDefaults,
): Promise<PromptContext> {
  let ctx = flagsToContext(flags)

  const needsPrompt = ctx.month == null || ctx.year == null
  if (!needsPrompt) {
    return ctx
  }

  try {
    ctx = await askMonthStep(ctx, defaults)
    ctx = await askYearStep(ctx, defaults)
    ctx = await askCapacityStep(ctx, defaults)
    ctx = await askDeductionStep(ctx, defaults)
    return ctx
  } finally {
    await closePrompt()
  }
}

function buildCliArgs(ctx: PromptContext): CliArgs {
  const { month, year, out } = ctx
  const storyPointCapacity = ctx.storyPointCapacity ?? STORY_POINT_CAPACITY
  const capacityDeduction = ctx.capacityDeduction ?? 0

  if (month == null || year == null || !isValidMonth(month) || !isValidYear(year)) {
    printUsage()
    throw new Error('Required: month (1–12) and year (>= 2000)')
  }

  if (!isValidCapacity(storyPointCapacity)) {
    printUsage()
    throw new Error('Invalid --capacity (must be an integer >= 1)')
  }

  if (!isValidDeduction(capacityDeduction, storyPointCapacity)) {
    printUsage()
    throw new Error(
      `Invalid --deduction (must be an integer 0–${storyPointCapacity - 1})`,
    )
  }

  const paddedMonth = String(month).padStart(2, '0')
  return {
    month,
    year,
    out: out ?? `kpi-${year}-${paddedMonth}.csv`,
    storyPointCapacity,
    capacityDeduction,
  }
}

export async function resolveCliArgs(argv: string[]): Promise<CliArgs> {
  const flags = parseFlags(argv)

  if (flags.help) {
    printUsage()
    process.exit(0)
  }

  const defaultsSource = new StaticPeriodDefaultsSource()
  const defaults = await defaultsSource.suggest()
  const ctx = await runMissingSteps(flags, defaults)
  return buildCliArgs(ctx)
}
