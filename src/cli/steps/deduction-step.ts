import { STORY_POINT_CAPACITY } from '../../constants'
import { askNumber } from '../prompt'
import type { PeriodDefaults } from '../sources/types'
import type { PromptContext } from './types'

export async function askDeductionStep(
  ctx: PromptContext,
  _defaults: PeriodDefaults,
): Promise<PromptContext> {
  if (ctx.capacityDeduction != null) {
    return ctx
  }

  const capacity = ctx.storyPointCapacity ?? STORY_POINT_CAPACITY
  const capacityDeduction = await askNumber('Capacity deduction per sprint', {
    min: 0,
    max: capacity - 1,
    defaultValue: 0,
    invalidMessage: `Deduction tidak valid. Masukkan bilangan bulat 0–${capacity - 1}.`,
  })

  return { ...ctx, capacityDeduction }
}
