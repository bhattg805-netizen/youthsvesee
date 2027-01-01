import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BarChart3,
  RefreshCw,
  Download,
  Wallet,
  TrendingUp,
  TrendingDown,
  Gift,
  RotateCcw,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

type ReportRange = '7d' | '30d' | '90d' | 'all';
type LedgerKind = 'all' | 'deposit' | 'order' | 'refund' | 'reward';

interface FinancialSummary {
  currentBalance: number;
  totalDeposited: number;
  totalSpent: number;
  totalRefunded: number;
  totalRewards: number;
  orderCount: number;
  depositCount: number;
  avgOrderValue: number;
  netFlow: number;
}

interface DailySeriesPoint {
  date: string;
  label: string;
  deposits: number;
  spent: number;
}

interface MonthlyPoint {
  month: string;
  deposits: number;
  depositsCount?: number;
  spent: number;
  cumulativeSpend?: number;
  rewards: number;
  orders: number;
}

interface TopServicePoint {
  serviceName: string;
  orders: number;
  totalSpent: number;
}

interface CategorySpendPoint {
  categoryName: string;
  orders: number;
  totalSpent: number;
}

interface LedgerRow {
  id: string;
  date: string;
  kind: 'deposit' | 'order' | 'refund' | 'reward';
  title: string;
  subtitle: string;
  amount: number;
  direction: 'in' | 'out';
  status: string;
}

interface FinancialReportPayload {
  range: ReportRange;
  summary: FinancialSummary;
  dailySeries: DailySeriesPoint[];
  monthlyBreakdown: MonthlyPoint[];
  topServices: TopServicePoint[];
  spendingByCategory?: CategorySpendPoint[];
  ledger: LedgerRow[];
}

interface UserFinancialReportsTabProps {
  token: string;
  isDarkMode: boolean;
  formatAmount: (val: number | string | undefined) => string;
  showSuccess: (msg: string) => void;
  showError: (msg: string) => void;
}

const sanitizeCsvCell = (value: string | number): string => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
};

