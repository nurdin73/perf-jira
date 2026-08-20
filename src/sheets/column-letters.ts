const COLUMN_LETTER_PATTERN = /^[A-Z]+$/i

export function columnIndexToLetter(index: number): string {
  if (index < 1) {
    throw new Error(`Column index must be >= 1, got ${index}`)
  }

  let n = index
  let letters = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    letters = String.fromCharCode(65 + rem) + letters
    n = Math.floor((n - 1) / 26)
  }
  return letters
}

export function columnLetterToIndex(letter: string): number {
  const normalized = letter.trim().toUpperCase()
  if (!COLUMN_LETTER_PATTERN.test(normalized)) {
    throw new Error(`Invalid column letter: "${letter}"`)
  }

  let index = 0
  for (const char of normalized) {
    index = index * 26 + (char.charCodeAt(0) - 64)
  }
  return index
}

export function resolveSummaryCell(
  startColumn: string,
  month: number,
  row: number,
): string {
  if (month < 1 || month > 12) {
    throw new Error(`Month must be 1–12, got ${month}`)
  }
  if (row < 1) {
    throw new Error(`Row must be >= 1, got ${row}`)
  }

  const columnIndex = columnLetterToIndex(startColumn) + (month - 1)
  const column = columnIndexToLetter(columnIndex)
  return `${column}${row}`
}
