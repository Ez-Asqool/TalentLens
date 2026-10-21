// NFR-2: dates are stored in UTC and shown in the viewer's local time zone, in a fixed format
// such as "3 Oct 2026" or "3 Oct 2026, 14:30". The month names are fixed here, not taken from the
// browser locale, so the result is the same in every browser and language.
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

// The time of day on a 24-hour clock, for example "14:30" or "09:05".
export function formatTime(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

export function formatDateTime(isoTimestamp: string): string {
  return `${formatDate(isoTimestamp)}, ${formatTime(isoTimestamp)}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}
