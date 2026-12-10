// Date & Period key helpers (YYYY-MM-DD, YYYY-MM, YYYY)
export function getDateKeys(date = new Date()) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return {
    dateKey: `${yyyy}-${mm}-${dd}`,
    monthKey: `${yyyy}-${mm}`,
    yearKey: `${yyyy}`
  };
}

export function formatETB(amount) {
  const num = Number(amount || 0);
  return `${num.toLocaleString("en-US", { maximumFractionDigits: 2 })} ብር`;
}

export function matchesPeriod(record, periodMode, keys = getDateKeys()) {
  if (!record) return false;
  if (periodMode === "day") return record.dateKey === keys.dateKey;
  if (periodMode === "month") return record.monthKey === keys.monthKey;
  if (periodMode === "year") return record.yearKey === keys.yearKey;
  return true;
}
