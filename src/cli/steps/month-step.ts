import { askMonthSelect } from '../prompt'
import type { PeriodDefaults } from '../sources/types'
import type { PromptContext } from './types'

export async function askMonthStep(
  ctx: PromptContext,
  defaults: PeriodDefaults,
): Promise<PromptContext> {
  if (ctx.month != null) {
    return ctx
  }

  const month = await askMonthSelect(defaults.month)

  return { ...ctx, month }
}
