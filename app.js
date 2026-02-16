// PrepFlow — Full Portfolio Version (Vanilla JS + Tailwind CDN)
// Tabs: Dashboard / Review / Analytics
// Shortcuts: "/" search, N new, R review, Esc close, Space show answer, 1-4 rate

const STORAGE_KEY = "prepflow_questions_v2";
const STREAK_KEY = "prepflow_streak_v2";
const UI_TAB_KEY = "prepflow_active_tab_v1";

const el = (id) => document.getElementById(id);
const todayISO = () => new Date().toISOString().slice(0, 10);

const UI = {
  // top buttons
  seedBtn: el("seedBtn"),
  exportBtn: el("exportBtn"),
  importInput: el("importInput"),
  clearBtn: el("clearBtn"),

  // tabs
  tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
  tabDashboard: el("tab-dashboard"),
  tabReview: el("tab-review"),
  tabAnalytics: el("tab-analytics"),
  duePill: el("duePill"),

  // stats
  statTotal: el("statTotal"),
  statDue: el("statDue"),
  statOverdue: el("statOverdue"),
  statConf: el("statConf"),
  statStreak: el("statStreak"),
  statReviewedToday: el("statReviewedToday"),

  // dashboard controls
  newBtn: el("newBtn"),
  startReviewBtn: el("startReviewBtn"),
  searchInput: el("searchInput"),
  topicFilter: el("topicFilter"),
  difficultyFilter: el("difficultyFilter"),
  sortSelect: el("sortSelect"),
  onlyDue: el("onlyDue"),
  emptyState: el("emptyState"),
  list: el("list"),

  // modal
  modalOverlay: el("modalOverlay"),
  modal: el("modal"),
  closeModal: el("closeModal"),
  modalTitle: el("modalTitle"),
  form: el("questionForm"),
  editId: el("editId"),
  qTitle: el("qTitle"),
  qTopic: el("qTopic"),
  qDifficulty: el("qDifficulty"),
  qConfidence: el("qConfidence"),
  confLabel: el("confLabel"),
  qDue: el("qDue"),
  qNotes: el("qNotes"),
  deleteBtn: el("deleteBtn"),
  reviewBtn: el("reviewBtn"),
  metaReps: el("metaReps"),
  metaInterval: el("metaInterval"),
  metaEase: el("metaEase"),

  // toast
  toast: el("toast"),
  toastTitle: el("toastTitle"),
  toastMsg: el("toastMsg"),

  // review mode
  reviewEmpty: el("reviewEmpty"),
  reviewCard: el("reviewCard"),
  reviewTitle: el("reviewTitle"),
  reviewTopic: el("reviewTopic"),
  reviewDifficulty: el("reviewDifficulty"),
  reviewConf: el("reviewConf"),
  reviewDueBadge: el("reviewDueBadge"),
  toggleAnswerBtn: el("toggleAnswerBtn"),
  reviewAnswer: el("reviewAnswer"),
  reviewNoNotes: el("reviewNoNotes"),
  reviewQueueCount: el("reviewQueueCount"),
  reviewRemaining: el("reviewRemaining"),
  reviewQueueList: el("reviewQueueList"),
  rateBtns: Array.from(document.querySelectorAll(".rate-btn")),
  editFromReviewBtn: el("editFromReviewBtn"),

  // analytics
  refreshChartsBtn: el("refreshChartsBtn"),
  chartConfidence: el("chartConfidence"),
  chartDue: el("chartDue"),
  weakTopics: el("weakTopics"),
};

let state = {
  questions: loadQuestions(),
  filters: {
    q: "",
    topic: "all",
    difficulty: "all",
    onlyDue: false,
    sort: "due",
  },
  review: {
    queueIds: [],
    currentId: null,
    answerShown: false,
  }
};

// ---------------- Storage ----------------
function loadQuestions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveQuestions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.questions));
}

// ---------------- Toast ----------------
let toastTimer = null;
function toast(title, msg) {
  UI.toastTitle.textContent = title;
  UI.toastMsg.textContent = msg;
  UI.toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => UI.toast.classList.add("hidden"), 2200);
}

