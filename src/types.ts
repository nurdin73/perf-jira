export type JiraUser = {
  accountId: string
  displayName: string
  emailAddress?: string
}

export type JiraStatusChange = {
  from: string | null
  to: string
  at: Date
}

export type JiraIssueCandidate = {
  key: string
  summary: string
  workType: string | null
  storyPoints: number | null
  feedbackCount: number | null
  link: string
  statusChanges: JiraStatusChange[]
  /** Jira resolutiondate; null when unresolved. */
  resolutionDate: Date | null
  /** True when Jira reports any direct subtasks (before self-assignee filter). */
  hasSubtasks: boolean
  /** Self-assigned direct subtasks only; empty when leaf or none assigned to self. */
  subtasks: JiraIssueCandidate[]
  parentKey?: string
  /** Parent resolutiondate; set when issue is a Sub-task. */
  parentResolutionDate?: Date | null
  /** True when Jira issuetype is Sub-task. */
  isSubtask: boolean
  /** Jira sprint IDs associated with this issue (or its parent for sub-tasks). */
  sprintIds?: number[]
}

export type JiraClosedSprint = {
  id: number
  name: string
  startDate: Date | null
  endDate: Date | null
  completeDate: Date | null
}

/** Capacity for one sprint as entered by the user; total for that sprint, not per 9 working days. */
export type SprintCapacity = {
  capacity: number
  deduction: number
}

/** Per-sprint capacity keyed by Jira sprint id. Sprints missing from the map use the global values. */
export type SprintCapacityMap = Map<number, SprintCapacity>

export type ClosedSprintMetric = JiraClosedSprint & {
  workingDays: number
  storyPointCapacity: number
  capacityDeduction: number
  capacityStoryPoints: number
  achievedStoryPoints: number
  storyPointPercentage: number
}

export type TaskMetric = {
  key: string
  title: string
  workType: string | null
  link: string
  storyPoints: number | null
  feedbackCount: number | null
  startDate: Date | null
  endDate: Date | null
  leadTimeDays: number | null
  isComplete: boolean
  parentKey?: string
  sprintId?: number | null
  sprintName?: string | null
}

export type KpiSummary = {
  month: number
  year: number
  userLabel: string
  tasks: TaskMetric[]
  completeTasks: TaskMetric[]
  totalStoryPoints: number
  totalFeedbackCount: number
  closedSprintCount: number
  closedSprints: ClosedSprintMetric[]
  totalWorkingDays: number
  capacityStoryPoints: number
  capacitySource: 'sprints' | 'month'
  excludedHolidayDays: number
  storyPointPercentage: number
  averageLeadTimeDays: number | null
}

export type CsvRow = {
  link: string
  sprint: string
  title: string
  story_points: string
  start_date: string
  end_date: string
  lead_time: string
  feedback_count: string
}

export type CliArgs = {
  month: number
  year: number
  out: string
  /** False when month and year were given as flags. No prompts are shown in that case. */
  interactive: boolean
  /** Flag value. Applies to every sprint in non-interactive mode, and to the month fallback. */
  storyPointCapacity?: number
  capacityDeduction?: number
}
