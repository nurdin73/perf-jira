import {
  HALF_DAY_HOUR_THRESHOLD,
  IN_PROGRESS_ALIASES,
  lastDayOfMonth,
  STORY_POINT_CAPACITY,
  WORKDAY_AFTERNOON,
  WORKDAY_MORNING,
  WORKDAY_UTC_OFFSET_HOURS,
  WORKING_DAYS_PER_CAPACITY,
  monthWindow,
} from './constants'
import type {
  ClosedSprintMetric,
  JiraClosedSprint,
  JiraIssueCandidate,
  JiraStatusChange,
  KpiSummary,
  SprintCapacity,
  SprintCapacityMap,
  TaskMetric,
} from './types'

export { STORY_POINT_CAPACITY }

export function dailyStoryPointRate(
  storyPointCapacity: number = STORY_POINT_CAPACITY,
): number {
  return storyPointCapacity / WORKING_DAYS_PER_CAPACITY
}

const JAKARTA_OFFSET_MS = WORKDAY_UTC_OFFSET_HOURS * 60 * 60 * 1000

type JakartaParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function normalizeStatus(name: string): string {
  return name.trim().toLowerCase()
}

function isAlias(name: string, aliases: Set<string>): boolean {
  return aliases.has(normalizeStatus(name))
}

export function findFirstInProgressAt(changes: JiraStatusChange[]): Date | null {
  for (const change of changes) {
    if (isAlias(change.to, IN_PROGRESS_ALIASES)) return change.at
  }
  return null
}

/**
 * Lead time bounds: start = first In Progress (changelog), end = own resolutiondate.
 */
