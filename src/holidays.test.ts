import { describe, expect, it } from 'bun:test'
import { buildHolidaySet, holidayDateToKey } from './holidays'

describe('holidayDateToKey', () => {
  it('keeps the local Indonesia calendar date from a naive midnight string', () => {
    expect(holidayDateToKey('2026-04-03 00:00:00')).toBe('2026-04-03')
  })

  it('keeps the calendar date when the library includes an offset', () => {
    expect(holidayDateToKey('2026-01-16 00:00:00 -0600')).toBe('2026-01-16')
  })

  it('rejects strings without a leading YYYY-MM-DD', () => {
    expect(() => holidayDateToKey('not-a-date')).toThrow(
      'Invalid holiday date from library',
    )
  })
})

describe('buildHolidaySet', () => {
  it('uses Indonesia calendar dates, not the UTC day of midnight Jakarta', async () => {
    const result = await buildHolidaySet([2026], './missing-holidays.json')
    const goodFriday = result.entries.find(
      (entry) => entry.name === 'Wafat Yesus Kristus',
    )

    expect(goodFriday?.date).toBe('2026-04-03')
    expect(result.dates.has('2026-04-03')).toBe(true)
    expect(result.dates.has('2026-04-02')).toBe(false)
  })
})
