import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { CsvRow, TaskMetric } from './types'

function formatDateUtc(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function escapeCsv(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function toCsvRows(completeTasks: TaskMetric[]): CsvRow[] {
  return completeTasks.map((task) => ({
    link: task.link,
    sprint: task.sprintName ?? '',
    title: task.title,
    story_points: task.storyPoints != null ? String(task.storyPoints) : '',
    start_date: task.startDate ? formatDateUtc(task.startDate) : '',
    end_date: task.endDate ? formatDateUtc(task.endDate) : '',
    lead_time: task.leadTimeDays != null ? task.leadTimeDays.toFixed(1) : '',
    feedback_count:
      task.feedbackCount != null ? String(task.feedbackCount) : '',
  }))
}

export function serializeCsv(rows: CsvRow[]): string {
  const header =
    'link,sprint,title,story_points,start_date,end_date,lead_time,feedback_count'
  const lines = rows.map((row) =>
    [
      row.link,
      row.sprint,
      row.title,
      row.story_points,
      row.start_date,
      row.end_date,
      row.lead_time,
      row.feedback_count,
    ]
      .map(escapeCsv)
      .join(','),
  )
  return [header, ...lines].join('\n') + '\n'
}

export async function writeCsv(path: string, completeTasks: TaskMetric[]): Promise<void> {
  const dir = dirname(path)
  if (dir && dir !== '.') {
    await mkdir(dir, { recursive: true })
  }
  const content = serializeCsv(toCsvRows(completeTasks))
  await Bun.write(path, content)
}
