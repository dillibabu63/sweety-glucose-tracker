import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react';
import { readingsApi } from '../api/client.js';
import { Modal } from '../components/Modal.jsx';
import { ReadingForm } from '../components/ReadingForm.jsx';
import {
  formatDateDisplay,
  getGlucoseTone,
  getTodayLocalDate,
  SLOTS,
} from '../constants.js';

const PAGE_LIMIT = 20;

export function ReadingsPage() {
  const today = getTodayLocalDate();
  const [readings, setReadings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ from: '', to: '', slot: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalMode, setModalMode] = useState(null);
  const [editingReading, setEditingReading] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState('');

  const fetchReadings = useCallback(async (targetPage, activeFilters) => {
    setLoading(true);
    setError('');
    try {
      const res = await readingsApi.list({
        page: targetPage,
        limit: PAGE_LIMIT,
        ...activeFilters,
      });
      setReadings(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err.message || 'Could not load readings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReadings(page, filters);
  }, [page, filters, fetchReadings]);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 3000);
  }

  function handleFilterChange(field, value) {
    setPage(1);
    setFilters((prev) => ({ ...prev, [field]: value }));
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
    await fetchReadings(page, filters);
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await readingsApi.remove(deleteTarget.id);
      setDeleteTarget(null);
      showToast('Reading deleted.');
      await fetchReadings(page, filters);
    } catch (err) {
      setError(err.message || 'Failed to delete reading.');
      setDeleteTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reading history</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse, filter, edit, or delete all your logged blood glucose readings.
          </p>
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

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {toast}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-slate-600">
              From date
            </label>
            <input
              id="filter-from"
              type="date"
              max={today}
              value={filters.from}
              onChange={(e) => handleFilterChange('from', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-slate-600">
              To date
            </label>
            <input
              id="filter-to"
              type="date"
              max={today}
              value={filters.to}
              onChange={(e) => handleFilterChange('to', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <div>
            <label htmlFor="filter-slot" className="mb-1 block text-xs font-medium text-slate-600">
              Time slot
            </label>
            <select
              id="filter-slot"
              value={filters.slot}
              onChange={(e) => handleFilterChange('slot', e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            >
              <option value="">All slots</option>
              {SLOTS.map((slot) => (
                <option key={slot.key} value={slot.key}>
                  {slot.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setFilters({ from: '', to: '', slot: '' });
              }}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              Clear filters
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading readings...</div>
        ) : readings.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-medium text-slate-700">No readings found</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your filters or add a new reading.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Time slot</th>
                  <th className="px-5 py-3.5">Value</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {readings.map((reading) => {
                  const tone = getGlucoseTone(reading.value);
                  return (
                    <tr key={reading.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-900">
                        {formatDateDisplay(reading.date)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                        {reading.slotLabel}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span className="font-bold text-slate-900">{reading.value}</span>{' '}
                        <span className="text-xs text-slate-500">mg/dl</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
                          {tone.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReading(reading);
                              setModalMode('edit');
                            }}
                            aria-label={`Edit reading from ${reading.date}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(reading)}
                            aria-label={`Delete reading from ${reading.date}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/50 px-5 py-3.5 text-sm">
            <p className="text-slate-600">
              Page <span className="font-semibold text-slate-900">{pagination.page}</span> of{' '}
              <span className="font-semibold text-slate-900">{pagination.totalPages}</span> ({pagination.total} total)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrevPage}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {modalMode && (
        <Modal
          title={modalMode === 'edit' ? 'Edit reading' : 'Add glucose reading'}
          onClose={() => {
            setModalMode(null);
            setEditingReading(null);
          }}
        >
          <ReadingForm
            initialDate={editingReading?.date || today}
            initialReading={modalMode === 'edit' ? editingReading : null}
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
