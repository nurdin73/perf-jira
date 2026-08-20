import { describe, expect, it } from 'bun:test'
import {
  buildKpiSummary,
  getEffectiveResolutionDate,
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
    ...overrides,
  }
}

describe('getEffectiveResolutionDate', () => {
  it('returns parent resolution date for subtasks', () => {
    const parentResolved = new Date('2026-08-20T10:00:00.000Z')
    const issue = makeIssue({
      parentKey: 'PARENT-1',
      parentResolutionDate: parentResolved,
      resolutionDate: new Date('2026-08-10T10:00:00.000Z'),
    })

    expect(getEffectiveResolutionDate(issue)).toEqual(parentResolved)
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
      parentKey: 'PARENT-1',
      parentResolutionDate: new Date('2026-08-20T10:00:00.000Z'),
    })

    expect(isEligibleMetricUnit(issue, 2026, 8)).toBe(true)
  })

  it('excludes subtask when parent is unresolved', () => {
    const issue = makeIssue({
      parentKey: 'PARENT-1',
      parentResolutionDate: null,
      resolutionDate: new Date('2026-08-15T10:00:00.000Z'),
    })

    expect(isEligibleMetricUnit(issue, 2026, 8)).toBe(false)
  })
})

describe('buildKpiSummary', () => {
  it('counts parent-expanded subtask using parent end date and story points', () => {
    const parentResolved = new Date('2026-08-20T10:00:00.000Z')
    const subtask = makeIssue({
      key: 'SUB-1',
      parentKey: 'PARENT-1',
      parentResolutionDate: parentResolved,
      resolutionDate: new Date('2026-08-10T10:00:00.000Z'),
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
    expect(summary.tasks[0]?.endDate).toEqual(parentResolved)
    expect(summary.totalStoryPoints).toBe(5)
  })

  it('excludes subtask resolved in month when parent is not done', () => {
    const subtask = makeIssue({
      key: 'SUB-2',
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
