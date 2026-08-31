import { describe, expect, it } from 'bun:test'
import {
  buildKpiSummary,
  dailyStoryPointRate,
  getEffectiveResolutionDate,
  getLeadTimeEndDate,
  isEligibleMetricUnit,
  resolveCapacityFromSprints,
  sprintWorkingDays,
} from './metrics'
import type { JiraIssueCandidate } from './types'

function makeIssue(
  overrides: Partial<JiraIssueCandidate> = {},
): JiraIssueCandidate {
  return {
    key: 'TEST-1',
    summary: 'Test issue',
    workType: 'Task',
    storyPoints: 3,
    feedbackCount: 0,
    link: 'https://example.atlassian.net/browse/TEST-1',
    statusChanges: [],
    resolutionDate: new Date('2026-08-15T10:00:00.000Z'),
    hasSubtasks: false,
    subtasks: [],
    isSubtask: false,
    ...overrides,
  }
}

describe('getEffectiveResolutionDate', () => {
  it('returns parent resolution date for subtasks', () => {
    const parentResolved = new Date('2026-08-20T10:00:00.000Z')
    const issue = makeIssue({
      isSubtask: true,
      parentKey: 'PARENT-1',
      parentResolutionDate: parentResolved,
      resolutionDate: new Date('2026-08-10T10:00:00.000Z'),
    })

    expect(getEffectiveResolutionDate(issue)).toEqual(parentResolved)
  })

  it('returns own resolution date for task under epic parent', () => {
    const ownResolved = new Date('2026-08-21T01:59:37.578Z')
    const issue = makeIssue({
      isSubtask: false,
      parentKey: 'EFAR-17',
      parentResolutionDate: null,
      resolutionDate: ownResolved,
    })

    expect(getEffectiveResolutionDate(issue)).toEqual(ownResolved)
  })

  it('returns own resolution date for leaf issues', () => {
    const ownResolved = new Date('2026-08-15T10:00:00.000Z')
    const issue = makeIssue({ resolutionDate: ownResolved })

    expect(getEffectiveResolutionDate(issue)).toEqual(ownResolved)
  })
})

describe('isEligibleMetricUnit', () => {
  it('includes subtask when parent is resolved in the selected month', () => {
    const issue = makeIssue({
      isSubtask: true,
      parentKey: 'PARENT-1',
      parentResolutionDate: new Date('2026-08-20T10:00:00.000Z'),
    })

    expect(isEligibleMetricUnit(issue, 2026, 8)).toBe(true)
  })

  it('excludes subtask when parent is unresolved', () => {
    const issue = makeIssue({
      isSubtask: true,
      parentKey: 'PARENT-1',
      parentResolutionDate: null,
      resolutionDate: new Date('2026-08-15T10:00:00.000Z'),
    })

    expect(isEligibleMetricUnit(issue, 2026, 8)).toBe(false)
  })

  it('includes task under unresolved epic using own resolution date', () => {
    const issue = makeIssue({
      isSubtask: false,
      parentKey: 'EFAR-17',
      parentResolutionDate: null,
      resolutionDate: new Date('2026-08-21T01:59:37.578Z'),
    })

    expect(isEligibleMetricUnit(issue, 2026, 8)).toBe(true)
  })
})

describe('getLeadTimeEndDate', () => {
  it('returns subtask own resolution date even when parent date differs', () => {
    const subtaskResolved = new Date('2026-08-10T10:00:00.000Z')
    const issue = makeIssue({
      isSubtask: true,
      parentKey: 'PARENT-1',
      parentResolutionDate: new Date('2026-08-20T10:00:00.000Z'),
      resolutionDate: subtaskResolved,
    })

    expect(getLeadTimeEndDate(issue)).toEqual(subtaskResolved)
  })

  it('returns own resolution date for leaf issues', () => {
    const ownResolved = new Date('2026-08-15T10:00:00.000Z')
    const issue = makeIssue({ resolutionDate: ownResolved })

    expect(getLeadTimeEndDate(issue)).toEqual(ownResolved)
  })
})

