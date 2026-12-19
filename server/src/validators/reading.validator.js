import {
  MAX_GLUCOSE_VALUE,
  MIN_GLUCOSE_VALUE,
  SLOT_KEYS,
  SLOT_LABELS,
} from '../constants.js';
import { getTodayDateString, isValidDateString } from '../utils/date.js';

export function formatDuplicateSlotMessage(slot) {
  const label = SLOT_LABELS[slot] || slot;
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}

/**
 * Validates reading payload for create/update.
 * Returns { data: { date, slot, value }, error: string | null, details: Record<string, string> | null }.
 */
export function validateReadingInput(body, { today = getTodayDateString() } = {}) {
  const details = {};
  const payload = body && typeof body === 'object' ? body : {};

  // Accept either `date` or `readingDate` / `reading_date` for convenience
  const rawDate = payload.date ?? payload.readingDate ?? payload.reading_date;
  let date = null;
  if (rawDate === undefined || rawDate === null || String(rawDate).trim() === '') {
    details.date = 'Please select a date.';
  } else {
    const trimmedDate = String(rawDate).trim();
    if (!isValidDateString(trimmedDate)) {
      details.date = 'Please enter a valid date (YYYY-MM-DD).';
    } else if (trimmedDate > today) {
      details.date = 'Date cannot be in the future.';
    } else {
      date = trimmedDate;
    }
  }

  // Slot validation
  const rawSlot = payload.slot;
  let slot = null;
  if (typeof rawSlot !== 'string' || !SLOT_KEYS.includes(rawSlot)) {
    details.slot = 'Please select a valid time slot.';
  } else {
    slot = rawSlot;
  }

  // Value validation: required, whole number, 40..600
  const rawValue = payload.value;
  let value = null;
  if (
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === 'string' && rawValue.trim() === '')
  ) {
    details.value = 'Please enter a glucose value.';
  } else {
    const isValidNumericInput =
      typeof rawValue === 'number'
        ? Number.isFinite(rawValue)
        : typeof rawValue === 'string' && /^-?\d+(\.\d+)?$/.test(rawValue.trim());

    if (!isValidNumericInput) {
      details.value = `Value must be between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dl.`;
    } else {
      const parsed = Number(rawValue);
      if (
        !Number.isInteger(parsed) ||
        parsed < MIN_GLUCOSE_VALUE ||
        parsed > MAX_GLUCOSE_VALUE
      ) {
        details.value = `Value must be between ${MIN_GLUCOSE_VALUE} and ${MAX_GLUCOSE_VALUE} mg/dl.`;
      } else {
        value = parsed;
      }
    }
  }

  const firstError = details.value || details.date || details.slot || null;
  if (firstError) {
    return { data: null, error: firstError, details };
  }

  return { data: { date, slot, value }, error: null, details: null };
}

export function serializeReading(row) {
  return {
    id: row.id,
    date: row.reading_date,
    slot: row.slot,
    slotLabel: SLOT_LABELS[row.slot] || row.slot,
    value: Number(row.value),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
