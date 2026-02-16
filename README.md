# PrepFlow — Interview Prep Tracker (HTML + Tailwind + JavaScript)

PrepFlow is an offline-first, SaaS-style interview prep tracker that helps you log practice questions, review them using spaced repetition, and track progress with analytics.

## Why I built this
Interview prep becomes chaotic without a system. PrepFlow turns random practice into a workflow:
- store questions + notes (approach, complexity, edge cases)
- review what’s due (spaced repetition)
- track weak topics and confidence over time

## Features
- ✅ Landing page + App page (real SaaS structure)
- ✅ CRUD: create / edit / delete questions
- ✅ Offline-first persistence (LocalStorage)
- ✅ Search + filter by topic + difficulty + sort
- ✅ Review mode (Due queue + “Show answer” + rating 1–4)
- ✅ Spaced repetition scheduling (SM-2 inspired)
- ✅ Streak tracking + reviewed-today counter
- ✅ Analytics dashboard (Canvas charts, no libraries)
- ✅ Import / Export JSON backups
- ✅ Sample data seeding
- ✅ Keyboard shortcuts

## Tech Stack
- HTML
- TailwindCSS (CDN)
- Vanilla JavaScript
- Browser APIs: LocalStorage, Canvas

## Keyboard Shortcuts
- `/` Focus search (Dashboard)
- `N` New Question
- `R` Go to Review tab
- `Esc` Close modal
- `Space` Show/Hide answer (Review)
- `1–4` Rate recall (Review)

## How to run locally
### Option A: VS Code + Live Server (recommended)
1. Open the folder in VS Code
2. Install the **Live Server** extension
3. Right click `index.html` → **Open with Live Server**
4. Click **Open App**

### Option B: Open directly
You can open `index.html` in your browser, then open `app.html`.
(Export/Import still works. Live Server just makes development easier.)

## How to use the app
1. Open `app.html`
2. Click **Load Sample** (optional) to see how it works
3. Click **+ New Question** and add:
   - Title (question name)
   - Topic (Arrays / JS / C++ / etc.)
   - Difficulty
   - Confidence
   - Notes (solution approach + complexity + pitfalls)
4. Click **Start Review** (or go to Review tab)
5. Press **Space** to show answer, then rate yourself:
   - 1 Again
   - 2 Hard
   - 3 Good
   - 4 Easy
6. The app auto-schedules the next due date using spaced repetition
7. Go to **Analytics** to view confidence distribution + due timeline + weak topics

## Data Backup
- Export: click **Export** (downloads JSON)
- Import: click **Import** and select a JSON backup file
- Clear: resets everything (irreversible)

## Roadmap (next upgrades)
- [ ] CSV export + printable report
- [ ] Full “Decks” feature (group by decks)
- [ ] Cloud sync (optional)
- [ ] PWA install (Add to Home Screen)