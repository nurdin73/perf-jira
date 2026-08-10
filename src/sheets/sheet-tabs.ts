import type { sheets_v4 } from 'googleapis'

export async function listTabTitles(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
): Promise<string[]> {
  const response = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties.title',
  })

  return (
    response.data.sheets
      ?.map((sheet) => sheet.properties?.title)
      .filter((title): title is string => title != null) ?? []
  )
}

export type EnsureTabResult = {
  sheetId: number
  created: boolean
}

export async function ensureMonthlyTab(
  sheets: sheets_v4.Sheets,
  spreadsheetId: string,
  tabName: string,
): Promise<EnsureTabResult> {
  const response = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties(sheetId,title)',
  })

  const existing = response.data.sheets?.find(
    (sheet) => sheet.properties?.title === tabName,
  )
  if (existing?.properties?.sheetId != null) {
    return { sheetId: existing.properties.sheetId, created: false }
  }

  const createResponse = await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          addSheet: {
            properties: { title: tabName },
          },
        },
      ],
    },
  })

  const sheetId =
    createResponse.data.replies?.[0]?.addSheet?.properties?.sheetId
  if (sheetId == null) {
    throw new Error(`Failed to create sheet tab "${tabName}"`)
  }

  return { sheetId, created: true }
}
