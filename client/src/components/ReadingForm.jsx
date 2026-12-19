import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import {
  formatDuplicateSlotMessage,
  getTodayLocalDate,
  MAX_GLUCOSE_VALUE,
  MAX_READINGS_PER_DAY,
  MIN_GLUCOSE_VALUE,
  SLOTS,
} from '../constants.js';

/**
 * Pure validator shared by the form UI and tests.
 */
export function validateReadingForm(
  { date, slot, value },
  { existingReadingsForDate = [], editingId = null, today = getTodayLocalDate() } = {}
) {
  const errors = {};

  if (!date || !date.trim()) {
    errors.date = 'Please select a date.';
  } else if (date > today) {
    errors.date = 'Date cannot be in the future.';
  }

  if (!slot) {
    errors.slot = 'Please select a time slot.';
  }

  const trimmedValue = String(value ?? '').trim();
  if (trimmedValue === '') {
    errors.value = 'Please enter a glucose value.';
  } else if (!/^-?\d+(\.\d+)?$/.test(trimmedValue)) {
    errors.value = `Value must be between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dl.`;
  } else {
    const parsed = Number(trimmedValue);
    if (
      !Number.isInteger(parsed) ||
      parsed < MIN_GLUCOSE_VALUE ||
      parsed > MAX_GLUCOSE_VALUE
    ) {
      errors.value = `Value must be between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dl.`;
    }
  }

  // Only check day-level uniqueness/limit when the caller supplied readings for that date
  if (!errors.date && existingReadingsForDate.length > 0) {
    const otherReadings = existingReadingsForDate.filter(
      (r) => r.date === date && r.id !== editingId
    );
    if (slot && otherReadings.some((r) => r.slot === slot)) {
      errors.slot = formatDuplicateSlotMessage(slot);
    } else if (otherReadings.length >= MAX_READINGS_PER_DAY) {
      errors.form = 'You can add only 4 readings per day.';
    }
  }

  return errors;
}

export function ReadingForm({
  initialDate,
  initialReading = null,
  existingReadingsForDate = [],
  today = getTodayLocalDate(),
  onSubmit,
  onCancel,
  submitLabel,
}) {
  const isEditing = Boolean(initialReading);
  const [date, setDate] = useState(initialReading?.date || initialDate || today);
  const [slot, setSlot] = useState(() => {
    if (initialReading?.slot) return initialReading.slot;
    const taken = new Set(
      existingReadingsForDate
        .filter((r) => r.date === (initialDate || today))
        .map((r) => r.slot)
    );
    const firstOpen = SLOTS.find((s) => !taken.has(s.key));
    return firstOpen ? firstOpen.key : SLOTS[0].key;
  });
  const [value, setValue] = useState(
    initialReading?.value !== undefined ? String(initialReading.value) : ''
  );
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const takenSlotsForSelectedDate = new Set(
    existingReadingsForDate
      .filter((r) => r.date === date && r.id !== initialReading?.id)
      .map((r) => r.slot)
  );

  async function handleSubmit(e) {
    e.preventDefault();
    const validationErrors = validateReadingForm(
      { date, slot, value },
      {
        existingReadingsForDate,
        editingId: initialReading?.id ?? null,
        today,
      }
    );

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      await onSubmit({ date, slot, value: Number(value) });
    } catch (err) {
      const nextErrors = {};
      if (err?.details && typeof err.details === 'object') {
        Object.assign(nextErrors, err.details);
      }
      if (!nextErrors.date && !nextErrors.slot && !nextErrors.value) {
        nextErrors.form = err?.message || 'Unable to save reading. Please try again.';
      }
      setErrors(nextErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {errors.form && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-rose-50 px-3.5 py-3 text-sm text-rose-700 ring-1 ring-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errors.form}</span>
        </div>
      )}

      <div>
        <label htmlFor="reading-date" className="mb-1.5 block text-sm font-medium text-slate-700">
          Date
        </label>
        <input
          id="reading-date"
          type="date"
          max={today}
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setErrors((prev) => ({ ...prev, date: undefined, slot: undefined, form: undefined }));
          }}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 ${
            errors.date
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
              : 'border-slate-300 focus:border-teal-500 focus:ring-teal-100'
          }`}
        />
        {errors.date && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
            {errors.date}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="reading-slot" className="mb-1.5 block text-sm font-medium text-slate-700">
          Time slot
        </label>
        <select
          id="reading-slot"
          value={slot}
          onChange={(e) => {
            setSlot(e.target.value);
            setErrors((prev) => ({ ...prev, slot: undefined, form: undefined }));
          }}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 ${
            errors.slot
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
              : 'border-slate-300 focus:border-teal-500 focus:ring-teal-100'
          }`}
        >
          {SLOTS.map((item) => (
            <option key={item.key} value={item.key}>
              {item.label}
              {takenSlotsForSelectedDate.has(item.key) ? ' (already logged)' : ''}
            </option>
          ))}
        </select>
        {errors.slot && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
            {errors.slot}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="reading-value" className="mb-1.5 block text-sm font-medium text-slate-700">
          Glucose value (mg/dl)
        </label>
        <input
          id="reading-value"
          type="text"
          inputMode="numeric"
          placeholder="e.g. 118"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setErrors((prev) => ({ ...prev, value: undefined, form: undefined }));
          }}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:ring-2 ${
            errors.value
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200'
              : 'border-slate-300 focus:border-teal-500 focus:ring-teal-100'
          }`}
        />
        <p className="mt-1 text-xs text-slate-500">Enter a whole number between 40 and 600 mg/dl.</p>
        {errors.value && (
          <p role="alert" className="mt-1 text-xs font-medium text-rose-600">
            {errors.value}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 pt-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel || (isEditing ? 'Update reading' : 'Save reading')}
        </button>
      </div>
    </form>
  );
}
