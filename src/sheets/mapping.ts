/** Edit cell addresses and task tab settings to match your Google Sheet layout. */
export type SummaryCellMapping = {
  /** A1 cell on summary tab, e.g. 'B3' */
  cell: string;
};

export const SHEET_MAPPING = {
  summary: {
    storyPointPercentage: { cell: "K3" },
    averageLeadTimeDays: { cell: "K4" },
    totalFeedbackCount: { cell: "K6" },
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
