# script-fetch-kpi

CLI to fetch personal Jira KPI for a selected month/year: lead time, story points, sprint-based capacity %, CSV export, Google Sheets sync, and a static HTML dashboard report.

Built with **Bun** + **TypeScript**. Uses Jira Cloud REST + Agile APIs.

> **Panduan Penggunaan (Bahasa Indonesia):** lihat [docs/USAGE.md](docs/USAGE.md) untuk panduan lengkap setup, penggunaan harian, pengaturan `holidays.json`, Google Sheets, dan `report.html`.

## Prerequisites

- [Bun](https://bun.sh/) installed
- Jira Cloud account with API token
- Scrum board ID for sprint capacity

## Setup

```bash
cd script-fetch-kpi
cp .env.example .env
# edit .env with your credentials
bun install
```

### Environment

| Variable | Required | Description |
| --- | --- | --- |
| `JIRA_BASE_URL` | yes | e.g. `https://your-org.atlassian.net` |
| `JIRA_EMAIL` | yes | Atlassian account email |
| `JIRA_API_TOKEN` | yes | [API token](https://id.atlassian.com/manage-profile/security/api-tokens) |
| `JIRA_BOARD_ID` | yes | Scrum board ID (for closed-sprint capacity) |
| `JIRA_HOLIDAYS_FILE` | no | Path to holiday overrides JSON (default `./holidays.json`) |
| `JIRA_STORY_POINTS_FIELD` | no | Override Story Points field id if auto-detect fails |
| `JIRA_FEEDBACK_COUNT_FIELD` | no | Override Feedback Count field id (default `customfield_10161`) |
| `GOOGLE_SHEET_ID` | sheets | Spreadsheet ID from URL (`/d/{ID}/edit`) |
| `GOOGLE_SHEET_SUMMARY_TAB_NAME` | sheets | **Summary tab only** — fixed tab for SP %, avg lead time, total feedback |
| `GOOGLE_SERVICE_ACCOUNT_FILE` | sheets | Path to Google service account JSON |

Sheets integration activates when **all three** `GOOGLE_*` variables are set. Monthly task tabs (`Juli 2026`, etc.) are created automatically — no separate env var.

**Migration:** rename `GOOGLE_SHEET_TAB_NAME` → `GOOGLE_SHEET_SUMMARY_TAB_NAME` in your `.env`.

## Usage

### Interactive (default)

```bash
bun run start
```

Prompts ask for **bulan** (interactive select via `@clack/prompts`) and **tahun** (text input). Then the script lists the closed sprints in that month and asks **capacity** (default `400`) and **deduction** (default `0`) for each sprint. If the month has no closed sprints, it asks one capacity and deduction for the month fallback. Default bulan/tahun = current period (Asia/Jakarta).

### Non-interactive (flags)

```bash
bun run start -- --month <1-12> --year <YYYY> [--capacity <n>] [--deduction <n>] [--out <path>]
```

Examples:

```bash
bun run start
bun run start -- --month 7 --year 2026
bun run start -- --month 7 --year 2026 --capacity 350
bun run start -- --month 7 --year 2026 --capacity 400 --deduction 100
bun run start -- --month 7 --year 2026 --out ./reports/kpi-2026-07.csv
```

- `--month` and `--year` skip the corresponding prompt when provided
- `--capacity` sets the total story-point capacity for every sprint in the month (default `400` when omitted). It is not scaled by working days.
- `--deduction` is subtracted from each sprint's capacity (default `0`; must be `< capacity`)
- With `--month` and `--year`, the run has no prompts and applies these values to all sprints.
- Interactive month selection always resolves to `month: number` (1–12) internally

Default CSV path: `kpi-YYYY-MM.csv` in the current directory.

### Extending prompts

CLI resolution lives in `src/cli/`. To plug in external defaults (e.g. Google Sheet) later:

1. Implement `PeriodDefaultsSource` in `src/cli/sources/`
2. Register it in `src/cli/resolve-args.ts` instead of `StaticPeriodDefaultsSource`

Prompt steps (`month-step`, `year-step`) handle the period. Per-sprint capacity prompts are in `src/cli/capacity-input.ts`.

### Google Sheets

After KPI fetch, the script writes to Google Sheets when env is configured:

| Target | Tab | Content |
|---|---|---|
| Summary | `GOOGLE_SHEET_SUMMARY_TAB_NAME` (fixed) | 3 cells per month: SP %, avg lead time, total feedback (column = month) |
| Tasks | Auto `{Bulan} {Tahun}` (e.g. `Juli 2026`) | Task list (mirror CSV columns); created if missing |

**Summary layout (month-based columns):**

| Metric | Jan | Feb | Mar | … |
|---|---|---|---|---|
| Story point % | E3 | F3 | G3 | … |
| Avg lead time | E4 | F4 | G4 | … |
| Total feedback | E6 | F6 | G6 | … |

Configure in [`src/sheets/mapping.ts`](src/sheets/mapping.ts):

- `startColumn` — column letter for **Januari** (default `E`)
- `metrics.*.row` — row number per metric (default `3`, `4`, `6`)

Running for August writes to `L3`, `L4`, `L6` (`E` + 7 columns).

**Setup:**

1. Create or open your Google Sheet with a **summary/dashboard** tab.
2. Share the spreadsheet with your service account email (Editor).
3. Place the service account JSON outside git (e.g. `./credentials/kpi-metric.json`).
4. Adjust `startColumn` and metric rows in [`src/sheets/mapping.ts`](src/sheets/mapping.ts) to match your sheet layout.
5. Add to `.env`:

```env
GOOGLE_SHEET_ID=your-spreadsheet-id
GOOGLE_SHEET_SUMMARY_TAB_NAME=Dashboard
GOOGLE_SERVICE_ACCOUNT_FILE=./credentials/kpi-metric.json
```

6. Run `bun run start` — expect:

```
Google Sheet: Summary: 3 cell(s) on "Dashboard" (Agustus → L3, L4, L6); tasks: 18 row(s) on "Agustus 2026"
```

Re-running the same month **replaces** task tab content (idempotent).

### Static HTML Report & History

![KPI Performance Report Preview](docs/assets/report-preview.svg)

After each run, the CLI automatically:

1. Saves a monthly JSON snapshot to `history/YYYY-MM.json` (summary metrics, closed sprints, and task list).
2. Loads all `history/YYYY-MM.json` files chronologically and regenerates a single self-contained **`report.html`** in the project root.

Open `report.html` directly in a desktop browser (locked `1280px` desktop layout using Tailwind CSS CDN + Chart.js CDN, clean light theme — no local server required):

- **All-months overview**:
  - Monthly chart comparing performance across all saved months, with a `Pencapaian (%)` / `Raw SP` toggle and a `Target 100%` reference line.
  - **Mixed-scale auto-normalization**: when stored months use different estimation scales (e.g. `400`-point scale vs `8`-point man-day scale), the chart defaults to **`Pencapaian (%)`** so every month remains proportional, displays a scale-difference banner, and avoids summing incompatible raw SP values in the table footer.
  - Clickable all-months capacity summary table (working days, holidays excluded, sprints, capacity SP, achieved SP, SP %, avg lead time, feedback).
- **Selected month detail**:
  - 5 KPI summary cards (Story Points & %, Average Lead Time, Completed Tasks, Total Feedback, Working Days).
  - Per-sprint Capacity vs Achieved bar chart & breakdown table (also auto-normalizes to `%` if mixed scales occur within the same month).
  - Task list table with direct Jira links, sprint filter, and complete-only filter.

## What it does

1. Authenticates as the token owner (`/myself`).
2. Builds a holiday set: **`date-holidays` locale `ID`** ∪ `holidays.json` add − remove.
3. Searches issues assigned to you with **`resolved`** in the selected month.
4. For each issue:
   - **Has subtasks** → metrics from **self-assigned** subtasks only (parent SP ignored).
   - **No subtasks** → metrics from the issue itself.
   - **Sub-task** (issue type) → eligibility (done / story points / month filter) uses the **parent task** `resolutiondate`. If the parent is not done, the sub-task is **excluded entirely** (console, CSV, Google Sheet, story points).
   - **Task / Story under Epic** → uses its **own** `resolutiondate`; Epic parent status is ignored.
5. Lead time per unit: first **In Progress** → own **`resolutiondate`**, counting **business days** only. For sub-tasks, START / END / LEAD DAYS always come from the **sub-task** (engineer/QA work), not the parent.
6. Month filter for sub-tasks uses the parent resolve date; lead-time dates use the sub-task resolve date.
7. Loads closed sprints from `JIRA_BOARD_ID`, keeps those with **`endDate`** in the month (falls back to `completeDate` when `endDate` is empty), and computes capacity from business days.
8. Prints a console summary (work type per task, each closed sprint name + dates) and writes CSV.
9. If Google Sheets env is configured, updates summary cells on the dashboard tab and writes/replaces the monthly task tab.
10. Saves the month snapshot to `history/YYYY-MM.json` and regenerates `report.html` from all stored monthly snapshots.

## Metrics

### Lead time

```
leadTimeDays = Σ dayScore for each Asia/Jakarta calendar day in
               [In Progress, own resolutiondate]
```

For sub-tasks, START / END / lead time use the **sub-task** issue's own changelog and `resolutiondate`. Parent resolve date is used only for eligibility and story-point counting on **Sub-task** issue types (not Epic links).

Work windows (WIB): `08:00–12:00` + `13:00–17:00` (lunch `12:00–13:00` excluded → **8h** effective max/day).

Per business day (Mon–Fri, minus holidays):

| Effective overlap hours | Score |
| --- | --- |
| 0 | 0 |
| > 0 and < 4 | 0.5 |
| ≥ 4 | 1 |

Incomplete units (missing In Progress or own resolutiondate) show `N/A` in console and are excluded from CSV and average lead time. Sub-tasks whose parent task is not resolved are excluded entirely.

The console table also prints **PARENT** (parent issue key for Sub-tasks, otherwise `-`), **TYPE** (`issuetype.name`), and **START** / **END** as `YYYY-MM-DD HH:mm` in Asia/Jakarta (sub-task In Progress → sub-task resolutiondate).

### Holidays (hybrid)

```
holidaySet = date-holidays('ID')  ∪  holidays.json "add"  −  holidays.json "remove"
```

Example [`holidays.json`](holidays.json):

```json
{
  "add": ["2026-12-24"],
  "remove": ["2026-05-01"]
}
```

- `add` — company / cuti bersama days missing from the library
- `remove` — library dates that should not count as off for your team
- File is optional; if missing, library dates only are used
- Library dates use the Indonesia calendar day from `date-holidays` (`YYYY-MM-DD`), not the UTC day of midnight Asia/Jakarta
- The CLI summary lists holidays that fall in the selected month (date + name)

### Story points

Sum of story points on metric units (self-assigned children or leaf issues).

### Feedback count

Reads Jira custom field **Feedback Count** (`customfield_10161` by default) from each metric unit.

```
totalFeedbackCount = Σ feedbackCount on metric units
```

- Per-task value shown as **FB** column in the console task table
- **Total feedback count** printed in the summary block after story points
- Stored per row in CSV column `feedback_count` (empty when null; `0` when zero)

### Capacity & story point %

```
sprintPoints = sprintCapacity − sprintDeduction          (per closed sprint in the month)
capacity     = Σ sprintPoints
storyPointPercentage = (totalStoryPoints / capacity) × 100
```

- `sprintCapacity` = total capacity for that sprint, entered per sprint in the prompt (or `--capacity` in non-interactive mode, default `400`). It does not depend on the sprint's working days, so a 3-day or 18-day sprint counts its full entered value.
- `sprintDeduction` = subtracted from that sprint's capacity (prompt / `--deduction`, default `0`; e.g. `400 − 100` → `300`)
- Business days = Monday–Friday (Asia/Jakarta) minus hybrid holidays (inclusive sprint range)
- Uses the same Jakarta calendar and holiday set as lead-time calculation
- Month membership uses **`endDate`** (planned end), falling back to `completeDate` when `endDate` is empty. A sprint closed after month end (e.g. ends 31 Aug, closed 1 Sep) counts in the month of `endDate`.
- If `endDate` and `completeDate` fall on different Asia/Jakarta calendar days, the console line for that sprint shows `⚠ end date differs from complete date`. Time-of-day differences on the same day are not flagged.
- If `endDate` is missing → use `completeDate`
- If no closed sprints have dates → capacity from **month business days** minus holidays: `businessDaysInMonth × dailyRate`, where `dailyRate = (capacity − deduction) / 9` (with a warning). This is the only place the 9-day rate is used.
- Console shows `Holidays excluded (capacity)` for weekdays removed from the counted range
- Console lists each closed sprint name with complete / start / end dates and working days (full sprint `start → end`, Asia/Jakarta)

### CSV columns

| Column | Meaning |
| --- | --- |
| `link` | Issue browse URL |
| `title` | Summary |
| `start_date` | First In Progress (UTC date) |
| `end_date` | own resolutiondate (UTC date; subtask date when metric unit is a subtask) |
| `lead_time` | Business days (In Progress → resolved) |
| `feedback_count` | Jira Feedback Count custom field per task |

## Project layout

```
script-fetch-kpi/
  .env.example
  holidays.json      # optional add/remove overrides
  package.json
  src/
    index.ts         # CLI entry
    cli/             # interactive prompts + flag resolution
    sheets/          # Google Sheets scaffold (config, writer port)
    report/          # monthly history snapshots + static HTML report generator
    jira-client.ts   # Jira REST / Agile
    holidays.ts      # date-holidays ID + overrides
    metrics.ts       # Lead time, SP%, capacity
    csv.ts           # CSV writer
    constants.ts
    types.ts
```

## Scripts

| Command | Description |
| --- | --- |
| `bun run start` | Run KPI fetch (interactive month/year, then capacity/deduction per sprint) |
| `bun run start -- --month M --year Y` | Run KPI fetch (non-interactive, capacity 400 per sprint, deduction 0) |
| `bun run start -- --month M --year Y --capacity N` | Run KPI fetch (non-interactive, custom capacity) |
| `bun run start -- --month M --year Y --capacity N --deduction D` | Run KPI fetch (non-interactive, capacity minus deduction) |
| `bun test` | Run unit tests |
| `bun run typecheck` | TypeScript check |

## Notes

- Status aliases for In Progress: `In Progress` (case-insensitive).
- Do not commit `.env`, `history/`, `report.html`, or generated `*.csv` files (see `.gitignore`).
