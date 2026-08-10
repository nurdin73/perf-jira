import { readFileSync } from 'node:fs'
import { google } from 'googleapis'
import type { sheets_v4 } from 'googleapis'

export function getSheetsClient(
  credentialsPath: string,
): sheets_v4.Sheets {
  const credentials = JSON.parse(readFileSync(credentialsPath, 'utf8'))
  const auth = new google.auth.GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
  return google.sheets({ version: 'v4', auth })
}
