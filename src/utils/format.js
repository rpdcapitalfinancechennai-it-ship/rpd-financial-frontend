// How dates and money are shown on screen. One place, so every screen reads the same.

const COMPANY_TIME_ZONE = "Asia/Kolkata";

function toDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

// A calendar day. The server keeps it as midnight UTC ("2026-12-05T00:00:00.000Z"),
// so it is read in UTC: it can never slip to the day before or after.
export function formatDay(value) {
  const date = toDate(value);
  return date
    ? date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" })
    : "-";
}

// A moment (when something happened), in the company's own time zone.
export function formatMoment(value) {
  const date = toDate(value);
  return date
    ? date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: COMPANY_TIME_ZONE,
      })
    : "-";
}

// An amount of rupees, without the sign: the field labels already say "(₹)".
export function formatAmount(value) {
  if (value === null || value === undefined || value === "") return "-";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "-";
}

// "2026-12-05": what <input type="date"> needs, from a stored calendar day.
export function toDateInputValue(value) {
  const date = toDate(value);
  return date ? date.toISOString().slice(0, 10) : "";
}
