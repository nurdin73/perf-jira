import type { PeriodDefaults } from '../sources/types'

export type PromptContext = {
  month?: number
  year?: number
  out?: string
  storyPointCapacity?: number
  capacityDeduction?: number
}

export type PromptStep = {
  id: string
  ask(ctx: PromptContext, defaults: PeriodDefaults): Promise<PromptContext>
}
