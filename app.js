const STORAGE_KEY = "logstick.entries.v1";
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const state = {
  entries: loadEntries(),
  weekStart: startOfWeek(new Date()),
  editingId: null,
};

const els = {
  calendar: document.getElementById("calendar"),
  weekRange: document.getElementById("weekRange"),
  weekTotal: document.getElementById("weekTotal"),
  prevWeek: document.getElementById("prevWeek"),
  nextWeek: document.getElementById("nextWeek"),
  todayBtn: document.getElementById("todayBtn"),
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
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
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
  const today = new Date();
  const weekEnd = addDays(state.weekStart, 6);
  els.weekRange.textContent = `${formatDateShort(state.weekStart)} – ${formatDateShort(weekEnd)}, ${weekEnd.getFullYear()}`;

  let weekTotal = 0;
  els.calendar.innerHTML = "";

  for (let i = 0; i < 7; i++) {
    const day = addDays(state.weekStart, i);
    const iso = toISODate(day);
    const dayEntries = entriesForDate(iso);
    const dayTotal = dayEntries.reduce((sum, e) => sum + Number(e.hours), 0);
    weekTotal += dayTotal;

    const card = document.createElement("div");
    card.className = "day-card" + (isSameDay(day, today) ? " is-today" : "");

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
    total.textContent = `${formatHours(dayTotal)} h`;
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
        list.appendChild(renderEntry(entry));
      }
      card.appendChild(list);
    }

    els.calendar.appendChild(card);
  }

  els.weekTotal.textContent = `Week: ${formatHours(weekTotal)} h`;
}

function renderEntry(entry) {
  const li = document.createElement("li");
  li.className = "entry-item";

  const row = document.createElement("div");
  row.className = "entry-row";
  row.innerHTML = `
    <span class="entry-project"></span>
    <span class="entry-hours">${formatHours(entry.hours)} h</span>
  `;
  row.querySelector(".entry-project").textContent = entry.project;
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
}

function startEdit(id) {
  const entry = state.entries.find(e => e.id === id);
  if (!entry) return;
  state.editingId = id;
  els.entryId.value = entry.id;
  els.entryDate.value = entry.date;
  els.entryHours.value = entry.hours;
  els.entryProject.value = entry.project;
  els.entryDescription.value = entry.description || "";
  els.formTitle.textContent = "Edit entry";
  els.saveBtn.textContent = "Update";
  els.cancelBtn.hidden = false;
  els.entryProject.focus();
  els.form.scrollIntoView({ behavior: "smooth", block: "nearest" });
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
  const project = els.entryProject.value.trim();
  const description = els.entryDescription.value.trim();

  if (!date || !project || !(hours > 0)) return;

  if (state.editingId) {
    const entry = state.entries.find(en => en.id === state.editingId);
    if (entry) {
      entry.date = date;
      entry.hours = hours;
      entry.project = project;
      entry.description = description;
    }
  } else {
    state.entries.push({
      id: uid(),
      date,
      hours,
      project,
      description,
    });
  }

  saveEntries();
  resetForm();
  renderCalendar();
}

function init() {
  els.prevWeek.addEventListener("click", () => {
    state.weekStart = addDays(state.weekStart, -7);
    renderCalendar();
  });
  els.nextWeek.addEventListener("click", () => {
    state.weekStart = addDays(state.weekStart, 7);
    renderCalendar();
  });
  els.todayBtn.addEventListener("click", () => {
    state.weekStart = startOfWeek(new Date());
    renderCalendar();
  });
  els.form.addEventListener("submit", handleSubmit);
  els.cancelBtn.addEventListener("click", resetForm);

  resetForm();
  renderCalendar();
}

init();
