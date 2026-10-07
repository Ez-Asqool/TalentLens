// NFR-2: dates are stored in UTC and shown in the viewer's local time zone, in a fixed format
// such as "3 Oct 2026". The month names are fixed here, not taken from the browser locale, so
// the result is the same in every browser and language.
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}
