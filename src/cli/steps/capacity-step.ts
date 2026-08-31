import { STORY_POINT_CAPACITY } from '../../constants'
import { askNumber } from '../prompt'
import type { PeriodDefaults } from '../sources/types'
import type { PromptContext } from './types'

export async function askCapacityStep(
  ctx: PromptContext,
  _defaults: PeriodDefaults,
): Promise<PromptContext> {
  if (ctx.storyPointCapacity != null) {
    return ctx
  }

  const storyPointCapacity = await askNumber('Story point capacity', {
    min: 1,
    defaultValue: STORY_POINT_CAPACITY,
    invalidMessage: 'Capacity tidak valid. Masukkan bilangan bulat >= 1.',
  })

  return { ...ctx, storyPointCapacity }
}
