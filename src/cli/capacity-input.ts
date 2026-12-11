import { STORY_POINT_CAPACITY } from '../constants'
import type { SprintCapacityMap } from '../types'
import { askNumber, closePrompt } from './prompt'

/** One sprint shown in the prompt. `detail` is a human-readable line (dates, working days). */
export type SprintPromptItem = {
  id: number
  name: string
  detail: string
}

export type CapacityRequest = {
  interactive: boolean
  storyPointCapacity?: number
  capacityDeduction?: number
}

export type CapacityInput = {
  storyPointCapacity: number
  capacityDeduction: number
  sprintCapacities: SprintCapacityMap
}

async function askCapacityAndDeduction(
  label: string,
  defaults: { capacity: number; deduction: number },
): Promise<{ capacity: number; deduction: number }> {
  const capacity = await askNumber(`${label} capacity`, {
    min: 0,
    exclusiveMin: true,
    allowDecimal: true,
    defaultValue: defaults.capacity,
    invalidMessage: 'Capacity tidak valid. Masukkan angka > 0.',
  })
  const defaultDeduction =
    defaults.deduction < capacity ? defaults.deduction : 0
  const deduction = await askNumber(`${label} deduction`, {
    min: 0,
    max: capacity,
    exclusiveMax: true,
    allowDecimal: true,
    defaultValue: defaultDeduction,
    invalidMessage: `Deduction tidak valid. Masukkan angka >= 0 dan < ${capacity}.`,
  })
  return { capacity, deduction }
}

/**
 * Resolves capacity for the selected month.
 *
 * Interactive: asks capacity and deduction for each closed sprint in the month.
 * If the month has no sprints, asks one global capacity for the month fallback.
 *
 * Non-interactive: uses the flag values (or defaults) for every sprint, with no prompts.
 */
export async function resolveCapacityInput(
  request: CapacityRequest,
  sprints: SprintPromptItem[],
): Promise<CapacityInput> {
  const defaultCapacity = request.storyPointCapacity ?? STORY_POINT_CAPACITY
  const defaultDeduction = request.capacityDeduction ?? 0
  const sprintCapacities: SprintCapacityMap = new Map()

  if (!request.interactive) {
    return {
      storyPointCapacity: defaultCapacity,
      capacityDeduction: defaultDeduction,
      sprintCapacities,
    }
  }

  try {
    if (sprints.length === 0) {
      console.log('Tidak ada sprint selesai di bulan ini. Isi capacity untuk perhitungan dari hari kerja bulan.')
      const global = await askCapacityAndDeduction('Story point', {
        capacity: defaultCapacity,
        deduction: defaultDeduction,
      })
      return {
        storyPointCapacity: global.capacity,
        capacityDeduction: global.deduction,
        sprintCapacities,
      }
    }

    console.log(`Sprint selesai di bulan ini: ${sprints.length}. Isi total capacity dan deduction untuk tiap sprint.`)
    for (const sprint of sprints) {
      console.log(`  - ${sprint.name}  ${sprint.detail}`)
    }
    for (const sprint of sprints) {
      const value = await askCapacityAndDeduction(sprint.name, {
        capacity: defaultCapacity,
        deduction: defaultDeduction,
      })
      sprintCapacities.set(sprint.id, {
        capacity: value.capacity,
        deduction: value.deduction,
      })
    }
    return {
      storyPointCapacity: defaultCapacity,
      capacityDeduction: defaultDeduction,
      sprintCapacities,
    }
  } finally {
    await closePrompt()
  }
}
