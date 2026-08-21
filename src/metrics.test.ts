import { describe, expect, it } from 'bun:test'
import {
  buildKpiSummary,
  getEffectiveResolutionDate,
  getLeadTimeEndDate,
  isEligibleMetricUnit,
} from './metrics'
import type { JiraIssueCandidate } from './types'

function makeIssue(
  overrides: Partial<JiraIssueCandidate> = {},
): JiraIssueCandidate {
  return {
    key: 'TEST-1',
    summary: 'Test issue',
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
})
