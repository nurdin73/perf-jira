import { JiraClient } from "./jira-client";
import {
  buildHolidaySet,
  holidaysInMonth,
  type HolidayEntry,
} from "./holidays";
import {
  buildKpiSummary,
  sprintEndDate,
  sprintEndDiffersFromComplete,
  sprintExcludedHolidayDates,
  sprintsCompletedInMonth,
  sprintWorkingDays,
} from "./metrics";
import { resolveCapacityInput } from "./cli/capacity-input";
import { writeCsv } from "./csv";
import { resolveCliArgs } from "./cli/resolve-args";
import { createSheetWriter } from "./sheets/factory";
import {
  loadMonthlySnapshots,
  saveMonthlySnapshot,
  toMonthlySnapshot,
} from "./report/history";
import { writeReportHtml } from "./report/html";
import type { KpiSummary } from "./types";
import { WORKING_DAYS_PER_CAPACITY } from "./constants";

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

const jakartaDateTimeFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatJakartaDateTime(date: Date | null): string {
  if (!date) return "-";
  // en-CA yields YYYY-MM-DD, HH:MM → normalize to "YYYY-MM-DD HH:mm"
  const parts = jakartaDateTimeFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

function formatJakartaDate(date: Date | null): string {
  if (!date) return "-";
  const parts = jakartaDateTimeFormatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function printSummary(
  summary: KpiSummary,
  outPath: string,
  monthHolidays: HolidayEntry[],
  storyPointCapacity: number,
  capacityDeduction: number,
): void {
  const paddedMonth = String(summary.month).padStart(2, "0");
  const monthLabel = `${summary.year}-${paddedMonth}`;
  const workingDaysLabel =
    summary.capacitySource === "month"
      ? `${summary.totalWorkingDays} (month fallback)`
      : String(summary.totalWorkingDays);

  console.log(
    `Month: ${monthLabel} | User: ${summary.userLabel} | Issues: ${summary.tasks.length} (complete: ${summary.completeTasks.length})`,
  );
  console.log(`Holidays in ${monthLabel}: ${monthHolidays.length}`);
  for (const holiday of monthHolidays) {
    console.log(`  - ${holiday.date}  ${holiday.name}`);
  }
  console.log("");
  console.log(
    `${"KEY".padEnd(12)} ${"PARENT".padEnd(12)} ${"TYPE".padEnd(12)} ${"SPRINT".padEnd(24)} ${"TITLE".padEnd(32)} ${"SP".padStart(4)} ${"FB".padStart(4)} ${"LEAD_DAYS".padStart(10)} ${"START".padEnd(16)} ${"END".padEnd(16)}`,
  );

  for (const task of summary.tasks) {
    const parent = task.parentKey ?? "-";
    const workType = task.workType ?? "-";
    const sprint = task.sprintName ?? "-";
    const sp = task.storyPoints != null ? String(task.storyPoints) : "-";
    const fb = task.feedbackCount != null ? String(task.feedbackCount) : "-";
    const lead =
      task.leadTimeDays != null ? task.leadTimeDays.toFixed(1) : "N/A";
    const start = formatJakartaDateTime(task.startDate);
    const end = formatJakartaDateTime(task.endDate);
    console.log(
      `${task.key.padEnd(12)} ${parent.padEnd(12)} ${truncate(workType, 12).padEnd(12)} ${truncate(sprint, 24).padEnd(24)} ${truncate(task.title, 32).padEnd(32)} ${sp.padStart(4)} ${fb.padStart(4)} ${lead.padStart(10)} ${start.padEnd(16)} ${end.padEnd(16)}`,
    );
  }

  console.log("");
  console.log(`Total story points:      ${summary.totalStoryPoints}`);
  console.log(`Total feedback count:    ${summary.totalFeedbackCount}`);
  console.log(`Closed sprints in month: ${summary.closedSprintCount}`);
  for (const sprint of summary.closedSprints) {
    const mismatch = sprintEndDiffersFromComplete(sprint)
      ? "  ⚠ end date differs from complete date"
      : "";
    const deductionNote =
      sprint.capacityDeduction > 0
        ? ` (cap ${sprint.storyPointCapacity} − ${sprint.capacityDeduction})`
        : "";
    console.log(
      `  - ${sprint.name}  complete ${formatJakartaDate(sprint.completeDate)}  (${formatJakartaDate(sprint.startDate)} → ${formatJakartaDate(sprint.endDate)})  ${sprint.workingDays} working days  SP ${sprint.achievedStoryPoints} / ${sprint.capacityStoryPoints} (${sprint.storyPointPercentage.toFixed(1)}%)${deductionNote}${mismatch}`,
    );
  }
  console.log(
    `Capacity source:         ${summary.capacitySource === "month" ? "month (no closed sprints)" : "sprints"}`,
  );
  console.log(`Working days:            ${workingDaysLabel}`);
  console.log(`Holidays excluded (capacity): ${summary.excludedHolidayDays}`);
  const capacityFormula =
    summary.capacitySource === "sprints"
      ? "sum of (capacity − deduction) per sprint"
      : capacityDeduction > 0
        ? `${summary.totalWorkingDays} * ((${storyPointCapacity}-${capacityDeduction})/${WORKING_DAYS_PER_CAPACITY})`
        : `${summary.totalWorkingDays} * (${storyPointCapacity}/${WORKING_DAYS_PER_CAPACITY})`;
  console.log(
    `Capacity story points:   ${summary.capacityStoryPoints.toFixed(1)}   // ${capacityFormula}`,
  );
  const percentageFormula =
    summary.capacitySource === "sprints"
      ? "weighted average of sprint % by working days"
      : `(${summary.totalStoryPoints} / ${summary.capacityStoryPoints.toFixed(1)}) * 100`;
  console.log(
    `Story point percentage:  ${summary.storyPointPercentage.toFixed(1)}%   // ${percentageFormula}`,
  );
  console.log(
    `Average lead time:       ${
      summary.averageLeadTimeDays == null
        ? "N/A"
        : `${summary.averageLeadTimeDays.toFixed(1)} days`
    }`,
  );
  console.log(`CSV written: ${outPath}`);
}

async function main(): Promise<void> {
  const args = await resolveCliArgs(Bun.argv.slice(2));
  const client = new JiraClient();
  const me = await client.getMyself();
  const userLabel = me.emailAddress ?? me.displayName;

  const holidayResult = await buildHolidaySet([
    args.year - 1,
    args.year,
    args.year + 1,
  ]);
  console.log(
    `Holidays loaded: ${holidayResult.dates.size} dates (ID library ${holidayResult.libraryCount} +${holidayResult.addedCount} −${holidayResult.removedCount})`,
  );

  console.log(`Fetching issues for ${userLabel}…`);
  const [candidates, closedSprints] = await Promise.all([
    client.searchCandidates(args.year, args.month, me.accountId),
    client.listClosedSprints(),
  ]);

  const sprintsInMonth = sprintsCompletedInMonth(
    closedSprints,
    args.year,
    args.month,
  ).sort((a, b) => {
    const aTime = sprintEndDate(a)?.getTime() ?? 0;
    const bTime = sprintEndDate(b)?.getTime() ?? 0;
    return aTime - bTime;
  });
  const capacityInput = await resolveCapacityInput(
    {
      interactive: args.interactive,
      storyPointCapacity: args.storyPointCapacity,
      capacityDeduction: args.capacityDeduction,
    },
    sprintsInMonth.map((sprint) => ({
      id: sprint.id,
      name: sprint.name,
      detail: `${formatJakartaDate(sprint.startDate)} → ${formatJakartaDate(sprint.endDate ?? sprint.completeDate)}  ${sprintWorkingDays(sprint, holidayResult.dates)} working days`,
      holidayDates: sprintExcludedHolidayDates(sprint, holidayResult.dates),
    })),
  );
  const summary = buildKpiSummary(
    candidates,
    args.year,
    args.month,
    userLabel,
    sprintsInMonth,
    holidayResult.dates,
    capacityInput.storyPointCapacity,
    capacityInput.capacityDeduction,
    capacityInput.sprintCapacities,
  );
  if (summary.capacitySource === "month") {
    console.warn(
      `No closed sprints in month; capacity from month business days (${summary.totalWorkingDays} days, ${summary.excludedHolidayDays} holidays excluded)`,
    );
  }

  await writeCsv(args.out, summary.completeTasks);
  const monthHolidays = holidaysInMonth(
    holidayResult.entries,
    args.year,
    args.month,
  );
  printSummary(
    summary,
    args.out,
    monthHolidays,
    capacityInput.storyPointCapacity,
    capacityInput.capacityDeduction,
  );

  const sheetWriter = createSheetWriter();
  if (sheetWriter.isConfigured()) {
    const result = await sheetWriter.write(summary, summary.completeTasks);
    console.log(`Google Sheet: ${result.message}`);
  }

  const snapshot = toMonthlySnapshot(summary);
  const snapshotPath = await saveMonthlySnapshot(snapshot);
  const allSnapshots = await loadMonthlySnapshots();
  const reportPath = await writeReportHtml(allSnapshots, undefined, snapshot.monthKey);
  console.log(`Snapshot saved: ${snapshotPath}`);
  console.log(`HTML report written: ${reportPath} (${allSnapshots.length} month${allSnapshots.length === 1 ? "" : "s"})`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