export function findLeadTimeBounds(
  changes: JiraStatusChange[],
  resolutionDate: Date | null,
): {
  startDate: Date | null
  endDate: Date | null
} {
  return {
    startDate: findFirstInProgressAt(changes),
    endDate: resolutionDate,
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toJakartaParts(date: Date): JakartaParts {
  const shifted = new Date(date.getTime() + JAKARTA_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  }
}

function fromJakartaLocal(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
  second = 0,
): Date {
  return new Date(
    Date.UTC(year, month - 1, day, hour, minute, second) - JAKARTA_OFFSET_MS,
  )
}

function jakartaDateKey(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`
}

function jakartaDayOrdinal(date: Date): number {
  const { year, month, day } = toJakartaParts(date)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

function isJakartaWeekend(year: number, month: number, day: number): boolean {
  const noon = fromJakartaLocal(year, month, day, 12, 0, 0)
  const dow = new Date(noon.getTime() + JAKARTA_OFFSET_MS).getUTCDay()
  return dow === 0 || dow === 6
}

function isJakartaBusinessDay(
  year: number,
  month: number,
  day: number,
  holidays: Set<string>,
): boolean {
  if (isJakartaWeekend(year, month, day)) return false
  return !holidays.has(jakartaDateKey(year, month, day))
}

function overlapHours(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): number {
  const start = Math.max(aStart.getTime(), bStart.getTime())
  const end = Math.min(aEnd.getTime(), bEnd.getTime())
  if (end <= start) return 0
  return (end - start) / 3_600_000
}

function effectiveHoursOnJakartaDay(
  ticketStart: Date,
  ticketEnd: Date,
  year: number,
  month: number,
  day: number,
): number {
  const morningStart = fromJakartaLocal(year, month, day, WORKDAY_MORNING.startHour)
  const morningEnd = fromJakartaLocal(year, month, day, WORKDAY_MORNING.endHour)
  const afternoonStart = fromJakartaLocal(year, month, day, WORKDAY_AFTERNOON.startHour)
  const afternoonEnd = fromJakartaLocal(year, month, day, WORKDAY_AFTERNOON.endHour)

  return (
    overlapHours(ticketStart, ticketEnd, morningStart, morningEnd) +
    overlapHours(ticketStart, ticketEnd, afternoonStart, afternoonEnd)
  )
}

function dayScoreFromHours(hours: number): number {
  if (hours <= 0) return 0
  if (hours < HALF_DAY_HOUR_THRESHOLD) return 0.5
  return 1
}

/**
 * Fractional lead days within work windows 08:00–12:00 + 13:00–17:00 Asia/Jakarta.
 * Per business day: 0 if no overlap, 0.5 if under 4 effective hours, else 1.
 */
export function countFractionalLeadDays(
  start: Date,
  end: Date,
  holidays: Set<string>,
): number {
  if (end.getTime() < start.getTime()) return 0

  const startParts = toJakartaParts(start)
  const endParts = toJakartaParts(end)

  let cursor = fromJakartaLocal(startParts.year, startParts.month, startParts.day, 12)
  const lastNoon = fromJakartaLocal(endParts.year, endParts.month, endParts.day, 12)

  let total = 0
  while (cursor.getTime() <= lastNoon.getTime()) {
    const parts = toJakartaParts(cursor)
    if (isJakartaBusinessDay(parts.year, parts.month, parts.day, holidays)) {
      const hours = effectiveHoursOnJakartaDay(
        start,
        end,
        parts.year,
        parts.month,
        parts.day,
      )
      total += dayScoreFromHours(hours)
    }
    cursor = new Date(cursor.getTime() + 86_400_000)
  }

  return total
}

function* iterateJakartaDays(start: Date, end: Date): Generator<JakartaParts> {
  if (end.getTime() < start.getTime()) return

  const startParts = toJakartaParts(start)
  const endParts = toJakartaParts(end)

  let cursor = fromJakartaLocal(startParts.year, startParts.month, startParts.day, 12)
  const lastNoon = fromJakartaLocal(endParts.year, endParts.month, endParts.day, 12)

  while (cursor.getTime() <= lastNoon.getTime()) {
    yield toJakartaParts(cursor)
    cursor = new Date(cursor.getTime() + 86_400_000)
  }
}

function collectExcludedHolidayKeys(
  start: Date,
  end: Date,
  holidays: Set<string>,
): Set<string> {
  const keys = new Set<string>()
  for (const parts of iterateJakartaDays(start, end)) {
    const key = jakartaDateKey(parts.year, parts.month, parts.day)
    if (!isJakartaWeekend(parts.year, parts.month, parts.day) && holidays.has(key)) {
      keys.add(key)
    }
  }
  return keys
}

/** Inclusive Mon–Fri count between two dates (Asia/Jakarta calendar days), minus holidays. */
export function countBusinessDays(
  start: Date,
  end: Date,
  holidays: Set<string>,
): number {
  let count = 0
  for (const parts of iterateJakartaDays(start, end)) {
    if (isJakartaBusinessDay(parts.year, parts.month, parts.day, holidays)) {
      count++
    }
  }
  return count
}

export function countBusinessDaysInMonth(
  year: number,
  month: number,
  holidays: Set<string>,
): number {
  const start = fromJakartaLocal(year, month, 1, 12)
  const end = fromJakartaLocal(year, month, lastDayOfMonth(year, month), 12)
  return countBusinessDays(start, end, holidays)
}

export function countWorkingDays(start: Date, end: Date): number {
  return countBusinessDays(start, end, new Set())
}

export function isResolvedInMonth(
  resolutionDate: Date | null,
  year: number,
  month: number,
): boolean {
  if (!resolutionDate) return false
  const { startDate, endExclusive } = monthWindow(year, month)
  return resolutionDate >= startDate && resolutionDate < endExclusive
}

/** Sprint end used for month assignment: planned endDate, falling back to completeDate. */
export function sprintEndDate(sprint: JiraClosedSprint): Date | null {
  return sprint.endDate ?? sprint.completeDate
}

/**
 * True when endDate and completeDate fall on different Asia/Jakarta calendar days.
 * Time-of-day differences within the same day are ignored.
 */
export function sprintEndDiffersFromComplete(sprint: JiraClosedSprint): boolean {
  if (!sprint.endDate || !sprint.completeDate) return false
  const end = toJakartaParts(sprint.endDate)
  const complete = toJakartaParts(sprint.completeDate)
  return (
    end.year !== complete.year ||
    end.month !== complete.month ||
    end.day !== complete.day
  )
}

export function sprintsCompletedInMonth(
  sprints: JiraClosedSprint[],
  year: number,
  month: number,
): JiraClosedSprint[] {
  const { startDate, endExclusive } = monthWindow(year, month)
  return sprints.filter((sprint) => {
    const end = sprintEndDate(sprint)
    if (!end) return false
    return end >= startDate && end < endExclusive
  })
}

export type CapacityResult = {
  closedSprintCount: number
  totalWorkingDays: number
  capacityStoryPoints: number
  usedDefaultCapacity: boolean
  capacitySource: 'sprints' | 'month'
  excludedHolidayDays: number
}

export function sprintWorkingDays(
  sprint: JiraClosedSprint,
  holidays: Set<string>,
): number {
  if (!sprint.startDate) return 0
  const end = sprint.endDate ?? sprint.completeDate
  if (!end) return 0
  return countBusinessDays(sprint.startDate, end, holidays)
}

export function sprintExcludedHolidayDates(
  sprint: JiraClosedSprint,
  holidays: Set<string>,
): string[] {
  if (!sprint.startDate) return []
  const end = sprint.endDate ?? sprint.completeDate
  if (!end) return []
  return [...collectExcludedHolidayKeys(sprint.startDate, end, holidays)].sort()
}

/** Story points a sprint contributes to capacity: its total capacity minus deduction. */
export function sprintCapacityPoints(capacity: SprintCapacity): number {
  return capacity.capacity - capacity.deduction
}

/** Per-sprint capacity if entered, otherwise the global values. */
export function capacityForSprint(
  sprint: JiraClosedSprint,
  sprintCapacities: SprintCapacityMap,
  storyPointCapacity: number,
  capacityDeduction: number,
): SprintCapacity {
  return (
    sprintCapacities.get(sprint.id) ?? {
      capacity: storyPointCapacity,
      deduction: capacityDeduction,
    }
  )
}

export function resolveCapacityFromSprints(
  sprintsInMonth: JiraClosedSprint[],
  holidays: Set<string>,
  year: number,
  month: number,
  storyPointCapacity: number = STORY_POINT_CAPACITY,
  capacityDeduction: number = 0,
  sprintCapacities: SprintCapacityMap = new Map(),
): CapacityResult {
  const dailyRate = dailyStoryPointRate(storyPointCapacity - capacityDeduction)
  const closedSprintCount = sprintsInMonth.length
  let totalWorkingDays = 0
  let capacityStoryPoints = 0
  let datedSprintCount = 0
  const excludedKeys = new Set<string>()
  for (const sprint of sprintsInMonth) {
    if (!sprint.startDate) continue
    const end = sprint.endDate ?? sprint.completeDate
    if (!end) continue
    datedSprintCount++
    totalWorkingDays += sprintWorkingDays(sprint, holidays)
    capacityStoryPoints += sprintCapacityPoints(
      capacityForSprint(sprint, sprintCapacities, storyPointCapacity, capacityDeduction),
    )
    for (const key of collectExcludedHolidayKeys(sprint.startDate, end, holidays)) {
      excludedKeys.add(key)
    }
  }
  if (closedSprintCount <= 0 || datedSprintCount <= 0) {
    const monthStart = fromJakartaLocal(year, month, 1, 12)
    const monthEnd = fromJakartaLocal(year, month, lastDayOfMonth(year, month), 12)
    const monthWorkingDays = countBusinessDays(monthStart, monthEnd, holidays)
    const monthExcluded = collectExcludedHolidayKeys(monthStart, monthEnd, holidays)
    return {
      closedSprintCount,
      totalWorkingDays: monthWorkingDays,
      capacityStoryPoints: monthWorkingDays * dailyRate,
      usedDefaultCapacity: true,
      capacitySource: 'month',
      excludedHolidayDays: monthExcluded.size,
    }
  }
  return {
    closedSprintCount,
    totalWorkingDays,
    capacityStoryPoints,
    usedDefaultCapacity: false,
    capacitySource: 'sprints',
    excludedHolidayDays: excludedKeys.size,
  }
}

/** Expand parents with subtasks to self-assigned children; leaves stay as themselves. */
export function resolveMetricUnits(issues: JiraIssueCandidate[]): JiraIssueCandidate[] {
  const expanded = issues.flatMap((issue) => {
    if (issue.hasSubtasks) return issue.subtasks
    return [issue]
  })

  const seen = new Set<string>()
  const unique: JiraIssueCandidate[] = []
  for (const issue of expanded) {
    if (seen.has(issue.key)) continue
    seen.add(issue.key)
    unique.push(issue)
  }
  return unique
}

export function getEffectiveResolutionDate(
  issue: JiraIssueCandidate,
): Date | null {
  if (issue.isSubtask && issue.parentKey) {
    return issue.parentResolutionDate ?? null
  }
  return issue.resolutionDate
}

/** Lead-time end date always uses the metric unit's own resolutiondate. */
export function getLeadTimeEndDate(issue: JiraIssueCandidate): Date | null {
  return issue.resolutionDate
}

export function isEligibleMetricUnit(
  issue: JiraIssueCandidate,
  year: number,
  month: number,
): boolean {
  const effective = getEffectiveResolutionDate(issue)
  if (issue.isSubtask && issue.parentKey && effective == null) return false
  return isResolvedInMonth(effective, year, month)
}

/**
 * Assigns an eligible metric unit to one sprint in `orderedSprints` (sorted by end date).
 * 1. Primary: Jira sprint membership (latest matching sprint in the month if carried over).
 * 2. Fallback: sprint whose [startDate, endDate] Jakarta calendar window contains effectiveResolutionDate.
 * 3. Final fallback: nearest sprint in the month by Jakarta calendar day distance.
 */
export function assignIssueToSprint(
  issue: JiraIssueCandidate,
  orderedSprints: JiraClosedSprint[],
): JiraClosedSprint | null {
  if (orderedSprints.length === 0) return null

  const sprintIds = issue.sprintIds ?? []
  if (sprintIds.length > 0) {
    const idSet = new Set(sprintIds)
    for (let i = orderedSprints.length - 1; i >= 0; i--) {
      const sprint = orderedSprints[i]!
      if (idSet.has(sprint.id)) return sprint
    }
  }

  const effectiveDate = getEffectiveResolutionDate(issue)
  if (!effectiveDate) return orderedSprints[orderedSprints.length - 1] ?? null

  const issueDay = jakartaDayOrdinal(effectiveDate)
  for (const sprint of orderedSprints) {
    if (!sprint.startDate) continue
    const end = sprintEndDate(sprint)
    if (!end) continue
    const startDay = jakartaDayOrdinal(sprint.startDate)
    const endDay = jakartaDayOrdinal(end)
    if (issueDay >= startDay && issueDay <= endDay) {
      return sprint
    }
  }

  let nearest: JiraClosedSprint | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const sprint of orderedSprints) {
    const start = sprint.startDate
    const end = sprintEndDate(sprint)
    if (!start && !end) continue
    const startDay = start ? jakartaDayOrdinal(start) : jakartaDayOrdinal(end!)
    const endDay = end ? jakartaDayOrdinal(end) : startDay
    const distance =
      issueDay < startDay
        ? startDay - issueDay
        : issueDay > endDay
          ? issueDay - endDay
          : 0
    if (distance < bestDistance) {
      bestDistance = distance
      nearest = sprint
    }
  }

  return nearest ?? orderedSprints[orderedSprints.length - 1] ?? null
}

export function toTaskMetric(
  issue: JiraIssueCandidate,
  holidays: Set<string>,
  sprintId: number | null = null,
  sprintName: string | null = null,
): TaskMetric {
  const { startDate, endDate } = findLeadTimeBounds(
    issue.statusChanges,
    getLeadTimeEndDate(issue),
  )
  const isComplete = startDate != null && endDate != null
  return {
    key: issue.key,
    title: issue.summary,
    workType: issue.workType,
    link: issue.link,
    storyPoints: issue.storyPoints,
    feedbackCount: issue.feedbackCount,
    startDate,
    endDate,
    leadTimeDays: isComplete
      ? countFractionalLeadDays(startDate, endDate, holidays)
      : null,
    isComplete,
    parentKey: issue.parentKey,
    sprintId,
    sprintName,
  }
}

export function buildKpiSummary(
  issues: JiraIssueCandidate[],
  year: number,
  month: number,
  userLabel: string,
  sprintsInMonth: JiraClosedSprint[],
  holidays: Set<string>,
  storyPointCapacity: number = STORY_POINT_CAPACITY,
  capacityDeduction: number = 0,
  sprintCapacities: SprintCapacityMap = new Map(),
): KpiSummary {
  const metricUnits = resolveMetricUnits(issues).filter((issue) =>
    isEligibleMetricUnit(issue, year, month),
  )

  const orderedSprints = [...sprintsInMonth].sort((a, b) => {
    const aTime = sprintEndDate(a)?.getTime() ?? 0
    const bTime = sprintEndDate(b)?.getTime() ?? 0
    return aTime - bTime
  })
  const datedOrderedSprints = orderedSprints.filter(
    (sprint) => sprint.startDate != null && sprintEndDate(sprint) != null,
  )

  const capacity = resolveCapacityFromSprints(
    orderedSprints,
    holidays,
    year,
    month,
    storyPointCapacity,
    capacityDeduction,
    sprintCapacities,
  )

  const achievedBySprintId = new Map<number, number>()
  const tasks = metricUnits.map((issue) => {
    const assignedSprint =
      capacity.capacitySource === 'sprints'
        ? assignIssueToSprint(issue, datedOrderedSprints)
        : null
    if (assignedSprint) {
      achievedBySprintId.set(
        assignedSprint.id,
        (achievedBySprintId.get(assignedSprint.id) ?? 0) + (issue.storyPoints ?? 0),
      )
    }
    return toTaskMetric(
      issue,
      holidays,
      assignedSprint?.id ?? null,
      assignedSprint?.name ?? null,
    )
  })
  const completeTasks = tasks.filter((t) => t.isComplete)

  const totalStoryPoints = metricUnits.reduce((sum, issue) => {
    return sum + (issue.storyPoints ?? 0)
  }, 0)

  const totalFeedbackCount = metricUnits.reduce((sum, issue) => {
    return sum + (issue.feedbackCount ?? 0)
  }, 0)

  const closedSprints: ClosedSprintMetric[] = orderedSprints.map((sprint) => {
    const sprintCapacity = capacityForSprint(
      sprint,
      sprintCapacities,
      storyPointCapacity,
      capacityDeduction,
    )
    const capacityPoints = sprintCapacityPoints(sprintCapacity)
    const achievedStoryPoints = achievedBySprintId.get(sprint.id) ?? 0
    const sprintPercentage =
      capacityPoints > 0 ? (achievedStoryPoints / capacityPoints) * 100 : 0
    return {
      ...sprint,
      workingDays: sprintWorkingDays(sprint, holidays),
      storyPointCapacity: sprintCapacity.capacity,
      capacityDeduction: sprintCapacity.deduction,
      capacityStoryPoints: capacityPoints,
      achievedStoryPoints,
      storyPointPercentage: sprintPercentage,
    }
  })

  let storyPointPercentage = 0
  if (capacity.capacitySource === 'sprints') {
    const datedMetrics = closedSprints.filter(
      (sprint) => sprint.startDate != null && sprintEndDate(sprint) != null,
    )
    const totalWeight = datedMetrics.reduce((sum, s) => sum + s.workingDays, 0)
    if (totalWeight > 0) {
      storyPointPercentage =
        datedMetrics.reduce(
          (sum, s) => sum + s.storyPointPercentage * s.workingDays,
          0,
        ) / totalWeight
    } else if (datedMetrics.length > 0) {
      storyPointPercentage =
        datedMetrics.reduce((sum, s) => sum + s.storyPointPercentage, 0) /
        datedMetrics.length
    }
  } else if (capacity.capacityStoryPoints > 0) {
    storyPointPercentage =
      (totalStoryPoints / capacity.capacityStoryPoints) * 100
  }

  const leadTimes = completeTasks
    .map((t) => t.leadTimeDays)
    .filter((d): d is number => d != null)

  const averageLeadTimeDays =
    leadTimes.length === 0
      ? null
      : leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length

  return {
    month,
    year,
    userLabel,
    tasks,
    completeTasks,
    totalStoryPoints,
    totalFeedbackCount,
    closedSprintCount: capacity.closedSprintCount,
    closedSprints,
    totalWorkingDays: capacity.totalWorkingDays,
    capacityStoryPoints: capacity.capacityStoryPoints,
    capacitySource: capacity.capacitySource,
    excludedHolidayDays: capacity.excludedHolidayDays,
    storyPointPercentage,
    averageLeadTimeDays,
  }
}
