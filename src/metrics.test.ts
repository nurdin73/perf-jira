import { describe, expect, it } from 'bun:test'
import {
  assignIssueToSprint,
  buildKpiSummary,
  dailyStoryPointRate,
  getEffectiveResolutionDate,
  getLeadTimeEndDate,
  isEligibleMetricUnit,
  resolveCapacityFromSprints,
  sprintEndDiffersFromComplete,
  sprintsCompletedInMonth,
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
  const sprint = (id: number, start: string, end: string) => ({
    id,
    name: `Sprint ${id}`,
    startDate: new Date(start),
    endDate: new Date(end),
    completeDate: new Date(end),
  })

  it('uses the given story point capacity as the total for each sprint', () => {
    const capacity = resolveCapacityFromSprints(
      [sprint(1, '2026-08-03T01:00:00.000Z', '2026-08-13T17:00:00.000Z')],
      new Set(),
      2026,
      8,
      200,
    )

    expect(capacity.capacitySource).toBe('sprints')
    expect(capacity.usedDefaultCapacity).toBe(false)
    expect(capacity.capacityStoryPoints).toBe(200)
  })

  it('subtracts deduction from each sprint total', () => {
    const capacity = resolveCapacityFromSprints(
      [sprint(1, '2026-08-03T05:00:00.000Z', '2026-08-13T05:00:00.000Z')],
      new Set(),
      2026,
      8,
      400,
      100,
    )

    expect(capacity.totalWorkingDays).toBe(9)
    expect(capacity.capacityStoryPoints).toBe(300)
  })

  it('does not scale a short sprint by its working days', () => {
    // Sprint 16: 27–31 Aug has 3 working days (Thu, Fri, Mon).
    const capacity = resolveCapacityFromSprints(
      [sprint(5895, '2026-08-27T01:00:13.000Z', '2026-08-31T10:00:00.000Z')],
      new Set(),
      2026,
      8,
      300,
    )

    expect(capacity.totalWorkingDays).toBe(3)
    expect(capacity.capacityStoryPoints).toBe(300)
  })

  it('uses per-sprint capacity and deduction when given, and the global values otherwise', () => {
    const capacity = resolveCapacityFromSprints(
      [
        sprint(1, '2026-08-03T01:00:00.000Z', '2026-08-13T17:00:00.000Z'),
        sprint(2, '2026-08-17T01:00:00.000Z', '2026-08-27T17:00:00.000Z'),
      ],
      new Set(),
      2026,
      8,
      400,
      0,
      new Map([[1, { capacity: 300, deduction: 50 }]]),
    )

    // Sprint 1: 300 − 50 = 250. Sprint 2 falls back to the global 400.
    expect(capacity.capacityStoryPoints).toBe(650)
  })
})

describe('sprint month assignment by endDate', () => {
  // Sprint 16 (EFAR 2026): planned end 31 Aug 17:00 WIB, closed 1 Sep 13:30 WIB.
  const sprint16 = {
    id: 5895,
    name: 'EFAR 2026 - Sprint 16',
    startDate: new Date('2026-08-27T01:00:13.000Z'),
    endDate: new Date('2026-08-31T10:00:00.000Z'),
    completeDate: new Date('2026-09-01T06:30:42.491Z'),
  }

  it('assigns a sprint closed after month end to the month of its endDate', () => {
    expect(sprintsCompletedInMonth([sprint16], 2026, 8)).toEqual([sprint16])
    expect(sprintsCompletedInMonth([sprint16], 2026, 9)).toEqual([])
  })

  it('falls back to completeDate when endDate is missing', () => {
    const noEnd = { ...sprint16, endDate: null }
    expect(sprintsCompletedInMonth([noEnd], 2026, 9)).toEqual([noEnd])
    expect(sprintsCompletedInMonth([noEnd], 2026, 8)).toEqual([])
  })

  it('flags a sprint when endDate and completeDate are on different Jakarta days', () => {
    expect(sprintEndDiffersFromComplete(sprint16)).toBe(true)
  })

  it('does not flag a sprint closed later the same Jakarta day', () => {
    // Sprint 17: end 16 Sep 09:00 WIB, closed 16 Sep 08:17 WIB.
    const sprint17 = {
      id: 5897,
      name: 'EFAR 2026 - Sprint 17',
      startDate: new Date('2026-09-02T01:00:12.000Z'),
      endDate: new Date('2026-09-16T02:00:00.000Z'),
      completeDate: new Date('2026-09-16T01:17:20.357Z'),
    }
    expect(sprintEndDiffersFromComplete(sprint17)).toBe(false)
  })

  it('does not flag a sprint without endDate', () => {
    expect(sprintEndDiffersFromComplete({ ...sprint16, endDate: null })).toBe(false)
  })
})