describe('buildKpiSummary', () => {
  it('counts parent-expanded subtask using subtask end date for lead time', () => {
    const parentResolved = new Date('2026-08-20T10:00:00.000Z')
    const subtaskResolved = new Date('2026-08-10T10:00:00.000Z')
    const subtask = makeIssue({
      key: 'SUB-1',
      isSubtask: true,
      parentKey: 'PARENT-1',
      parentResolutionDate: parentResolved,
      resolutionDate: subtaskResolved,
      workType: 'Sub-task',
      storyPoints: 5,
      statusChanges: [
        {
          from: 'To Do',
          to: 'In Progress',
          at: new Date('2026-08-05T02:00:00.000Z'),
        },
      ],
    })
    const parent = makeIssue({
      key: 'PARENT-1',
      hasSubtasks: true,
      subtasks: [subtask],
      resolutionDate: parentResolved,
    })

    const summary = buildKpiSummary([parent], 2026, 8, 'user', [], new Set())

    expect(summary.tasks).toHaveLength(1)
    expect(summary.tasks[0]?.key).toBe('SUB-1')
    expect(summary.tasks[0]?.parentKey).toBe('PARENT-1')
    expect(summary.tasks[0]?.workType).toBe('Sub-task')
    expect(summary.tasks[0]?.endDate).toEqual(subtaskResolved)
    expect(summary.tasks[0]?.startDate).toEqual(
      new Date('2026-08-05T02:00:00.000Z'),
    )
    expect(summary.totalStoryPoints).toBe(5)
  })

  it('excludes subtask resolved in month when parent is not done', () => {
    const subtask = makeIssue({
      key: 'SUB-2',
      isSubtask: true,
      parentKey: 'PARENT-2',
      parentResolutionDate: null,
      resolutionDate: new Date('2026-08-15T10:00:00.000Z'),
      storyPoints: 3,
    })

    const summary = buildKpiSummary([subtask], 2026, 8, 'user', [], new Set())

    expect(summary.tasks).toHaveLength(0)
    expect(summary.totalStoryPoints).toBe(0)
  })

  it('uses the provided story point capacity for the month fallback rate', () => {
    const issue = makeIssue({ storyPoints: 10 })
    const summary = buildKpiSummary(
      [issue],
      2026,
      8,
      'user',
      [],
      new Set(),
      200,
    )

    expect(summary.capacitySource).toBe('month')
    expect(summary.capacityStoryPoints).toBe(
      summary.totalWorkingDays * dailyStoryPointRate(200),
    )
    expect(summary.storyPointPercentage).toBe(
      (10 / summary.capacityStoryPoints) * 100,
    )
  })

  it('carries work type from the metric unit to the task row', () => {
    const issue = makeIssue({
      workType: 'Bug',
      statusChanges: [
        {
          from: 'To Do',
          to: 'In Progress',
          at: new Date('2026-08-05T02:00:00.000Z'),
        },
      ],
    })

    const summary = buildKpiSummary([issue], 2026, 8, 'user', [], new Set())

    expect(summary.tasks[0]?.workType).toBe('Bug')
  })

  it('lists closed sprints sorted by completeDate', () => {
    const later = {
      id: 2,
      name: 'Sprint 15',
      startDate: new Date('2026-08-10T01:00:00.000Z'),
      endDate: new Date('2026-08-21T17:00:00.000Z'),
      completeDate: new Date('2026-08-21T17:00:00.000Z'),
    }
    const earlier = {
      id: 1,
      name: 'Sprint 14',
      startDate: new Date('2026-07-29T01:00:00.000Z'),
      endDate: new Date('2026-08-07T17:00:00.000Z'),
      completeDate: new Date('2026-08-07T17:00:00.000Z'),
    }

    const summary = buildKpiSummary(
      [],
      2026,
      8,
      'user',
      [later, earlier],
      new Set(),
    )

    expect(summary.closedSprintCount).toBe(2)
    expect(summary.closedSprints.map((sprint) => sprint.name)).toEqual([
      'Sprint 14',
      'Sprint 15',
    ])
    expect(summary.closedSprints.map((sprint) => sprint.workingDays)).toEqual([
      sprintWorkingDays(earlier, new Set()),
      sprintWorkingDays(later, new Set()),
    ])
  })
})

describe('resolveCapacityFromSprints', () => {
  it('scales sprint capacity from the given story point capacity', () => {
    const capacity = resolveCapacityFromSprints(
      [
        {
          id: 1,
          name: 'Sprint 1',
          startDate: new Date('2026-08-03T01:00:00.000Z'),
          endDate: new Date('2026-08-13T17:00:00.000Z'),
          completeDate: new Date('2026-08-13T17:00:00.000Z'),
        },
      ],
      new Set(),
      2026,
      8,
      200,
    )

    expect(capacity.capacitySource).toBe('sprints')
    expect(capacity.usedDefaultCapacity).toBe(false)
    expect(capacity.capacityStoryPoints).toBe(
      capacity.totalWorkingDays * dailyStoryPointRate(200),
    )
  })

  it('uses capacity minus deduction as the daily rate base', () => {
    const capacity = resolveCapacityFromSprints(
      [
        {
          id: 1,
          name: 'Sprint 1',
          startDate: new Date('2026-08-03T05:00:00.000Z'),
          endDate: new Date('2026-08-13T05:00:00.000Z'),
          completeDate: new Date('2026-08-13T05:00:00.000Z'),
        },
      ],
      new Set(),
      2026,
      8,
      400,
      100,
    )

    expect(capacity.capacitySource).toBe('sprints')
    expect(capacity.totalWorkingDays).toBe(9)
    expect(capacity.capacityStoryPoints).toBe(300)
  })
})
