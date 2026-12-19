import { formatAverage, formatRangeDisplay } from '../constants.js';

export function ReportCard({ title, report, accent = 'teal' }) {
  const accentStyles = {
    teal: 'border-t-teal-500',
    indigo: 'border-t-indigo-500',
    slate: 'border-t-slate-500',
  };

  const hasData = report && report.count > 0;
  const dateLabel = report ? formatRangeDisplay(report.start, report.end) : '';

  return (
    <section
      className={`rounded-2xl border border-slate-200 border-t-4 ${accentStyles[accent]} bg-white p-5 shadow-sm`}
    >
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{dateLabel}</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
          {report?.count ?? 0} {report?.count === 1 ? 'reading' : 'readings'}
        </span>
      </div>

      {!hasData ? (
        <div className="rounded-xl bg-slate-50 px-4 py-6 text-center">
          <p className="text-sm font-medium text-slate-600">No readings yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Log a reading in this period to see your stats.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-teal-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-teal-700">Avg</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatAverage(report.average)}
            </p>
            <p className="text-[11px] text-slate-500">mg/dl</p>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-rose-700">High</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{report.highest}</p>
            <p className="text-[11px] text-slate-500">mg/dl</p>
          </div>
          <div className="rounded-xl bg-sky-50/70 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-sky-700">Low</p>
            <p className="mt-1 text-xl font-bold text-slate-900">{report.lowest}</p>
            <p className="text-[11px] text-slate-500">mg/dl</p>
          </div>
        </div>
      )}
    </section>
  );
}
