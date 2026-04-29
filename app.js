const STORAGE_KEY = "logstick.entries.v2";
const STORAGE_KEY_V1 = "logstick.entries.v1";
const PREFS_KEY = "logstick.prefs.v1";
const ADD_NEW_SENTINEL = "__add_new__";
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EXPECTED_HOURS_PER_WEEKDAY = 8;

const state = {
  entries: loadEntries(),
  weekStart: startOfWeek(new Date()),
  monthStart: startOfMonth(new Date()),
  view: loadPrefs().view || "week",
  editingId: null,
};

const els = {
  calendar: document.getElementById("calendar"),
  weekRange: document.getElementById("weekRange"),
  weekTotal: document.getElementById("weekTotal"),
  weekProgress: document.getElementById("weekProgress"),
  prevWeek: document.getElementById("prevWeek"),
  nextWeek: document.getElementById("nextWeek"),
  todayBtn: document.getElementById("todayBtn"),
  weekViewBtn: document.getElementById("weekViewBtn"),
  monthViewBtn: document.getElementById("monthViewBtn"),
  logTodayBtn: document.getElementById("logTodayBtn"),
  settingsBtn: document.getElementById("settingsBtn"),
  settingsDialog: document.getElementById("settingsDialog"),
  settingsCloseBtn: document.getElementById("settingsCloseBtn"),
  categoriesList: document.getElementById("categoriesList"),
  newCategoryLabel: document.getElementById("newCategoryLabel"),
  addCategoryBtn: document.getElementById("addCategoryBtn"),
  holidaysText: document.getElementById("holidaysText"),
  saveHolidaysBtn: document.getElementById("saveHolidaysBtn"),
  holidaysStatus: document.getElementById("holidaysStatus"),
  dialogExportCsvBtn: document.getElementById("dialogExportCsvBtn"),
  form: document.getElementById("entryForm"),
  formTitle: document.getElementById("formTitle"),
  entryId: document.getElementById("entryId"),
  entryDate: document.getElementById("entryDate"),
  entryHours: document.getElementById("entryHours"),
  entryProject: document.getElementById("entryProject"),
  entryDescription: document.getElementById("entryDescription"),
  saveBtn: document.getElementById("saveBtn"),
  cancelBtn: document.getElementById("cancelBtn"),
};

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    return [];
  }
  return migrateFromV1();
}

function migrateFromV1() {
  let v1;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V1);
    v1 = raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
  if (!Array.isArray(v1) || v1.length === 0) return [];

  const migrated = v1.map((entry) => {
    const label = (entry.project || "").trim();
    if (!label) return { ...entry, categoryId: null };
    const existing = findCategoryByLabel(label);
    if (existing) return { ...entry, categoryId: existing.id };
    const created = addCustomCategory(label);
    return { ...entry, categoryId: created ? created.id : null };
  });

  localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
  localStorage.removeItem(STORAGE_KEY_V1);
  return migrated;
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function startOfMonth(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d;
}