// ---------------- Streak ----------------
function loadStreak() {
  try {
    return JSON.parse(localStorage.getItem(STREAK_KEY)) || { count: 0, lastReviewed: null, reviewedToday: 0, reviewedDate: null };
  } catch {
    return { count: 0, lastReviewed: null, reviewedToday: 0, reviewedDate: null };
  }
}
function saveStreak(obj) {
  localStorage.setItem(STREAK_KEY, JSON.stringify(obj));
}
function bumpStreakAndReviewedToday() {
  const s = loadStreak();
  const t = todayISO();

  // reviewedToday counter resets daily
  if (s.reviewedDate !== t) {
    s.reviewedDate = t;
    s.reviewedToday = 0;
  }
  s.reviewedToday += 1;

  if (!s.lastReviewed) {
    s.count = 1;
    s.lastReviewed = t;
    saveStreak(s);
    return s;
  }
  if (s.lastReviewed === t) {
    saveStreak(s);
    return s;
  }

  const last = new Date(s.lastReviewed);
  const now = new Date(t);
  const diffDays = Math.round((now - last) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) s.count += 1;
  else s.count = 1;

  s.lastReviewed = t;
  saveStreak(s);
  return s;
}

// ---------------- Helpers ----------------
function uid() {
  return Math.random().toString(16).slice(2) + "-" + Date.now().toString(16);
}
function safeText(s) {
  const div = document.createElement("div");
  div.textContent = String(s ?? "");
  return div.innerHTML;
}
function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

function isDue(q) {
  if (!q.due) return false;
  return q.due <= todayISO();
}
function isOverdue(q) {
  if (!q.due) return false;
  return q.due < todayISO();
}
function parseDateISO(s) { return new Date(`${s}T00:00:00`); }
function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0,10);
}

// ---------------- Spaced scheduling (SM-2-ish) ----------------
// Each question has: reps, intervalDays, ease
// rating: 0 Again, 1 Hard, 2 Good, 3 Easy
function scheduleNext(q, rating) {
  let ease = Number(q.ease ?? 2.5);
  let reps = Number(q.reps ?? 0);
  let interval = Number(q.intervalDays ?? 0);

  // update ease factor
  // gentler than full SM-2 for beginner-friendly UX
  const delta = [ -0.25, -0.10, 0.05, 0.15 ][rating] ?? 0;
  ease = clamp(ease + delta, 1.3, 3.0);

  if (rating === 0) {
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else {
      const mult = rating === 1 ? 1.2 : rating === 2 ? 1.6 : 2.2;
      interval = Math.max(1, Math.round(interval * ease * mult));
    }
  }

  // confidence moves too (good portfolio touch)
  const confDelta = [ -15, -5, +8, +12 ][rating] ?? 0;
  q.confidence = clamp(Number(q.confidence ?? 50) + confDelta, 0, 100);

  q.ease = Number(ease.toFixed(2));
  q.reps = reps;
  q.intervalDays = interval;
  q.due = addDaysISO(interval);
  q.updatedAt = new Date().toISOString();
}

// ---------------- Tabs ----------------
function setActiveTab(tabName) {
  localStorage.setItem(UI_TAB_KEY, tabName);

  UI.tabDashboard.classList.toggle("hidden", tabName !== "dashboard");
  UI.tabReview.classList.toggle("hidden", tabName !== "review");
  UI.tabAnalytics.classList.toggle("hidden", tabName !== "analytics");

  UI.tabButtons.forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("bg-white/5", active);
  });

  // tab-specific refresh
  if (tabName === "review") buildReviewQueue(true);
  if (tabName === "analytics") renderAnalytics();
}

// ---------------- Dashboard Rendering ----------------
function buildTopicFilter() {
  const topics = Array.from(new Set(state.questions.map(q => (q.topic || "").trim()).filter(Boolean))).sort();
  const current = UI.topicFilter.value || "all";
  UI.topicFilter.innerHTML = `<option value="all">All topics</option>` + topics.map(t => (
    `<option value="${safeText(t)}">${safeText(t)}</option>`
  )).join("");
  if (topics.includes(current)) UI.topicFilter.value = current;
}

