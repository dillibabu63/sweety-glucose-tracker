import { useCallback, useEffect, useState } from 'react';
import { Calendar, Pencil, Plus, Trash2 } from 'lucide-react';
import { readingsApi, reportsApi } from '../api/client.js';
import { GlucoseChart } from '../components/GlucoseChart.jsx';
import { Modal } from '../components/Modal.jsx';
import { ReadingForm } from '../components/ReadingForm.jsx';
import { ReportCard } from '../components/ReportCard.jsx';
import {
  formatDateDisplay,
  getGlucoseTone,
  getTodayLocalDate,
  MAX_READINGS_PER_DAY,
} from '../constants.js';

export function DashboardPage() {
  const today = getTodayLocalDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit' | null
  const [editingReading, setEditingReading] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState('');

  const fetchReports = useCallback(async (date) => {
    setLoading(true);
    setError('');
    try {
      const data = await reportsApi.get(date);
      setReportData(data);
    } catch (err) {
      setError(err.message || 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports(selectedDate);
  }, [selectedDate, fetchReports]);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3000);
  }

  async function handleSaveReading(payload) {
    if (modalMode === 'edit' && editingReading) {
      await readingsApi.update(editingReading.id, payload);
      showToast('Reading updated.');
    } else {
      await readingsApi.create(payload);
      showToast('Reading saved.');
    }
    setModalMode(null);
    setEditingReading(null);
    if (payload.date !== selectedDate) {
      setSelectedDate(payload.date);
    } else {
      await fetchReports(selectedDate);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await readingsApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      showToast('Reading deleted.');
      await fetchReports(selectedDate);
    } catch (err) {
      setError(err.message || 'Failed to delete reading.');
      setDeleteTarget(null);
    }
  }

  const dailyReadings = reportData?.daily?.readings || [];
  const remainingSlots = Math.max(0, MAX_READINGS_PER_DAY - dailyReadings.length);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your glucose overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing reports for <span className="font-medium text-slate-700">{formatDateDisplay(selectedDate)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="date"
              aria-label="Select report date"
              max={today}
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingReading(null);
              setModalMode('add');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Add reading
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : (
        reportData && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <ReportCard title="Daily report" report={reportData.daily} accent="teal" />
              <ReportCard
                title="Month-to-date"
                report={reportData.monthToDate}
                accent="indigo"
              />
              <ReportCard
                title="Previous month"
                report={reportData.monthly}
                accent="slate"
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Readings on {formatDateDisplay(selectedDate)}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {remainingSlots === 0
                        ? 'All 4 daily slots logged'
                        : `${remainingSlots} of ${MAX_READINGS_PER_DAY} slots remaining`}
                    </p>
                  </div>
                </div>

                {dailyReadings.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 px-4 py-10 text-center">
                    <p className="text-sm font-medium text-slate-700">No readings for this date</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Click “Add reading” to log your first check.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReading(null);
                        setModalMode('add');
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add reading
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {dailyReadings.map((reading) => {
                      const tone = getGlucoseTone(reading.value);
                      return (
                        <li
                          key={reading.id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">
                              {reading.slotLabel}
                            </p>
                            <span
                              className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tone.badge}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                              {tone.label}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="text-lg font-bold text-slate-900">
                                {reading.value}
                              </span>
                              <span className="ml-1 text-xs text-slate-500">mg/dl</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReading(reading);
                                  setModalMode('edit');
                                }}
                                aria-label={`Edit ${reading.slotLabel} reading`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(reading)}
                                aria-label={`Delete ${reading.slotLabel} reading`}
                                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className="lg:col-span-3">
                <GlucoseChart chart={reportData.chart} />
              </div>
            </div>
          </>
        )
      )}

      {modalMode && (
        <Modal
          title={modalMode === 'edit' ? 'Edit reading' : 'Add glucose reading'}
          onClose={() => {
            setModalMode(null);
            setEditingReading(null);
          }}
        >
          <ReadingForm
            initialDate={selectedDate}
            initialReading={modalMode === 'edit' ? editingReading : null}
            existingReadingsForDate={dailyReadings}
            today={today}
            onSubmit={handleSaveReading}
            onCancel={() => {
              setModalMode(null);
              setEditingReading(null);
            }}
          />
        </Modal>
      )}

      {deleteTarget && (
        <Modal title="Delete reading?" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm text-slate-600">
            Remove your <span className="font-semibold text-slate-900">{deleteTarget.slotLabel}</span>{' '}
            reading of <span className="font-semibold text-slate-900">{deleteTarget.value} mg/dl</span>{' '}
            on {formatDateDisplay(deleteTarget.date)}?
          </p>
          <div className="mt-5 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
