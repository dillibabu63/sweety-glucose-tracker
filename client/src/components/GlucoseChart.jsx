import { useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatAverage, formatShortChartDate } from '../constants.js';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{formatShortChartDate(label)}</p>
      <div className="mt-1.5 space-y-0.5 text-slate-600">
        <p>
          Average: <span className="font-semibold text-teal-700">{formatAverage(point.average)} mg/dl</span>
        </p>
        <p>
          High / Low: <span className="font-medium text-slate-900">{point.highest} / {point.lowest}</span>
        </p>
        <p>Readings: {point.count}</p>
      </div>
    </div>
  );
}

export function GlucoseChart({ chart }) {
  const [range, setRange] = useState('monthToDate');
  const series = range === 'monthToDate' ? chart?.monthToDate || [] : chart?.previousMonth || [];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Glucose trend</h2>
          <p className="text-xs text-slate-500">Daily average reading (mg/dl)</p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setRange('monthToDate')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              range === 'monthToDate'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Month-to-date
          </button>
          <button
            type="button"
            onClick={() => setRange('previousMonth')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              range === 'previousMonth'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Previous month
          </button>
        </div>
      </div>

      {series.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl bg-slate-50 text-center">
          <div>
            <p className="text-sm font-medium text-slate-600">No readings to plot yet</p>
            <p className="mt-1 text-xs text-slate-500">
              Add readings in this period to see your glucose trend line.
            </p>
          </div>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 10, right: 16, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortChartDate}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                domain={['dataMin - 15', 'dataMax + 15']}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine y={140} stroke="#10b981" strokeDasharray="4 4" strokeOpacity={0.6} />
              <Line
                type="monotone"
                dataKey="average"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: '#0d9488', strokeWidth: 0 }}
                activeDot={{ r: 5.5, fill: '#0f766e' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
