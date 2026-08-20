/** Edit cell addresses and task tab settings to match your Google Sheet layout. */
export type SummaryCellMapping = {
  /** Row number on summary tab, e.g. 3 → row 3. Column is derived from month. */
  row: number;
};

export const SHEET_MAPPING = {
  summary: {
    /** Column letter for month 1 (Januari). Month N uses column + (N - 1). */
    startColumn: "E",
    metrics: {
      storyPointPercentage: { row: 3 },
      averageLeadTimeDays: { row: 4 },
      totalFeedbackCount: { row: 6 },
    },
  },
  tasks: {
    headerRow: 1,
    dataStartRow: 2,
    columns: [
      "link",
      "title",
      "start_date",
      "end_date",
      "lead_time",
      "feedback_count",
    ],
    tabNamePattern: "Task {monthLabel} {year}",
  },
} as const;