function applyFilters() {
  const { q, topic, difficulty, onlyDue, sort } = state.filters;
  let list = state.questions.slice();

  if (q) {
    const s = q.toLowerCase();
    list = list.filter(x => `${x.title} ${x.notes || ""} ${x.topic || ""}`.toLowerCase().includes(s));
  }
  if (topic !== "all") list = list.filter(x => (x.topic || "") === topic);
  if (difficulty !== "all") list = list.filter(x => x.difficulty === difficulty);
  if (onlyDue) list = list.filter(isDue);

  if (sort === "due") {
    list.sort((a,b) => (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31"));
  } else if (sort === "overdueFirst") {
    list.sort((a,b) => {
      const ao = isOverdue(a) ? 0 : isDue(a) ? 1 : 2;
      const bo = isOverdue(b) ? 0 : isDue(b) ? 1 : 2;
      if (ao !== bo) return ao - bo;
      return (a.due || "9999-12-31").localeCompare(b.due || "9999-12-31");
    });
  } else if (sort === "confLow") {
    list.sort((a,b) => (a.confidence||0) - (b.confidence||0));
  } else if (sort === "confHigh") {
    list.sort((a,b) => (b.confidence||0) - (a.confidence||0));
  } else if (sort === "updated") {
    list.sort((a,b) => new Date(b.updatedAt||0) - new Date(a.updatedAt||0));
  } else if (sort === "title") {
    list.sort((a,b) => (a.title||"").localeCompare(b.title||""));
  }

  return list;
}

function renderDashboard() {
  buildTopicFilter();

  const total = state.questions.length;
  const dueToday = state.questions.filter(q => q.due === todayISO()).length;
  const overdue = state.questions.filter(isOverdue).length;
  const dueAll = state.questions.filter(isDue).length;
  const avgConf = total ? Math.round(state.questions.reduce((a,x)=>a+(x.confidence||0),0) / total) : 0;

  const streak = loadStreak();
  // reset reviewedToday display if day changed
  if (streak.reviewedDate !== todayISO()) {
    streak.reviewedToday = 0;
    streak.reviewedDate = todayISO();
    saveStreak(streak);
  }

  UI.statTotal.textContent = total;
  UI.statDue.textContent = dueToday;
  UI.statOverdue.textContent = overdue;
  UI.statConf.textContent = `${avgConf}%`;
  UI.statStreak.textContent = streak.count;
  UI.statReviewedToday.textContent = streak.reviewedToday;

  UI.duePill.textContent = `${dueAll} due`;

  UI.emptyState.classList.toggle("hidden", total !== 0);

  const filtered = applyFilters();
  UI.list.innerHTML = "";

  if (!filtered.length && total) {
    UI.list.innerHTML = `
      <div class="md:col-span-2 p-8 rounded-3xl border border-white/10 bg-white/5 text-center">
        <div class="text-xl font-extrabold">No matches</div>
        <div class="mt-2 text-slate-300">Try changing filters or clearing search.</div>
      </div>
    `;
    return;
  }

  filtered.forEach(q => {
    const dueBadge = isOverdue(q)
      ? `<span class="text-xs px-2 py-1 rounded-full bg-rose-500/15 border border-rose-400/20 text-rose-200">Overdue</span>`
      : isDue(q)
        ? `<span class="text-xs px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/20 text-emerald-200">Due</span>`
        : `<span class="text-xs px-2 py-1 rounded-full bg-white/10 border border-white/10 text-slate-200">Not due</span>`;

    const diffColor =
      q.difficulty === "Easy" ? "bg-emerald-500/10 border-emerald-400/20 text-emerald-200" :
      q.difficulty === "Medium" ? "bg-sky-500/10 border-sky-400/20 text-sky-200" :
      "bg-rose-500/10 border-rose-400/20 text-rose-200";

    UI.list.insertAdjacentHTML("beforeend", `
      <button data-open="${safeText(q.id)}"
        class="text-left p-5 rounded-3xl border border-white/10 bg-white/5 hover:bg-white/10 transition shadow-lg shadow-black/10">
        <div class="flex items-start justify-between gap-3">
          <div>
            <div class="font-extrabold text-lg">${safeText(q.title)}</div>
            <div class="mt-1 text-sm text-slate-300">
              Topic: <span class="font-semibold">${safeText(q.topic || "—")}</span>
            </div>
          </div>
          <div class="flex flex-col items-end gap-2">
            ${dueBadge}
            <span class="text-xs px-2 py-1 rounded-full border ${diffColor}">${safeText(q.difficulty)}</span>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
          <span class="px-2 py-1 rounded-full border border-white/10 bg-slate-900/30">Confidence: <b>${q.confidence ?? 0}%</b></span>
          <span class="px-2 py-1 rounded-full border border-white/10 bg-slate-900/30">Due: <b>${safeText(q.due || "Auto")}</b></span>
          <span class="px-2 py-1 rounded-full border border-white/10 bg-slate-900/30">Reps: <b>${q.reps ?? 0}</b></span>
          <span class="px-2 py-1 rounded-full border border-white/10 bg-slate-900/30">Interval: <b>${q.intervalDays ?? 0}</b>d</span>
        </div>

        <div class="mt-3 text-sm text-slate-400 line-clamp-2">
          ${safeText(q.notes || "No notes yet. Click to add approach + complexity + edge cases.")}
        </div>
      </button>
    `);
  });

  document.querySelectorAll("[data-open]").forEach(btn => {
    btn.addEventListener("click", () => openModal(btn.dataset.open));
  });
}

// ---------------- Modal CRUD ----------------
function openModal(id=null) {
  const q = id ? state.questions.find(x => x.id === id) : null;

  UI.modalTitle.textContent = q ? "Edit Question" : "New Question";
  UI.deleteBtn.classList.toggle("hidden", !q);

  UI.editId.value = q?.id || "";
  UI.qTitle.value = q?.title || "";
  UI.qTopic.value = q?.topic || "";
  UI.qDifficulty.value = q?.difficulty || "Easy";
  UI.qConfidence.value = q?.confidence ?? 50;
  UI.confLabel.textContent = UI.qConfidence.value;
  UI.qDue.value = q?.due || "";
  UI.qNotes.value = q?.notes || "";

  // spaced meta
  UI.metaReps.textContent = q?.reps ?? 0;
  UI.metaInterval.textContent = q?.intervalDays ?? 0;
  UI.metaEase.textContent = (q?.ease ?? 2.5).toFixed(2);

  UI.modalOverlay.classList.remove("hidden");
  UI.modal.classList.remove("hidden");
  setTimeout(() => UI.qTitle.focus(), 0);
}
function closeModal() {
  UI.modalOverlay.classList.add("hidden");
  UI.modal.classList.add("hidden");
}

UI.closeModal.addEventListener("click", closeModal);
UI.modalOverlay.addEventListener("click", closeModal);

UI.qConfidence.addEventListener("input", () => {
  UI.confLabel.textContent = UI.qConfidence.value;
});

UI.form.addEventListener("submit", (e) => {
  e.preventDefault();

  const id = UI.editId.value || uid();
  const now = new Date().toISOString();

  const confidence = Number(UI.qConfidence.value || 0);
  const due = UI.qDue.value || addDaysISO(confidence <= 30 ? 1 : confidence <= 60 ? 3 : confidence <= 80 ? 7 : 14);

  const existing = state.questions.find(x => x.id === id);

  const obj = {
    id,
    title: UI.qTitle.value.trim(),
    topic: UI.qTopic.value.trim(),
    difficulty: UI.qDifficulty.value,
    confidence,
    due,
    notes: UI.qNotes.value.trim(),
    updatedAt: now,
    createdAt: existing?.createdAt || now,

    // spaced fields (persist)
    reps: existing?.reps ?? 0,
    intervalDays: existing?.intervalDays ?? 0,
    ease: existing?.ease ?? 2.5,
  };

  const idx = state.questions.findIndex(x => x.id === id);
  if (idx >= 0) state.questions[idx] = obj;
  else state.questions.unshift(obj);

  saveQuestions();
  closeModal();
  toast("Saved", "Question saved successfully.");
  renderDashboard();
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
});

UI.deleteBtn.addEventListener("click", () => {
  const id = UI.editId.value;
  if (!id) return;
  if (!confirm("Delete this question?")) return;

  state.questions = state.questions.filter(x => x.id !== id);
  saveQuestions();
  closeModal();
  toast("Deleted", "Question deleted.");
  renderDashboard();
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
});

UI.reviewBtn.addEventListener("click", () => {
  // Mark reviewed today = quick bump; schedule via rating=2 (Good)
  const id = UI.editId.value;
  const q = state.questions.find(x => x.id === id);
  if (!q) return;

  scheduleNext(q, 2);
  bumpStreakAndReviewedToday();
  saveQuestions();
  closeModal();
  toast("Reviewed", "Scheduled next review.");
  renderDashboard();
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
});

// ---------------- Controls ----------------
UI.newBtn.addEventListener("click", () => openModal(null));
UI.startReviewBtn.addEventListener("click", () => setActiveTab("review"));

UI.searchInput.addEventListener("input", () => {
  state.filters.q = UI.searchInput.value.trim();
  renderDashboard();
});
UI.topicFilter.addEventListener("change", () => {
  state.filters.topic = UI.topicFilter.value;
  renderDashboard();
});
UI.difficultyFilter.addEventListener("change", () => {
  state.filters.difficulty = UI.difficultyFilter.value;
  renderDashboard();
});
UI.sortSelect.addEventListener("change", () => {
  state.filters.sort = UI.sortSelect.value;
  renderDashboard();
});
UI.onlyDue.addEventListener("change", () => {
  state.filters.onlyDue = UI.onlyDue.checked;
  renderDashboard();
});

// ---------------- Review Mode ----------------
function buildReviewQueue(resetCurrent = false) {
  const due = state.questions
    .filter(isDue)
    .slice()
    .sort((a,b) => (a.due||"").localeCompare(b.due||""));

  state.review.queueIds = due.map(q => q.id);

  UI.reviewQueueCount.textContent = state.review.queueIds.length;
  UI.reviewRemaining.textContent = state.review.queueIds.length;

  if (!state.review.queueIds.length) {
    UI.reviewEmpty.classList.remove("hidden");
    UI.reviewCard.classList.add("hidden");
    UI.reviewQueueList.innerHTML = `<div class="text-sm text-slate-400">Nothing due.</div>`;
    return;
  }

  UI.reviewEmpty.classList.add("hidden");
  UI.reviewCard.classList.remove("hidden");

  UI.reviewQueueList.innerHTML = "";
  due.slice(0, 12).forEach(q => {
    UI.reviewQueueList.insertAdjacentHTML("beforeend", `
      <div class="p-3 rounded-2xl border border-white/10 bg-slate-900/30">
        <div class="font-bold text-sm">${safeText(q.title)}</div>
        <div class="text-xs text-slate-400 mt-1">${safeText(q.topic || "—")} · ${safeText(q.difficulty)} · due ${safeText(q.due)}</div>
      </div>
    `);
  });

  if (resetCurrent || !state.review.currentId || !state.review.queueIds.includes(state.review.currentId)) {
    state.review.currentId = state.review.queueIds[0];
    state.review.answerShown = false;
  }
  renderReviewCard();
}

function renderReviewCard() {
  const q = state.questions.find(x => x.id === state.review.currentId);
  if (!q) return buildReviewQueue(true);

  UI.reviewTitle.textContent = q.title || "—";
  UI.reviewTopic.textContent = q.topic || "—";
  UI.reviewDifficulty.textContent = q.difficulty || "—";
  UI.reviewConf.textContent = q.confidence ?? 0;

  UI.reviewDueBadge.textContent = isOverdue(q) ? "Overdue" : "Due";
  UI.reviewDueBadge.className =
    "text-xs px-2 py-1 rounded-full border " +
    (isOverdue(q)
      ? "bg-rose-500/15 border-rose-400/20 text-rose-200"
      : "bg-emerald-500/15 border-emerald-400/20 text-emerald-200");

  const notes = (q.notes || "").trim();
  UI.reviewNoNotes.classList.toggle("hidden", !!notes);
  UI.reviewAnswer.classList.toggle("hidden", !state.review.answerShown || !notes);
  UI.reviewAnswer.textContent = notes;

  UI.toggleAnswerBtn.textContent = state.review.answerShown ? "Hide Answer (Space)" : "Show Answer (Space)";

  UI.reviewRemaining.textContent = state.review.queueIds.length;
}

function toggleAnswer() {
  state.review.answerShown = !state.review.answerShown;
  renderReviewCard();
}

UI.toggleAnswerBtn.addEventListener("click", toggleAnswer);

UI.rateBtns.forEach(btn => {
  btn.addEventListener("click", () => rateCurrent(Number(btn.dataset.rate)));
});

function rateCurrent(rating) {
  const id = state.review.currentId;
  const q = state.questions.find(x => x.id === id);
  if (!q) return;

  scheduleNext(q, rating);
  bumpStreakAndReviewedToday();

  // remove from queue
  state.review.queueIds = state.review.queueIds.filter(x => x !== id);
  state.review.currentId = state.review.queueIds[0] || null;
  state.review.answerShown = false;

  saveQuestions();
  toast("Scheduled", "Next review date updated.");

  renderDashboard();
  buildReviewQueue(false);
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
}

UI.editFromReviewBtn.addEventListener("click", () => {
  if (!state.review.currentId) return;
  openModal(state.review.currentId);
});

// ---------------- Analytics (Canvas charts, no libs) ----------------
function clearCanvas(ctx, w, h) {
  ctx.clearRect(0, 0, w, h);
}
function drawBarChart(canvas, labels, values) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width = canvas.clientWidth * devicePixelRatio;
  const h = canvas.height = canvas.getAttribute("height") * devicePixelRatio;

  clearCanvas(ctx, w, h);
  ctx.font = `${12 * devicePixelRatio}px ui-sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.7)";

  const pad = 28 * devicePixelRatio;
  const max = Math.max(...values, 1);
  const barW = (w - pad * 2) / values.length;

  // axis line
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1 * devicePixelRatio;
  ctx.beginPath();
  ctx.moveTo(pad, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.stroke();

  values.forEach((v, i) => {
    const x = pad + i * barW + (barW * 0.15);
    const bw = barW * 0.7;
    const bh = ((h - pad * 2) * (v / max));
    const y = (h - pad) - bh;

    // gradient-ish fill by using alpha
    ctx.fillStyle = "rgba(96,165,250,0.35)";
    ctx.fillRect(x, y, bw, bh);

    // label
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    const label = labels[i];
    ctx.fillText(label, x, h - pad + (18 * devicePixelRatio));
    ctx.fillText(String(v), x, y - (6 * devicePixelRatio));
  });
}

function drawLineChart(canvas, labels, values) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width = canvas.clientWidth * devicePixelRatio;
  const h = canvas.height = canvas.getAttribute("height") * devicePixelRatio;

  clearCanvas(ctx, w, h);
  ctx.font = `${12 * devicePixelRatio}px ui-sans-serif`;

  const pad = 28 * devicePixelRatio;
  const max = Math.max(...values, 1);

  // grid
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1 * devicePixelRatio;
  for (let i = 0; i <= 4; i++) {
    const y = pad + i * ((h - pad*2) / 4);
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(w - pad, y);
    ctx.stroke();
  }

  const stepX = (w - pad*2) / (values.length - 1 || 1);

  // line
  ctx.strokeStyle = "rgba(52,211,153,0.65)";
  ctx.lineWidth = 2 * devicePixelRatio;
  ctx.beginPath();
  values.forEach((v, i) => {
    const x = pad + i * stepX;
    const y = (h - pad) - ((h - pad*2) * (v / max));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // points + labels
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  values.forEach((v, i) => {
    const x = pad + i * stepX;
    const y = (h - pad) - ((h - pad*2) * (v / max));
    ctx.beginPath();
    ctx.arc(x, y, 3.2 * devicePixelRatio, 0, Math.PI*2);
    ctx.fill();

    if (i % 3 === 0) {
      ctx.fillText(labels[i], x - 6 * devicePixelRatio, h - pad + 18 * devicePixelRatio);
    }
  });
}

function renderAnalytics() {
  // Confidence buckets
  const buckets = [
    { label: "0-25", min: 0, max: 25 },
    { label: "26-50", min: 26, max: 50 },
    { label: "51-75", min: 51, max: 75 },
    { label: "76-100", min: 76, max: 100 },
  ];
  const confCounts = buckets.map(b => state.questions.filter(q => (q.confidence ?? 0) >= b.min && (q.confidence ?? 0) <= b.max).length);
  drawBarChart(UI.chartConfidence, buckets.map(b => b.label), confCounts);

  // Due timeline next 14 days
  const days = 14;
  const labels = [];
  const values = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const iso = d.toISOString().slice(0,10);
    labels.push(iso.slice(5)); // MM-DD
    values.push(state.questions.filter(q => q.due === iso).length);
  }
  drawLineChart(UI.chartDue, labels, values);

  // Weak topics: score = overdue*2 + due*1 + lowConfidence
  const topicMap = new Map();
  state.questions.forEach(q => {
    const topic = (q.topic || "Uncategorized").trim() || "Uncategorized";
    const overdue = isOverdue(q) ? 2 : 0;
    const due = (isDue(q) && !isOverdue(q)) ? 1 : 0;
    const low = (q.confidence ?? 0) <= 50 ? 1 : 0;
    const score = overdue + due + low;

    const prev = topicMap.get(topic) || { topic, score: 0, count: 0, avgConfSum: 0 };
    prev.score += score;
    prev.count += 1;
    prev.avgConfSum += (q.confidence ?? 0);
    topicMap.set(topic, prev);
  });

  const weak = Array.from(topicMap.values())
    .map(x => ({ ...x, avgConf: x.count ? Math.round(x.avgConfSum / x.count) : 0 }))
    .sort((a,b) => b.score - a.score)
    .slice(0, 6);

  UI.weakTopics.innerHTML = "";
  if (!weak.length) {
    UI.weakTopics.innerHTML = `<div class="text-sm text-slate-400">No data yet.</div>`;
    return;
  }

  weak.forEach(w => {
    UI.weakTopics.insertAdjacentHTML("beforeend", `
      <div class="p-4 rounded-2xl border border-white/10 bg-slate-900/30">
        <div class="font-extrabold">${safeText(w.topic)}</div>
        <div class="mt-2 text-sm text-slate-300">
          Score: <b>${w.score}</b> · Items: <b>${w.count}</b> · Avg conf: <b>${w.avgConf}%</b>
        </div>
      </div>
    `);
  });
}

UI.refreshChartsBtn.addEventListener("click", () => {
  renderAnalytics();
  toast("Refreshed", "Analytics updated.");
});

// ---------------- Import / Export / Seed / Clear ----------------
UI.exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.questions, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `prepflow-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

UI.importInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error("Invalid file format.");

    state.questions = data.map(x => ({
      id: x.id || uid(),
      title: String(x.title || "").trim(),
      topic: String(x.topic || "").trim(),
      difficulty: ["Easy","Medium","Hard"].includes(x.difficulty) ? x.difficulty : "Easy",
      confidence: clamp(Number(x.confidence || 0), 0, 100),
      due: x.due || "",
      notes: String(x.notes || ""),
      updatedAt: x.updatedAt || new Date().toISOString(),
      createdAt: x.createdAt || new Date().toISOString(),
      reps: Number(x.reps ?? 0),
      intervalDays: Number(x.intervalDays ?? 0),
      ease: Number(x.ease ?? 2.5),
    }));

    saveQuestions();
    toast("Imported", "Backup restored.");
    renderDashboard();
    buildReviewQueue(true);
    if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
  } catch (err) {
    alert(err.message || "Import failed.");
  } finally {
    UI.importInput.value = "";
  }
});