const formatDateShort = (iso: string): string => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const UserFinancialReportsTab: React.FC<UserFinancialReportsTabProps> = ({
  token,
  isDarkMode,
  formatAmount,
  showSuccess,
  showError,
}) => {
  const [range, setRange] = useState<ReportRange>('30d');
  const [report, setReport] = useState<FinancialReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<LedgerKind>('all');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const fetchReport = useCallback(
    async (selectedRange: ReportRange, isManual = false) => {
      if (!token) return;
      if (isManual) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(`/api/user/financial-report?range=${encodeURIComponent(selectedRange)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data) {
          showError(data?.error || 'Failed to load financial report.');
          return;
        }
        setReport(data as FinancialReportPayload);
      } catch {
        showError('Network error while loading financial report.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, showError]
  );

  useEffect(() => {
    fetchReport(range, false);
  }, [range, fetchReport]);

  const filteredLedger = useMemo(() => {
    const rows = report?.ledger || [];
    const q = ledgerSearch.trim().toLowerCase();
    return rows.filter((row) => {
      if (ledgerFilter !== 'all' && row.kind !== ledgerFilter) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q)
      );
    });
  }, [report?.ledger, ledgerFilter, ledgerSearch]);

  const categoryRows = report?.spendingByCategory || [];
  const maxCategorySpend = useMemo(
    () => categoryRows.reduce((max, item) => Math.max(max, Number(item.totalSpent) || 0), 0),
    [categoryRows]
  );

  const monthlyChartData = useMemo(() => {
    const rows = report?.monthlyBreakdown || [];
    // API returns newest-first; reverse so the graph reads oldest -> newest left-to-right
    const chronological = [...rows].reverse();
    let runningSpend = 0;
    return chronological.map((m) => {
      const spend = Number(m.spent) || 0;
      runningSpend += spend;
      return {
        month: m.month.replace(/\s+(\d{4})$/, (_, y) => ` '${y.slice(2)}`),
        fullMonth: m.month,
        deposits: Math.round((Number(m.deposits) || 0) * 100) / 100,
        spent: Math.round(spend * 100) / 100,
        cumulativeSpend: Math.round((Number(m.cumulativeSpend ?? runningSpend) || 0) * 100) / 100,
        depositsCount: Number(m.depositsCount) || 0,
        orders: Number(m.orders) || 0,
      };
    });
  }, [report?.monthlyBreakdown]);

  const monthlyTotals = useMemo(() => {
    const rows = report?.monthlyBreakdown || [];
    return rows.reduce(
      (acc, m) => ({
        deposits: acc.deposits + (Number(m.deposits) || 0),
        depositsCount: acc.depositsCount + (Number(m.depositsCount) || 0),
        spent: acc.spent + (Number(m.spent) || 0),
        rewards: acc.rewards + (Number(m.rewards) || 0),
        orders: acc.orders + (Number(m.orders) || 0),
      }),
      { deposits: 0, depositsCount: 0, spent: 0, rewards: 0, orders: 0 }
    );
  }, [report?.monthlyBreakdown]);

  const handleExportCsv = () => {
    if (!filteredLedger.length) {
      showError('No transactions available to export.');
      return;
    }
    const header = ['Date', 'Type', 'Title', 'Details', 'Direction', 'Amount (INR)', 'Status'];
    const lines = [
      header.map(sanitizeCsvCell).join(','),
      ...filteredLedger.map((r) =>
        [
          formatDateShort(r.date),
          r.kind.toUpperCase(),
          r.title,
          r.subtitle,
          r.direction === 'in' ? 'CREDIT' : 'DEBIT',
          (r.direction === 'in' ? r.amount : -r.amount).toFixed(2),
          r.status,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `financial-report-${range}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showSuccess('Financial report exported as CSV.');
  };

  const cardBase = isDarkMode
    ? 'bg-[#1C1C1C] border-[#292929] text-white shadow-xl shadow-black/40'
    : 'bg-white border-gray-200/90 text-gray-900 shadow-xs';

  const subCardBase = isDarkMode
    ? 'bg-[#141414] border-[#262626]'
    : 'bg-[#FAF7EE] border-[#EAE3D2]';

  const s = report?.summary;

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className={`p-4 sm:p-6 rounded-3xl border transition-all ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center border border-cyan-500/25 shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-black tracking-tight">Financial Reports</h2>
                <p className="text-xs text-gray-400">
                  Track your wallet deposits, spending breakdown, refunds, and reward credits
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Range Selector */}
            <div
              className={`inline-flex items-center p-1 rounded-xl border ${
                isDarkMode ? 'bg-[#141414] border-[#262626]' : 'bg-gray-100 border-gray-200'
              }`}
            >
              {(
                [
                  { id: '7d', label: '7D' },
                  { id: '30d', label: '30D' },
                  { id: '90d', label: '90D' },
                  { id: 'all', label: 'All' },
                ] as { id: ReportRange; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                    range === opt.id
                      ? 'bg-[#FF3030] text-white shadow-xs'
                      : isDarkMode
                      ? 'text-gray-400 hover:text-white'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchReport(range, true)}
              disabled={refreshing}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                isDarkMode
                  ? 'bg-[#141414] border-[#282828] text-gray-200 hover:bg-[#222]'
                  : 'bg-gray-100 border-gray-200 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      {loading && !report ? (
        <div className={`p-12 rounded-3xl border text-center text-xs font-semibold text-gray-400 ${cardBase}`}>
          Loading financial report...
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className={`p-4 rounded-2xl border ${cardBase}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Wallet Balance</span>
                <Wallet className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-lg sm:text-2xl font-black font-mono text-emerald-400 truncate">
                {formatAmount(s?.currentBalance || 0)}
              </div>
              <div className="text-[11px] text-gray-400 mt-1">Available now</div>
            </div>

            <div className={`p-4 rounded-2xl border ${cardBase}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Added</span>
                <TrendingUp className="w-4 h-4 text-sky-400" />
              </div>
              <div className="text-lg sm:text-2xl font-black font-mono text-sky-400 truncate">
                {formatAmount(s?.totalDeposited || 0)}
              </div>
              <div className="text-[11px] text-gray-400 mt-1">
                {s?.depositCount || 0} completed {(s?.depositCount || 0) === 1 ? 'deposit' : 'deposits'}
              </div>
            </div>

            <div className={`p-4 rounded-2xl border ${cardBase}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Total Spent</span>
                <TrendingDown className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-lg sm:text-2xl font-black font-mono text-amber-400 truncate">
                {formatAmount(s?.totalSpent || 0)}
              </div>
              <div className="text-[11px] text-gray-400 mt-1">
                {s?.orderCount || 0} orders · Avg {formatAmount(s?.avgOrderValue || 0)}
              </div>
            </div>

            <div className={`p-4 rounded-2xl border ${cardBase}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Refunds &amp; Rewards</span>
                <Gift className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-lg sm:text-2xl font-black font-mono text-purple-400 truncate">
                {formatAmount((s?.totalRefunded || 0) + (s?.totalRewards || 0))}
              </div>
              <div className="text-[11px] text-gray-400 mt-1 truncate">
                Refunds {formatAmount(s?.totalRefunded || 0)} · Rewards {formatAmount(s?.totalRewards || 0)}
              </div>
            </div>
          </div>

          {/* Chart + Top Services */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className={`lg:col-span-2 p-4 sm:p-5 rounded-3xl border ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-black">Deposits vs Spending</h3>
                  <p className="text-[11px] text-gray-400">Cashflow trend for selected period</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                    Deposits
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-amber-400">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                    Spent
                  </span>
                </div>
              </div>

              {report && report.dailySeries.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.dailySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#2A2A2A' : '#E5E7EB'} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 10, fill: isDarkMode ? '#9CA3AF' : '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: isDarkMode ? '#9CA3AF' : '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDarkMode ? '#181818' : '#FFFFFF',
                          borderColor: isDarkMode ? '#333' : '#E5E7EB',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                        formatter={(value: any, name: any) => [
                          formatAmount(Number(value) || 0),
                          name === 'deposits' ? 'Deposits' : 'Spent',
                        ]}
                      />
                      <Bar dataKey="deposits" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="spent" fill="#F59E0B" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-56 flex items-center justify-center text-xs text-gray-400">
                  No deposits or orders found in this time range yet.
                </div>
              )}
            </div>

            <div className={`p-4 sm:p-5 rounded-3xl border space-y-3 ${cardBase}`}>
              <div>
                <h3 className="text-sm font-black">Top Services by Spend</h3>
                <p className="text-[11px] text-gray-400">Your most used services</p>
              </div>
              {report && report.topServices.length > 0 ? (
                <div className="space-y-2.5">
                  {report.topServices.map((item, idx) => (
                    <div key={`${item.serviceName}-${idx}`} className={`p-3 rounded-xl border ${subCardBase}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold line-clamp-2 leading-snug">{item.serviceName}</div>
                          <div className="text-[10px] text-gray-400 mt-0.5 font-mono">
                            {item.orders} {item.orders === 1 ? 'order' : 'orders'}
                          </div>
                        </div>
                        <span className="text-xs font-black font-mono text-amber-400 shrink-0">
                          {formatAmount(item.totalSpent)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-gray-400">No service spend data yet.</div>
              )}
            </div>
          </div>

          {/* Spending by Category */}
          <div className={`rounded-3xl border overflow-hidden ${cardBase}`}>
            <div
              className={`px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-3 ${
                isDarkMode ? 'bg-[#17181B] border-[#26282D]' : 'bg-[#1E2025] border-[#2A2D34] text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.85)] border border-red-300/60 shrink-0" />
                <h3 className="text-xs sm:text-sm font-black tracking-[0.14em] uppercase text-white truncate">
                  Spending by Category
                </h3>
              </div>
              <span className="text-[11px] sm:text-xs font-mono text-gray-400 shrink-0">
                Selected period
              </span>
            </div>

            <div className="p-3 sm:p-5">
              <div className="rounded-2xl bg-[#0C0C0E] border border-[#232328] p-4 sm:p-5">
                {categoryRows.length > 0 && maxCategorySpend > 0 ? (
                  <div className="space-y-3.5">
                    {categoryRows.map((item, idx) => {
                      const pct = Math.max(3, Math.min(100, (item.totalSpent / maxCategorySpend) * 100));
                      const sharePct =
                        s && s.totalSpent > 0 ? ((item.totalSpent / s.totalSpent) * 100).toFixed(1) : '0.0';
                      return (
                        <div
                          key={`${item.categoryName}-${idx}`}
                          className="grid grid-cols-[minmax(120px,36%)_1fr] sm:grid-cols-[minmax(170px,34%)_1fr] items-center gap-3 sm:gap-4"
                          title={`${item.categoryName} • ${item.orders} ${item.orders === 1 ? 'order' : 'orders'} • ${sharePct}% of spend`}
                        >
                          <div className="text-xs sm:text-[13px] font-medium text-gray-300 truncate">
                            {item.categoryName}
                          </div>
                          <div className="flex items-center min-w-0">
                            <div className="relative flex-1 min-w-0 flex items-center pr-20">
                              <div
                                className="h-5 sm:h-[22px] rounded-[5px] bg-[#7E4BE8] transition-all duration-300 shrink-0"
                                style={{ width: `${pct}%`, minWidth: '8px' }}
                              />
                              <span className="ml-2.5 text-xs sm:text-[13px] font-mono tabular-nums font-semibold text-gray-100 whitespace-nowrap shrink-0">
                                {formatAmount(item.totalSpent)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-gray-400">
                    No category spending data found for the selected period.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Monthly Summary & Graph */}
          {report && report.monthlyBreakdown.length > 0 && (
            <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-cyan-400" />
                  <div>
                    <h3 className="text-sm font-black">Monthly Fund Added, Spend &amp; Total Spend</h3>
                    <p className="text-[11px] text-gray-400">
                      Every month&apos;s wallet deposits, spending, cumulative total spend &amp; trend graph
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className={`px-2.5 py-1 rounded-lg border font-mono ${subCardBase} text-emerald-400`}>
                    Added: {formatAmount(monthlyTotals.deposits)}
                  </span>
                  <span className={`px-2.5 py-1 rounded-lg border font-mono ${subCardBase} text-amber-400`}>
                    Total Spend: {formatAmount(monthlyTotals.spent)}
                  </span>
                </div>
              </div>

              {/* Monthly Highlight Strip (Latest Month) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className={`p-3 rounded-2xl border ${subCardBase}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {report.monthlyBreakdown[0].month} · Fund Added
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-black font-mono text-emerald-400">
                    +{formatAmount(report.monthlyBreakdown[0].deposits)}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {report.monthlyBreakdown[0].depositsCount || 0}{' '}
                    {(report.monthlyBreakdown[0].depositsCount || 0) === 1 ? 'deposit' : 'deposits'}
                  </div>
                </div>
                <div className={`p-3 rounded-2xl border ${subCardBase}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    {report.monthlyBreakdown[0].month} · Spent
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-black font-mono text-amber-400">
                    {formatAmount(report.monthlyBreakdown[0].spent)}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    {report.monthlyBreakdown[0].orders}{' '}
                    {report.monthlyBreakdown[0].orders === 1 ? 'order' : 'orders'}
                  </div>
                </div>
                <div className={`p-3 rounded-2xl border ${subCardBase}`}>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Total Spend (Cumulative)
                  </div>
                  <div className="mt-1 text-base sm:text-lg font-black font-mono text-cyan-400">
                    {formatAmount(report.monthlyBreakdown[0].cumulativeSpend ?? monthlyTotals.spent)}
                  </div>
                  <div className="text-[10px] text-gray-400">
                    Across {report.monthlyBreakdown.length}{' '}
                    {report.monthlyBreakdown.length === 1 ? 'month' : 'months'}
                  </div>
                </div>
              </div>

              {/* Interactive Monthly Graph */}
              <div className={`p-3 sm:p-4 rounded-2xl border ${subCardBase}`}>
                <div className="h-60 sm:h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#2A2A2A' : '#E5E7EB'} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 10, fill: isDarkMode ? '#9CA3AF' : '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: isDarkMode ? '#9CA3AF' : '#6B7280' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDarkMode ? '#181818' : '#FFFFFF',
                          borderColor: isDarkMode ? '#333' : '#E5E7EB',
                          borderRadius: '12px',
                          fontSize: '12px',
                        }}
                        labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullMonth || _label}
                        formatter={(value: any, name: any) => {
                          const label =
                            name === 'deposits'
                              ? 'Fund Added'
                              : name === 'spent'
                              ? 'Monthly Spend'
                              : 'Total Spend (Cumulative)';
                          return [formatAmount(Number(value) || 0), label];
                        }}
                      />
                      <Legend
                        wrapperStyle={{ fontSize: '11px' }}
                        formatter={(value) =>
                          value === 'deposits'
                            ? 'Fund Added'
                            : value === 'spent'
                            ? 'Monthly Spend'
                            : 'Total Spend'
                        }
                      />
                      <Bar dataKey="deposits" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={28} />
                      <Bar dataKey="spent" fill="#F59E0B" radius={[5, 5, 0, 0]} maxBarSize={28} />
                      <Line
                        type="monotone"
                        dataKey="cumulativeSpend"
                        stroke="#06B6D4"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: '#06B6D4' }}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Monthly Table */}
              <div className="overflow-x-auto touch-scroll-x">
                <table className="w-full min-w-[600px] text-left text-xs border-collapse">
                  <thead>
                    <tr className={`border-b text-[11px] font-extrabold uppercase tracking-wider text-gray-400 ${isDarkMode ? 'border-[#262626]' : 'border-gray-200'}`}>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">Fund Added</th>
                      <th className="py-2.5 px-3 text-right">Monthly Spend</th>
                      <th className="py-2.5 px-3 text-right">Total Spend</th>
                      <th className="py-2.5 px-3 text-right">Rewards</th>
                      <th className="py-2.5 px-3 text-right">Orders</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDarkMode ? 'divide-[#232323]' : 'divide-gray-100'}`}>
                    {report.monthlyBreakdown.map((m) => (
                      <tr key={m.month}>
                        <td className="py-2.5 px-3 font-bold whitespace-nowrap">{m.month}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <div className="font-bold text-emerald-400">+{formatAmount(m.deposits)}</div>
                          {typeof m.depositsCount === 'number' && m.depositsCount > 0 && (
                            <div className="text-[10px] text-gray-400">
                              {m.depositsCount} {m.depositsCount === 1 ? 'deposit' : 'deposits'}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-amber-400 whitespace-nowrap">
                          -{formatAmount(m.spent)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-cyan-400 whitespace-nowrap">
                          {formatAmount(m.cumulativeSpend ?? m.spent)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-purple-400 whitespace-nowrap">
                          +{formatAmount(m.rewards)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-gray-400 whitespace-nowrap">
                          {m.orders}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className={`border-t font-bold ${isDarkMode ? 'border-[#333] bg-white/[0.03]' : 'border-gray-200 bg-gray-50'}`}>
                      <td className="py-2.5 px-3">Total ({report.monthlyBreakdown.length} mo)</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                        +{formatAmount(monthlyTotals.deposits)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-400 whitespace-nowrap">
                        -{formatAmount(monthlyTotals.spent)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-cyan-400 whitespace-nowrap">
                        {formatAmount(report.monthlyBreakdown[0]?.cumulativeSpend ?? monthlyTotals.spent)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-purple-400 whitespace-nowrap">
                        +{formatAmount(monthlyTotals.rewards)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-gray-400 whitespace-nowrap">
                        {monthlyTotals.orders}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* Unified Ledger */}
          <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 ${cardBase}`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black">Transaction Statement</h3>
                <p className="text-[11px] text-gray-400">
                  Combined deposits, orders, refunds, and reward credits ({filteredLedger.length} entries)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={ledgerSearch}
                    onChange={(e) => setLedgerSearch(e.target.value)}
                    placeholder="Search statement..."
                    className={`pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none w-44 sm:w-52 ${
                      isDarkMode
                        ? 'bg-[#141414] border-[#282828] text-white placeholder-gray-500 focus:border-[#FF3030]'
                        : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-400 focus:border-[#FF3030]'
                    }`}
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto touch-scroll-x">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'deposit', label: 'Deposits' },
                      { id: 'order', label: 'Orders' },
                      { id: 'refund', label: 'Refunds' },
                      { id: 'reward', label: 'Rewards' },
                    ] as { id: LedgerKind; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLedgerFilter(f.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        ledgerFilter === f.id
                          ? 'bg-[#FF3030] text-white'
                          : isDarkMode
                          ? 'bg-[#141414] text-gray-400 hover:text-white border border-[#262626]'
                          : 'bg-gray-100 text-gray-600 hover:text-gray-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredLedger.length === 0 ? (
              <div className="py-10 text-center text-xs text-gray-400">
                No transactions match this filter.
              </div>
            ) : (
              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {filteredLedger.map((row) => (
                  <div
                    key={row.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${subCardBase}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          row.kind === 'deposit'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : row.kind === 'refund'
                            ? 'bg-sky-500/15 text-sky-400'
                            : row.kind === 'reward'
                            ? 'bg-purple-500/15 text-purple-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {row.kind === 'refund' ? (
                          <RotateCcw className="w-4 h-4" />
                        ) : row.kind === 'reward' ? (
                          <Gift className="w-4 h-4" />
                        ) : row.direction === 'in' ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{row.title}</div>
                        <div className="text-[11px] text-gray-400 truncate">
                          {row.subtitle} · {formatDateShort(row.date)}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs sm:text-sm font-black font-mono ${
                          row.direction === 'in' ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {row.direction === 'in' ? '+' : '-'}
                        {formatAmount(row.amount)}
                      </div>
                      <div className="text-[10px] uppercase font-bold text-gray-400">{row.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default UserFinancialReportsTab;
