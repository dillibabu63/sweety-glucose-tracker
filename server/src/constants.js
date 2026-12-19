export const SLOTS = [
  { key: 'morning_fasting', label: 'Morning (fasting)', order: 1 },
  { key: 'after_breakfast', label: 'After breakfast', order: 2 },
  { key: 'after_lunch', label: 'After lunch', order: 3 },
  { key: 'after_dinner', label: 'After dinner', order: 4 },
];

export const SLOT_KEYS = SLOTS.map((s) => s.key);

export const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.key, s.label]));

export const SLOT_ORDER = Object.fromEntries(SLOTS.map((s) => [s.key, s.order]));

export const MAX_READINGS_PER_DAY = 4;
export const MIN_GLUCOSE_VALUE = 40;
export const MAX_GLUCOSE_VALUE = 600;
