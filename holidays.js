const HOLIDAYS_STORAGE_KEY = "logstick.holidays.v1";

function loadHolidays() {
  try {
    const raw = localStorage.getItem(HOLIDAYS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHolidays(holidays) {
  localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(holidays));
}

function getHolidaySet() {
  return new Set(loadHolidays().map((h) => h.date));
}

function getHoliday(isoDate) {
  return loadHolidays().find((h) => h.date === isoDate) || null;
}

function parseHolidaysText(text) {
  const lines = String(text || "").split(/\r?\n/);
  const parsed = [];
  const errors = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const m = line.match(/^(\d{4}-\d{2}-\d{2})\s+(.+)$/);
    if (!m) {
      errors.push(`Line ${i + 1}: expected "YYYY-MM-DD Label"`);
      continue;
    }
    parsed.push({ date: m[1], label: m[2].trim() });
  }
  return { parsed, errors };
}

function formatHolidaysText(holidays) {
  return holidays
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((h) => `${h.date} ${h.label}`)
    .join("\n");
}
