import { afterEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { KpiSummary } from '../types'
import {
  loadMonthlySnapshots,
  saveMonthlySnapshot,
  toMonthlySnapshot,
} from './history'
import { renderReportHtml, writeReportHtml } from './html'

const tempDirs: string[] = []

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'perf-jira-report-'))
  tempDirs.push(dir)
  return dir
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    await rm(dir, { recursive: true, force: true })
  }
})

function sampleSummary(overrides: Partial<KpiSummary> = {}): KpiSummary {
  const task = {
    key: 'EFAR-100',
    title: 'Implement <script>alert(1)</script> feature',
    workType: 'Development',
    link: 'https://example.atlassian.net/browse/EFAR-100',
    storyPoints: 3,
    feedbackCount: 1,
    startDate: new Date('2026-11-10T02:00:00Z'), // 09:00 WIB
    endDate: new Date('2026-11-12T08:00:00Z'), // 15:00 WIB
    leadTimeDays: 2.5,
    isComplete: true,
    sprintId: 23,
    sprintName: 'EFAR 2026 - Sprint 23',
  }

  return {
    month: 11,
    year: 2026,
    userLabel: 'dev@example.com',
    tasks: [task],
    completeTasks: [task],
    totalStoryPoints: 16,
    totalFeedbackCount: 1,
    closedSprintCount: 1,
    closedSprints: [
      {
        id: 23,
        name: 'EFAR 2026 - Sprint 23',
        startDate: new Date('2026-11-09T01:00:00Z'),
        endDate: new Date('2026-11-20T10:00:00Z'),
        completeDate: new Date('2026-11-20T10:00:00Z'),
        workingDays: 10,
        storyPointCapacity: 18,
        capacityDeduction: 2,
        capacityStoryPoints: 16,
        achievedStoryPoints: 16,
        storyPointPercentage: 100,
      },
    ],
    totalWorkingDays: 10,
    capacityStoryPoints: 16,
    capacitySource: 'sprints',
    excludedHolidayDays: 0,
    storyPointPercentage: 100,
    averageLeadTimeDays: 2.5,
    ...overrides,
  }
}

describe('monthly history snapshots', () => {
  test('serializes KpiSummary with Jakarta dates and sprint breakdown', () => {
    const fixedNow = new Date('2026-12-01T00:00:00Z')
    const snapshot = toMonthlySnapshot(sampleSummary(), fixedNow)

    expect(snapshot.monthKey).toBe('2026-11')
    expect(snapshot.generatedAt).toBe('2026-12-01T00:00:00.000Z')
    expect(snapshot.totalStoryPoints).toBe(16)
    expect(snapshot.capacityStoryPoints).toBe(16)
    expect(snapshot.closedSprints[0]?.startDate).toBe('2026-11-09')
    expect(snapshot.tasks[0]?.startDate).toBe('2026-11-10')
    expect(snapshot.tasks[0]?.endDate).toBe('2026-11-12')
  })

  test('saves and loads snapshots sorted chronologically, ignoring unrelated files', async () => {
    const dir = await makeTempDir()
    const nov = toMonthlySnapshot(sampleSummary({ year: 2026, month: 11 }))
    const sep = toMonthlySnapshot(sampleSummary({ year: 2026, month: 9 }))
    const dec = toMonthlySnapshot(sampleSummary({ year: 2025, month: 12 }))

    await saveMonthlySnapshot(nov, dir)
    await saveMonthlySnapshot(sep, dir)
    await saveMonthlySnapshot(dec, dir)
    await Bun.write(join(dir, 'notes.json'), '{"ignored":true}')
    await Bun.write(join(dir, '2026-10.json'), '{bad json')

    const loaded = await loadMonthlySnapshots(dir)
    expect(loaded.map((s) => s.monthKey)).toEqual([
      '2025-12',
      '2026-09',
      '2026-11',
    ])
  })

  test('returns empty array when history directory does not exist', async () => {
    const dir = await makeTempDir()
    const loaded = await loadMonthlySnapshots(join(dir, 'missing'))
    expect(loaded).toEqual([])
  })
})

describe('static HTML report generator', () => {
  test('renders desktop-locked HTML with Tailwind, Chart.js, and escaped JSON payload', async () => {
    const dir = await makeTempDir()
    const oct = toMonthlySnapshot(sampleSummary({ year: 2026, month: 10 }))
    const nov = toMonthlySnapshot(sampleSummary({ year: 2026, month: 11 }))

    const html = renderReportHtml([nov, oct], '2026-10')
    expect(html).toContain('https://cdn.tailwindcss.com')
    expect(html).toContain('chart.umd.min.js')
    expect(html).toContain('min-width: 1280px')
    expect(html).toContain('"initialMonthKey":"2026-10"')
    // Ensure raw </script> inside task title is escaped
    expect(html).not.toContain('Implement <script>alert(1)</script> feature')
    expect(html).toContain('\\u003cscript\\u003ealert(1)\\u003c/script\\u003e')

    const outPath = join(dir, 'report.html')
    await writeReportHtml([oct, nov], outPath, '2026-11')
    const written = await Bun.file(outPath).text()
    expect(written).toContain('"initialMonthKey":"2026-11"')
  })
})
