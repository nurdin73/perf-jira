import { existsSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import type { SheetConfig } from './types'

function resolveCredentialsPath(rawPath: string): string {
  return isAbsolute(rawPath) ? rawPath : resolve(process.cwd(), rawPath)
}

export function loadSheetConfig(): SheetConfig | null {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID?.trim()
  const summaryTabName = process.env.GOOGLE_SHEET_SUMMARY_TAB_NAME?.trim()
  const credentialsRaw = process.env.GOOGLE_SERVICE_ACCOUNT_FILE?.trim()

  if (!spreadsheetId || !summaryTabName || !credentialsRaw) {
    return null
  }

  const credentialsPath = resolveCredentialsPath(credentialsRaw)
  if (!existsSync(credentialsPath)) {
    throw new Error(
      `Google service account file not found: ${credentialsPath}`,
    )
  }

  return {
    spreadsheetId,
    summaryTabName,
    credentialsPath,
  }
}