describe('weighted per-sprint story point percentage (mixed scales)', () => {
  // June 2026:
  // Sprint 1: 1–14 Jun (10 working days Mon–Fri), complexity scale capacity 400
  // Sprint 2: 15–30 Jun (12 working days Mon–Fri), day scale capacity 8
  const sprint1 = {
    id: 101,
    name: 'Sprint 1 (Complexity)',
    startDate: new Date('2026-06-01T01:00:00.000Z'),
    endDate: new Date('2026-06-14T10:00:00.000Z'),
    completeDate: new Date('2026-06-14T10:00:00.000Z'),
  }
  const sprint2 = {
    id: 102,
    name: 'Sprint 2 (Man-days)',
    startDate: new Date('2026-06-15T01:00:00.000Z'),
    endDate: new Date('2026-06-30T10:00:00.000Z'),
    completeDate: new Date('2026-06-30T10:00:00.000Z'),
  }

  it('computes weighted average across mixed capacity scales (400 vs 8) instead of raw sum', () => {
    const issues = [
      makeIssue({
        key: 'JUN-1',
        storyPoints: 400,
        resolutionDate: new Date('2026-06-10T05:00:00.000Z'),
        sprintIds: [101],
      }),
      makeIssue({
        key: 'JUN-2',
        storyPoints: 4,
        resolutionDate: new Date('2026-06-25T05:00:00.000Z'),
        sprintIds: [102],
      }),
    ]
    const capacities = new Map([
      [101, { capacity: 400, deduction: 0 }],
      [102, { capacity: 8, deduction: 0 }],
    ])

    const summary = buildKpiSummary(
      issues,
      2026,
      6,
      'user',
      [sprint1, sprint2],
      new Set(),
      400,
      0,
      capacities,
    )

    expect(summary.closedSprints[0]?.achievedStoryPoints).toBe(400)
    expect(summary.closedSprints[0]?.storyPointPercentage).toBeCloseTo(100, 5)
    expect(summary.closedSprints[1]?.achievedStoryPoints).toBe(4)
    expect(summary.closedSprints[1]?.storyPointPercentage).toBeCloseTo(50, 5)
    expect(summary.tasks[0]?.sprintName).toBe('Sprint 1 (Complexity)')
    expect(summary.tasks[1]?.sprintName).toBe('Sprint 2 (Man-days)')

    // Sprint 1 has 10 working days (100%), Sprint 2 has 12 working days (50%).
    // Weighted average = (100 * 10 + 50 * 12) / 22 = 1600 / 22 = 72.727...%
    expect(summary.storyPointPercentage).toBeCloseTo((100 * 10 + 50 * 12) / 22, 5)
  })

  it('keeps a late-resolved Sprint 1 ticket in Sprint 1 when sprintIds points to Sprint 1', () => {
    const lateTicket = makeIssue({
      key: 'JUN-LATE',
      storyPoints: 50,
      resolutionDate: new Date('2026-06-16T05:00:00.000Z'),
      sprintIds: [101],
    })

    const assigned = assignIssueToSprint(lateTicket, [sprint1, sprint2])
    expect(assigned?.id).toBe(101)
  })

  it('assigns a carried-over ticket to the latest matching sprint in the month', () => {
    const carriedOver = makeIssue({
      key: 'JUN-CARRY',
      storyPoints: 2,
      resolutionDate: new Date('2026-06-20T05:00:00.000Z'),
      sprintIds: [101, 102],
    })

    const assigned = assignIssueToSprint(carriedOver, [sprint1, sprint2])
    expect(assigned?.id).toBe(102)
  })

  it('falls back to effectiveResolutionDate when sprintIds is absent', () => {
    const issueInSprint2 = makeIssue({
      key: 'JUN-NOSPRINT',
      storyPoints: 3,
      resolutionDate: new Date('2026-06-18T05:00:00.000Z'),
    })

    const assigned = assignIssueToSprint(issueInSprint2, [sprint1, sprint2])
    expect(assigned?.id).toBe(102)
  })

  it('supports fractional capacity and deduction (e.g. half-day leave in man-day scale)', () => {
    const issues = [
      makeIssue({
        key: 'JUN-HALF',
        storyPoints: 7.5,
        resolutionDate: new Date('2026-06-25T05:00:00.000Z'),
        sprintIds: [102],
      }),
    ]
    const capacities = new Map([[102, { capacity: 8, deduction: 0.5 }]])

    const summary = buildKpiSummary(
      issues,
      2026,
      6,
      'user',
      [sprint2],
      new Set(),
      8,
      0,
      capacities,
    )

    expect(summary.closedSprints[0]?.capacityStoryPoints).toBe(7.5)
    expect(summary.storyPointPercentage).toBeCloseTo(100, 5)
  })
})
