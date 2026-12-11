import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { ClosedSprintMetric, KpiSummary, TaskMetric } from '../types'

export const DEFAULT_HISTORY_DIR = 'history'

export type ReportSprintSnapshot = {
  id: number
  name: string
  startDate: string | null
  endDate: string | null
  completeDate: string | null
  workingDays: number
  storyPointCapacity: number
  capacityDeduction: number
  capacityStoryPoints: number
  achievedStoryPoints: number
  storyPointPercentage: number
}

export type ReportTaskSnapshot = {
  key: string
  title: string
  workType: string | null
  link: string
  storyPoints: number | null
  feedbackCount: number | null
  startDate: string | null
  endDate: string | null
  leadTimeDays: number | null
  isComplete: boolean
  parentKey?: string
  sprintName: string | null
}

export type MonthlyReportSnapshot = {
  schemaVersion: 1
  generatedAt: string
  monthKey: string
  year: number
  month: number
  userLabel: string
  totalStoryPoints: number
  capacityStoryPoints: number
  storyPointPercentage: number
  capacitySource: 'sprints' | 'month'
  totalWorkingDays: number
  excludedHolidayDays: number
  averageLeadTimeDays: number | null
  totalFeedbackCount: number
  closedSprintCount: number
  totalTaskCount: number
  completeTaskCount: number
  closedSprints: ReportSprintSnapshot[]
  tasks: ReportTaskSnapshot[]
}

const jakartaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function formatJakartaDate(date: Date | null): string | null {
  if (!date) return null
  const parts = jakartaDateFormatter.formatToParts(date)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function formatMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

function serializeSprint(sprint: ClosedSprintMetric): ReportSprintSnapshot {
  return {
    id: sprint.id,
    name: sprint.name,
    startDate: formatJakartaDate(sprint.startDate),
    endDate: formatJakartaDate(sprint.endDate),
    completeDate: formatJakartaDate(sprint.completeDate),
    workingDays: sprint.workingDays,
    storyPointCapacity: sprint.storyPointCapacity,
    capacityDeduction: sprint.capacityDeduction,
    capacityStoryPoints: sprint.capacityStoryPoints,
    achievedStoryPoints: sprint.achievedStoryPoints,
    storyPointPercentage: sprint.storyPointPercentage,
  }
}

function serializeTask(task: TaskMetric): ReportTaskSnapshot {
  return {
    key: task.key,
    title: task.title,
    workType: task.workType,
    link: task.link,
    storyPoints: task.storyPoints,
    feedbackCount: task.feedbackCount,
    startDate: formatJakartaDate(task.startDate),
    endDate: formatJakartaDate(task.endDate),
    leadTimeDays: task.leadTimeDays,
    isComplete: task.isComplete,
    ...(task.parentKey ? { parentKey: task.parentKey } : {}),
    sprintName: task.sprintName ?? null,
  }
}

export function toMonthlySnapshot(
  summary: KpiSummary,
  generatedAt: Date = new Date(),
): MonthlyReportSnapshot {
  return {
    schemaVersion: 1,
    generatedAt: generatedAt.toISOString(),
    monthKey: formatMonthKey(summary.year, summary.month),
    year: summary.year,
    month: summary.month,
    userLabel: summary.userLabel,
    totalStoryPoints: summary.totalStoryPoints,
    capacityStoryPoints: summary.capacityStoryPoints,
    storyPointPercentage: summary.storyPointPercentage,
    capacitySource: summary.capacitySource,
    totalWorkingDays: summary.totalWorkingDays,
    excludedHolidayDays: summary.excludedHolidayDays,
    averageLeadTimeDays: summary.averageLeadTimeDays,
    totalFeedbackCount: summary.totalFeedbackCount,
    closedSprintCount: summary.closedSprintCount,
    totalTaskCount: summary.tasks.length,
    completeTaskCount: summary.completeTasks.length,
    closedSprints: summary.closedSprints.map(serializeSprint),
    tasks: summary.tasks.map(serializeTask),
  }
}

export async function saveMonthlySnapshot(
  snapshot: MonthlyReportSnapshot,
  historyDir: string = DEFAULT_HISTORY_DIR,
): Promise<string> {
  await mkdir(historyDir, { recursive: true })
  const outPath = join(historyDir, `${snapshot.monthKey}.json`)
  await Bun.write(outPath, `${JSON.stringify(snapshot, null, 2)}\n`)
  return outPath
}

const MONTH_FILE_PATTERN = /^\d{4}-\d{2}\.json$/

function isValidSnapshot(value: unknown): value is MonthlyReportSnapshot {
  if (!value || typeof value !== 'object') return false
  const record = value as Record<string, unknown>
  return (
    typeof record.monthKey === 'string' &&
    typeof record.year === 'number' &&
    typeof record.month === 'number' &&
    typeof record.totalStoryPoints === 'number' &&
    typeof record.capacityStoryPoints === 'number' &&
    Array.isArray(record.closedSprints) &&
    Array.isArray(record.tasks)
  )
}

export async function loadMonthlySnapshots(
  historyDir: string = DEFAULT_HISTORY_DIR,
): Promise<MonthlyReportSnapshot[]> {
  let entries: string[]
  try {
    entries = await readdir(historyDir)
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
      return []
    }
    throw error
  }

  const snapshots: MonthlyReportSnapshot[] = []
  for (const file of entries) {
    if (!MONTH_FILE_PATTERN.test(file)) continue
    try {
      const parsed: unknown = await Bun.file(join(historyDir, file)).json()
      if (isValidSnapshot(parsed)) {
        snapshots.push(parsed)
      }
    } catch {
      // Ignore malformed JSON files so one bad file does not block report generation
    }
  }

  return snapshots.sort((a, b) => a.year - b.year || a.month - b.month)
}
