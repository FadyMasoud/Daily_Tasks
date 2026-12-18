// The API stores and returns times in UTC (e.g. "2026-12-04T04:31:00.000Z").
// <input type="datetime-local"> works in the user's own time zone, so convert both ways.

/** UTC ISO string from the API → "YYYY-MM-DDTHH:mm" in local time, for the input. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local "YYYY-MM-DDTHH:mm" from the input → UTC ISO string for the API (null when empty). */
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value); // no zone in the string → read as local time
  return isNaN(d) ? null : d.toISOString();
}