UI.clearBtn.addEventListener("click", () => {
  if (!confirm("Clear all questions? This cannot be undone.")) return;
  state.questions = [];
  saveQuestions();
  toast("Cleared", "All questions removed.");
  renderDashboard();
  buildReviewQueue(true);
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
});

UI.seedBtn.addEventListener("click", () => {
  const now = new Date().toISOString();
  const sample = [
    {
      id: uid(),
      title: "Two Sum — explain approach + complexity",
      topic: "Arrays",
      difficulty: "Easy",
      confidence: 60,
      due: todayISO(),
      notes: "Use a hashmap of value->index.\nFor each x, check if target-x exists.\nTime: O(n), Space: O(n).\nEdge cases: duplicates, negative numbers.",
      createdAt: now, updatedAt: now, reps: 1, intervalDays: 1, ease: 2.5
    },
    {
      id: uid(),
      title: "LRU Cache — design + edge cases",
      topic: "System Design",
      difficulty: "Hard",
      confidence: 35,
      due: addDaysISO(1),
      notes: "HashMap + doubly linked list.\nget(): move node to head.\nput(): update existing or add new, evict tail when capacity exceeded.\nEdge cases: overwrite, capacity=1, repeated gets.",
      createdAt: now, updatedAt: now, reps: 0, intervalDays: 0, ease: 2.5
    },
    {
      id: uid(),
      title: "Binary Search — template + pitfalls",
      topic: "Algorithms",
      difficulty: "Medium",
      confidence: 50,
      due: todayISO(),
      notes: "Use while (l<=r) or half-open intervals.\nBe careful with mid overflow: mid = l + (r-l)/2.\nDecide invariant and stick to it.\nEdge cases: duplicates, first/last occurrence.",
      createdAt: now, updatedAt: now, reps: 0, intervalDays: 0, ease: 2.5
    },
    {
      id: uid(),
      title: "C++ STL — vector vs list vs deque",
      topic: "C++",
      difficulty: "Medium",
      confidence: 70,
      due: addDaysISO(3),
      notes: "vector: contiguous, fast random access, push_back amortized.\nlist: non-contiguous, fast insert/erase with iterator, no random access.\ndeque: fast push/pop front/back, random access, segmented storage.",
      createdAt: now, updatedAt: now, reps: 2, intervalDays: 3, ease: 2.55
    },
  ];

  state.questions = sample.concat(state.questions);
  saveQuestions();
  toast("Loaded", "Sample questions added.");
  renderDashboard();
  buildReviewQueue(true);
  if (!UI.tabAnalytics.classList.contains("hidden")) renderAnalytics();
});

