import { mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { MonthlyReportSnapshot } from './history'

export const DEFAULT_REPORT_PATH = 'report.html'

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

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>KPI Performance Report</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js"></script>
  <style>
    body {
      min-width: 1280px;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .tabular-nums {
      font-variant-numeric: tabular-nums;
    }
  </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">
  <div class="w-[1280px] mx-auto px-8 py-8 space-y-8">
    <!-- Top Header -->
    <header class="flex items-center justify-between border-b border-slate-200 pb-5">
      <div>
        <div class="flex items-center gap-3">
          <h1 class="text-2xl font-bold tracking-tight text-slate-900">KPI Performance Report</h1>
          <span id="header-month-count" class="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 border border-indigo-200"></span>
        </div>
        <p id="header-meta" class="mt-1 text-sm text-slate-500"></p>
      </div>
      <div class="flex items-center gap-2">
        <button id="btn-prev-month" type="button" class="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed">
          &larr; Sebelumnya
        </button>
        <select id="month-selector" class="px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"></select>
        <button id="btn-next-month" type="button" class="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed">
          Berikutnya &rarr;
        </button>
      </div>
    </header>

    <div id="empty-state" class="hidden rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
      <p class="text-base font-semibold text-slate-700">Belum ada data KPI tersimpan.</p>
      <p class="mt-1 text-sm text-slate-500">Jalankan <code class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">bun run start</code> untuk mengambil data bulanan dari Jira.</p>
    </div>

    <main id="dashboard-content" class="space-y-8">
      <!-- SECTION 1: ALL MONTHS OVERVIEW -->
      <section class="space-y-5">
        <div class="flex items-end justify-between">
          <div>
            <h2 class="text-lg font-semibold text-slate-900">Ringkasan &amp; Kapasitas Semua Bulan</h2>
            <p class="text-xs text-slate-500">Klik grafik atau baris bulan pada tabel untuk melihat detail bulan tersebut di bawah.</p>
          </div>
          <div class="flex items-center gap-4">
            <div id="monthly-chart-legend" class="flex items-center gap-4 text-xs text-slate-600"></div>
            <div class="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-medium">
              <button id="btn-mode-pct" type="button" class="px-2.5 py-1 rounded-md transition-colors">Pencapaian (%)</button>
              <button id="btn-mode-sp" type="button" class="px-2.5 py-1 rounded-md transition-colors">Raw SP</button>
            </div>
          </div>
        </div>

        <div id="mixed-scale-banner" class="hidden rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 flex items-center justify-between">
          <span id="mixed-scale-text"></span>
          <span class="font-medium text-amber-700">Normalisasi ke % aktif</span>
        </div>

        <!-- Monthly Chart -->
        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div class="h-[300px] w-full">
            <canvas id="monthly-combo-chart"></canvas>
          </div>
        </div>

        <!-- All Months Capacity Table -->
        <div class="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-3">Bulan</th>
                <th class="px-4 py-3">Sumber</th>
                <th class="px-4 py-3 text-right">Hari Kerja</th>
                <th class="px-4 py-3 text-right">Libur</th>
                <th class="px-4 py-3 text-right">Sprints</th>
                <th class="px-4 py-3 text-right">Capacity SP</th>
                <th class="px-4 py-3 text-right">Achieved SP</th>
                <th class="px-4 py-3 text-right">SP %</th>
                <th class="px-4 py-3 text-right">Avg Lead Time</th>
                <th class="px-4 py-3 text-right">Feedback</th>
              </tr>
            </thead>
            <tbody id="all-months-tbody" class="divide-y divide-slate-100 text-sm"></tbody>
            <tfoot id="all-months-tfoot" class="bg-slate-50 border-t border-slate-200 text-sm font-semibold text-slate-800"></tfoot>
          </table>
        </div>
      </section>

      <!-- SECTION 2: SELECTED / CURRENT MONTH DETAIL -->
      <section class="space-y-5 pt-4 border-t border-slate-200">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <h2 id="detail-month-title" class="text-lg font-semibold text-slate-900"></h2>
            <span id="detail-capacity-source" class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"></span>
          </div>
          <span id="detail-generated-at" class="text-xs text-slate-500"></span>
        </div>

        <!-- 5 KPI Summary Cards -->
        <div class="grid grid-cols-5 gap-4">
          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-medium text-slate-500">Story Points</p>
            <div class="mt-2 flex items-baseline justify-between">
              <span id="kpi-sp-value" class="text-2xl font-bold text-slate-900 tabular-nums"></span>
              <span id="kpi-sp-badge" class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"></span>
            </div>
            <p id="kpi-sp-sub" class="mt-1 text-xs text-slate-500 tabular-nums"></p>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-medium text-slate-500">Average Lead Time</p>
            <p id="kpi-lead-value" class="mt-2 text-2xl font-bold text-slate-900 tabular-nums"></p>
            <p class="mt-1 text-xs text-slate-500">Hari kerja efektif per task</p>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-medium text-slate-500">Tasks Selesai</p>
            <p id="kpi-tasks-value" class="mt-2 text-2xl font-bold text-slate-900 tabular-nums"></p>
            <p id="kpi-tasks-sub" class="mt-1 text-xs text-slate-500"></p>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-medium text-slate-500">Total Feedback</p>
            <p id="kpi-feedback-value" class="mt-2 text-2xl font-bold text-slate-900 tabular-nums"></p>
            <p class="mt-1 text-xs text-slate-500">Akumulasi revisi bulan ini</p>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p class="text-xs font-medium text-slate-500">Hari Kerja</p>
            <p id="kpi-days-value" class="mt-2 text-2xl font-bold text-slate-900 tabular-nums"></p>
            <p id="kpi-days-sub" class="mt-1 text-xs text-slate-500"></p>
          </div>
        </div>

        <!-- Sprint Breakdown Chart & Table -->
        <div class="grid grid-cols-12 gap-6">
          <div class="col-span-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <h3 class="text-sm font-semibold text-slate-800">Capacity vs Achieved per Sprint</h3>
              <span id="sprint-chart-count" class="text-xs text-slate-500"></span>
            </div>
            <div id="sprint-chart-wrapper" class="h-[260px] w-full">
              <canvas id="sprint-bar-chart"></canvas>
            </div>
            <div id="sprint-chart-empty" class="hidden h-[260px] flex flex-col items-center justify-center text-center bg-slate-50 rounded-lg border border-dashed border-slate-200 px-6">
              <p class="text-sm font-medium text-slate-700">Tidak ada closed sprint di bulan ini</p>
              <p class="mt-1 text-xs text-slate-500">Kapasitas dihitung dari hari kerja bulan berjalan (month fallback).</p>
            </div>
          </div>

          <div class="col-span-6 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
            <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 class="text-sm font-semibold text-slate-800">Detail Kapasitas per Sprint</h3>
            </div>
            <div class="flex-1 overflow-x-auto">
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th class="px-4 py-2.5">Sprint</th>
                    <th class="px-4 py-2.5 text-right">Hari</th>
                    <th class="px-4 py-2.5 text-right">Capacity</th>
                    <th class="px-4 py-2.5 text-right">Achieved</th>
                    <th class="px-4 py-2.5 text-right">SP %</th>
                  </tr>
                </thead>
                <tbody id="sprint-tbody" class="divide-y divide-slate-100 text-sm"></tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Detail Task Table -->
        <div class="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div class="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div class="flex items-center gap-3">
              <h3 class="text-sm font-semibold text-slate-800">Daftar Tiket Bulan Ini</h3>
              <span id="task-filter-count" class="text-xs text-slate-500"></span>
            </div>
            <div class="flex items-center gap-4">
              <label class="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input id="filter-complete-only" type="checkbox" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                Hanya task lengkap
              </label>
              <select id="filter-sprint" class="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"></select>
            </div>
          </div>
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th class="px-4 py-2.5 w-[108px]">Key</th>
                <th class="px-4 py-2.5 w-[180px]">Sprint</th>
                <th class="px-4 py-2.5 w-[110px]">Type</th>
                <th class="px-4 py-2.5">Judul Tiket</th>
                <th class="px-4 py-2.5 text-right w-[64px]">SP</th>
                <th class="px-4 py-2.5 text-right w-[90px]">Lead Time</th>
                <th class="px-4 py-2.5 text-right w-[80px]">Feedback</th>
                <th class="px-4 py-2.5 w-[180px]">Periode</th>
              </tr>
            </thead>
            <tbody id="tasks-tbody" class="divide-y divide-slate-100 text-sm"></tbody>
          </table>
        </div>
      </section>
    </main>
  </div>

  <script id="kpi-report-data" type="application/json">${payloadJson}</script>
  <script>
    (function () {
      const raw = document.getElementById('kpi-report-data').textContent;
      const payload = JSON.parse(raw);
      const snapshots = payload.snapshots || [];

      const MONTH_NAMES = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
      ];
      const MONTH_SHORT = [
        'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
      ];

      function escapeHtml(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function formatMonthLong(snap) {
        return (MONTH_NAMES[snap.month - 1] || snap.month) + ' ' + snap.year;
      }

      function formatMonthShort(snap) {
        return (MONTH_SHORT[snap.month - 1] || snap.month) + ' ' + snap.year;
      }

      function formatNum(value, decimals) {
        if (value == null || Number.isNaN(value)) return '-';
        if (decimals === 0) return String(Math.round(value));
        const fixed = Number(value).toFixed(decimals);
        return fixed.replace(/\\.0$/, '');
      }

      function formatDateTimeJakarta(iso) {
        if (!iso) return '-';
        try {
          return new Intl.DateTimeFormat('id-ID', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(iso)) + ' WIB';
        } catch {
          return iso;
        }
      }

      function percentageBadgeClass(pct) {
        if (pct >= 100) return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
        if (pct >= 80) return 'bg-amber-50 text-amber-700 border border-amber-200';
        return 'bg-rose-50 text-rose-700 border border-rose-200';
      }

      if (snapshots.length === 0) {
        document.getElementById('empty-state').classList.remove('hidden');
        document.getElementById('dashboard-content').classList.add('hidden');
        document.getElementById('header-month-count').textContent = '0 bulan';
        document.getElementById('header-meta').textContent = 'Report generated ' + formatDateTimeJakarta(payload.generatedAt);
        return;
      }

      let activeMonthKey = payload.initialMonthKey || snapshots[snapshots.length - 1].monthKey;
      let monthlyChart = null;
      let sprintChart = null;

      function hasMixedScale(capacities) {
        const positive = capacities.filter((v) => v > 0);
        if (positive.length < 2) return false;
        const min = Math.min(...positive);
        const max = Math.max(...positive);
        return max / min >= 5;
      }

      const monthlyMixedScale = hasMixedScale(snapshots.map((s) => s.capacityStoryPoints));
      let monthlyChartMode = monthlyMixedScale ? 'pct' : 'sp';

      if (monthlyMixedScale) {
        const positiveCaps = snapshots.map((s) => s.capacityStoryPoints).filter((v) => v > 0);
        const minCap = formatNum(Math.min(...positiveCaps), 1);
        const maxCap = formatNum(Math.max(...positiveCaps), 1);
        document.getElementById('mixed-scale-banner').classList.remove('hidden');
        document.getElementById('mixed-scale-text').textContent =
          'Terdeteksi perbedaan skala estimasi antar bulan (' + minCap + ' – ' + maxCap + ' SP). Grafik default menampilkan Pencapaian (%) agar perbandingan tetap proporsional.';
      }

      const latestSnap = snapshots[snapshots.length - 1];
      document.getElementById('header-month-count').textContent = snapshots.length + ' bulan tersimpan';
      document.getElementById('header-meta').textContent =
        latestSnap.userLabel + '  •  Report di-generate ' + formatDateTimeJakarta(payload.generatedAt);

      const monthSelector = document.getElementById('month-selector');
      const btnPrev = document.getElementById('btn-prev-month');
      const btnNext = document.getElementById('btn-next-month');
      const btnModePct = document.getElementById('btn-mode-pct');
      const btnModeSp = document.getElementById('btn-mode-sp');
      const filterSprint = document.getElementById('filter-sprint');
      const filterCompleteOnly = document.getElementById('filter-complete-only');

      function updateModeButtons() {
        const activeCls = 'px-2.5 py-1 rounded-md bg-white text-slate-900 shadow-sm';
        const idleCls = 'px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900';
        btnModePct.className = monthlyChartMode === 'pct' ? activeCls : idleCls;
        btnModeSp.className = monthlyChartMode === 'sp' ? activeCls : idleCls;

        const legendEl = document.getElementById('monthly-chart-legend');
        if (monthlyChartMode === 'pct') {
          legendEl.innerHTML =
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-emerald-500 inline-block"></span>&ge; 100%</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-amber-500 inline-block"></span>80–99%</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-rose-500 inline-block"></span>&lt; 80%</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block"></span>Target 100%</span>';
        } else {
          legendEl.innerHTML =
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-slate-300 inline-block"></span>Capacity SP</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-3 rounded-sm bg-indigo-600 inline-block"></span>Achieved SP</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 bg-emerald-600 inline-block"></span>Pencapaian (%)</span>' +
            '<span class="inline-flex items-center gap-1.5"><span class="w-3 h-0.5 border-t border-dashed border-slate-400 inline-block"></span>Target 100%</span>';
        }
      }

      snapshots.forEach((snap) => {
        const opt = document.createElement('option');
        opt.value = snap.monthKey;
        opt.textContent = formatMonthLong(snap) + ' (' + snap.monthKey + ')';
        monthSelector.appendChild(opt);
      });

      const targetLinePlugin = {
        id: 'target100Line',
        afterDatasetsDraw(chart) {
          const yScale = chart.scales.yPct || chart.scales.y;
          if (!yScale) return;
          const yPos = yScale.getPixelForValue(100);
          if (yPos < chart.chartArea.top || yPos > chart.chartArea.bottom) return;
          const ctx = chart.ctx;
          ctx.save();
          ctx.beginPath();
          ctx.setLineDash([5, 5]);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.25;
          ctx.moveTo(chart.chartArea.left, yPos);
          ctx.lineTo(chart.chartArea.right, yPos);
          ctx.stroke();
          ctx.fillStyle = '#64748b';
          ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText('Target 100%', chart.chartArea.right - 6, yPos - 6);
          ctx.restore();
        },
      };

      const barValueLabelPlugin = {
        id: 'barValueLabels',
        afterDatasetsDraw(chart) {
          const meta = chart.getDatasetMeta(0);
          if (!meta || !meta.data) return;
          const ctx = chart.ctx;
          ctx.save();
          ctx.textAlign = 'center';
          meta.data.forEach((bar, i) => {
            const snap = snapshots[i];
            if (!snap) return;
            const pctText = snap.storyPointPercentage.toFixed(1) + '%';
            const spText = formatNum(snap.totalStoryPoints, 1) + '/' + formatNum(snap.capacityStoryPoints, 1) + ' SP';
            ctx.fillStyle = '#0f172a';
            ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
            ctx.fillText(pctText, bar.x, bar.y - 18);
            ctx.fillStyle = '#64748b';
            ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
            ctx.fillText(spText, bar.x, bar.y - 5);
          });
          ctx.restore();
        },
      };

      function pctBarColor(pct, isActive) {
        if (pct >= 100) return isActive ? '#047857' : '#10b981';
        if (pct >= 80) return isActive ? '#b45309' : '#f59e0b';
        return isActive ? '#be123c' : '#f43f5e';
      }

      function renderMonthlyChart() {
        updateModeButtons();
        const ctx = document.getElementById('monthly-combo-chart').getContext('2d');
        const labels = snapshots.map((s) => formatMonthShort(s));
        const capacityData = snapshots.map((s) => Number(s.capacityStoryPoints.toFixed(1)));
        const achievedData = snapshots.map((s) => Number(s.totalStoryPoints.toFixed(1)));
        const pctData = snapshots.map((s) => Number(s.storyPointPercentage.toFixed(1)));
        const maxPct = Math.max(120, ...pctData.map((v) => Math.ceil((v + 25) / 20) * 20));

        if (monthlyChart) monthlyChart.destroy();

        if (monthlyChartMode === 'pct') {
          monthlyChart = new Chart(ctx, {
            type: 'bar',
            data: {
              labels,
              datasets: [
                {
                  label: 'Pencapaian (%)',
                  data: pctData,
                  backgroundColor: snapshots.map((s) =>
                    pctBarColor(s.storyPointPercentage, s.monthKey === activeMonthKey)
                  ),
                  borderColor: snapshots.map((s) =>
                    s.monthKey === activeMonthKey ? '#0f172a' : 'transparent'
                  ),
                  borderWidth: snapshots.map((s) => (s.monthKey === activeMonthKey ? 2 : 0)),
                  borderRadius: 6,
                  maxBarThickness: 68,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              layout: { padding: { top: 28 } },
              interaction: { mode: 'index', intersect: false },
              onClick(_event, elements) {
                if (elements && elements.length > 0) {
                  const idx = elements[0].index;
                  if (snapshots[idx]) selectMonth(snapshots[idx].monthKey);
                }
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: '#0f172a',
                  padding: 10,
                  callbacks: {
                    label(context) {
                      return ' Pencapaian: ' + context.parsed.y.toFixed(1) + '%';
                    },
                    afterLabel(context) {
                      const snap = snapshots[context.dataIndex];
                      if (!snap) return '';
                      return [
                        ' Achieved / Capacity: ' + formatNum(snap.totalStoryPoints, 1) + ' / ' + formatNum(snap.capacityStoryPoints, 1) + ' SP',
                        ' Hari kerja: ' + snap.totalWorkingDays + ' hari (' + snap.closedSprintCount + ' sprint)',
                        ' Avg Lead Time: ' + (snap.averageLeadTimeDays != null ? snap.averageLeadTimeDays.toFixed(1) + ' hari' : 'N/A'),
                      ];
                    },
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: '#475569', font: { size: 12, weight: '500' } },
                },
                y: {
                  beginAtZero: true,
                  suggestedMax: maxPct,
                  title: { display: true, text: 'Pencapaian (%)', color: '#64748b', font: { size: 11 } },
                  grid: { color: '#f1f5f9' },
                  ticks: {
                    color: '#64748b',
                    callback: (v) => v + '%',
                  },
                },
              },
            },
            plugins: [targetLinePlugin, barValueLabelPlugin],
          });
          return;
        }

        monthlyChart = new Chart(ctx, {
          type: 'bar',
          data: {
            labels,
            datasets: [
              {
                label: 'Capacity SP',
                data: capacityData,
                backgroundColor: snapshots.map((s) =>
                  s.monthKey === activeMonthKey ? '#94a3b8' : '#cbd5e1'
                ),
                borderRadius: 6,
                barPercentage: 0.72,
                categoryPercentage: 0.56,
                yAxisID: 'ySp',
                order: 2,
              },
              {
                label: 'Achieved SP',
                data: achievedData,
                backgroundColor: snapshots.map((s) =>
                  s.monthKey === activeMonthKey ? '#4338ca' : '#6366f1'
                ),
                borderRadius: 6,
                barPercentage: 0.72,
                categoryPercentage: 0.56,
                yAxisID: 'ySp',
                order: 2,
              },
              {
                type: 'line',
                label: 'Pencapaian (%)',
                data: pctData,
                borderColor: '#059669',
                backgroundColor: '#059669',
                borderWidth: 2.5,
                tension: 0.25,
                pointRadius: snapshots.map((s) => (s.monthKey === activeMonthKey ? 6 : 4)),
                pointHoverRadius: 7,
                pointBackgroundColor: '#ffffff',
                pointBorderWidth: 2.5,
                yAxisID: 'yPct',
                order: 1,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            onClick(_event, elements) {
              if (elements && elements.length > 0) {
                const idx = elements[0].index;
                if (snapshots[idx]) selectMonth(snapshots[idx].monthKey);
              }
            },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: '#0f172a',
                padding: 10,
                callbacks: {
                  label(context) {
                    const label = context.dataset.label || '';
                    if (context.dataset.yAxisID === 'yPct') {
                      return ' ' + label + ': ' + context.parsed.y.toFixed(1) + '%';
                    }
                    return ' ' + label + ': ' + context.parsed.y + ' SP';
                  },
                },
              },
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { color: '#475569', font: { size: 12, weight: '500' } },
              },
              ySp: {
                type: 'linear',
                position: 'left',
                beginAtZero: true,
                title: { display: true, text: 'Story Points', color: '#64748b', font: { size: 11 } },
                grid: { color: '#f1f5f9' },
                ticks: { color: '#64748b' },
              },
              yPct: {
                type: 'linear',
                position: 'right',
                beginAtZero: true,
                suggestedMax: maxPct,
                title: { display: true, text: 'Pencapaian (%)', color: '#059669', font: { size: 11 } },
                grid: { drawOnChartArea: false },
                ticks: {
                  color: '#059669',
                  callback: (v) => v + '%',
                },
              },
            },
          },
          plugins: [targetLinePlugin],
        });
      }

      function renderAllMonthsTable() {
        const tbody = document.getElementById('all-months-tbody');
        const tfoot = document.getElementById('all-months-tfoot');

        tbody.innerHTML = snapshots.map((s) => {
          const isActive = s.monthKey === activeMonthKey;
          const rowClass = isActive
            ? 'bg-indigo-50/70 hover:bg-indigo-50 cursor-pointer'
            : 'hover:bg-slate-50 cursor-pointer';
          const sourceLabel = s.capacitySource === 'sprints' ? 'Per Sprint' : 'Fallback Bulan';
          return '<tr data-month-key="' + escapeHtml(s.monthKey) + '" class="' + rowClass + '">' +
            '<td class="px-4 py-3 font-medium text-slate-900">' +
              '<div class="flex items-center gap-2">' +
                (isActive ? '<span class="w-2 h-2 rounded-full bg-indigo-600 inline-block"></span>' : '<span class="w-2 h-2 inline-block"></span>') +
                '<span>' + escapeHtml(formatMonthLong(s)) + '</span>' +
                '<span class="text-xs text-slate-400 font-normal">(' + escapeHtml(s.monthKey) + ')</span>' +
              '</div>' +
            '</td>' +
            '<td class="px-4 py-3 text-xs text-slate-600">' + sourceLabel + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' + s.totalWorkingDays + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-500">' + s.excludedHolidayDays + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' + s.closedSprintCount + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' + formatNum(s.capacityStoryPoints, 1) + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">' + formatNum(s.totalStoryPoints, 1) + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' +
              '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ' + percentageBadgeClass(s.storyPointPercentage) + '">' +
                s.storyPointPercentage.toFixed(1) + '%' +
              '</span>' +
            '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' + (s.averageLeadTimeDays != null ? s.averageLeadTimeDays.toFixed(1) + ' hari' : 'N/A') + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' + s.totalFeedbackCount + '</td>' +
          '</tr>';
        }).join('');

        tbody.querySelectorAll('tr[data-month-key]').forEach((row) => {
          row.addEventListener('click', () => {
            selectMonth(row.getAttribute('data-month-key'));
          });
        });

        const totalDays = snapshots.reduce((acc, s) => acc + s.totalWorkingDays, 0);
        const totalHolidays = snapshots.reduce((acc, s) => acc + s.excludedHolidayDays, 0);
        const totalSprints = snapshots.reduce((acc, s) => acc + s.closedSprintCount, 0);
        const totalCap = snapshots.reduce((acc, s) => acc + s.capacityStoryPoints, 0);
        const totalSp = snapshots.reduce((acc, s) => acc + s.totalStoryPoints, 0);
        const avgPct = snapshots.reduce((acc, s) => acc + s.storyPointPercentage, 0) / snapshots.length;
        const leadMonths = snapshots.filter((s) => s.averageLeadTimeDays != null);
        const avgLead = leadMonths.length > 0
          ? leadMonths.reduce((acc, s) => acc + s.averageLeadTimeDays, 0) / leadMonths.length
          : null;
        const totalFeedback = snapshots.reduce((acc, s) => acc + s.totalFeedbackCount, 0);

        const capTotalCell = monthlyMixedScale
          ? '<span class="text-xs font-normal text-slate-400" title="Skala SP berbeda antar bulan">— (beda skala)</span>'
          : formatNum(totalCap, 1);
        const spTotalCell = monthlyMixedScale
          ? '<span class="text-xs font-normal text-slate-400" title="Skala SP berbeda antar bulan">— (beda skala)</span>'
          : formatNum(totalSp, 1);

        tfoot.innerHTML =
          '<tr>' +
            '<td class="px-4 py-3">Total / Rata-rata (' + snapshots.length + ' bulan)</td>' +
            '<td class="px-4 py-3 text-xs text-slate-500">-</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + totalDays + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-500">' + totalHolidays + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + totalSprints + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + capTotalCell + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + spTotalCell + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">avg ' + avgPct.toFixed(1) + '%</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + (avgLead != null ? 'avg ' + avgLead.toFixed(1) + ' hari' : 'N/A') + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' + totalFeedback + '</td>' +
          '</tr>';
      }

      function renderSprintBreakdown(snap) {
        const sprints = snap.closedSprints || [];
        const chartWrapper = document.getElementById('sprint-chart-wrapper');
        const chartEmpty = document.getElementById('sprint-chart-empty');
        const sprintTbody = document.getElementById('sprint-tbody');
        document.getElementById('sprint-chart-count').textContent = sprints.length + ' closed sprint';

        if (sprints.length === 0) {
          chartWrapper.classList.add('hidden');
          chartEmpty.classList.remove('hidden');
          if (sprintChart) {
            sprintChart.destroy();
            sprintChart = null;
          }
          sprintTbody.innerHTML =
            '<tr><td colspan="5" class="px-4 py-8 text-center text-sm text-slate-500">Tidak ada closed sprint di bulan ini.</td></tr>';
          return;
        }

        chartWrapper.classList.remove('hidden');
        chartEmpty.classList.add('hidden');

        const sprintMixedScale = hasMixedScale(sprints.map((sp) => sp.capacityStoryPoints));
        const ctx = document.getElementById('sprint-bar-chart').getContext('2d');
        if (sprintChart) sprintChart.destroy();

        if (sprintMixedScale) {
          const sprintPcts = sprints.map((sp) => Number(sp.storyPointPercentage.toFixed(1)));
          const maxSprintPct = Math.max(120, ...sprintPcts.map((v) => Math.ceil((v + 20) / 20) * 20));
          sprintChart = new Chart(ctx, {
            type: 'bar',
            data: {
              labels: sprints.map((sp) => sp.name),
              datasets: [
                {
                  label: 'Pencapaian (%)',
                  data: sprintPcts,
                  backgroundColor: sprints.map((sp) => pctBarColor(sp.storyPointPercentage, false)),
                  borderRadius: 6,
                  maxBarThickness: 56,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: { display: false },
                tooltip: {
                  backgroundColor: '#0f172a',
                  padding: 10,
                  callbacks: {
                    label(context) {
                      return ' Pencapaian: ' + context.parsed.y.toFixed(1) + '%';
                    },
                    afterBody(items) {
                      const sp = sprints[items[0].dataIndex];
                      if (!sp) return '';
                      const lines = [
                        'Achieved / Capacity: ' + formatNum(sp.achievedStoryPoints, 1) + ' / ' + formatNum(sp.capacityStoryPoints, 1) + ' SP',
                        'Hari kerja: ' + sp.workingDays + ' hari',
                      ];
                      if (sp.capacityDeduction > 0) {
                        lines.push('Deduction: -' + formatNum(sp.capacityDeduction, 1) + ' (dari ' + formatNum(sp.storyPointCapacity, 1) + ')');
                      }
                      return lines;
                    },
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: '#475569', font: { size: 11 } },
                },
                y: {
                  beginAtZero: true,
                  suggestedMax: maxSprintPct,
                  grid: { color: '#f1f5f9' },
                  ticks: {
                    color: '#64748b',
                    callback: (v) => v + '%',
                  },
                },
              },
            },
            plugins: [targetLinePlugin],
          });
        } else {
          sprintChart = new Chart(ctx, {
            type: 'bar',
            data: {
              labels: sprints.map((sp) => sp.name),
              datasets: [
                {
                  label: 'Capacity SP',
                  data: sprints.map((sp) => Number(sp.capacityStoryPoints.toFixed(1))),
                  backgroundColor: '#cbd5e1',
                  borderRadius: 6,
                  barPercentage: 0.72,
                  categoryPercentage: 0.56,
                },
                {
                  label: 'Achieved SP',
                  data: sprints.map((sp) => Number(sp.achievedStoryPoints.toFixed(1))),
                  backgroundColor: '#4f46e5',
                  borderRadius: 6,
                  barPercentage: 0.72,
                  categoryPercentage: 0.56,
                },
              ],
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              interaction: { mode: 'index', intersect: false },
              plugins: {
                legend: {
                  position: 'bottom',
                  labels: { boxWidth: 12, color: '#475569', font: { size: 11 } },
                },
                tooltip: {
                  backgroundColor: '#0f172a',
                  padding: 10,
                  callbacks: {
                    afterBody(items) {
                      const sp = sprints[items[0].dataIndex];
                      if (!sp) return '';
                      const lines = [
                        'Pencapaian: ' + sp.storyPointPercentage.toFixed(1) + '%',
                        'Hari kerja: ' + sp.workingDays + ' hari',
                      ];
                      if (sp.capacityDeduction > 0) {
                        lines.push('Deduction: -' + formatNum(sp.capacityDeduction, 1) + ' (dari ' + formatNum(sp.storyPointCapacity, 1) + ')');
                      }
                      return lines;
                    },
                  },
                },
              },
              scales: {
                x: {
                  grid: { display: false },
                  ticks: { color: '#475569', font: { size: 11 } },
                },
                y: {
                  beginAtZero: true,
                  grid: { color: '#f1f5f9' },
                  ticks: { color: '#64748b' },
                },
              },
            },
          });
        }

        sprintTbody.innerHTML = sprints.map((sp) => {
          const period = (sp.startDate || '-') + ' → ' + (sp.endDate || sp.completeDate || '-');
          const deductionBadge = sp.capacityDeduction > 0
            ? '<div class="text-[11px] text-amber-600 tabular-nums">(' + formatNum(sp.storyPointCapacity, 1) + ' − ' + formatNum(sp.capacityDeduction, 1) + ')</div>'
            : '';
          return '<tr class="hover:bg-slate-50">' +
            '<td class="px-4 py-3">' +
              '<div class="font-medium text-slate-900">' + escapeHtml(sp.name) + '</div>' +
              '<div class="text-xs text-slate-400 tabular-nums">' + escapeHtml(period) + '</div>' +
            '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-600">' + sp.workingDays + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums text-slate-700">' +
              '<div>' + formatNum(sp.capacityStoryPoints, 1) + '</div>' +
              deductionBadge +
            '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">' + formatNum(sp.achievedStoryPoints, 1) + '</td>' +
            '<td class="px-4 py-3 text-right tabular-nums">' +
              '<span class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ' + percentageBadgeClass(sp.storyPointPercentage) + '">' +
                sp.storyPointPercentage.toFixed(1) + '%' +
              '</span>' +
            '</td>' +
          '</tr>';
        }).join('');
      }

      function renderTasksTable(snap) {
        const selectedSprint = filterSprint.value;
        const completeOnly = filterCompleteOnly.checked;

        const filtered = (snap.tasks || []).filter((t) => {
          if (completeOnly && !t.isComplete) return false;
          if (selectedSprint && selectedSprint !== '__ALL__') {
            return (t.sprintName || '-') === selectedSprint;
          }
          return true;
        });

        document.getElementById('task-filter-count').textContent =
          'Menampilkan ' + filtered.length + ' dari ' + snap.tasks.length + ' tiket';

        const tbody = document.getElementById('tasks-tbody');
        if (filtered.length === 0) {
          tbody.innerHTML =
            '<tr><td colspan="8" class="px-4 py-8 text-center text-sm text-slate-500">Tidak ada tiket yang cocok dengan filter.</td></tr>';
          return;
        }

        tbody.innerHTML = filtered.map((t) => {
          const period = (t.startDate || '-') + ' → ' + (t.endDate || '-');
          const leadClass = t.leadTimeDays != null && t.leadTimeDays >= 4
            ? 'font-semibold text-amber-700'
            : 'text-slate-700';
          const fbClass = t.feedbackCount != null && t.feedbackCount > 0
            ? 'font-semibold text-rose-600'
            : 'text-slate-500';
          const incompleteTag = !t.isComplete
            ? '<span class="ml-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">incomplete</span>'
            : '';

          return '<tr class="hover:bg-slate-50">' +
            '<td class="px-4 py-2.5 font-mono text-xs">' +
              '<a href="' + escapeHtml(t.link) + '" target="_blank" rel="noopener noreferrer" class="text-indigo-600 hover:text-indigo-800 hover:underline font-medium">' +
                escapeHtml(t.key) +
              '</a>' +
            '</td>' +
            '<td class="px-4 py-2.5 text-xs text-slate-600 truncate max-w-[180px]" title="' + escapeHtml(t.sprintName || '-') + '">' +
              escapeHtml(t.sprintName || '-') +
            '</td>' +
            '<td class="px-4 py-2.5 text-xs text-slate-600">' + escapeHtml(t.workType || '-') + '</td>' +
            '<td class="px-4 py-2.5 text-slate-900">' + escapeHtml(t.title) + incompleteTag + '</td>' +
            '<td class="px-4 py-2.5 text-right tabular-nums font-medium text-slate-800">' + (t.storyPoints != null ? formatNum(t.storyPoints, 1) : '-') + '</td>' +
            '<td class="px-4 py-2.5 text-right tabular-nums ' + leadClass + '">' + (t.leadTimeDays != null ? t.leadTimeDays.toFixed(1) + ' hr' : 'N/A') + '</td>' +
            '<td class="px-4 py-2.5 text-right tabular-nums ' + fbClass + '">' + (t.feedbackCount != null ? t.feedbackCount : '-') + '</td>' +
            '<td class="px-4 py-2.5 text-xs text-slate-500 tabular-nums">' + escapeHtml(period) + '</td>' +
          '</tr>';
        }).join('');
      }

      function populateSprintFilter(snap) {
        const names = Array.from(
          new Set((snap.tasks || []).map((t) => t.sprintName || '-'))
        );
        filterSprint.innerHTML =
          '<option value="__ALL__">Semua Sprint</option>' +
          names.map((n) => '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>').join('');
      }

      function renderActiveMonth() {
        const idx = snapshots.findIndex((s) => s.monthKey === activeMonthKey);
        const snap = snapshots[idx] || snapshots[snapshots.length - 1];
        activeMonthKey = snap.monthKey;

        monthSelector.value = activeMonthKey;
        btnPrev.disabled = idx <= 0;
        btnNext.disabled = idx >= snapshots.length - 1;

        document.getElementById('detail-month-title').textContent =
          'Detail Bulan: ' + formatMonthLong(snap) + ' (' + snap.monthKey + ')';

        const sourceEl = document.getElementById('detail-capacity-source');
        if (snap.capacitySource === 'sprints') {
          sourceEl.textContent = 'Kapasitas per Sprint';
          sourceEl.className = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200';
        } else {
          sourceEl.textContent = 'Fallback Hari Kerja Bulan';
          sourceEl.className = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200';
        }

        document.getElementById('detail-generated-at').textContent =
          'Snapshot diambil ' + formatDateTimeJakarta(snap.generatedAt);

        // KPI Cards
        document.getElementById('kpi-sp-value').textContent =
          formatNum(snap.totalStoryPoints, 1) + ' / ' + formatNum(snap.capacityStoryPoints, 1);
        const spBadge = document.getElementById('kpi-sp-badge');
        spBadge.textContent = snap.storyPointPercentage.toFixed(1) + '%';
        spBadge.className = 'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ' + percentageBadgeClass(snap.storyPointPercentage);
        document.getElementById('kpi-sp-sub').textContent =
          snap.storyPointPercentage >= 100 ? 'Target kapasitas tercapai' : 'Sisa ' + formatNum(Math.max(0, snap.capacityStoryPoints - snap.totalStoryPoints), 1) + ' SP ke 100%';

        document.getElementById('kpi-lead-value').textContent =
          snap.averageLeadTimeDays != null ? snap.averageLeadTimeDays.toFixed(1) + ' hari' : 'N/A';

        document.getElementById('kpi-tasks-value').textContent =
          snap.completeTaskCount + ' / ' + snap.totalTaskCount;
        document.getElementById('kpi-tasks-sub').textContent =
          snap.completeTaskCount === snap.totalTaskCount
            ? 'Semua task lengkap'
            : (snap.totalTaskCount - snap.completeTaskCount) + ' task tanpa lead time/SP';

        document.getElementById('kpi-feedback-value').textContent = String(snap.totalFeedbackCount);

        document.getElementById('kpi-days-value').textContent = snap.totalWorkingDays + ' hari';
        document.getElementById('kpi-days-sub').textContent =
          snap.excludedHolidayDays + ' hari libur dikecualikan';

        renderMonthlyChart();
        renderAllMonthsTable();
        renderSprintBreakdown(snap);
        populateSprintFilter(snap);
        renderTasksTable(snap);
      }

      function selectMonth(monthKey) {
        if (!monthKey || monthKey === activeMonthKey) return;
        activeMonthKey = monthKey;
        renderActiveMonth();
      }

      btnModePct.addEventListener('click', () => {
        if (monthlyChartMode === 'pct') return;
        monthlyChartMode = 'pct';
        renderMonthlyChart();
      });
      btnModeSp.addEventListener('click', () => {
        if (monthlyChartMode === 'sp') return;
        monthlyChartMode = 'sp';
        renderMonthlyChart();
      });
      monthSelector.addEventListener('change', (e) => selectMonth(e.target.value));
      btnPrev.addEventListener('click', () => {
        const idx = snapshots.findIndex((s) => s.monthKey === activeMonthKey);
        if (idx > 0) selectMonth(snapshots[idx - 1].monthKey);
      });
      btnNext.addEventListener('click', () => {
        const idx = snapshots.findIndex((s) => s.monthKey === activeMonthKey);
        if (idx >= 0 && idx < snapshots.length - 1) selectMonth(snapshots[idx + 1].monthKey);
      });
      filterSprint.addEventListener('change', () => {
        const snap = snapshots.find((s) => s.monthKey === activeMonthKey);
        if (snap) renderTasksTable(snap);
      });
      filterCompleteOnly.addEventListener('change', () => {
        const snap = snapshots.find((s) => s.monthKey === activeMonthKey);
        if (snap) renderTasksTable(snap);
      });

      renderActiveMonth();
    })();
  </script>
</body>
</html>
`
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
