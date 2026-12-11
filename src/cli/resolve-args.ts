import { STORY_POINT_CAPACITY } from "../constants";
import type { CliArgs } from "../types";
import { parseFlags, type ParsedFlags } from "./parse-flags";
import { closePrompt } from "./prompt";
import { StaticPeriodDefaultsSource } from "./sources/static-source";
import { askMonthStep } from "./steps/month-step";
import type { PromptContext } from "./steps/types";
import { askYearStep } from "./steps/year-step";
import {
  isValidCapacity,
  isValidDeduction,
  isValidMonth,
  isValidYear,
} from "./validate";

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

Notes:
  --capacity and --deduction apply to every sprint in the month (total per sprint, not per 9 working days).
  With --month and --year, the script runs without prompts.
`);
}

function flagsToContext(flags: ParsedFlags): PromptContext {
  return {
    month: flags.month,
    year: flags.year,
    out: flags.out,
  };
}

async function runMissingSteps(flags: ParsedFlags): Promise<PromptContext> {
  let ctx = flagsToContext(flags);
  const needsPrompt = ctx.month == null || ctx.year == null;
  if (!needsPrompt) {
    return ctx;
  }
  const defaults = await new StaticPeriodDefaultsSource().suggest();
  try {
    ctx = await askMonthStep(ctx, defaults);
    ctx = await askYearStep(ctx, defaults);
    return ctx;
  } finally {
    await closePrompt();
  }
}

function buildCliArgs(
  ctx: PromptContext,
  flags: ParsedFlags,
  interactive: boolean,
): CliArgs {
  const { month, year, out } = ctx;

  if (
    month == null ||
    year == null ||
    !isValidMonth(month) ||
    !isValidYear(year)
  ) {
    printUsage();
    throw new Error("Required: month (1–12) and year (>= 2000)");
  }

  const storyPointCapacity = flags.storyPointCapacity ?? STORY_POINT_CAPACITY;
  if (
    flags.storyPointCapacity != null &&
    !isValidCapacity(storyPointCapacity)
  ) {
    printUsage();
    throw new Error("Invalid --capacity (must be an integer >= 1)");
  }

  if (
    flags.capacityDeduction != null &&
    !isValidDeduction(flags.capacityDeduction, storyPointCapacity)
  ) {
    printUsage();
    throw new Error(
      `Invalid --deduction (must be an integer 0–${storyPointCapacity - 1})`,
    );
  }

  const paddedMonth = String(month).padStart(2, "0");
  return {
    month,
    year,
    out: out ?? `kpi-${year}-${paddedMonth}.csv`,
    interactive,
    storyPointCapacity: flags.storyPointCapacity,
    capacityDeduction: flags.capacityDeduction,
  };
}

export async function resolveCliArgs(argv: string[]): Promise<CliArgs> {
  const flags = parseFlags(argv);
  if (flags.help) {
    printUsage();
    process.exit(0);
  }

  const interactive = flags.month == null || flags.year == null;
  const ctx = await runMissingSteps(flags);
  return buildCliArgs(ctx, flags, interactive);
}