// ---------------- Tab events ----------------
UI.tabButtons.forEach(btn => {
  btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
});

// ---------------- Keyboard shortcuts ----------------
document.addEventListener("keydown", (e) => {
  const modalOpen = !UI.modal.classList.contains("hidden");
  const activeTab = localStorage.getItem(UI_TAB_KEY) || "dashboard";

  if (e.key === "/" && !modalOpen && activeTab === "dashboard") {
    e.preventDefault();
    UI.searchInput.focus();
  }
  if ((e.key === "n" || e.key === "N") && !modalOpen && activeTab === "dashboard") {
    openModal(null);
  }
  if ((e.key === "r" || e.key === "R") && !modalOpen) {
    setActiveTab("review");
  }
  if (e.key === "Escape") {
    closeModal();
    // also hide toast fast
    UI.toast.classList.add("hidden");
  }

  // review shortcuts
  if (activeTab === "review" && !modalOpen) {
    if (e.code === "Space") {
      e.preventDefault();
      toggleAnswer();
    }
    if (["1","2","3","4"].includes(e.key)) {
      const rating = Number(e.key) - 1; // 0..3
      rateCurrent(rating);
    }
  }
});

// ---------------- Init ----------------
(function init() {
  // default tab
  const savedTab = localStorage.getItem(UI_TAB_KEY) || "dashboard";
  setActiveTab(savedTab);

  // default filters
  state.filters.q = "";
  state.filters.topic = "all";
  state.filters.difficulty = "all";
  state.filters.onlyDue = false;
  state.filters.sort = "due";

  renderDashboard();
  buildReviewQueue(true);
})();