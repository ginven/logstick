const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("holidays module parses text input and round-trips through storage", () => {
  const source = fs.readFileSync(path.join(__dirname, "holidays.js"), "utf8");
  const store = new Map();
  const sandbox = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(
    source +
      "\nthis.__api = { parseHolidaysText, formatHolidaysText, saveHolidays, loadHolidays, getHolidaySet };",
    sandbox
  );
  const { parseHolidaysText, formatHolidaysText, saveHolidays, loadHolidays, getHolidaySet } =
    sandbox.__api;

  const { parsed, errors } = parseHolidaysText(
    "2026-01-01 New Year\n\n2026-12-25 Christmas\nbogus line"
  );
  assert.strictEqual(errors.length, 1);
  assert.strictEqual(parsed.length, 2);
  assert.strictEqual(parsed[0].label, "New Year");

  saveHolidays(parsed);
  assert.strictEqual(loadHolidays().length, 2);
  assert.strictEqual(getHolidaySet().has("2026-12-25"), true);
  assert.strictEqual(formatHolidaysText(loadHolidays()), "2026-01-01 New Year\n2026-12-25 Christmas");
});
