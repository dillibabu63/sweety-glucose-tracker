const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns today's date as 'YYYY-MM-DD' in the given IANA timezone
 * (or the server's local timezone when omitted).
 */
export function getTodayDateString(timeZone) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Checks whether a string is a real calendar date formatted as 'YYYY-MM-DD'.
 */
export function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function formatUtcDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Given 'YYYY-MM-DD', returns { start: 'YYYY-MM-01', end: 'YYYY-MM-DD' }.
 */
export function getMonthToDateRange(dateStr) {
  const [year, month] = dateStr.split('-');
  return {
    start: `${year}-${month}-01`,
    end: dateStr,
  };
}

/**
 * Given 'YYYY-MM-DD', returns the full previous calendar month range.
 * Correctly handles January -> December of the previous year and leap years.
 */
export function getPreviousMonthRange(dateStr) {
  const [year, month] = dateStr.split('-').map(Number);
  const prevMonthLastDay = new Date(Date.UTC(year, month - 1, 0));
  const prevMonthFirstDay = new Date(
    Date.UTC(prevMonthLastDay.getUTCFullYear(), prevMonthLastDay.getUTCMonth(), 1)
  );
  return {
    start: formatUtcDate(prevMonthFirstDay),
    end: formatUtcDate(prevMonthLastDay),
  };
}

/**
 * Generates an inclusive array of 'YYYY-MM-DD' strings from start to end.
 */
export function getDateRange(startStr, endStr) {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  const current = new Date(Date.UTC(sy, sm - 1, sd));
  const end = new Date(Date.UTC(ey, em - 1, ed));
  const dates = [];

  while (current <= end) {
    dates.push(formatUtcDate(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}
