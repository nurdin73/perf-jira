import { askNumber } from '../prompt'
import type { PeriodDefaults } from '../sources/types'
import type { PromptContext } from './types'

export async function askYearStep(
  ctx: PromptContext,
  defaults: PeriodDefaults,
): Promise<PromptContext> {
  if (ctx.year != null) {
    return ctx
  }

  const year = await askNumber('Tahun (YYYY)', {
    min: 2000,
    defaultValue: defaults.year,
    invalidMessage: 'Tahun tidak valid. Masukkan bilangan bulat >= 2000.',
  })

  return { ...ctx, year }
}
