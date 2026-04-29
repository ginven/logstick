# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Logstick is a single-page time-logging app: weekly calendar view + a form to create/edit/delete hour entries. No auth, no backend, no build step.

## Running

Open `index.html` directly in a browser. There is no dev server, no package manager, no test runner. To sanity-check JS edits: `node --check app.js`.

## Architecture

Three files, vanilla HTML/CSS/JS:

- `index.html` — static markup, including the form and an empty `#calendar` grid that `app.js` populates.
- `styles.css` — all styling. CSS variables at `:root` define the palette; the calendar uses CSS grid (`repeat(7, 1fr)` collapsing to 2 / 1 columns at 900px / 500px).
- `app.js` — all logic.

### State and rendering

`app.js` holds a single `state` object: `entries` (array, persisted), `weekStart` (Date, the Monday of the visible week), `editingId` (string | null). All mutations call `saveEntries()` then `renderCalendar()` — there is no diffing or partial update; the calendar is rebuilt from `state.entries` on every change. Keep this pattern when adding features.

### Persistence

Entries are stored in `localStorage` under the key `logstick.entries.v1`. Bump the suffix (`v2`, ...) and write a migration in `loadEntries()` if the entry shape changes. Entry shape:

```js
{ id, date: "YYYY-MM-DD", hours: number, project: string, description: string }
```

`date` is stored as a local-timezone ISO date string built by `toISODate()` — never `Date.toISOString()`, which would shift days near midnight UTC.

### Week math

Weeks run Monday–Sunday. `startOfWeek()` returns the Monday for any given date; `getDay() === 0` (Sunday) is special-cased to roll back six days, not forward one. If you change the week-start day, update `DAY_NAMES` to match.

## Conventions

- No dependencies. Don't introduce a framework, bundler, or npm package without a clear reason — the "open the file and it works" property is load-bearing.
- DOM is built with `createElement` + `textContent` for any user-supplied string (project, description). Don't switch to `innerHTML` with interpolation; it would re-introduce XSS on a stored-data app.
