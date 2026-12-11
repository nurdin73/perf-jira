import { STORY_POINT_CAPACITY } from '../constants'
import type { SprintCapacityMap } from '../types'
import { askNumber, closePrompt } from './prompt'

/** One sprint shown in the prompt. `detail` is a human-readable line (dates, working days). */
export type SprintPromptItem = {
  id: number
  name: string
  detail: string
  holidayDates?: string[]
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

function suggestDeduction(
  capacity: number,
  explicitDeduction: number,
  holidayCount: number,
): number {
  if (explicitDeduction > 0 && explicitDeduction < capacity) {
    return explicitDeduction
  }
  // In man-day scale (e.g. capacity <= 20), 1 holiday/leave day maps 1:1 to 1 SP.
  if (holidayCount > 0 && capacity <= 20 && holidayCount < capacity) {
    return holidayCount
  }
  return 0
}

async function askCapacityAndDeduction(
  label: string,
  defaults: { capacity: number; deduction: number; holidayDates?: string[] },
): Promise<{ capacity: number; deduction: number }> {
  const capacity = await askNumber(
    `${label} base capacity (sebelum potong cuti/libur/oncall)`,
    {
      min: 0,
      exclusiveMin: true,
      allowDecimal: true,
      defaultValue: defaults.capacity,
      invalidMessage: 'Capacity tidak valid. Masukkan angka > 0.',
    },
  )
  const holidayCount = defaults.holidayDates?.length ?? 0
  const defaultDeduction = suggestDeduction(
    capacity,
    defaults.deduction,
    holidayCount,
  )
  const deduction = await askNumber(
    `${label} deduction (cuti/libur/oncall)`,
    {
      min: 0,
      max: capacity,
      exclusiveMax: true,
      allowDecimal: true,
      defaultValue: defaultDeduction,
      invalidMessage: `Deduction tidak valid. Masukkan angka >= 0 dan < ${capacity}.`,
    },
  )
  const effective = capacity - deduction
  const breakdown = deduction > 0 ? ` (${capacity} − ${deduction})` : ''
  console.log(`  → Effective capacity ${label}: ${effective}${breakdown}`)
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

    console.log(
      `Sprint selesai di bulan ini: ${sprints.length}. Isi base capacity dan deduction (cuti/libur/oncall) untuk tiap sprint.`,
    )
    for (const sprint of sprints) {
      const holidayNote =
        sprint.holidayDates && sprint.holidayDates.length > 0
          ? `  (cuti/libur: ${sprint.holidayDates.join(', ')})`
          : ''
      console.log(`  - ${sprint.name}  ${sprint.detail}${holidayNote}`)
    }
    for (const sprint of sprints) {
      const value = await askCapacityAndDeduction(sprint.name, {
        capacity: defaultCapacity,
        deduction: defaultDeduction,
        holidayDates: sprint.holidayDates,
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
