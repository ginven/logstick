const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("categories module exposes built-in options and a getAllCategories helper", () => {
  const source = fs.readFileSync(path.join(__dirname, "categories.js"), "utf8");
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
    source + "\nthis.__api = { BUILTIN_CATEGORIES, getAllCategories, saveCustomCategories };",
    sandbox
  );
  const { BUILTIN_CATEGORIES, getAllCategories, saveCustomCategories } = sandbox.__api;

  assert.strictEqual(
    BUILTIN_CATEGORIES.map((c) => c.id).join(","),
    "vacation,sick-leave,parental-leave"
  );

  saveCustomCategories([{ id: "logstick", label: "Logstick", builtin: false }]);
  assert.strictEqual(getAllCategories().length, 4);
});
