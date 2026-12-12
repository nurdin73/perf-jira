import { readFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { MonthlyReportSnapshot } from './history'

export const DEFAULT_REPORT_PATH = 'report.html'

const DATA_PLACEHOLDER = '__KPI_REPORT_DATA__'
const TEMPLATE_PATH = new URL('./template.html', import.meta.url)

function loadTemplate(): string {
  return readFileSync(TEMPLATE_PATH, 'utf8')
}

function escapeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function renderReportHtml(
  snapshots: MonthlyReportSnapshot[],
  activeMonthKey?: string,
): string {
  const ordered = [...snapshots].sort(
    (a, b) => a.year - b.year || a.month - b.month,
  )
  const resolvedActive =
    activeMonthKey && ordered.some((s) => s.monthKey === activeMonthKey)
      ? activeMonthKey
      : (ordered[ordered.length - 1]?.monthKey ?? '')

  const payloadJson = escapeJsonForScript({
    snapshots: ordered,
    initialMonthKey: resolvedActive,
    generatedAt: new Date().toISOString(),
  })

  const template = loadTemplate()
  if (!template.includes(DATA_PLACEHOLDER)) {
    throw new Error(
      `Report template is missing placeholder "${DATA_PLACEHOLDER}"`,
    )
  }

  return template.replace(DATA_PLACEHOLDER, () => payloadJson)
}

export async function writeReportHtml(
  snapshots: MonthlyReportSnapshot[],
  outPath: string = DEFAULT_REPORT_PATH,
  activeMonthKey?: string,
): Promise<string> {
  const dir = dirname(outPath)
  if (dir && dir !== '.') {
    await mkdir(dir, { recursive: true })
  }
  const html = renderReportHtml(snapshots, activeMonthKey)
  await Bun.write(outPath, html)
  return outPath
}