function endOfMonth(date) {
  const d = startOfMonth(date);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function addMonths(date, n) {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
}

function isWeekend(date) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function expectedHoursForDate(date, holidaySet) {
  if (isWeekend(date)) return 0;
  if (holidaySet && holidaySet.has(toISODate(date))) return 0;
  return EXPECTED_HOURS_PER_WEEKDAY;
}

function loggedHoursForDate(isoDate) {
  return state.entries
    .filter(e => e.date === isoDate)
    .reduce((sum, e) => sum + Number(e.hours), 0);
}

function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateShort(date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function entriesForDate(isoDate) {
  return state.entries
    .filter(e => e.date === isoDate)
    .sort((a, b) => a.project.localeCompare(b.project));
}

function renderCalendar() {
  if (state.view === "month") {
    renderMonth();
  } else {
    renderWeek();
  }
}

function renderWeek() {
  const today = new Date();
  const weekEnd = addDays(state.weekStart, 6);
  els.weekRange.textContent = `${formatDateShort(state.weekStart)} – ${formatDateShort(weekEnd)}, ${weekEnd.getFullYear()}`;

  const categoryById = new Map(getAllCategories().map((c) => [c.id, c]));
  const holidaySet = getHolidaySet();

  let weekTotal = 0;
  let weekExpected = 0;
  els.calendar.className = "calendar is-week";
  els.calendar.innerHTML = "";

  for (let i = 0; i < 7; i++) {
    const day = addDays(state.weekStart, i);
    const iso = toISODate(day);
    const dayEntries = entriesForDate(iso);
    const dayTotal = dayEntries.reduce((sum, e) => sum + Number(e.hours), 0);
    const expected = expectedHoursForDate(day, holidaySet);
    weekTotal += dayTotal;
    weekExpected += expected;

    const card = document.createElement("div");
    let classes = "day-card";
    if (isSameDay(day, today)) classes += " is-today";
    if (isWeekend(day)) classes += " is-weekend";
    if (holidaySet.has(iso)) {
      classes += " is-holiday";
      const h = getHoliday(iso);
      if (h) card.title = h.label;
    }
    card.className = classes;

    const header = document.createElement("div");
    header.className = "day-header";
    header.title = "Click to log hours for this day";
    header.innerHTML = `
      <div>
        <div class="day-name">${DAY_NAMES[i]}</div>
        <div class="day-date">${formatDateShort(day)}</div>
      </div>
    `;
    header.addEventListener("click", () => {
      resetForm();
      els.entryDate.value = iso;
      els.entryHours.focus();
    });
    card.appendChild(header);

    const total = document.createElement("div");
    total.className = "day-total";
    if (expected > 0) {
      total.textContent = `${formatHours(dayTotal)} / ${formatHours(expected)} h`;
    } else {
      total.textContent = `${formatHours(dayTotal)} h`;
    }
    card.appendChild(total);

    if (dayEntries.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-day";
      empty.textContent = "No entries";
      card.appendChild(empty);
    } else {
      const list = document.createElement("ul");
      list.className = "entry-list";
      for (const entry of dayEntries) {
        list.appendChild(renderEntry(entry, categoryById));
      }
      card.appendChild(list);
    }

    els.calendar.appendChild(card);
  }

  els.weekTotal.textContent = `Week: ${formatHours(weekTotal)} h`;
  renderProgress(weekTotal, weekExpected);
}

function renderMonth() {
  const today = new Date();
  const monthStart = state.monthStart;
  const gridStart = startOfWeek(monthStart);

  els.weekRange.textContent = monthStart.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const categoryById = new Map(getAllCategories().map((c) => [c.id, c]));
  const holidaySet = getHolidaySet();

  let monthTotal = 0;
  let monthExpected = 0;
  els.calendar.className = "calendar is-month";
  els.calendar.innerHTML = "";

  for (const name of DAY_NAMES) {
    const h = document.createElement("div");
    h.className = "month-weekday";
    h.textContent = name;
    els.calendar.appendChild(h);
  }

  for (let i = 0; i < 42; i++) {
    const day = addDays(gridStart, i);
    const iso = toISODate(day);
    const dayEntries = entriesForDate(iso);
    const dayTotal = dayEntries.reduce((sum, e) => sum + Number(e.hours), 0);
    const inMonth = day.getMonth() === monthStart.getMonth();
    if (inMonth) {
      monthTotal += dayTotal;
      monthExpected += expectedHoursForDate(day, holidaySet);
    }

    const cell = document.createElement("div");
    let classes = "month-cell";
    if (!inMonth) classes += " is-out-of-month";
    if (isSameDay(day, today)) classes += " is-today";
    if (isWeekend(day)) classes += " is-weekend";
    if (holidaySet.has(iso)) classes += " is-holiday";
    cell.className = classes;
    const holiday = holidaySet.has(iso) ? getHoliday(iso) : null;
    cell.title = holiday ? holiday.label : "Click to log hours for this day";
    cell.addEventListener("click", () => {
      resetForm();
      els.entryDate.value = iso;
      els.entryHours.focus();
      els.form.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    const dateLabel = document.createElement("div");
    dateLabel.className = "month-cell-date";
    dateLabel.textContent = String(day.getDate());
    cell.appendChild(dateLabel);

    if (dayTotal > 0) {
      const total = document.createElement("div");
      total.className = "month-cell-total";
      total.textContent = `${formatHours(dayTotal)} h`;
      cell.appendChild(total);

      const hasLeave = dayEntries.some(e => {
        const c = e.categoryId ? categoryById.get(e.categoryId) : null;
        return c && c.builtin;
      });
      if (hasLeave) cell.classList.add("has-leave");
    }

    els.calendar.appendChild(cell);
  }

  els.weekTotal.textContent = `Month: ${formatHours(monthTotal)} h`;
  renderProgress(monthTotal, monthExpected);
}

function renderProgress(logged, expected) {
  if (expected <= 0) {
    els.weekProgress.hidden = true;
    return;
  }
  const pct = Math.round((logged / expected) * 100);
  els.weekProgress.hidden = false;
  els.weekProgress.textContent = `${pct}% logged`;
  els.weekProgress.classList.remove("is-under", "is-on-target", "is-over");
  if (pct < 100) els.weekProgress.classList.add("is-under");
  else if (pct === 100) els.weekProgress.classList.add("is-on-target");
  else els.weekProgress.classList.add("is-over");
}

function renderEntry(entry, categoryById) {
  const li = document.createElement("li");
  li.className = "entry-item";

  const category = categoryById && entry.categoryId ? categoryById.get(entry.categoryId) : null;
  if (category && category.builtin) {
    li.classList.add("is-leave");
  }
  if (category && category.note) {
    li.title = category.note;
  }

  const row = document.createElement("div");
  row.className = "entry-row";
  row.innerHTML = `
    <span class="entry-project"></span>
    <span class="entry-hours">${formatHours(entry.hours)} h</span>
  `;
  const projectSpan = row.querySelector(".entry-project");
  projectSpan.textContent = (category ? category.label : null) || entry.project;
  if (category && category.builtin) {
    const badge = document.createElement("span");
    badge.className = "entry-badge";
    badge.textContent = "Leave";
    projectSpan.appendChild(document.createTextNode(" "));
    projectSpan.appendChild(badge);
  }
  li.appendChild(row);

  if (entry.description) {
    const desc = document.createElement("div");
    desc.className = "entry-desc";
    desc.textContent = entry.description;
    desc.title = entry.description;
    li.appendChild(desc);
  }

  const actions = document.createElement("div");
  actions.className = "entry-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.textContent = "Edit";
  editBtn.addEventListener("click", () => startEdit(entry.id));

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "delete-btn";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", () => deleteEntry(entry.id));

  actions.appendChild(editBtn);
  actions.appendChild(deleteBtn);
  li.appendChild(actions);

  return li;
}

function formatHours(n) {
  return Number(n).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

function resetForm() {
  state.editingId = null;
  els.form.reset();
  els.entryId.value = "";
  els.formTitle.textContent = "Log hours";
  els.saveBtn.textContent = "Save";
  els.cancelBtn.hidden = true;
  els.entryDate.value = toISODate(new Date());
  populateProjectSelect();
  els.entryProject.value = "";
}

function startEdit(id) {
  const entry = state.entries.find(e => e.id === id);
  if (!entry) return;
  state.editingId = id;

  let categoryId = entry.categoryId;
  if (!categoryId || !getCategoryById(categoryId)) {
    const created = addCustomCategory(entry.project);
    if (created) {
      categoryId = created.id;
      entry.categoryId = created.id;
      saveEntries();
    }
  }

  populateProjectSelect(categoryId);
  els.entryId.value = entry.id;
  els.entryDate.value = entry.date;
  els.entryHours.value = entry.hours;
  els.entryProject.value = categoryId || "";
  els.entryDescription.value = entry.description || "";
  els.formTitle.textContent = "Edit entry";
  els.saveBtn.textContent = "Update";
  els.cancelBtn.hidden = false;
  els.entryProject.focus();
  els.form.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function populateProjectSelect(selectedId) {
  const select = els.entryProject;
  select.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose…";
  placeholder.disabled = true;
  if (!selectedId) placeholder.selected = true;
  select.appendChild(placeholder);

  const leaveGroup = document.createElement("optgroup");
  leaveGroup.label = "Leave";
  for (const cat of BUILTIN_CATEGORIES) {
    leaveGroup.appendChild(makeOption(cat.id, cat.label, cat.note));
  }
  select.appendChild(leaveGroup);

  const custom = loadCustomCategories();
  const byGroup = new Map();
  for (const cat of custom) {
    const key = (cat.group || "").trim() || "Projects";
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(cat);
  }
  const groupNames = [...byGroup.keys()].filter((k) => k !== "Projects").sort();
  if (byGroup.has("Projects")) groupNames.push("Projects");
  for (const groupName of groupNames) {
    const og = document.createElement("optgroup");
    og.label = groupName;
    for (const cat of byGroup.get(groupName)) {
      og.appendChild(makeOption(cat.id, cat.label, cat.note));
    }
    select.appendChild(og);
  }

  const addOpt = makeOption(ADD_NEW_SENTINEL, "+ Add new project…");
  select.appendChild(addOpt);

  if (selectedId) select.value = selectedId;
}

function makeOption(value, text, note) {
  const opt = document.createElement("option");
  opt.value = value;
  opt.textContent = text;
  if (note) opt.title = note;
  return opt;
}

function handleProjectChange() {
  if (els.entryProject.value !== ADD_NEW_SENTINEL) return;
  const previous = state.editingId
    ? (state.entries.find(e => e.id === state.editingId) || {}).categoryId || ""
    : "";
  const label = prompt("New project name");
  const trimmed = label ? label.trim() : "";
  if (!trimmed) {
    populateProjectSelect(previous);
    els.entryProject.value = previous;
    return;
  }
  const cat = addCustomCategory(trimmed);
  populateProjectSelect(cat ? cat.id : previous);
  els.entryProject.value = cat ? cat.id : previous;
}

function deleteEntry(id) {
  const entry = state.entries.find(e => e.id === id);
  if (!entry) return;
  const confirmed = confirm(`Delete "${entry.project}" (${formatHours(entry.hours)} h on ${entry.date})?`);
  if (!confirmed) return;
  state.entries = state.entries.filter(e => e.id !== id);
  saveEntries();
  if (state.editingId === id) resetForm();
  renderCalendar();
}

function handleSubmit(e) {
  e.preventDefault();
  const date = els.entryDate.value;
  const hours = parseFloat(els.entryHours.value);
  const categoryId = els.entryProject.value;
  const description = els.entryDescription.value.trim();

  if (!date || !categoryId || categoryId === ADD_NEW_SENTINEL || !(hours > 0)) return;

  const category = getCategoryById(categoryId);
  if (!category) return;
  const project = category.label;

  if (state.editingId) {
    const entry = state.entries.find(en => en.id === state.editingId);
    if (entry) {
      entry.date = date;
      entry.hours = hours;
      entry.project = project;
      entry.categoryId = categoryId;
      entry.description = description;
    }
  } else {
    state.entries.push({
      id: uid(),
      date,
      hours,
      project,
      categoryId,
      description,
    });
  }

  saveEntries();
  resetForm();
  renderCalendar();
}

function setView(view) {
  state.view = view;
  els.weekViewBtn.classList.toggle("is-active", view === "week");
  els.monthViewBtn.classList.toggle("is-active", view === "month");
  savePrefs({ ...loadPrefs(), view });
  renderCalendar();
}

function navigatePeriod(direction) {
  if (state.view === "month") {
    state.monthStart = addMonths(state.monthStart, direction);
  } else {
    state.weekStart = addDays(state.weekStart, direction * 7);
  }
  renderCalendar();
}

function goToToday() {
  const now = new Date();
  state.weekStart = startOfWeek(now);
  state.monthStart = startOfMonth(now);
  renderCalendar();
}

function logToday() {
  resetForm();
  els.entryDate.value = toISODate(new Date());
  els.entryHours.focus();
  els.form.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function exportCsv() {
  const header = ["date", "hours", "project", "category", "description"];
  const categoryById = new Map(getAllCategories().map(c => [c.id, c]));
  const sorted = [...state.entries].sort((a, b) =>
    a.date.localeCompare(b.date) || a.project.localeCompare(b.project)
  );
  const rows = [header];
  for (const e of sorted) {
    const cat = e.categoryId ? categoryById.get(e.categoryId) : null;
    rows.push([e.date, e.hours, e.project, cat ? cat.label : "", e.description || ""]);
  }
  const csv = rows.map(r => r.map(csvEscape).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `logstick-${toISODate(new Date())}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvEscape(value) {
  const s = String(value);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function openSettings() {
  renderCategoriesList();
  els.holidaysText.value = formatHolidaysText(loadHolidays());
  els.holidaysStatus.textContent = "";
  els.holidaysStatus.className = "settings-status";
  els.settingsDialog.showModal();
}

function closeSettings() {
  els.settingsDialog.close();
}

function renderCategoriesList() {
  const container = els.categoriesList;
  container.innerHTML = "";

  const builtinSection = document.createElement("div");
  builtinSection.className = "settings-group";
  const builtinHeader = document.createElement("h4");
  builtinHeader.textContent = "Leave (built-in)";
  builtinSection.appendChild(builtinHeader);
  for (const cat of BUILTIN_CATEGORIES) {
    const row = document.createElement("div");
    row.className = "settings-row settings-row-builtin";
    const label = document.createElement("span");
    label.textContent = cat.label;
    row.appendChild(label);
    builtinSection.appendChild(row);
  }
  container.appendChild(builtinSection);

  const customSection = document.createElement("div");
  customSection.className = "settings-group";
  const customHeader = document.createElement("h4");
  customHeader.textContent = "Custom";
  customSection.appendChild(customHeader);

  const custom = loadCustomCategories();
  if (custom.length === 0) {
    const empty = document.createElement("div");
    empty.className = "settings-empty";
    empty.textContent = "No custom categories yet.";
    customSection.appendChild(empty);
  } else {
    for (let i = 0; i < custom.length; i++) {
      customSection.appendChild(makeCustomCategoryRow(custom[i], i, custom.length));
    }
  }
  container.appendChild(customSection);
}

function makeCustomCategoryRow(cat, idx, total) {
  const row = document.createElement("div");
  row.className = "settings-row";

  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.value = cat.label;
  labelInput.className = "settings-input-label";
  labelInput.placeholder = "Name";
  labelInput.addEventListener("change", () => {
    const v = labelInput.value.trim();
    if (!v) { labelInput.value = cat.label; return; }
    updateCustomCategory(cat.id, { label: v });
    afterCategoryEdit();
  });
  row.appendChild(labelInput);

  const groupInput = document.createElement("input");
  groupInput.type = "text";
  groupInput.value = cat.group || "";
  groupInput.className = "settings-input-group";
  groupInput.placeholder = "Group";
  groupInput.addEventListener("change", () => {
    updateCustomCategory(cat.id, { group: groupInput.value.trim() });
    afterCategoryEdit();
  });
  row.appendChild(groupInput);

  const noteInput = document.createElement("input");
  noteInput.type = "text";
  noteInput.value = cat.note || "";
  noteInput.className = "settings-input-note";
  noteInput.placeholder = "Note";
  noteInput.addEventListener("change", () => {
    updateCustomCategory(cat.id, { note: noteInput.value.trim() });
    afterCategoryEdit();
  });
  row.appendChild(noteInput);

  const upBtn = document.createElement("button");
  upBtn.type = "button";
  upBtn.textContent = "↑";
  upBtn.className = "settings-icon-btn";
  upBtn.disabled = idx === 0;
  upBtn.title = "Move up";
  upBtn.addEventListener("click", () => {
    moveCustomCategory(cat.id, -1);
    renderCategoriesList();
    afterCategoryEdit();
  });
  row.appendChild(upBtn);

  const downBtn = document.createElement("button");
  downBtn.type = "button";
  downBtn.textContent = "↓";
  downBtn.className = "settings-icon-btn";
  downBtn.disabled = idx === total - 1;
  downBtn.title = "Move down";
  downBtn.addEventListener("click", () => {
    moveCustomCategory(cat.id, 1);
    renderCategoriesList();
    afterCategoryEdit();
  });
  row.appendChild(downBtn);

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.textContent = "×";
  deleteBtn.className = "settings-icon-btn settings-delete-btn";
  deleteBtn.title = "Delete category";
  deleteBtn.addEventListener("click", () => {
    if (!confirm(`Delete category "${cat.label}"? Existing entries will keep their stored label.`)) return;
    deleteCustomCategory(cat.id);
    renderCategoriesList();
    afterCategoryEdit();
  });
  row.appendChild(deleteBtn);

  return row;
}

function afterCategoryEdit() {
  populateProjectSelect(els.entryProject.value || "");
  renderCalendar();
}

function handleAddCategory() {
  const label = els.newCategoryLabel.value.trim();
  if (!label) return;
  addCustomCategory(label);
  els.newCategoryLabel.value = "";
  renderCategoriesList();
  afterCategoryEdit();
}

function handleSaveHolidays() {
  const { parsed, errors } = parseHolidaysText(els.holidaysText.value);
  if (errors.length > 0) {
    els.holidaysStatus.textContent = errors[0];
    els.holidaysStatus.className = "settings-status is-error";
    return;
  }
  saveHolidays(parsed);
  els.holidaysText.value = formatHolidaysText(parsed);
  els.holidaysStatus.textContent = `Saved ${parsed.length} holiday${parsed.length === 1 ? "" : "s"}.`;
  els.holidaysStatus.className = "settings-status is-success";
  renderCalendar();
}

function init() {
  els.prevWeek.addEventListener("click", () => navigatePeriod(-1));
  els.nextWeek.addEventListener("click", () => navigatePeriod(1));
  els.todayBtn.addEventListener("click", goToToday);
  els.weekViewBtn.addEventListener("click", () => setView("week"));
  els.monthViewBtn.addEventListener("click", () => setView("month"));
  els.logTodayBtn.addEventListener("click", logToday);
  els.settingsBtn.addEventListener("click", openSettings);
  els.settingsCloseBtn.addEventListener("click", closeSettings);
  els.settingsDialog.addEventListener("click", (e) => {
    if (e.target === els.settingsDialog) closeSettings();
  });
  els.addCategoryBtn.addEventListener("click", handleAddCategory);
  els.newCategoryLabel.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddCategory();
    }
  });
  els.saveHolidaysBtn.addEventListener("click", handleSaveHolidays);
  els.dialogExportCsvBtn.addEventListener("click", exportCsv);
  els.form.addEventListener("submit", handleSubmit);
  els.cancelBtn.addEventListener("click", resetForm);
  els.entryProject.addEventListener("change", handleProjectChange);

  setView(state.view);
  resetForm();
  renderCalendar();
}

init();
