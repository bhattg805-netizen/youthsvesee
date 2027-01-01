import React, { useMemo, useState } from 'react';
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

export interface MonthlyStatRow {
  monthKey: string;
  month: string;
  usersAdded?: number;
  spend: number;
  cumulativeSpend?: number;
  cost?: number;
  profit?: number;
  profitMargin?: number;
  trackedOrdersCount?: number;
  grossSales: number;
  refundedAmount: number;
  fundAdded: number;
  depositsCount: number;
  salesCount: number;
  totalOrdersCount: number;
}

interface AdminMonthlyTrendChartProps {
  monthlyStats: MonthlyStatRow[];
}

export const AdminMonthlyTrendChart: React.FC<AdminMonthlyTrendChartProps> = ({ monthlyStats }) => {
  const [chartView, setChartView] = useState<'financial' | 'growth'>('financial');

  const chartData = useMemo(() => {
    const chronological = [...monthlyStats].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    let runningSpend = 0;
    return chronological.slice(-12).map((row) => {
      const spend = Number(row.spend) || 0;
      runningSpend += spend;
      return {
        month: row.month.replace(/\s+(\d{4})$/, (_, y) => ` '${y.slice(2)}`),
        fullMonth: row.month,
        spend: Math.round(spend * 100) / 100,
        profit: Math.round((Number(row.profit) || 0) * 100) / 100,
        fundAdded: Math.round((Number(row.fundAdded) || 0) * 100) / 100,
        cumulativeSpend: Math.round((Number(row.cumulativeSpend ?? runningSpend) || 0) * 100) / 100,
        usersAdded: Number(row.usersAdded) || 0,
        salesCount: Number(row.salesCount) || 0,
      };
    });
  }, [monthlyStats]);

  if (chartData.length === 0) {
    return null;
  }

  return (
    <div className="px-4 sm:px-5 pb-4">
      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h4 className="text-xs sm:text-sm font-bold text-white">
              {chartView === 'financial'
                ? 'Monthly Spend, Funds Added & Total Spend'
                : 'Monthly Users Added & Sales Orders'}
            </h4>
            <p className="text-[10px] text-gray-400">Last {chartData.length} months trend (IST)</p>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-lg bg-black/30 border border-white/10">
            <button
              type="button"
              onClick={() => setChartView('financial')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                chartView === 'financial'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Spend &amp; Funds
            </button>
            <button
              type="button"
              onClick={() => setChartView('growth')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                chartView === 'growth'
                  ? 'bg-purple-500/20 text-purple-300'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Users &amp; Sales
            </button>
          </div>
        </div>

        <div className="h-[240px] sm:h-[270px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            {chartView === 'financial' ? (
              <ComposedChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111827',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullMonth || _label}
                  formatter={(value: any, name: any) => {
                    const num = Number(value) || 0;
                    const label =
                      name === 'spend'
                        ? 'Monthly Spend'
                        : name === 'profit'
                        ? 'Est. Profit'
                        : name === 'fundAdded'
                        ? 'Fund Added'
                        : 'Total Spend (Cumulative)';
                    return [`₹${num.toFixed(2)}`, label];
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(value) =>
                    value === 'spend'
                      ? 'Monthly Spend'
                      : value === 'profit'
                      ? 'Profit'
                      : value === 'fundAdded'
                      ? 'Fund Added'
                      : 'Total Spend (Cumulative)'
                  }
                />
                <Bar dataKey="spend" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="profit" fill="#22c55e" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="fundAdded" fill="#06b6d4" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Line
                  type="monotone"
                  dataKey="cumulativeSpend"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#f59e0b' }}
                  activeDot={{ r: 5 }}
                />
              </ComposedChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#9ca3af" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#111827',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  labelFormatter={(_label, payload) => payload?.[0]?.payload?.fullMonth || _label}
                  formatter={(value: any, name: any) => [
                    Number(value) || 0,
                    name === 'usersAdded' ? 'New Users Added' : 'Active Sales (Orders)',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(value) => (value === 'usersAdded' ? 'Users Added' : 'Sales (Orders)')}
                />
                <Bar dataKey="usersAdded" fill="#a855f7" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="salesCount" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default AdminMonthlyTrendChart;
