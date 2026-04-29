const CATEGORIES_STORAGE_KEY = "logstick.categories.v1";

const BUILTIN_CATEGORIES = [
  { id: "vacation", label: "Vacation", builtin: true },
  { id: "sick-leave", label: "Sick leave", builtin: true },
  { id: "parental-leave", label: "Parental leave", builtin: true },
];

function loadCustomCategories() {
  try {
    const raw = localStorage.getItem(CATEGORIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCustomCategories(custom) {
  localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(custom));
}

function getAllCategories() {
  return [...BUILTIN_CATEGORIES, ...loadCustomCategories()];
}

function getCategoryById(id) {
  return getAllCategories().find((c) => c.id === id) || null;
}

function findCategoryByLabel(label) {
  const key = String(label || "").trim().toLowerCase();
  if (!key) return null;
  return getAllCategories().find((c) => c.label.toLowerCase() === key) || null;
}

function addCustomCategory(label) {
  const trimmed = String(label || "").trim();
  if (!trimmed) return null;
  const existing = findCategoryByLabel(trimmed);
  if (existing) return existing;
  const newCat = {
    id: "custom-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    label: trimmed,
    builtin: false,
    group: "",
    note: "",
  };
  const custom = loadCustomCategories();
  custom.push(newCat);
  saveCustomCategories(custom);
  return newCat;
}

function updateCustomCategory(id, updates) {
  const custom = loadCustomCategories();
  const idx = custom.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  custom[idx] = { ...custom[idx], ...updates };
  saveCustomCategories(custom);
  return custom[idx];
}

function deleteCustomCategory(id) {
  const custom = loadCustomCategories();
  const filtered = custom.filter((c) => c.id !== id);
  if (filtered.length === custom.length) return false;
  saveCustomCategories(filtered);
  return true;
}

function moveCustomCategory(id, direction) {
  const custom = loadCustomCategories();
  const idx = custom.findIndex((c) => c.id === id);
  if (idx === -1) return false;
  const newIdx = idx + direction;
  if (newIdx < 0 || newIdx >= custom.length) return false;
  [custom[idx], custom[newIdx]] = [custom[newIdx], custom[idx]];
  saveCustomCategories(custom);
  return true;
}
