export const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)', shortLabel: 'Morning' },
  { key: 'after_breakfast', label: 'After breakfast', shortLabel: 'Breakfast' },
  { key: 'after_lunch', label: 'After lunch', shortLabel: 'Lunch' },
  { key: 'after_dinner', label: 'After dinner', shortLabel: 'Dinner' },
];

export const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

export const MAX_READINGS_PER_DAY = 4;
export const MIN_GLUCOSE_VALUE = 40;
export const MAX_GLUCOSE_VALUE = 600;

export function getTodayLocalDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatRangeDisplay(startStr, endStr) {
  if (!startStr || !endStr) return '';
  if (startStr === endStr) return formatDateDisplay(startStr);
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const startDt = new Date(Date.UTC(sy, sm - 1, sd));
  const endDt = new Date(Date.UTC(ey, em - 1, ed));

  const startLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(sy !== ey ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(startDt);

  const endLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(endDt);

  return `${startLabel} – ${endLabel}`;
}

export function formatShortChartDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatAverage(value) {
  if (value === null || value === undefined) return '—';
  return Number(value).toFixed(1);
}

export function getGlucoseTone(value) {
  if (value < 70) {
    return { label: 'Low', badge: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' };
  }
  if (value <= 140) {
    return {
      label: 'In range',
      badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      dot: 'bg-emerald-500',
    };
  }
  if (value <= 180) {
    return {
      label: 'Elevated',
      badge: 'bg-amber-50 text-amber-700 ring-amber-200',
      dot: 'bg-amber-500',
    };
  }
  return { label: 'High', badge: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' };
}

export function formatDuplicateSlotMessage(slot) {
  const label = SLOT_LABELS[slot] || slot;
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}
