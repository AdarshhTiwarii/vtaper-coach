/* V-Taper 3.0 — Main Application Controller (Layout A: Today · Workout · Food · Progress · Me) */

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const isoDate = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (s, delta) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + delta); return isoDate(d); };
const fmtShort = s => new Date(s + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
const greetingWord = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

// ---------- State ----------
let db = null;
let S = {
  profile: null, plan: null, customFoods: {}, customExercises: [], photos: [], days: {},
  theme: "mint", units: "metric", workoutMode: "auto",
  music: { app: "spotify", playlistName: "Gym PR Mix", url: "", ytUrl: "" },
  reminders: { enabled: false, waterHours: 2, meals: { Breakfast: "08:30", Lunch: "13:15", "Evening Snack": "17:15", Dinner: "20:30" } },
  fasting: { active: false, startIso: null, targetHours: 16 },
  aiConfig: { backendUrl: "", geminiKey: "" },
  aiHistory: [],
  sheets: { connected: false, sheetUrl: "", lastSync: null },
  authToken: null,
  startDate: isoDate(), lastBackup: null, prev: null
};

let tab = "Today";
let activeDay = isoDate();
let progressRange = 30;
let selectedLiftId = null;
let editingProfile = false;
let onboardStep = 0;
let draftProfile = null;
let grindAnswers = { duration: "35-45 min", pain: "None", sleep: "6-7 hrs", note: "" };
let grindPlanPreview = null;
let grindBusy = false;
let activeWorkoutOpen = false;
let awTimer = null, awElapsed = 0;
let restTimer = null, restRem = 0, restTot = 90, wakeLock = null;
let toastTimer = null, saveWarn = "";
let compareSlider = 50;
let dismissedReminderKey = null;
let expandedSwaps = new Set();
let poseTimer = null;
let posePlaying = true;
let poseFrame = 0;
let pendingLensItems = null;

// ---------- IndexedDB ----------
const openDB = () => new Promise((ok, no) => {
  const r = indexedDB.open("vtaper_v3", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("kv");
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const loadDB = () => new Promise((ok, no) => {
  const r = db.transaction("kv", "readonly").objectStore("kv").get("state");
  r.onsuccess = () => ok(r.result || null); r.onerror = () => no(r.error);
});
function saveDB() {
  if (!db) return;
  try {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(S, "state");
    tx.onerror = tx.onabort = () => { saveWarn = "Local storage error — download a backup from Me."; };
  } catch (_) {}
}

function toast(msg) {
  const el = $("#toast"); if (!el) return;
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}

function applyTheme() {
  const t = VT_THEMES.some(x => x.id === S.theme) ? S.theme : "mint";
  document.documentElement.setAttribute("data-theme", t);
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = t === "obsidian" ? "#0b0d0d" : t === "glass" ? "#08181b" : t === "sage" ? "#4c785c" : "#0a7c5f";
}

// ---------- Calculations ----------
function getFood(name) { return S.customFoods?.[name] || VT_FOODS[name] || { m: [0, 0, 0, 0, 0], unit: "g", swaps: [] }; }
function getDayRec(d = activeDay) {
  if (!S.days[d]) S.days[d] = { kg: "", waist: "", shoulder: "", chest: "", steps: "", sleep: "", water: 0, supps: {}, note: "", mealChecks: {}, itemChecks: {}, qtyOv: {}, swaps: {}, extras: [], exLogs: {} };
  const r = S.days[d];
  r.mealChecks ||= {}; r.itemChecks ||= {}; r.qtyOv ||= {}; r.swaps ||= {}; r.extras ||= []; r.exLogs ||= {}; r.supps ||= {};
  return r;
}
const effFood = (i, j, d = activeDay) => S.days[d]?.swaps?.[`${i}-${j}`] || S.plan?.meals?.[i]?.items?.[j]?.f || "";
const effQty = (i, j, d = activeDay) => {
  const ov = S.days[d]?.qtyOv?.[`${i}-${j}`];
  return ov !== undefined && ov !== "" ? Number(ov) : Number(S.plan?.meals?.[i]?.items?.[j]?.q || 0);
};
const foodMac = (name, q) => getFood(name).m.map(v => (v * q) / 100);
function mealMac(i, d = activeDay, onlyChecked = false) {
  const m = S.plan?.meals?.[i]; if (!m) return [0, 0, 0, 0, 0];
  const r = S.days[d], whole = !!r?.mealChecks?.[i];
  return m.items.reduce((a, _, j) => {
    if (onlyChecked && !(whole || r?.itemChecks?.[`${i}-${j}`])) return a;
    const mc = foodMac(effFood(i, j, d), effQty(i, j, d));
    return a.map((v, k) => v + mc[k]);
  }, [0, 0, 0, 0, 0]);
}
function dayEaten(d = activeDay) {
  const sum = [0, 0, 0, 0, 0];
  (S.plan?.meals || []).forEach((_, i) => mealMac(i, d, true).forEach((v, k) => sum[k] += v));
  (S.days[d]?.extras || []).forEach(ex => { sum[0] += +ex.kcal || 0; sum[1] += +ex.p || 0; sum[2] += +ex.c || 0; sum[3] += +ex.f || 0; sum[4] += +ex.fib || 0; });
  return sum;
}
function dayPlanTot() {
  return (S.plan?.meals || []).reduce((a, m) => {
    const mc = m.items.reduce((x, it) => x.map((v, k) => v + foodMac(it.f, it.q)[k]), [0, 0, 0, 0, 0]);
    return a.map((v, k) => v + mc[k]);
  }, [0, 0, 0, 0, 0]);
}
function calcStreak() {
  let n = 0;
  for (let i = 0; i < 90; i++) {
    const ds = addDays(isoDate(), -i);
    const r = S.days[ds];
    const hit = r && (Object.values(r.mealChecks || {}).some(Boolean) || Object.values(r.exLogs || {}).some(s => s.some(x => x.done)) || r.kg || r.steps);
    if (hit) n++; else if (i > 0) break;
  }
  return n;
}
function getLastLog(field, before = activeDay) {
  const keys = Object.keys(S.days).filter(k => k < before && Number(S.days[k]?.[field]) > 0).sort();
  return keys.length ? { date: keys.at(-1), value: S.days[keys.at(-1)][field] } : null;
}
function getLastEx(exId, before = activeDay) {
  const keys = Object.keys(S.days).filter(k => k < before && S.days[k]?.exLogs?.[exId]?.some(s => s.done || s.reps)).sort();
  return keys.length ? { date: keys.at(-1), sets: S.days[keys.at(-1)].exLogs[exId] } : null;
}
function weekInfo() {
  const start = S.startDate || Object.keys(S.days).sort()[0] || isoDate();
  const diff = Math.max(0, Math.floor((Date.parse(activeDay + "T12:00:00") - Date.parse(start + "T12:00:00")) / 864e5));
  const cycle = (Math.floor(diff / 7) % 8) + 1;
  return { week: Math.floor(diff / 7) + 1, cycle, deload: cycle === 8 };
}
function currentWorkout(d = activeDay) {
  const r = S.days[d];
  const dow = r?.workoutDow !== undefined ? r.workoutDow : new Date(d + "T12:00:00").getDay();
  return { dow, w: S.plan?.workouts?.[dow] || null };
}
function isPR(exId, repsTarget) {
  const last = getLastEx(exId, addDays(activeDay, 1));
  const top = (String(repsTarget || "").match(/(\d+)\s*$/) || [])[1];
  if (!last || !top || String(repsTarget).includes("min")) return false;
  return last.sets.filter(s => s.done && Number(s.reps) >= Number(top)).length >= Math.max(2, last.sets.length);
}

// ---------- Reminders (100% free Web Notification + In-App Banner) ----------
function checkReminders() {
  const el = $("#reminderBanner");
  if (!el || !S.profile || !S.plan) return;
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const todayRec = getDayRec(isoDate());
  const meals = S.reminders?.meals || {};
  let due = null;
  for (let i = 0; i < S.plan.meals.length; i++) {
    const m = S.plan.meals[i];
    const t = meals[m.name];
    if (!t || todayRec.mealChecks[i]) continue;
    const [mh, mm] = t.split(":").map(Number);
    const diffMin = (now.getHours() * 60 + now.getMinutes()) - (mh * 60 + mm);
    if (diffMin >= 0 && diffMin <= 45) {
      due = { key: `${isoDate()}-${m.name}`, text: `Time for ${m.name} (${t}) — ate it already?`, action: "open-lens", cta: "Snap / Log" };
      break;
    }
  }
  if (!due && now.getHours() >= 10 && now.getHours() <= 21 && (todayRec.water || 0) < 4 && now.getMinutes() < 20) {
    due = { key: `${isoDate()}-water-${now.getHours()}`, text: `Hydration check: ${todayRec.water || 0}/10 glasses so far 💧`, action: "quick-water", cta: "+1 Glass" };
  }
  if (due && due.key !== dismissedReminderKey) {
    el.innerHTML = `<span>${esc(due.text)}</span><div style="display:flex;gap:4px;flex:none"><button class="btn-primary btn-sm" data-action="${due.action}">${due.cta}</button><button class="icon-btn icon-btn-sm" data-action="dismiss-reminder" data-key="${due.key}">✕</button></div>`;
    el.hidden = false;
    if (S.reminders?.enabled && "Notification" in window && Notification.permission === "granted" && !sessionStorage.getItem("notif_" + due.key)) {
      sessionStorage.setItem("notif_" + due.key, "1");
      new Notification("V-Taper Reminder", { body: due.text, icon: "icon-192.png" });
    }
  } else {
    el.hidden = true;
  }
}

// ---------- Nav Icons (Layout A: Today · Workout · Food · Progress · Me) ----------
const TABS = ["Today", "Workout", "Food", "Progress", "Me"];
const NAV_SVG = {
  Today: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/></svg>',
  Workout: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 5v14M18 5v14M2 9v6M22 9v6M6 12h12"/></svg>',
  Food: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>',
  Progress: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 4 5-6"/></svg>',
  Me: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>'
};

function positionNavPill() {
  const pill = $("#navPill"), activeBtn = $(`.nav-btn[data-tab="${tab}"]`);
  if (!pill || !activeBtn) return;
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
}

// ---------- Views ----------
function renderOnboarding() {
  if (!draftProfile) {
    draftProfile = {
      name: S.profile?.name || S.googleUser?.name || "", age: S.profile?.age || 24, sex: S.profile?.sex || "Male",
      cm: S.profile?.cm || 175, kg: S.profile?.kg || 75, tw: S.profile?.tw || 70,
      goals: [...(S.profile?.goals || ["vtaper", "fatloss"])],
      equipment: [...(S.profile?.equipment || ["bands"])],
      diet: S.profile?.diet || "Vegetarian", region: S.profile?.region || "north",
      allergies: [...(S.profile?.allergies || ["none"])],
      days: S.profile?.days || 5, experience: S.profile?.experience || "Beginner",
      coachStyle: S.profile?.coachStyle || "bro", flag: S.profile?.flag || "None"
    };
  }
  const p = draftProfile, isEdit = editingProfile && !!S.profile;
  const chipMulti = (field, list) => `<div class="chip-grid">${list.map(it =>
    `<button type="button" class="select-chip ${(p[field] || []).includes(it.id) ? "selected" : ""}" data-action="toggle-multi" data-field="${field}" data-val="${it.id}">${it.icon ? `<span>${it.icon}</span>` : ""}${esc(it.label)}</button>`
  ).join("")}</div>`;
  const chipSingle = (field, cur, opts) => `<div class="chip-grid">${opts.map(v =>
    `<button type="button" class="select-chip ${cur === v ? "selected" : ""}" data-action="grind-pick" data-field="${field}" data-val="${esc(v)}">${esc(v)}</button>`
  ).join("")}</div>`;

  // Step 0: Real-world Welcome + Google Sign-In Screen (skippable, mandatory Grind Q&A follows)
  if (!isEdit && onboardStep === 0) {
    const gSvg = `<svg viewBox="0 0 24 24" width="18" height="18"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.4H12v4.6h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.2 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.3 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.2C.4 8.2 0 10.1 0 12s.4 3.8 1.2 5.4l4-3.1z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.6l4 3.1c1-2.9 3.6-4.9 6.8-4.9z"/></svg>`;
    const hasClientId = !!VT_SHEETS.getEffectiveClientId(S);
    return `<div class="view-enter">
      <div class="onboard-hero">
        <img src="assets/logo.webp" alt="V-Taper Logo">
        <h1>V-Taper Coach</h1>
        <p>Your free AI physique, workout &amp; Indian nutrition companion.</p>
      </div>
      <section class="card">
        <h2 style="text-align:center;margin-bottom:4px">Sign in to save your progress</h2>
        <p style="text-align:center;font-size:13px;color:var(--mute);margin:0">Your data is backed up as a 7-tab Sheet (Excel-compatible) right inside your own Google Drive.</p>
        <div class="welcome-perks">
          <div class="welcome-perk"><span>☁️</span><div><strong>Cloud backup on your Google Drive</strong><br><small>Private <code>drive.file</code> scope — we never see other files.</small></div></div>
          <div class="welcome-perk"><span>✦</span><div><strong>Quick AI Grind Q&amp;A before launch</strong><br><small>Custom calories, split &amp; Indian meals built for your life.</small></div></div>
          <div class="welcome-perk"><span>📱</span><div><strong>100% free &amp; works offline</strong><br><small>No subscriptions, no ads, instant Excel export.</small></div></div>
        </div>
        <button type="button" class="google-btn" data-action="google-signin">${gSvg} Continue with Google</button>
        ${!hasClientId ? `<details style="margin-top:8px;font-size:12px;color:var(--mute)"><summary style="cursor:pointer">Admin: enable Google Login (free 1-time setup)</summary><div class="field" style="margin:8px 0 0"><input id="obClientId" type="text" placeholder="Paste Google OAuth Web Client ID" value="${esc(S.sheets?.oauthClientId || "")}"><button type="button" class="btn-soft btn-sm" style="margin-top:6px" data-action="save-ob-client-id">Save &amp; enable</button></div></details>` : ""}
        <div id="obAuthStatus" style="margin-top:8px"></div>
        <button type="button" class="btn-soft btn-block" style="margin-top:10px" data-action="ob-skip-login">Skip login &amp; start Grind Q&amp;A →</button>
        <button type="button" class="btn-ghost btn-block" style="margin-top:6px" data-action="load-demo">Explore with demo data</button>
      </section>
    </div>`;
  }

  let body = "";
  if (onboardStep === 1) {
    body = `
      ${S.googleUser ? `<div class="acct-pill">${S.googleUser.picture ? `<img src="${esc(S.googleUser.picture)}" alt="">` : ""}<div><strong>Signed in as ${esc(S.googleUser.fullName || S.googleUser.name)}</strong><small>${esc(S.googleUser.email)} · Drive Sheet sync ready</small></div></div>` : ""}
      <div class="field"><label class="field-label" for="obName">Your name</label><input id="obName" type="text" placeholder="e.g., Arjun, Priya, Alex" value="${esc(p.name)}" data-ob="name"></div>
      <div class="two-col">
        <div class="field"><label class="field-label">Sex</label><select data-ob="sex"><option ${p.sex === "Male" ? "selected" : ""}>Male</option><option ${p.sex === "Female" ? "selected" : ""}>Female</option></select></div>
        <div class="field"><label class="field-label">Age</label><input type="number" min="14" max="85" value="${p.age}" data-ob="age"></div>
        <div class="field"><label class="field-label">Height (cm)</label><input type="number" min="120" max="225" value="${p.cm}" data-ob="cm"></div>
        <div class="field"><label class="field-label">Weight (kg)</label><input type="number" step="0.1" value="${p.kg}" data-ob="kg"></div>
      </div>
      <div class="field"><label class="field-label">Target weight (kg)</label><input type="number" step="0.1" value="${p.tw}" data-ob="tw"></div>`;
  } else if (onboardStep === 2) {
    body = `
      <div class="field"><span class="field-label">Goals (multi-select)</span>${chipMulti("goals", VT_GOALS)}</div>
      <div class="field"><span class="field-label">Equipment (combine freely!)</span>${chipMulti("equipment", VT_EQUIPMENT)}</div>
      <div class="two-col">
        <div class="field"><label class="field-label">Experience</label><select data-ob="experience"><option ${p.experience === "Beginner" ? "selected" : ""}>Beginner</option><option ${p.experience === "Intermediate" ? "selected" : ""}>Intermediate</option></select></div>
        <div class="field"><label class="field-label">Days / week</label><select data-ob="days">${[3, 4, 5].map(d => `<option value="${d}" ${Number(p.days) === d ? "selected" : ""}>${d} days</option>`).join("")}</select></div>
      </div>
      <div class="field"><span class="field-label">Pick your AI Coach personality</span>
        <div class="eat-list">${VT_COACH_STYLES.map(c => `<button type="button" class="theme-card ${p.coachStyle === c.id ? "active" : ""}" data-action="pick-ob-coach" data-val="${c.id}"><span style="font-size:20px">${c.icon}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.sub)}</small></div></button>`).join("")}</div>
      </div>`;
  } else if (onboardStep === 3) {
    const t = calculateTargets({ ...p, age: +p.age || 24, cm: +p.cm || 175, kg: +p.kg || 75, days: +p.days || 5 });
    body = `
      <div class="two-col">
        <div class="field"><label class="field-label">Diet</label><select data-ob="diet"><option ${p.diet === "Vegetarian" ? "selected" : ""}>Vegetarian</option><option ${p.diet === "Eggetarian" ? "selected" : ""}>Eggetarian</option><option ${p.diet === "Non-veg" ? "selected" : ""}>Non-veg</option></select></div>
        <div class="field"><label class="field-label">Regional Food Pack</label><select data-ob="region">${VT_REGIONS.map(r => `<option value="${r.id}" ${p.region === r.id ? "selected" : ""}>${r.label}</option>`).join("")}</select></div>
      </div>
      <div class="field"><span class="field-label">Allergies / avoid (multi-select)</span>${chipMulti("allergies", VT_ALLERGIES)}</div>
      <div class="field"><span class="field-label">Choose your theme (change anytime)</span>
        <div class="theme-grid">${VT_THEMES.map(th => `<button type="button" class="theme-card ${S.theme === th.id ? "active" : ""}" data-action="set-theme" data-theme="${th.id}"><span class="theme-swatch" style="background:${th.swatch}"></span><div><strong>${th.name}</strong><small>${th.sub}</small></div></button>`).join("")}</div>
      </div>
      <div class="banner banner-info" style="margin:10px 0 0"><strong>Baseline:</strong> ${t.k} kcal · ${t.p} g protein — next, one quick Grind Q&amp;A tunes it to your schedule!</div>`;
  } else {
    // Step 4: Mandatory Quick Grind Q&A before entering main screen
    const prev = grindPlanPreview;
    body = `
      <div class="grind-box">
        <div>
          <h2 style="margin:0 0 2px">✦ Quick Grind Q&amp;A</h2>
          <small style="color:var(--mute)">Tell your coach about your real schedule so your plan actually fits your day.</small>
        </div>
        <div class="field" style="margin:0"><span class="field-label">1. How long can you work out per session?</span>${chipSingle("duration", grindAnswers.duration, ["25-35 min", "35-45 min", "45-60 min", "Flexible"])}</div>
        <div class="field" style="margin:0"><span class="field-label">2. Any joint pain or injuries?</span>${chipSingle("pain", grindAnswers.pain, ["None", "Knee", "Shoulder", "Wrist / Back"])}</div>
        <div class="field" style="margin:0"><span class="field-label">3. Average sleep per night?</span>${chipSingle("sleep", grindAnswers.sleep, ["<6 hrs", "6-7 hrs", "7-8+ hrs"])}</div>
        <div class="field" style="margin:0">
          <label class="field-label">4. Anything else? (shifts, food dislikes, favorites)</label>
          <div class="row" style="margin:0">
            <button type="button" class="icon-btn" data-action="grind-voice" title="Speak">🎤</button>
            <input id="grindNote" type="text" data-grind-note="1" placeholder="e.g., busy office shifts, love paneer, skip soya" value="${esc(grindAnswers.note || "")}" style="flex:1">
          </div>
        </div>
        <button type="button" class="btn-soft btn-block" data-action="grind-build" ${grindBusy ? "disabled" : ""}>${grindBusy ? "Coach is building your plan…" : (prev ? "↻ Rebuild plan with updates" : "✦ Build My Custom Plan")}</button>
      </div>
      ${prev ? `<div class="banner banner-success" style="margin:12px 0 0;display:grid;gap:4px">
        <strong>Plan Ready (${esc(prev.source)}):</strong>
        <div class="tnum">${prev.plan.targets.k} kcal · P ${prev.plan.targets.p}g · C ${prev.plan.targets.c}g · F ${prev.plan.targets.f}g</div>
        <small>${Object.keys(prev.plan.workouts).length}-day split · ${prev.plan.meals.length} ${esc(prev.region || p.region)} meals${prev.note ? " · " + esc(prev.note) : ""}</small>
      </div>` : `<div id="grindStatus" style="margin-top:8px"></div>`}`;
  }

  return `<div class="view-enter">
    <div class="onboard-hero">
      <img src="assets/logo.webp" alt="V-Taper Logo">
      <h1>${isEdit ? "Update your setup" : (onboardStep === 4 ? "Almost in!" : "Personalize V-Taper")}</h1>
      <p>${onboardStep === 4 ? "Final step: tailor your workout &amp; meals to your real routine." : "100% free forever · Themes, AI Coach, Food Lens &amp; Google Sheets sync."}</p>
      <div class="step-dots">${[1, 2, 3, 4].map(i => `<span class="step-dot ${i === onboardStep ? "active" : i < onboardStep ? "done" : ""}"></span>`).join("")}</div>
    </div>
    <section class="card">
      ${body}
      <div class="row" style="margin-top:16px">
        ${onboardStep > 1 ? `<button type="button" data-action="ob-prev">← Back</button>` : (isEdit ? `<button type="button" data-action="ob-cancel">Cancel</button>` : `<button type="button" data-action="ob-prev">← Back</button>`)}
        <span style="flex:1"></span>
        ${onboardStep < 4 ? `<button type="button" class="btn-primary" data-action="ob-next">Next →</button>` : `<button type="button" class="btn-primary" data-action="ob-finish" ${grindBusy ? "disabled" : ""}>${isEdit ? "Save & rebuild" : "Enter V-Taper →"}</button>`}
      </div>
      ${isEdit && onboardStep === 4 ? `<button type="button" class="btn-ghost btn-block" style="margin-top:6px" data-action="ob-save-only">Save profile only (keep current plan)</button>` : ""}
    </section>
  </div>`;
}

function renderToday() {
  const T = S.plan.targets, eaten = dayEaten(activeDay), rec = getDayRec(activeDay);
  const pct = Math.min(1, T.k > 0 ? eaten[0] / T.k : 0), r = 40, circ = 2 * Math.PI * r;
  const remK = Math.round(T.k - eaten[0]), remP = Math.round(T.p - eaten[1]);
  const wk = weekInfo(), isToday = activeDay === isoDate();
  const { w } = currentWorkout(activeDay);

  const dots = [];
  for (let i = -6; i <= 0; i++) {
    const ds = addDays(activeDay, i), dr = S.days[ds];
    const lbl = new Date(ds + "T12:00:00").toLocaleDateString(undefined, { weekday: "narrow" });
    const cnt = dr ? Object.values(dr.mealChecks || {}).filter(Boolean).length : 0;
    dots.push(`<button class="week-dot ${cnt >= S.plan.meals.length ? "done" : cnt > 0 ? "partial" : ""} ${ds === activeDay ? "active" : ""}" data-action="jump-date" data-date="${ds}">${lbl}<i></i></button>`);
  }

  // Fasting calculation
  const f = S.fasting || { active: false, targetHours: 16 };
  let fPct = 0, fTxt = "Ready to start fast";
  if (f.active && f.startIso) {
    const hrs = (Date.now() - Date.parse(f.startIso)) / 36e5;
    fPct = Math.min(100, (hrs / (f.targetHours || 16)) * 100);
    fTxt = `${hrs.toFixed(1)} / ${f.targetHours || 16} h fasted`;
  }

  const mealsHtml = S.plan.meals.map((m, i) => {
    const whole = !!rec.mealChecks[i], mt = mealMac(i, activeDay, false);
    return `<div class="meal-swipe" data-swipe-meal="${i}">
      <div class="meal-block">
        <div class="meal-top">
          <input type="checkbox" class="check-box" data-meal-check="${i}" ${whole ? "checked" : ""} aria-label="Mark ${esc(m.name)} eaten">
          <div class="meal-title-col">
            <div class="meal-title ${whole ? "done" : ""}" style="justify-content:space-between"><span>${esc(m.name)} <span class="mute" style="font-size:11.5px;font-weight:500">${esc(m.time || "")}</span></span><button class="chip-btn" style="min-height:22px;padding:2px 7px;font-size:10.5px" data-action="toggle-meal-swaps" data-idx="${i}">${expandedSwaps.has(i) ? "Hide" : "⇄ Swap"}</button></div>
            <div class="meal-macros tnum">${Math.round(mt[0])} kcal · P ${Math.round(mt[1])}g · C ${Math.round(mt[2])}g · F ${Math.round(mt[3])}g</div>
          </div>
        </div>
        <div class="meal-items">${m.items.map((_, j) => {
          const fn = effFood(i, j), q = effQty(i, j), unit = getFood(fn).unit || "g";
          const iDone = whole || !!rec.itemChecks[`${i}-${j}`], swapped = !!rec.swaps[`${i}-${j}`];
          const sw = (getFood(m.items[j].f).swaps || []).filter(x => x !== fn);
          return `<div><div class="food-line">
            <input type="checkbox" class="check-box" data-item-check="${i}-${j}" ${iDone ? "checked" : ""}>
            <span class="food-line-name ${iDone ? "done" : ""}">${esc(fn)}</span>
            <input type="number" step="any" min="0" inputmode="decimal" class="qty-pill tnum" data-day-qty="${i}-${j}" value="${q}">
            <span class="qty-unit">${unit}</span>
          </div>${(expandedSwaps.has(i) || swapped) && sw.length ? `<div class="swap-chips">${sw.slice(0, 2).map(x => `<button class="chip-btn" data-action="swap-food" data-key="${i}-${j}" data-food="${esc(x)}">⇄ ${esc(x)}</button>`).join("")}${swapped ? `<button class="chip-btn" data-action="swap-food" data-key="${i}-${j}" data-food="">↺ Reset</button>` : ""}</div>` : ""}</div>`;
        }).join("")}</div>
      </div>
    </div>`;
  }).join("");

  const lastKg = getLastLog("kg"), lastWaist = getLastLog("waist");

  return `<div class="view-enter desk-grid">
    <div class="desk-col">
      <section class="hero-card">
        <div class="date-bar">
          <button class="date-nav-btn" data-action="jump-date" data-date="${addDays(activeDay, -1)}">‹</button>
          <input type="date" id="datePicker" value="${activeDay}">
          <button class="date-nav-btn" data-action="jump-date" data-date="${addDays(activeDay, 1)}">›</button>
          ${!isToday ? `<button class="today-jump" data-action="jump-date" data-date="${isoDate()}">Today</button>` : ""}
        </div>
        <div class="hero-main">
          <div class="kcal-ring">
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="9"/>
              <circle class="ring-arc" cx="50" cy="50" r="${r}" fill="none" stroke="var(--ring-fill)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - pct)}"/>
            </svg>
            <div class="kcal-ring-center"><strong class="tnum">${Math.round(pct * 100)}%</strong><span>kcal</span></div>
          </div>
          <div class="hero-stats">
            <div class="hero-headline tnum">${Math.round(eaten[0])} <span style="font-size:13.5px;opacity:.8">/ ${T.k}</span></div>
            <div class="hero-sub tnum">${remK >= 0 ? `${remK} kcal left` : `${Math.abs(remK)} over`} · ${remP >= 0 ? `${remP}g P left` : "Protein hit ✓"}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <span class="badge" style="background:rgba(255,255,255,.16);color:#fff">Wk ${wk.cycle}/8${wk.deload ? " Deload" : ""}</span>
              ${w ? `<span class="badge" style="background:rgba(255,255,255,.2);color:#fff">${esc(w.title)}</span>` : `<span class="badge" style="background:rgba(255,255,255,.14);color:#fff">Rest day</span>`}
            </div>
          </div>
        </div>
        <div class="macro-grid">
          ${[["Protein", eaten[1], T.p, true], ["Carbs", eaten[2], T.c || 200, false], ["Fat", eaten[3], T.f || 55, false], ["Fibre", eaten[4], T.fib || 28, false]].map(([lbl, v, tg, p]) =>
            `<div class="macro-cell"><span>${lbl}</span><strong class="tnum">${Math.round(v)}/${tg}g</strong><div class="macro-bar ${p ? "protein" : ""}"><i style="width:${Math.min(100, tg > 0 ? (v / tg) * 100 : 0)}%"></i></div></div>`).join("")}
        </div>
        <div class="week-strip">${dots.join("")}</div>
      </section>

      <div class="quick-actions-grid">
        <button class="qa-tile" data-action="open-lens"><span class="qa-ico">📷</span><span>Food Lens</span></button>
        <button class="qa-tile" data-action="open-voice-log"><span class="qa-ico">🎤</span><span>Voice Log</span></button>
        <button class="qa-tile" data-action="goto-workout"><span class="qa-ico">🏋️</span><span>${w ? "Workout" : "Rest"}</span></button>
      </div>

      <section class="card">
        <div class="card-head"><div><h2>Hydration &amp; Supplements</h2><span class="card-head-sub">${rec.water || 0}/10 glasses water</span></div></div>
        <div class="chip-grid" style="margin-bottom:10px">${Array.from({ length: 10 }, (_, i) => `<button class="chip-btn ${i < (rec.water || 0) ? "active" : ""}" style="min-width:28px;padding:4px 0" data-action="set-water" data-val="${i + 1}">${i + 1}</button>`).join("")}</div>
        <div class="chip-grid">${VT_SUPPLEMENTS.map(sp => `<button class="select-chip ${rec.supps[sp.id] ? "selected" : ""}" data-action="toggle-supp" data-id="${sp.id}">${sp.icon} ${esc(sp.short || sp.name.split(" ")[0])}</button>`).join("")}</div>
      </section>

      <section class="card">
        <div class="card-head">
          <div><h2>Fasting Window (${f.targetHours || 16}:8)</h2><span class="card-head-sub">${fTxt}</span></div>
          <button class="btn-sm ${f.active ? "btn-danger" : "btn-soft"}" data-action="toggle-fast">${f.active ? "End fast" : "Start fast"}</button>
        </div>
        <div class="fast-bar"><i style="width:${fPct}%"></i></div>
      </section>
      <section class="card">
        <h2>Daily Log <small style="display:inline;font-weight:500">· autosaves</small></h2>
        <div class="log-grid" style="margin-top:8px">
          <div class="log-field"><label>Weight (${S.units === "imperial" ? "lb" : "kg"}) ${lastKg ? `<span>${lastKg.value}</span>` : ""}</label><input type="number" step="0.1" inputmode="decimal" data-log="kg" placeholder="${lastKg?.value || "75"}" value="${esc(rec.kg)}"></div>
          <div class="log-field"><label>Waist (cm) ${lastWaist ? `<span>${lastWaist.value}</span>` : ""}</label><input type="number" step="0.1" inputmode="decimal" data-log="waist" placeholder="${lastWaist?.value || "84"}" value="${esc(rec.waist)}"></div>
          <div class="log-field"><label>Steps</label><div class="log-field-row"><input id="logSteps" type="number" inputmode="numeric" data-log="steps" placeholder="8000" value="${esc(rec.steps)}"><button class="log-step-btn" data-action="bump-steps" data-delta="500">+500</button></div></div>
          <div class="log-field"><label>Sleep (h)</label><input type="number" step="0.1" inputmode="decimal" data-log="sleep" placeholder="7.5" value="${esc(rec.sleep)}"></div>
        </div>
        <div class="field" style="margin-bottom:0"><input type="text" data-log="note" placeholder="Quick note (energy, soreness, cheat meal…)" value="${esc(rec.note)}"></div>
      </section>
    </div>

    <div class="desk-col">
      <section class="card">
        <div class="card-head">
          <div><h2>Meals</h2><span class="card-head-sub">Swipe right on a meal to tick eaten</span></div>
          <div style="display:flex;gap:5px">
            <button class="chip-btn" data-action="open-leftover">What to eat?</button>
            <button class="btn-soft btn-sm" data-action="open-extra">+ Extra</button>
          </div>
        </div>
        ${mealsHtml}
        ${rec.extras.length ? `<div style="margin-top:8px"><small style="font-weight:700;text-transform:uppercase">Extras</small>${rec.extras.map((ex, idx) => `<div class="extra-row"><div><strong>${esc(ex.name)}</strong><small class="tnum"> · ${Math.round(ex.kcal)} kcal · P ${Math.round(ex.p)}g</small></div><button class="icon-btn icon-btn-sm" data-action="del-extra" data-idx="${idx}">✕</button></div>`).join("")}</div>` : ""}
      </section>
    </div>
  </div>`;
}

function renderWorkoutCards(rec, w, wk, compact = false) {
  if (!w) return `<div class="banner banner-info" style="margin:6px 0">Rest &amp; recovery day! Take a light walk, stretch, and hit protein.</div>`;
  return w.items.map((ex, idx) => {
    const info = findExercise(ex.id, S.customExercises);
    const setCount = wk.deload ? Math.max(1, Math.ceil(ex.sets / 2)) : ex.sets;
    const saved = rec.exLogs[ex.id] || [];
    const last = getLastEx(ex.id);
    const pr = isPR(ex.id, ex.reps);
    const displayName = S.workoutMode === "home" && info?.homeAlt ? info.homeAlt : S.workoutMode === "gym" && info?.gymAlt ? info.gymAlt : ex.name;

    const rows = Array.from({ length: setCount }, (_, s) => {
      const cur = saved[s] || { reps: "", load: "", done: false };
      const prev = last?.sets?.[s];
      return `<div class="set-row ${cur.done ? "done" : ""}">
        <span class="set-num">S${s + 1}</span>
        <input type="text" class="set-input tnum" placeholder="${prev?.reps ? `Last ${prev.reps}` : ex.reps}" value="${esc(cur.reps)}" data-set-field="reps" data-ex="${ex.id}" data-s="${s}">
        <input type="text" class="set-input" placeholder="${prev?.load ? esc(prev.load) : "Band/kg"}" value="${esc(cur.load)}" data-set-field="load" data-ex="${ex.id}" data-s="${s}">
        <input type="checkbox" class="check-box" ${cur.done ? "checked" : ""} data-set-done="${ex.id}" data-s="${s}" data-rest="${ex.restSec || 75}" style="width:20px;height:20px;margin:auto">
      </div>`;
    }).join("");

    return `<div class="exercise-block">
      <div class="ex-top">
        ${(info?.demoFrames?.[0] || info?.img) ? `<img src="${info.demoFrames?.[0] || info.img}" alt="${esc(displayName)}" class="ex-thumb" loading="lazy">` : ""}
        <div class="ex-info">
          <div class="ex-name">
            ${ex.vtaper ? `<span class="badge badge-amber">★ V-Taper</span>` : ""}
            ${ex.superset ? `<span class="badge badge-sky">SS-${ex.superset}</span>` : ""}
            <span>${esc(displayName)}</span>
            ${pr ? `<span class="badge badge-acc">🔥 PR</span>` : ""}
          </div>
          <div class="ex-meta">${setCount}×${esc(ex.reps)}${ex.tempo ? ` · Tempo ${esc(ex.tempo)}` : ""}${ex.restSec ? ` · ${ex.restSec}s` : ""}</div>
          ${last ? `<div class="ex-last">Last (${fmtShort(last.date)}): ${last.sets.map(x => x.reps || "–").join(", ")}${last.sets[0]?.load ? " @ " + esc(last.sets[0].load) : ""}</div>` : ""}
        </div>
        <div style="display:flex;flex-direction:column;gap:4px">
          <button class="btn-soft btn-sm" data-action="open-guide" data-ex="${ex.id}" data-label="${esc(displayName)}">Form</button>
          ${!compact ? `<button class="chip-btn" data-action="swap-exercise" data-idx="${idx}">⇄ Swap</button>` : ""}
        </div>
      </div>
      <div class="sets-table">${rows}</div>
    </div>`;
  }).join("");
}

function renderWorkoutTab() {
  const rec = getDayRec(activeDay), wk = weekInfo(), { dow, w } = currentWorkout(activeDay);
  const wOpts = Object.entries(S.plan.workouts || {}).map(([d, x]) => `<option value="${d}" ${Number(d) === dow ? "selected" : ""}>${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d]}: ${esc(x.title)}</option>`).join("") + `<option value="-1" ${!w ? "selected" : ""}>Rest day</option>`;
  const musicMeta = parseMusicMeta(S.music);

  return `<div class="view-enter desk-grid desk-grid-wide">
    <div class="desk-col">
      <section class="card">
        <div class="card-head">
          <div>
            <h2>${w ? esc(w.title) : "Rest day"}</h2>
            <span class="card-head-sub">Week ${wk.cycle}/8${wk.deload ? " · Deload (half sets)" : " · Beat last session!"}</span>
          </div>
          ${w ? `<button class="btn-primary btn-sm" data-action="start-active-workout">▶ Focus Mode</button>` : ""}
        </div>
        <div class="row row-wrap" style="margin:0 0 10px">
          <select data-action-select="swap-workout" style="flex:1;min-width:150px;padding:6px 9px;font-size:12.5px">${wOpts}</select>
          <div style="display:flex;gap:4px">
            ${[["auto", "Plan"], ["gym", "Gym"], ["home", "Home"]].map(([m, l]) => `<button class="chip-btn ${S.workoutMode === m ? "active" : ""}" data-action="set-wmode" data-mode="${m}">${l}</button>`).join("")}
          </div>
        </div>
        <div class="music-strip">
          <div class="music-strip-info">🎵 ${esc(musicMeta.label)} · ${esc(S.music?.playlistName || "Workout Mix")}</div>
          <div class="music-strip-actions">
            <button class="chip-btn" data-action="launch-music">Open ↗</button>
            <button class="chip-btn" data-action="open-music">${musicMeta.ytEmbed || musicMeta.spotifyEmbed ? "Play" : "Embed"}</button>
          </div>
        </div>
        ${renderWorkoutCards(rec, w, wk, false)}
        <button class="btn-soft btn-block btn-sm" style="margin-top:10px" data-action="open-custom-ex">+ Add Custom Exercise</button>
      </section>
    </div>

    <div class="desk-col desk-sticky">
      <section class="card" style="margin-bottom:0">
        <div class="card-head"><h2>Exercise Visual Library</h2><span class="mute">${VT_EXERCISES.length + (S.customExercises || []).length} form demos</span></div>
        <div class="ex-lib-grid">
          ${[...VT_EXERCISES, ...(S.customExercises || [])].map(ex => `<button class="ex-lib-card" data-action="open-guide" data-ex="${ex.id}">
            ${(ex.demoFrames?.[0] || ex.img) ? `<img src="${ex.demoFrames?.[0] || ex.img}" alt="${esc(ex.name)}" class="ex-lib-img" loading="lazy">` : `<div class="ex-lib-placeholder">${esc(ex.name[0])}</div>`}
            <div class="ex-lib-body"><strong>${ex.vtaper ? "★ " : ""}${esc(ex.name)}</strong><small>${esc(ex.muscle)}</small></div>
          </button>`).join("")}
        </div>
      </section>
    </div>
  </div>`;
}

function renderFoodTab() {
  const tot = dayPlanTot(), T = S.plan.targets, diet = S.profile?.diet || "Vegetarian";
  const dg = VT_DIET_GUIDE[diet] || VT_DIET_GUIDE.Vegetarian;
  return `<div class="view-enter desk-grid">
    <div class="desk-span-2">
      <section class="card">
        <div class="card-head">
          <div><h2>Baseline Meal Plan</h2><span class="card-head-sub">Default daily plan · edits never alter past history</span></div>
          <button class="btn-soft btn-sm" data-action="open-add-food">+ Food</button>
        </div>
        <div class="stats-grid" style="margin-bottom:10px">
          <div class="stat-tile"><strong id="fpKcal">${Math.round(tot[0])}</strong><span>of ${T.k} kcal</span></div>
          <div class="stat-tile"><strong id="fpProt">${Math.round(tot[1])}g</strong><span>of ${T.p}g P</span></div>
          <div class="stat-tile"><strong id="fpCarb">${Math.round(tot[2])}g</strong><span>carbs</span></div>
        </div>
        <div class="row row-wrap" style="margin:0;gap:8px">
          <small style="font-weight:700;flex:none">Regional Indian Preset:</small>
          <div class="chip-grid">${VT_REGIONS.map(r => `<button class="chip-btn ${S.profile?.region === r.id ? "active" : ""}" data-action="switch-region" data-region="${r.id}">${r.label}</button>`).join("")}</div>
        </div>
      </section>
    </div>

    ${S.plan.meals.map((m, i) => {
      const mt = m.items.reduce((a, it) => a.map((v, k) => v + foodMac(it.f, it.q)[k]), [0, 0, 0, 0, 0]);
      return `<section class="card"><div class="card-head"><div><h2>${esc(m.name)}</h2><span class="card-head-sub" id="mealSum-${i}">${Math.round(mt[0])} kcal · P ${Math.round(mt[1])}g · C ${Math.round(mt[2])}g · F ${Math.round(mt[3])}g</span></div></div>
        ${m.items.map((it, j) => `<div class="row"><span>${esc(it.f)} <small style="display:inline">(${getFood(it.f).unit || "g"})</small></span><input type="number" step="any" min="0" inputmode="decimal" class="tnum" style="width:94px" data-base-qty="${i}-${j}" value="${it.q}"></div>`).join("")}</section>`;
    }).join("")}

    <div class="desk-span-2">
      <section class="card">
        <h2>What to Eat — ${esc(diet)}</h2>
        <p class="mute" style="margin-bottom:10px">${esc(dg.tip)}</p>
        <div class="eat-split">
          <div>
            <h3 style="margin:0 0 8px;color:var(--acc)">Eat More Of</h3>
            <div class="eat-list">${dg.eatMore.map(it => `<div class="eat-item"><span class="eat-icon">${it.icon}</span><div><strong>${esc(it.title)}</strong><small>${esc(it.sub)}</small></div></div>`).join("")}</div>
          </div>
          <div>
            <h3 style="margin:0 0 8px;color:var(--coral)">Limit / Watch Out</h3>
            <div class="eat-list">${dg.limit.map(it => `<div class="eat-item"><span class="eat-icon">${it.icon}</span><div><strong>${esc(it.title)}</strong><small>${esc(it.sub)}</small></div></div>`).join("")}</div>
          </div>
        </div>
      </section>
    </div>
  </div>`;
}

function renderProgressTab() {
  const cutoff = progressRange > 0 ? addDays(isoDate(), -progressRange + 1) : "0000-01-01";
  const all = Object.keys(S.days).sort(), inR = all.filter(d => d >= cutoff);
  const kgPts = inR.filter(d => Number(S.days[d].kg) > 0).map(d => ({ d, v: Number(S.days[d].kg) }));
  const waistPts = inR.filter(d => Number(S.days[d].waist) > 0).map(d => ({ d, v: Number(S.days[d].waist) }));
  const avgKg = kgPts.map(pt => {
    const t = Date.parse(pt.d + "T12:00:00");
    const win = kgPts.filter(p => t - Date.parse(p.d + "T12:00:00") <= 6 * 864e5 && Date.parse(p.d + "T12:00:00") <= t);
    return { d: pt.d, v: +(win.reduce((a, b) => a + b.v, 0) / win.length).toFixed(2) };
  });

  const lastW = waistPts.at(-1)?.v;
  const lastSh = all.filter(d => Number(S.days[d].shoulder) > 0).map(d => Number(S.days[d].shoulder)).at(-1);
  const ratio = lastSh && lastW ? +(lastSh / lastW).toFixed(2) : null;
  const gaugePct = ratio ? Math.min(100, Math.max(4, ((ratio - 1.05) / (1.7 - 1.05)) * 100)) : 50;

  const sliceAvg = (startAgo, field) => {
    const arr = [];
    for (let i = startAgo; i < startAgo + 7; i++) { const r = S.days[addDays(isoDate(), -i)]; if (r && Number(r[field]) > 0) arr.push(Number(r[field])); }
    return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  };
  const thisKg = sliceAvg(0, "kg"), prevKg = sliceAvg(7, "kg");
  const wkDiff = thisKg && prevKg ? (thisKg - prevKg).toFixed(2) : null;
  const avgSteps = sliceAvg(0, "steps"), avgSleep = sliceAvg(0, "sleep");

  const liftOpts = Object.values(S.plan.workouts || {}).flatMap(w => w.items).filter((ex, idx, arr) => arr.findIndex(x => x.id === ex.id) === idx);
  if (!selectedLiftId && liftOpts.length) selectedLiftId = liftOpts[0].id;
  const liftPts = selectedLiftId ? inR.filter(d => S.days[d]?.exLogs?.[selectedLiftId]?.some(s => s.done && Number(s.reps) > 0)).map(d => ({
    d, v: S.days[d].exLogs[selectedLiftId].filter(s => s.done).reduce((a, s) => a + (Number(s.reps) || 0), 0)
  })) : [];

  const photos = S.photos || [];
  const compareHtml = photos.length >= 2 ? `
    <div class="photo-compare" id="photoCompare">
      <img src="${photos[0].data}" alt="Before photo">
      <div class="photo-after-wrap" id="photoAfterWrap" style="width:${compareSlider}%"><img src="${photos.at(-1).data}" alt="Latest photo"></div>
      <div class="photo-slider-line" id="photoSliderLine" style="left:${compareSlider}%"></div>
      <span class="photo-label" style="left:10px">${fmtShort(photos[0].date)}</span>
      <span class="photo-label" style="right:10px">${fmtShort(photos.at(-1).date)}</span>
      <input type="range" min="0" max="100" value="${compareSlider}" id="compareRange" aria-label="Before and after comparison slider">
    </div>` : `<div class="mute" style="padding:8px 0">Add 2 local progress photos to unlock the interactive Before / After slider (stored 100% on your device).</div>`;

  const curRec = getDayRec(activeDay);
  return `<div class="view-enter desk-grid">
    <section class="card">
      <div class="card-head">
        <div><h2>Weekly Check-In</h2><span class="card-head-sub">Last 7 days vs previous week</span></div>
        <div style="display:flex;gap:4px">${[14, 30, 90, 0].map(r => `<button class="chip-btn ${progressRange === r ? "active" : ""}" data-action="set-range" data-range="${r}">${r === 0 ? "All" : r + "D"}</button>`).join("")}</div>
      </div>
      <div class="stats-grid">
        <div class="stat-tile"><strong>${thisKg ? VT_UI.fmtWeight(thisKg, S.units) : "–"}</strong><span>${wkDiff ? `${wkDiff > 0 ? "+" : ""}${wkDiff} kg/wk` : "7d avg"}</span></div>
        <div class="stat-tile"><strong>${avgSteps ? Math.round(avgSteps).toLocaleString() : "–"}</strong><span>Avg steps</span></div>
        <div class="stat-tile"><strong>${avgSleep ? avgSleep.toFixed(1) + "h" : "–"}</strong><span>Avg sleep</span></div>
      </div>
      <div style="margin-top:8px">
        <div class="row" style="margin:0"><span style="font-size:12.5px;font-weight:700">V-Taper Ratio (Shoulder ÷ Waist)</span><strong class="tnum" style="color:var(--acc)">${ratio ? `${ratio}×` : "Log below"}</strong></div>
        <div class="gauge-track"><div class="gauge-marker" style="left:${gaugePct}%"></div></div>
        <div class="row" style="margin:0;font-size:10.5px;color:var(--mute)"><span>1.1</span><span>Athletic 1.4</span><span style="flex:none">Golden 1.6</span></div>
      </div>
    </section>

    <section class="card">
      <h2>Waist &amp; V-Taper Measurements</h2>
      ${VT_UI.lineChart(waistPts, { color: "var(--sky)", label: "Waist trend", empty: "Log waist on Today to track V-Taper tightness." })}
      <div class="two-col" style="margin-top:8px">
        <div class="field" style="margin:0"><label class="field-label">Shoulder (cm)</label><input type="number" step="0.1" data-log="shoulder" value="${esc(curRec.shoulder || "")}" placeholder="e.g. 114"></div>
        <div class="field" style="margin:0"><label class="field-label">Chest (cm)</label><input type="number" step="0.1" data-log="chest" value="${esc(curRec.chest || "")}" placeholder="e.g. 98"></div>
      </div>
    </section>

    <section class="card">
      <h2>Weight Trend &amp; 7-Day Average</h2>
      ${VT_UI.lineChart(kgPts, { avg: avgKg, goal: Number(S.profile?.tw) || null, label: "Weight trend" })}
    </section>

    <section class="card">
      <h2>Lift Progression</h2>
      <select data-action-select="pick-lift" style="margin:6px 0;padding:7px 10px;font-size:13px">${liftOpts.map(ex => `<option value="${ex.id}" ${ex.id === selectedLiftId ? "selected" : ""}>${esc(ex.name)}</option>`).join("")}</select>
      ${VT_UI.lineChart(liftPts, { color: "var(--amber)", label: "Lift reps trend" })}
    </section>

    <section class="card">
      <div class="card-head"><div><h2>Progress Photos</h2><span class="card-head-sub">${photos.length} saved locally (private)</span></div><label class="btn-soft btn-sm" style="cursor:pointer">+ Photo<input type="file" id="photoInput" accept="image/*" hidden></label></div>
      ${compareHtml}
    </section>

    <section class="card">
      <div class="card-head"><h2>History</h2><span class="mute">${all.length} days · scroll / tap to edit</span></div>
      <div class="history-scroll">
        ${all.slice().reverse().slice(0, 45).map(ds => {
          const dr = S.days[ds], mc = Object.values(dr.mealChecks || {}).filter(Boolean).length;
          return `<button class="history-row" data-action="open-history-day" data-date="${ds}"><div><div class="history-date">${ds}</div><div class="history-sub tnum">${VT_UI.fmtWeight(dr.kg, S.units)} · waist ${VT_UI.fmtLen(dr.waist, S.units)} · ${dr.steps ? Number(dr.steps).toLocaleString() + " steps" : "–"}</div></div><span class="badge badge-mute">${mc}/${S.plan.meals.length} meals</span></button>`;
        }).join("")}
      </div>
    </section>
  </div>`;
}

function renderMeTab() {
  const P = S.profile || {}, T = S.plan.targets, sh = S.sheets || {}, rem = S.reminders || {}, cfg = S.aiConfig || {}, m = S.music || {};
  const musicMeta = parseMusicMeta(m);
  return `<div class="view-enter desk-grid">
    <div class="desk-col">
      <section class="card">
        <div class="card-head">
          <div><h2>${esc(P.name || "Athlete")}</h2><span class="card-head-sub">${esc((P.goals || []).join(", "))} · ${esc((P.equipment || []).join(" + "))}</span></div>
          <button class="btn-soft btn-sm" data-action="edit-profile">Edit</button>
        </div>
        <div class="row" style="margin:6px 0 0"><span class="mute">Units</span><div style="display:flex;gap:4px"><button class="chip-btn ${S.units === "metric" ? "active" : ""}" data-action="set-units" data-units="metric">kg / cm</button><button class="chip-btn ${S.units === "imperial" ? "active" : ""}" data-action="set-units" data-units="imperial">lb / in</button></div></div>
      </section>

      <section class="card">
        <h2>Live Theme Switcher (4 Themes)</h2>
        <div class="theme-grid" style="margin-top:8px">${VT_THEMES.map(th => `<button class="theme-card ${S.theme === th.id ? "active" : ""}" data-action="set-theme" data-theme="${th.id}"><span class="theme-swatch" style="background:${th.swatch}"></span><div><strong>${th.name}</strong><small>${th.sub}</small></div></button>`).join("")}</div>
      </section>

      <section class="card" id="aiSettingsCard">
        <div class="card-head">
          <h2>AI Coach &amp; Gemini API</h2>
          <span class="badge ${VT_AI.getMode(S).id === "offline" ? "badge-mute" : "badge-acc"}" id="aiModeBadge">${esc(VT_AI.getMode(S).label)}</span>
        </div>
        <div class="eat-list" style="margin:8px 0">${VT_COACH_STYLES.map(c => `<button class="theme-card ${P.coachStyle === c.id ? "active" : ""}" data-action="set-coach-style" data-val="${c.id}"><span style="font-size:19px">${c.icon}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.sub)}</small></div></button>`).join("")}</div>
        <div class="two-col">
          <div class="field" style="margin:0"><label class="field-label">Gemini Model</label><select id="cfgModel"><option value="gemini-3.5-flash-lite" ${VT_AI.getModel(S) === "gemini-3.5-flash-lite" ? "selected" : ""}>gemini-3.5-flash-lite (Fast · Free)</option><option value="gemini-4-hydrogen" ${VT_AI.getModel(S) === "gemini-4-hydrogen" ? "selected" : ""}>gemini-4-hydrogen (Smart · Free)</option></select></div>
          <div class="field" style="margin:0"><label class="field-label">Spring Boot URL (optional)</label><input id="cfgBackend" type="url" placeholder="https://api.example.com" value="${esc(cfg.backendUrl || "")}"></div>
        </div>
        <div class="field"><label class="field-label">Free Google AI Studio Key (browser-only) · <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Get free key ↗</a></label><input id="cfgGemini" type="password" placeholder="AQ.… or AIza… (never uploaded to GitHub or any server)" value="${esc(cfg.geminiKey || "")}"><span class="field-hint">Stored only in this browser's IndexedDB. Leave blank if using your Spring Boot backend.</span></div>
        <div class="row row-wrap" style="margin:0"><button class="btn-primary btn-sm" data-action="save-ai-cfg">Save AI config</button><button class="btn-soft btn-sm" data-action="test-ai">Test connection</button><button class="btn-sm" data-action="open-coach">Open AI Coach</button></div>
        <div id="aiTestStatus" style="margin-top:8px"></div>
      </section>
    </div>

    <div class="desk-col">
      <section class="card" id="musicSettingsCard">
        <div class="card-head">
          <h2>Workout Music Companion</h2>
          <span class="badge badge-acc">Active: ${esc(musicMeta.label)}</span>
        </div>
        <div class="two-col" style="margin-top:6px">
          <div class="field" style="margin:0"><label class="field-label">Preferred App</label><select id="musApp"><option value="spotify" ${musicMeta.app === "spotify" ? "selected" : ""}>Spotify</option><option value="ytmusic" ${musicMeta.app === "ytmusic" || musicMeta.app === "youtube" ? "selected" : ""}>YouTube Music</option><option value="apple" ${musicMeta.app === "apple" ? "selected" : ""}>Apple Music</option></select></div>
          <div class="field" style="margin:0"><label class="field-label">Playlist Label</label><input id="musName" type="text" value="${esc(m.playlistName || "Gym Mix")}"></div>
        </div>
        <div class="field"><label class="field-label">Spotify or Apple Music Link (optional)</label><input id="musUrl" type="url" placeholder="https://open.spotify.com/playlist/..." value="${esc(m.url || "")}"></div>
        <div class="field"><label class="field-label">YouTube / YouTube Music Song or Playlist Link</label><input id="musYt" type="url" placeholder="https://music.youtube.com/watch?v=... or playlist?list=..." value="${esc(m.ytUrl || "")}"><span class="field-hint">Auto-detects YouTube Music, Spotify, or Apple Music from the link you paste. Single songs play directly even if the link includes a Mix/Radio parameter!</span></div>
        <div class="row" style="margin:0"><button class="btn-primary btn-sm" data-action="save-music">Save music</button><button class="btn-soft btn-sm" data-action="open-music">Test player</button></div>
      </section>

      <section class="card">
        <div class="card-head">
          <h2>Google Sheets Sync &amp; Excel</h2>
          <span class="badge ${sh.connected ? "badge-acc" : ""}">${sh.connected ? "Synced ✓" : "Free OAuth / .xlsx"}</span>
        </div>
        ${S.googleUser ? `<div class="acct-pill">${S.googleUser.picture ? `<img src="${esc(S.googleUser.picture)}" alt="">` : ""}<div style="flex:1"><strong>${esc(S.googleUser.fullName || S.googleUser.name)}</strong><small>${esc(S.googleUser.email)}</small></div><button class="btn-sm" data-action="google-signout">Sign out</button></div>` : ""}
        <small>7-tab schema: <code>Profile · MealPlan · WorkoutPlan · DailyLog · SetLogs · Measurements · AIHistory</code></small>
        <div class="field" style="margin-top:8px">
          <label class="field-label">Google OAuth Client ID (optional, free · <code>drive.file</code> scope)</label>
          <input id="cfgOauthClient" type="text" placeholder="123456789-abc….apps.googleusercontent.com" value="${esc(sh.oauthClientId || window.VT_CONFIG?.googleClientId || "")}">
          <span class="field-hint">Only accesses the tracker Sheet V-Taper creates — never reads your other Drive files.</span>
        </div>
        <div class="row row-wrap" style="margin-top:8px">
          <button class="btn-primary btn-sm" data-action="sync-sheets">${S.googleUser ? "Sync Now" : "Sign in & Sync Sheet"}</button>
          <button class="btn-soft btn-sm" data-action="save-sheets-cfg">Save Client ID</button>
          <button class="btn-soft btn-sm" data-action="export-xlsx">Export Excel (.xlsx)</button>
          ${sh.sheetUrl ? `<a href="${esc(sh.sheetUrl)}" target="_blank" rel="noopener"><button class="btn-sm">Open Sheet ↗</button></a>` : ""}
        </div>
        <div id="sheetsStatus" style="margin-top:6px">${sh.lastSync ? `<small>Last synced: ${new Date(sh.lastSync).toLocaleString()}</small>` : ""}</div>
        <details style="margin-top:8px;font-size:12px;color:var(--mute)">
          <summary style="cursor:pointer;font-weight:600">3-step free setup (no billing)</summary>
          <ol style="margin:6px 0 0 18px;padding:0;display:grid;gap:4px">
            <li>Open <a href="https://console.cloud.google.com/apis/library/sheets.googleapis.com" target="_blank" rel="noopener">Google Cloud Console</a>, create a project &amp; enable <b>Google Sheets API</b>.</li>
            <li>In <b>APIs &amp; Services → Credentials</b>, create an <b>OAuth Client ID → Web application</b> and add <code>${esc(location.origin)}</code> under <i>Authorized JavaScript origins</i>.</li>
            <li>Add your Gmail as a <i>Test user</i> in <b>OAuth consent screen</b>, paste the Client ID above (or in <code>js/config.js</code> for everyone), and click <b>Sync</b>.</li>
          </ol>
        </details>
      </section>

      <section class="card">
        <h2>Meal &amp; Water Reminders</h2>
        <div class="two-col" style="margin-top:6px">${S.plan.meals.map(ml => `<div class="field" style="margin:0"><label class="field-label">${esc(ml.name)}</label><input type="time" data-rem-meal="${esc(ml.name)}" value="${esc(rem.meals?.[ml.name] || "12:00")}"></div>`).join("")}</div>
        <div class="row" style="margin-top:10px"><button class="btn-soft btn-sm" data-action="enable-notifs">${rem.enabled ? "Notifications ON ✓" : "Enable browser alerts"}</button></div>
      </section>

      <section class="card">
        <h2>Daily Targets &amp; Backup</h2>
        <div class="two-col" style="margin-top:6px">
          <div class="field" style="margin:0"><label class="field-label">Calories</label><input type="number" data-target="k" value="${T.k}"></div>
          <div class="field" style="margin:0"><label class="field-label">Protein (g)</label><input type="number" data-target="p" value="${T.p}"></div>
        </div>
        <div class="row row-wrap" style="margin-top:10px">
          <button class="btn-primary btn-sm" data-action="save-targets">Save targets</button>
          ${S.prevPlan ? `<button class="btn-soft btn-sm" data-action="restore-prev-plan">Undo AI plan</button>` : ""}
          <button class="btn-sm" data-action="backup-file">Download JSON</button>
          <button class="btn-soft btn-sm" data-action="load-demo">Load demo</button>
          <button class="btn-danger btn-sm" data-action="reset-all">Reset</button>
        </div>
      </section>
    </div>
  </div>`;
}

// ---------- Draw ----------
function draw() {
  applyTheme();
  const topbar = $("#topbar"), nav = $("#nav"), fab = $("#coachFab"), app = $("#app");
  if (!S.profile || !S.plan || editingProfile) {
    topbar.hidden = true; nav.hidden = true; fab.hidden = true;
    app.innerHTML = renderOnboarding();
    return;
  }
  topbar.hidden = false; nav.hidden = false; fab.hidden = false;
  $("#greeting").textContent = `${greetingWord()}${S.profile.name ? ", " + S.profile.name : ""}`;
  $("#streakPill").textContent = `🔥 ${calcStreak()}d`;

  $("#navItems").innerHTML = TABS.map(t => `<button class="nav-btn ${tab === t ? "on" : ""}" data-tab="${t}">${NAV_SVG[t]}<span>${t}</span></button>`).join("");
  requestAnimationFrame(positionNavPill);

  if (tab === "Today") app.innerHTML = renderToday();
  else if (tab === "Workout") app.innerHTML = renderWorkoutTab();
  else if (tab === "Food") app.innerHTML = renderFoodTab();
  else if (tab === "Progress") app.innerHTML = renderProgressTab();
  else app.innerHTML = renderMeTab();

  checkReminders();
}

// ---------- Modals ----------
const openModal = html => { $("#modalSheet").innerHTML = html; $("#modalRoot").hidden = false; };
const closeModal = () => { clearInterval(poseTimer); poseTimer = null; $("#modalRoot").hidden = true; $("#modalSheet").innerHTML = ""; };

function updatePoseUI() {
  const st = $("#poseStage"), pill = $("#posePhase"), b0 = $("#poseBtn0"), b1 = $("#poseBtn1"), bp = $("#poseBtnPlay");
  if (!st) return;
  st.classList.toggle("show-peak", poseFrame === 1);
  if (pill) pill.textContent = poseFrame === 0 ? "1 / 2 · Start Position" : "2 / 2 · Peak / Bottom";
  if (b0) b0.classList.toggle("active", !posePlaying && poseFrame === 0);
  if (b1) b1.classList.toggle("active", !posePlaying && poseFrame === 1);
  if (bp) bp.textContent = posePlaying ? "Pause" : "Play";
}
function startPoseLoop() {
  clearInterval(poseTimer);
  posePlaying = true;
  poseTimer = setInterval(() => { poseFrame = poseFrame === 0 ? 1 : 0; updatePoseUI(); }, 1150);
  updatePoseUI();
}
function openFormGuide(exId, label) {
  const ex = findExercise(exId, S.customExercises); if (!ex) return;
  const title = label || ex.name;
  const yt = `https://www.youtube.com/results?search_query=${encodeURIComponent(title + " proper form")}`;
  const f = ex.demoFrames;
  poseFrame = 0; posePlaying = true;
  const stageHtml = f && f.length === 2
    ? `<div class="pose-stage" id="poseStage">
        <img src="${f[0]}" alt="${esc(title)} start position" class="pose-frame-0">
        <img src="${f[1]}" alt="${esc(title)} peak position" class="pose-frame-1">
        <span class="pose-phase-pill" id="posePhase">1 / 2 · Start Position</span>
        <div class="pose-controls">
          <button class="pose-toggle-btn" id="poseBtn0" data-action="pose-frame" data-frame="0">Start</button>
          <button class="pose-toggle-btn" id="poseBtn1" data-action="pose-frame" data-frame="1">Peak</button>
          <button class="pose-toggle-btn" id="poseBtnPlay" data-action="toggle-pose">Pause</button>
        </div>
      </div>`
    : (ex.img ? `<div class="pose-stage"><img src="${ex.img}" alt="${esc(title)}" class="pose-frame-0"></div>` : "");

  openModal(`
    <div class="modal-head"><div><h2>${ex.vtaper ? "★ " : ""}${esc(title)}</h2><span class="card-head-sub">${esc(ex.category)} · ${esc(ex.muscle)} · Tempo ${esc(ex.tempo || "2-1-2")}</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    ${stageHtml}
    <h3>Form Cues</h3><ul class="cue-list">${(ex.cues || ["Keep controlled tempo and full range of motion."]).map(c => `<li>${esc(c)}</li>`).join("")}</ul>
    ${ex.mistakes ? `<div class="banner banner-warn" style="margin:8px 0"><strong>Avoid:</strong> ${esc(ex.mistakes)}</div>` : ""}
    ${ex.breath ? `<div class="banner banner-info" style="margin:8px 0"><strong>Breathing:</strong> ${esc(ex.breath)}</div>` : ""}
    <a href="${yt}" target="_blank" rel="noopener"><button class="btn-soft btn-block" style="margin-top:10px">Watch live video demos on YouTube ↗</button></a>`);
  if (f && f.length === 2) startPoseLoop();
}

function renderChatBubbles(msgs) {
  return msgs.map((m, idx) => {
    let applyBtn = "";
    const u = m.planUpdate;
    if (u) {
      const t = u.targets || (u.k ? u : null);
      const wDays = u.workouts ? Object.values(u.workouts) : [];
      const hasExtra = wDays.length > 0 || (u.meals && u.meals.length > 0) || !!u.region;
      const lines = [];
      if (t) lines.push(`<div class="tnum"><b>Targets:</b> ${t.k} kcal · P ${t.p}g · C ${t.c}g · F ${t.f}g · Fib ${t.fib || 28}g</div>`);
      if (wDays.length) lines.push(`<div><b>Workout split (${wDays.length} days):</b> ${wDays.map(w => `${esc(w.title)} (${w.items.length})`).join(" · ")}</div>`);
      if (u.meals?.length) lines.push(`<div><b>Meals (${u.meals.length}):</b> ${u.meals.map(ml => esc(ml.name)).join(" · ")}</div>`);
      else if (u.region) lines.push(`<div><b>Meal style:</b> ${esc(u.region)} preset (scaled to new kcal)</div>`);
      if (u.note) lines.push(`<div style="opacity:.75">${esc(u.note)}</div>`);
      applyBtn = `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line);display:grid;gap:6px;font-size:12px">
        <div style="font-weight:700;color:var(--acc)">✦ Proposed Plan Update</div>
        ${lines.join("")}
        <div class="row row-wrap" style="margin:2px 0 0;gap:6px">
          <button class="btn-primary btn-sm" data-action="apply-ai-plan" data-idx="${idx}" data-scope="full">${hasExtra ? "Apply Full Plan ✓" : "Apply Targets ✓"}</button>
          ${hasExtra && t ? `<button class="btn-soft btn-sm" data-action="apply-ai-plan" data-idx="${idx}" data-scope="targets">Targets only</button>` : ""}
        </div>
      </div>`;
    }
    const srcTag = m.role === "ai" && m.source ? `<small style="display:block;margin-top:4px;font-size:10px;opacity:.65">${esc(m.source)}</small>` : "";
    return `<div class="chat-bubble ${m.role}">${esc(m.text)}${applyBtn}${srcTag}</div>`;
  }).join("");
}
function openCoachModal() {
  const msgs = S.aiHistory?.length ? S.aiHistory : [{ role: "ai", text: `Hi ${S.profile?.name || "there"}! Tell me your schedule, dislikes, or injuries—or tap "Grill me" to build a complete custom workout + meal plan!`, source: VT_AI.getMode(S).label }];
  openModal(`
    <div class="modal-head"><div><h2>✦ AI Coach</h2><span class="card-head-sub">${esc((VT_COACH_STYLES.find(c => c.id === S.profile?.coachStyle) || VT_COACH_STYLES[0]).name)} · ${esc(VT_AI.getMode(S).label)}</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <div class="chat-log" id="chatLog">${renderChatBubbles(msgs)}</div>
    <div class="chip-grid" style="margin-bottom:8px">
      <button class="chip-btn" data-action="coach-chip" data-text="Grill me in 2 short rounds so you can build my full custom V-Taper plan (targets, workout split, and meals)">Grill me</button>
      <button class="chip-btn" data-action="coach-chip" data-text="What should I eat for a high-protein dinner tonight?">Dinner idea</button>
      <button class="chip-btn" data-action="coach-chip" data-text="My weight stalled for 2 weeks, what should I change?">Weight stalled</button>
    </div>
    <div class="row" style="margin:0">
      <button class="icon-btn" data-action="coach-voice" title="Speak">🎤</button>
      <input id="coachInput" type="text" placeholder="Ask anything or reply to coach…" style="flex:1">
      <button class="btn-primary btn-sm" data-action="coach-send">Send</button>
    </div>`);
  setTimeout(() => { const cl = $("#chatLog"); if (cl) cl.scrollTop = cl.scrollHeight; }, 30);
}

function openLensModal() {
  openModal(`
    <div class="modal-head"><div><h2>📷 Photo Food Lens</h2><span class="card-head-sub">Snap your plate or pick a photo → AI estimates macros</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <input type="file" id="lensFile" accept="image/*" capture="environment">
    <div class="field"><input id="lensNote" type="text" placeholder="Optional note (e.g., home-made, less oil)"></div>
    <div id="lensStatus" style="margin-top:6px"></div>`);
}

function openVoiceLogModal() {
  openModal(`
    <div class="modal-head"><div><h2>🎤 Ask AI to Log Meal</h2><span class="card-head-sub">Speak or type: "2 butter rotis, palak paneer and chai"</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <div class="row" style="margin:0"><button class="btn-soft" data-action="voice-capture">🎤 Speak</button><input id="voiceText" type="text" placeholder="Type what you ate…" style="flex:1"></div>
    <button class="btn-primary btn-block" style="margin-top:10px" data-action="voice-parse">Calculate &amp; Log</button>
    <div id="voiceResult" style="margin-top:8px"></div>`);
}

function openLeftoverModal() {
  const T = S.plan.targets, e = dayEaten(activeDay), remK = Math.max(0, Math.round(T.k - e[0])), remP = Math.max(0, Math.round(T.p - e[1]));
  const list = suggestLeftoverMeal(remK, remP, S.profile?.diet);
  openModal(`
    <div class="modal-head"><div><h2>What Should I Eat?</h2><span class="card-head-sub">${remK} kcal · ${remP} g protein left today</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <div class="eat-list">${list.map((s, i) => `<div class="eat-item" style="justify-content:space-between;align-items:center"><div><strong>${esc(s.name)}</strong><small class="tnum">${s.kcal} kcal · ${s.p} g protein</small></div><button class="btn-soft btn-sm" data-action="log-leftover" data-name="${esc(s.name)}" data-k="${s.kcal}" data-p="${s.p}">+ Log</button></div>`).join("")}</div>`);
}

function openExtraModal() {
  openModal(`
    <div class="modal-head"><div><h2>Add Extra Food</h2></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <div class="chip-grid" style="margin-bottom:10px">${VT_QUICK_EXTRAS.map((x, i) => `<button class="select-chip" data-action="add-quick-extra" data-idx="${i}">+ ${esc(x.name)} (${x.kcal})</button>`).join("")}</div>
    <div class="divider"></div>
    <div class="field"><input id="exName" type="text" placeholder="Custom item name"></div>
    <div class="two-col"><div class="field" style="margin:0"><input id="exK" type="number" placeholder="kcal"></div><div class="field" style="margin:0"><input id="exP" type="number" placeholder="Protein g"></div></div>
    <button class="btn-primary btn-block" style="margin-top:10px" data-action="add-custom-extra">Add</button>`);
}

function parseMusicMeta(music) {
  const m = music || {};
  const spRaw = String(m.url || "").trim();
  const ytRaw = String(m.ytUrl || "").trim();
  const allUrls = [spRaw, ytRaw].filter(Boolean);

  const detectApp = u => {
    if (!u) return null;
    if (/music\.youtube\.com/i.test(u)) return "ytmusic";
    if (/youtube\.com|youtu\.be/i.test(u)) return "youtube";
    if (/open\.spotify\.com/i.test(u)) return "spotify";
    if (/music\.apple\.com/i.test(u)) return "apple";
    return null;
  };

  let app = m.app || "spotify";
  // Auto-detect if user pasted a YT Music / Spotify / Apple link regardless of dropdown
  const ytCandidate = allUrls.find(u => /youtube\.com|youtu\.be/i.test(u)) || "";
  const spCandidate = allUrls.find(u => /open\.spotify\.com/i.test(u)) || "";
  const apCandidate = allUrls.find(u => /music\.apple\.com/i.test(u)) || "";

  if (!spCandidate && !apCandidate && ytCandidate) app = detectApp(ytCandidate) || "ytmusic";
  else if (!ytCandidate && !apCandidate && spCandidate) app = "spotify";
  else if (!ytCandidate && !spCandidate && apCandidate) app = "apple";

  const labels = { spotify: "Spotify", apple: "Apple Music", ytmusic: "YouTube Music", youtube: "YouTube", device: "Music App" };

  // Spotify embed
  const spMatch = spCandidate.match(/open\.spotify\.com\/(playlist|album|track|episode|show)\/([a-zA-Z0-9]+)/);
  const spotifyEmbed = spMatch ? `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}?utm_source=generator&theme=0` : null;

  // YouTube / YouTube Music embed — ALWAYS prefer video ID (v=) over RD* auto-mix radio list!
  let ytEmbed = null;
  let ytNote = "";
  if (ytCandidate) {
    const vidMatch = ytCandidate.match(/(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
    const listMatch = ytCandidate.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (vidMatch) {
      ytEmbed = `https://www.youtube.com/embed/${vidMatch[1]}?rel=0&modestbranding=1`;
      if (listMatch && /^RD/i.test(listMatch[1])) {
        ytNote = "Playing the exact track (YouTube auto-mix Radio lists don't support embedding).";
      }
    } else if (listMatch && !/^RD/i.test(listMatch[1])) {
      ytEmbed = `https://www.youtube.com/embed/videoseries?list=${listMatch[1]}&rel=0`;
    } else if (listMatch) {
      ytNote = "YouTube Mix/Radio playlists cannot be embedded directly—tap Open in YouTube Music above, or paste a single song or public playlist link.";
    }
  }

  const openUrl =
    (app === "ytmusic" || app === "youtube") ? (ytCandidate || (app === "ytmusic" ? "https://music.youtube.com/search?q=workout" : "https://www.youtube.com/results?search_query=workout+music")) :
    app === "apple" ? (apCandidate || "https://music.apple.com/search?term=workout") :
    (spCandidate || "https://open.spotify.com/search/workout");

  return { app, label: labels[app] || "Music", spotifyEmbed, ytEmbed, ytNote, openUrl, hasSpotify: !!spCandidate, hasYt: !!ytCandidate };
}

function openMusicModal() {
  const m = S.music || {};
  const meta = parseMusicMeta(m);
  const showSpotify = meta.app === "spotify" || (!meta.ytEmbed && meta.hasSpotify);
  const showYoutube = meta.app === "ytmusic" || meta.app === "youtube" || meta.hasYt;

  let body = "";
  if (showYoutube && meta.ytEmbed) {
    body += `<iframe class="media-embed" src="${meta.ytEmbed}" title="${esc(meta.label)} player" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen loading="lazy" style="height:220px"></iframe>`;
    if (meta.ytNote) body += `<small style="display:block;margin-top:6px;color:var(--mute)">${esc(meta.ytNote)}</small>`;
    body += `<small style="display:block;margin-top:6px;color:var(--mute)">Note: If a copyrighted music video shows "Video unavailable", that record label disables third-party web embedding — tap <b>Open in ${esc(meta.label)} ↗</b> above to play it in the background.</small>`;
  } else if (showYoutube && meta.ytNote) {
    body += `<div class="banner banner-info" style="margin:8px 0">${esc(meta.ytNote)}</div>`;
  } else if (showSpotify) {
    const spSrc = meta.spotifyEmbed || "https://open.spotify.com/embed/playlist/37i9dQZF1DX76Wlfdnj7AP?utm_source=generator&theme=0";
    body += `<iframe class="media-embed" src="${spSrc}" title="Spotify player" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture" loading="lazy"></iframe>`;
  } else if (meta.app === "apple") {
    body += `<div class="banner banner-info" style="margin:8px 0">Apple Music web embedding requires a paid Apple Developer SDK (\$99/yr). Tap <b>Open in Apple Music ↗</b> above for free background playback while logging sets.</div>`;
  } else {
    body += `<div class="banner banner-info" style="margin:8px 0">Paste a YouTube Music song/playlist link or Spotify playlist link in <b>Me → Workout Music</b> to play it right here!</div>`;
  }

  openModal(`
    <div class="modal-head"><div><h2>Workout Music</h2><span class="card-head-sub">${esc(meta.label)} · ${esc(m.playlistName || "Workout Mix")}</span></div><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div>
    <div class="row row-wrap" style="margin:0 0 8px"><button class="btn-primary btn-sm" data-action="launch-music">Open in ${esc(meta.label)} ↗</button><button class="btn-soft btn-sm" data-action="toggle-noise">∿ Focus Noise</button><button class="chip-btn" data-action="goto-music-settings">Edit link</button></div>
    ${body}`);
}

function openActiveWorkout() {
  activeWorkoutOpen = true; awElapsed = 0;
  clearInterval(awTimer);
  awTimer = setInterval(() => {
    awElapsed++;
    const el = $("#awClock");
    if (el) el.textContent = `${String(Math.floor(awElapsed / 60)).padStart(2, "0")}:${String(awElapsed % 60).padStart(2, "0")}`;
  }, 1000);
  renderActiveWorkoutOverlay();
}

function renderActiveWorkoutOverlay() {
  const root = $("#activeWorkoutRoot");
  if (!activeWorkoutOpen) { root.hidden = true; return; }
  const { w } = currentWorkout(activeDay), wk = weekInfo(), rec = getDayRec(activeDay);
  root.hidden = false;
  root.innerHTML = `<div class="aw-inner">
    <div class="card-head">
      <div><span class="badge badge-acc">ACTIVE WORKOUT</span><h1 style="margin-top:4px">${esc(w?.title || "Session")}</h1></div>
      <div style="text-align:right"><div class="aw-timer" id="awClock">${String(Math.floor(awElapsed / 60)).padStart(2, "0")}:${String(awElapsed % 60).padStart(2, "0")}</div><button class="btn-danger btn-sm" data-action="finish-active-workout">Finish ✓</button></div>
    </div>
    <section class="card">${renderWorkoutCards(rec, w, wk, true)}</section>
  </div>`;
}

// ---------- Rest Timer ----------
function startRest(sec = 75) {
  clearInterval(restTimer); restTot = sec; restRem = sec; updateRest();
  navigator.wakeLock?.request?.("screen").then(l => wakeLock = l).catch(() => {});
  restTimer = setInterval(() => {
    restRem--;
    if (restRem <= 0) {
      clearInterval(restTimer); restRem = 0; updateRest();
      VT_UI.playChime(); navigator.vibrate?.([180, 80, 180]); toast("Rest done — crush the next set!");
      wakeLock?.release?.().catch(() => {}); wakeLock = null;
    } else updateRest();
  }, 1000);
}
function updateRest() {
  const bar = $("#restBar"); if (!bar) return;
  if (restRem <= 0) { bar.hidden = true; return; }
  bar.hidden = false;
  $("#restTime").textContent = `${String(Math.floor(restRem / 60)).padStart(2, "0")}:${String(restRem % 60).padStart(2, "0")}`;
  $("#restBarProgress").style.width = `${Math.min(100, (restRem / Math.max(1, restTot)) * 100)}%`;
}

// ---------- Events ----------
document.addEventListener("click", async e => {
  const tb = e.target.closest("[data-tab]");
  if (tb) { tab = tb.dataset.tab; draw(); window.scrollTo({ top: 0 }); return; }

  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const act = btn.dataset.action;

  if (act === "close-modal") return closeModal();
  if (act === "dismiss-reminder") { dismissedReminderKey = btn.dataset.key; $("#reminderBanner").hidden = true; return; }
  if (act === "quick-water") { getDayRec(isoDate()).water = Math.min(10, (getDayRec(isoDate()).water || 0) + 1); saveDB(); draw(); toast("+1 glass logged! 💧"); return; }
  if (act === "cycle-theme") {
    const ids = VT_THEMES.map(x => x.id); S.theme = ids[(ids.indexOf(S.theme) + 1) % ids.length];
    saveDB(); applyTheme(); toast(`Theme: ${VT_THEMES.find(x => x.id === S.theme).name}`); return;
  }
  if (act === "set-theme") { S.theme = btn.dataset.theme; saveDB(); draw(); return; }
  if (act === "set-units") { S.units = btn.dataset.units; saveDB(); draw(); return; }
  if (act === "set-wmode") { S.workoutMode = btn.dataset.mode; saveDB(); draw(); return; }
  if (act === "set-coach-style") { S.profile.coachStyle = btn.dataset.val; saveDB(); toast("Coach style updated!"); draw(); return; }
  if (act === "pick-ob-coach") { draftProfile.coachStyle = btn.dataset.val; draw(); return; }
  if (act === "jump-date") { activeDay = btn.dataset.date; draw(); return; }
  if (act === "open-history-day") { activeDay = btn.dataset.date; tab = "Today"; draw(); window.scrollTo({ top: 0 }); return; }
  if (act === "goto-workout") { tab = "Workout"; draw(); window.scrollTo({ top: 0 }); return; }
  if (act === "set-range") { progressRange = Number(btn.dataset.range); draw(); return; }
  if (act === "open-guide") return openFormGuide(btn.dataset.ex, btn.dataset.label);
  if (act === "toggle-pose") {
    if (posePlaying) { clearInterval(poseTimer); poseTimer = null; posePlaying = false; updatePoseUI(); }
    else { startPoseLoop(); }
    return;
  }
  if (act === "pose-frame") {
    clearInterval(poseTimer); poseTimer = null; posePlaying = false; poseFrame = Number(btn.dataset.frame); updatePoseUI();
    return;
  }
  if (act === "toggle-meal-swaps") {
    const idx = Number(btn.dataset.idx);
    if (expandedSwaps.has(idx)) expandedSwaps.delete(idx); else expandedSwaps.add(idx);
    draw(); return;
  }
  if (act === "open-coach") return openCoachModal();
  if (act === "open-lens") return openLensModal();
  if (act === "open-voice-log") return openVoiceLogModal();
  if (act === "open-leftover") return openLeftoverModal();
  if (act === "open-extra") return openExtraModal();
  if (act === "open-music") return openMusicModal();
  if (act === "launch-music") {
    const m = S.music || {};
    const url = m.url || m.ytUrl || (m.app === "apple" ? "https://music.apple.com/search?term=workout" : m.app === "ytmusic" ? "https://music.youtube.com/search?q=workout" : "https://open.spotify.com/search/workout");
    window.open(url, "_blank", "noopener"); return;
  }
  if (act === "toggle-noise") { const on = VT_UI.toggleBrownNoise(); toast(on ? "Focus brown noise ON" : "Brown noise OFF"); return; }
  if (act === "rest-preset") return startRest(Number(btn.dataset.sec));
  if (act === "rest-adjust") { restRem = Math.max(0, restRem + Number(btn.dataset.delta)); restTot = Math.max(restTot, restRem); updateRest(); return; }
  if (act === "rest-stop") { clearInterval(restTimer); restRem = 0; updateRest(); return; }
  if (act === "start-active-workout") return openActiveWorkout();
  if (act === "finish-active-workout") {
    activeWorkoutOpen = false; clearInterval(awTimer); $("#activeWorkoutRoot").hidden = true;
    VT_UI.confetti(65); VT_UI.playChime(); draw(); toast("Workout crushed! 🔥"); return;
  }

  // Onboarding + Google Login + Quick Grind Q&A
  if (act === "save-ob-client-id") {
    const cid = $("#obClientId")?.value.trim() || "";
    S.sheets = { ...(S.sheets || {}), oauthClientId: cid };
    saveDB(); draw(); toast(cid ? "Google Login enabled! Tap Continue with Google." : "Enter a valid Client ID."); return;
  }
  if (act === "google-signin") {
    const st = $("#obAuthStatus");
    if (st) st.innerHTML = `<div class="banner banner-info" style="margin:0">Opening Google Sign-In…</div>`;
    try {
      const { user } = await VT_SHEETS.signInWithGoogle(S);
      S.googleUser = user;
      if (draftProfile && !draftProfile.name && user.name) draftProfile.name = user.name;
      onboardStep = 1;
      saveDB(); draw();
      toast(`Signed in as ${user.name || user.email} ✓`);
    } catch (err) {
      if (err.message === "NO_CLIENT_ID") {
        if (st) st.innerHTML = `<div class="banner banner-warn" style="margin:0">Google Login needs a free Web OAuth Client ID (expand <b>Admin: enable Google Login</b> above), or tap <b>Skip login</b> below to start right away!</div>`;
      } else {
        if (st) st.innerHTML = `<div class="banner banner-warn" style="margin:0">${esc(err.message)}</div>`;
      }
    }
    return;
  }
  if (act === "google-signout") {
    VT_SHEETS.clearToken();
    S.googleUser = null;
    saveDB(); draw(); toast("Signed out of Google."); return;
  }
  if (act === "ob-skip-login") { onboardStep = 1; draw(); window.scrollTo({ top: 0 }); return; }
  if (act === "grind-pick") { grindAnswers[btn.dataset.field] = btn.dataset.val; grindPlanPreview = null; draw(); return; }
  if (act === "grind-voice") { VT_AI.startVoice(t => { grindAnswers.note = t; if ($("#grindNote")) $("#grindNote").value = t; toast(`Heard: "${t}"`); }, toast); return; }
  if (act === "grind-build") {
    if (grindBusy) return;
    const P = { ...draftProfile, age: +draftProfile.age || 24, cm: +draftProfile.cm || 175, kg: +draftProfile.kg || 75, tw: +draftProfile.tw || 70, days: +draftProfile.days || 5 };
    const basePlan = generatePlan(P);
    const hasAI = !!(S.aiConfig?.backendUrl || S.aiConfig?.geminiKey);
    grindBusy = true; draw();
    let finalPlan = basePlan, source = "Smart Plan", note = `${grindAnswers.duration} · Pain: ${grindAnswers.pain}`;
    if (hasAI) {
      try {
        const prompt = `Build my complete V-Taper plan right now based on my profile and these Grind Q&A answers: workout duration=${grindAnswers.duration}, joint pain/injuries=${grindAnswers.pain}, sleep=${grindAnswers.sleep}, extra notes="${grindAnswers.note || "none"}". Return a concise 2-sentence summary and end with the full <vtaper_plan> JSON block including targets, workouts, and meals.`;
        const tmpState = { ...S, profile: P, plan: basePlan };
        const res = await VT_AI.chat([{ role: "user", text: prompt }], tmpState);
        if (!res.isError && res.planUpdate) {
          const u = res.planUpdate;
          const t = u.targets || (u.k ? { k: u.k, p: u.p, c: u.c, f: u.f, fib: u.fib } : null);
          if (t) finalPlan.targets = t;
          if (u.region) { P.region = u.region; if (!u.meals) finalPlan.meals = generatePlan({ ...P, region: u.region }).meals; }
          if (u.meals?.length) finalPlan.meals = u.meals;
          if (u.workouts && Object.keys(u.workouts).length) finalPlan.workouts = u.workouts;
          source = res.source || "AI Coach";
          note = u.note || note;
        }
      } catch (_) {}
    } else {
      // Smart deterministic adjustments when offline / no API configured
      if (grindAnswers.pain === "Knee") {
        Object.values(finalPlan.workouts).forEach(w => w.items = w.items.filter(ex => ex.id !== "lunge"));
      }
      if (grindAnswers.duration === "25-35 min") {
        Object.values(finalPlan.workouts).forEach(w => w.items = w.items.slice(0, 4).map(ex => ({ ...ex, sets: Math.min(3, ex.sets) })));
      }
      if (grindAnswers.sleep === "<6 hrs") {
        note = "Volume trimmed slightly for recovery (<6h sleep)";
      }
    }
    grindPlanPreview = { plan: finalPlan, source, note, region: P.region };
    grindBusy = false; draw(); toast(`Custom plan ready (${source})! ✓`); return;
  }
  if (act === "toggle-multi") {
    const f = btn.dataset.field, v = btn.dataset.val;
    let l = [...(draftProfile[f] || [])];
    if (f === "allergies") l = v === "none" ? ["none"] : l.filter(x => x !== "none").includes(v) ? l.filter(x => x !== v) : [...l.filter(x => x !== "none"), v];
    else l = l.includes(v) ? l.filter(x => x !== v) : [...l, v];
    if (!l.length) l = f === "allergies" ? ["none"] : [v];
    draftProfile[f] = l; grindPlanPreview = null; draw(); return;
  }
  if (act === "ob-next") { onboardStep = Math.min(4, onboardStep + 1); draw(); window.scrollTo({ top: 0 }); return; }
  if (act === "ob-prev") { onboardStep = Math.max(editingProfile ? 1 : 0, onboardStep - 1); draw(); return; }
  if (act === "ob-cancel") { editingProfile = false; draftProfile = null; grindPlanPreview = null; draw(); return; }
  if (act === "ob-finish" || act === "ob-save-only") {
    const P = { ...draftProfile, age: +draftProfile.age || 24, cm: +draftProfile.cm || 175, kg: +draftProfile.kg || 75, tw: +draftProfile.tw || 70, days: +draftProfile.days || 5, grind: { ...grindAnswers } };
    if (S.profile && S.plan) S.prev = { profile: structuredClone(S.profile), plan: structuredClone(S.plan) };
    S.profile = P;
    if (act === "ob-finish" || !S.plan) S.plan = grindPlanPreview ? structuredClone(grindPlanPreview.plan) : generatePlan(P);
    editingProfile = false; draftProfile = null; grindPlanPreview = null; onboardStep = 0; tab = "Today";
    saveDB(); draw(); VT_UI.confetti(45);
    toast(`Welcome${P.name ? ", " + P.name : ""}!`);
    // Auto-backup initial 7-tab Sheet when signed in with Google
    if (S.googleUser && VT_SHEETS._accessToken) {
      VT_SHEETS.syncDirectBrowserOAuth(S).then(r => {
        S.sheets = { ...(S.sheets || {}), connected: true, spreadsheetId: r.spreadsheetId, sheetUrl: r.sheetUrl, lastSync: new Date().toISOString() };
        saveDB(); toast("Saved your plan to Google Drive Sheet! ☁️");
      }).catch(() => {});
    }
    return;
  }
  if (act === "load-demo") {
    S = createDemoState(); editingProfile = false; draftProfile = null; grindPlanPreview = null; activeDay = isoDate(); tab = "Today";
    saveDB(); draw(); VT_UI.confetti(48); toast("Demo data loaded!"); return;
  }
  if (act === "edit-profile") { editingProfile = true; onboardStep = 1; draftProfile = null; grindPlanPreview = null; draw(); return; }

  // Food actions
  if (act === "swap-food") { const r = getDayRec(); if (!btn.dataset.food) delete r.swaps[btn.dataset.key]; else r.swaps[btn.dataset.key] = btn.dataset.food; saveDB(); draw(); return; }
  if (act === "switch-region") { S.profile.region = btn.dataset.region; S.plan = generatePlan(S.profile); saveDB(); draw(); toast("Regional plan updated!"); return; }
  if (act === "del-lens-item" && pendingLensItems) {
    pendingLensItems.splice(Number(btn.dataset.i), 1);
    const row = btn.closest(".extra-row"); if (row) row.remove();
    return;
  }
  if (act === "commit-lens" && pendingLensItems?.length) {
    pendingLensItems.forEach(it => getDayRec().extras.push(it));
    const cnt = pendingLensItems.length;
    pendingLensItems = null;
    saveDB(); closeModal(); draw(); VT_UI.confetti(30); toast(`Logged ${cnt} item(s) to Today! ✓`);
    return;
  }
  if (act === "add-quick-extra") { getDayRec().extras.push({ ...VT_QUICK_EXTRAS[Number(btn.dataset.idx)] }); saveDB(); closeModal(); draw(); toast("Logged!"); return; }
  if (act === "add-custom-extra") {
    const k = Number($("#exK").value) || 0; if (k <= 0) return toast("Enter calories.");
    getDayRec().extras.push({ name: $("#exName").value.trim() || "Extra", kcal: k, p: Number($("#exP").value) || 0, c: 0, f: 0, fib: 0 });
    saveDB(); closeModal(); draw(); toast("Added!"); return;
  }
  if (act === "log-leftover") { getDayRec().extras.push({ name: btn.dataset.name, kcal: +btn.dataset.k, p: +btn.dataset.p, c: 0, f: 0, fib: 0 }); saveDB(); closeModal(); draw(); toast("Logged suggestion!"); return; }
  if (act === "del-extra") { getDayRec().extras.splice(Number(btn.dataset.idx), 1); saveDB(); draw(); return; }
  if (act === "set-water") { const r = getDayRec(), v = Number(btn.dataset.val); r.water = r.water === v ? v - 1 : v; saveDB(); draw(); return; }
  if (act === "toggle-supp") { const r = getDayRec(); r.supps[btn.dataset.id] = !r.supps[btn.dataset.id]; saveDB(); draw(); return; }
  if (act === "bump-steps") { const r = getDayRec(); r.steps = String((Number(r.steps) || 0) + Number(btn.dataset.delta)); saveDB(); if ($("#logSteps")) $("#logSteps").value = r.steps; return; }
  if (act === "toggle-fast") {
    S.fasting.active = !S.fasting.active;
    S.fasting.startIso = S.fasting.active ? new Date().toISOString() : null;
    saveDB(); draw(); toast(S.fasting.active ? "Fasting timer started!" : "Fast ended — enjoy your meal!"); return;
  }

  // Custom Food & Exercise
  if (act === "open-add-food") return openModal(`<div class="modal-head"><h2>Add Custom Food</h2><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div><div class="field"><input id="cfN" type="text" placeholder="Food name (per 100 g/ml)"></div><div class="two-col"><input id="cfK" type="number" placeholder="kcal"><input id="cfP" type="number" placeholder="Protein g"><input id="cfC" type="number" placeholder="Carbs g"><input id="cfF" type="number" placeholder="Fat g"></div><button class="btn-primary btn-block" style="margin-top:10px" data-action="save-custom-food">Save Food</button>`);
  if (act === "save-custom-food") {
    const n = $("#cfN").value.trim(); if (!n) return toast("Enter food name.");
    S.customFoods[n] = { m: [+$("#cfK").value || 0, +$("#cfP").value || 0, +$("#cfC").value || 0, +$("#cfF").value || 0, 0], unit: "g", swaps: [] };
    saveDB(); closeModal(); draw(); toast("Custom food saved!"); return;
  }
  if (act === "open-custom-ex") return openModal(`<div class="modal-head"><h2>Add Custom Exercise</h2><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div><div class="field"><input id="ceN" type="text" placeholder="e.g., Cable Fly / Bulgarian Split Squat"></div><div class="two-col"><input id="ceM" type="text" placeholder="Muscle (Chest)"><input id="ceS" type="number" value="3" placeholder="Sets"><input id="ceR" type="text" value="10-12" placeholder="Reps"></div><button class="btn-primary btn-block" style="margin-top:10px" data-action="save-custom-ex">Add to Today's Workout</button>`);
  if (act === "save-custom-ex") {
    const name = $("#ceN").value.trim(); if (!name) return toast("Enter name.");
    const id = "cust_" + Date.now();
    S.customExercises.push({ id, name, category: "Custom", muscle: $("#ceM").value.trim() || "Full body", defaultSets: +$("#ceS").value || 3, defaultReps: $("#ceR").value.trim() || "10-12", tempo: "2-1-2", cues: ["Focus on controlled reps and full range of motion."] });
    const { dow } = currentWorkout(activeDay);
    if (S.plan.workouts[dow]) S.plan.workouts[dow].items.push({ id, name, sets: +$("#ceS").value || 3, reps: $("#ceR").value.trim() || "10-12", restSec: 75, tempo: "2-1-2", vtaper: false, category: "Custom" });
    saveDB(); closeModal(); draw(); toast("Exercise added!"); return;
  }
  if (act === "swap-exercise") {
    const idx = Number(btn.dataset.idx), { dow } = currentWorkout(activeDay);
    const alts = VT_EXERCISES.filter(x => x.id !== S.plan.workouts[dow].items[idx].id).slice(0, 6);
    return openModal(`<div class="modal-head"><h2>Swap Exercise</h2><button class="icon-btn icon-btn-sm" data-action="close-modal">✕</button></div><div class="eat-list">${alts.map(a => `<button class="theme-card" data-action="confirm-swap-ex" data-dow="${dow}" data-idx="${idx}" data-id="${a.id}"><div><strong>${esc(a.name)}</strong><small>${esc(a.muscle)}</small></div></button>`).join("")}</div>`);
  }
  if (act === "confirm-swap-ex") {
    const ex = findExercise(btn.dataset.id);
    const slot = S.plan.workouts[btn.dataset.dow].items[Number(btn.dataset.idx)];
    Object.assign(slot, { id: ex.id, name: ex.name, vtaper: ex.vtaper, category: ex.category });
    saveDB(); closeModal(); draw(); toast(`Swapped to ${ex.name}`); return;
  }

  // AI Coach & Voice
  if (act === "coach-chip") { $("#coachInput").value = btn.dataset.text; }
  if (act === "coach-send" || act === "coach-chip") {
    const inp = $("#coachInput"), txt = inp.value.trim(); if (!txt) return;
    inp.value = "";
    S.aiHistory ||= []; S.aiHistory.push({ role: "user", text: txt });
    const log = $("#chatLog"); log.innerHTML = renderChatBubbles(S.aiHistory) + `<div class="chat-bubble ai" id="aiTyping">Thinking…</div>`;
    log.scrollTop = log.scrollHeight;
    const reply = await VT_AI.chat(S.aiHistory, S);
    S.aiHistory.push({ role: "ai", text: reply.text, source: reply.source, planUpdate: reply.planUpdate || null });
    saveDB();
    log.innerHTML = renderChatBubbles(S.aiHistory);
    log.scrollTop = log.scrollHeight;
    return;
  }
  if (act === "apply-ai-plan") {
    const msg = S.aiHistory?.[Number(btn.dataset.idx)];
    const u = msg?.planUpdate;
    if (u) {
      const scope = btn.dataset.scope || "full";
      S.prevPlan = structuredClone(S.plan);
      const t = u.targets || (u.k ? { k: u.k, p: u.p, c: u.c, f: u.f, fib: u.fib } : null);
      if (t) S.plan.targets = { k: t.k, p: t.p, c: t.c, f: t.f, fib: t.fib || 28 };
      const applied = [];
      if (t) applied.push("targets");
      if (scope === "full") {
        if (u.region && S.profile) {
          S.profile.region = u.region;
          if (!u.meals) {
            const regen = generatePlan({ ...S.profile, region: u.region, diet: u.diet || S.profile.diet });
            S.plan.meals = regen.meals;
            applied.push(`${u.region} meals`);
          }
        }
        if (u.diet && S.profile) S.profile.diet = u.diet;
        if (u.meals?.length) { S.plan.meals = structuredClone(u.meals); applied.push(`${u.meals.length} meals`); }
        if (u.workouts && Object.keys(u.workouts).length) {
          S.plan.workouts = structuredClone(u.workouts);
          if (S.profile) S.profile.days = Object.keys(u.workouts).length;
          applied.push(`${Object.keys(u.workouts).length}-day split`);
        }
      }
      S.plan.createdAt = new Date().toISOString();
      S.plan.aiNote = u.note || "";
      saveDB(); closeModal(); draw(); VT_UI.confetti(45);
      toast(`Applied AI ${applied.join(" + ")}! (Previous plan saved in Me)`);
    }
    return;
  }
  if (act === "restore-prev-plan") {
    if (S.prevPlan) {
      S.plan = structuredClone(S.prevPlan);
      S.prevPlan = null;
      saveDB(); draw(); toast("Previous plan restored ✓");
    }
    return;
  }
  if (act === "coach-voice") { VT_AI.startVoice(t => { if ($("#coachInput")) $("#coachInput").value = t; toast(`Heard: "${t}"`); }, toast); return; }
  if (act === "voice-capture") { VT_AI.startVoice(t => { if ($("#voiceText")) $("#voiceText").value = t; toast("Got it! Tap Calculate & Log."); }, toast); return; }
  if (act === "voice-parse") {
    const txt = $("#voiceText").value.trim(); if (!txt) return toast("Type or speak your meal first.");
    const res = await VT_AI.parseFoodText(txt, S);
    res.items.forEach(it => getDayRec().extras.push(it));
    saveDB(); closeModal(); draw(); toast(`Logged ${res.items.length} item(s) via ${res.source}!`); return;
  }

  // Settings / Sync / Backup
  if (act === "save-ai-cfg") {
    S.aiConfig = { model: $("#cfgModel")?.value || "gemini-3.5-flash-lite", backendUrl: $("#cfgBackend").value.trim(), geminiKey: $("#cfgGemini").value.trim() };
    saveDB(); draw(); toast("AI config saved locally!"); return;
  }
  if (act === "test-ai") {
    S.aiConfig = { model: $("#cfgModel")?.value || "gemini-3.5-flash-lite", backendUrl: $("#cfgBackend").value.trim(), geminiKey: $("#cfgGemini").value.trim() };
    saveDB();
    const st = $("#aiTestStatus");
    if (st) st.innerHTML = `<div class="banner banner-info" style="margin:0">Testing connection…</div>`;
    try {
      const res = await VT_AI.testConnection(S);
      if (st) st.innerHTML = `<div class="banner banner-success" style="margin:0">${esc(res.detail)}</div>`;
      if ($("#aiModeBadge")) { $("#aiModeBadge").textContent = VT_AI.getMode(S).label; $("#aiModeBadge").className = "badge badge-acc"; }
      toast("Connected! ✓");
    } catch (err) {
      if (st) st.innerHTML = `<div class="banner banner-warn" style="margin:0">${esc(err.message)}</div>`;
    }
    return;
  }
  if (act === "save-music") {
    let app = $("#musApp").value;
    let url = $("#musUrl").value.trim();
    let ytUrl = $("#musYt").value.trim();
    // If user pasted a YouTube Music/YouTube link into the first box, move it smartly
    if (url && /youtube\.com|youtu\.be/i.test(url) && !ytUrl) {
      ytUrl = url; url = "";
      app = /music\.youtube\.com/i.test(ytUrl) ? "ytmusic" : "youtube";
    } else if (ytUrl && /youtube\.com|youtu\.be/i.test(ytUrl)) {
      app = /music\.youtube\.com/i.test(ytUrl) ? "ytmusic" : "youtube";
    } else if (url && /open\.spotify\.com/i.test(url)) {
      app = "spotify";
    } else if (url && /music\.apple\.com/i.test(url)) {
      app = "apple";
    }
    const meta = parseMusicMeta({ app, url, ytUrl });
    S.music = { app: meta.app, playlistName: $("#musName").value.trim() || "Workout Mix", url, ytUrl };
    saveDB(); draw();
    toast(`Saved ${meta.label} link!`);
    return;
  }
  if (act === "save-targets") { $$("[data-target]").forEach(el => S.plan.targets[el.dataset.target] = Math.max(0, +el.value || 0)); saveDB(); draw(); toast("Targets updated!"); return; }
  if (act === "enable-notifs") {
    if ("Notification" in window) {
      const p = await Notification.requestPermission();
      S.reminders.enabled = p === "granted"; saveDB(); draw();
      toast(p === "granted" ? "Browser reminders enabled!" : "Permission blocked — in-app banners stay active.");
    } else toast("Browser notifications not supported here.");
    return;
  }
  if (act === "export-xlsx") { try { await VT_SHEETS.exportExcel(S); toast("7-tab Excel exported!"); } catch (err) { toast(String(err)); } return; }
  if (act === "save-sheets-cfg") {
    const cid = $("#cfgOauthClient")?.value.trim() || "";
    S.sheets = { ...(S.sheets || {}), oauthClientId: cid };
    saveDB(); draw(); toast(cid ? "OAuth Client ID saved locally!" : "OAuth Client ID cleared."); return;
  }
  if (act === "sync-sheets") {
    const cid = $("#cfgOauthClient")?.value.trim();
    if (cid !== undefined) S.sheets = { ...(S.sheets || {}), oauthClientId: cid };
    saveDB();
    const st = $("#sheetsStatus");
    if (st) st.innerHTML = `<div class="banner banner-info" style="margin:0">Connecting to Google Sheets…</div>`;
    try {
      const r = await VT_SHEETS.syncToGoogleSheets(S);
      S.sheets = {
        ...(S.sheets || {}),
        connected: true,
        spreadsheetId: r.spreadsheetId || S.sheets?.spreadsheetId || "",
        sheetUrl: r.sheetUrl || S.sheets?.sheetUrl || "",
        lastSync: new Date().toISOString()
      };
      saveDB(); draw(); toast("Synced all 7 tabs to Google Sheets! ✓");
    } catch (err) {
      if (st) st.innerHTML = `<div class="banner banner-warn" style="margin:0">${esc(err.message)}</div>`;
      else toast(err.message);
    }
    return;
  }
  if (act === "backup-file") {
    S.lastBackup = new Date().toISOString(); saveDB();
    const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `vtaper-backup-${isoDate()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); toast("JSON backup downloaded!"); return;
  }
  if (act === "reset-all") {
    if (btn.dataset.sure === "1") { VT_SHEETS.clearToken(); S = { ...S, profile: null, plan: null, days: {}, photos: [], aiHistory: [], googleUser: null }; saveDB(); editingProfile = false; onboardStep = 0; draftProfile = null; grindPlanPreview = null; draw(); }
    else { btn.dataset.sure = "1"; btn.textContent = "Tap again to wipe"; }
  }
});

// Autosave inputs cleanly without redrawing DOM or dropping focus!
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "compareRange") {
    compareSlider = Number(t.value);
    if ($("#photoAfterWrap")) $("#photoAfterWrap").style.width = `${compareSlider}%`;
    if ($("#photoSliderLine")) $("#photoSliderLine").style.left = `${compareSlider}%`;
    return;
  }
  if (t.dataset.lensEdit && pendingLensItems?.[+t.dataset.i]) {
    const f = t.dataset.lensEdit;
    pendingLensItems[+t.dataset.i][f] = f === "name" ? t.value : (Number(t.value) || 0);
    return;
  }
  if (t.dataset.grindNote) { grindAnswers.note = t.value; grindPlanPreview = null; return; }
  if (t.dataset.ob && draftProfile) { draftProfile[t.dataset.ob] = t.value; return; }
  if (t.dataset.log) { getDayRec()[t.dataset.log] = t.value; saveDB(); return; }
  if (t.dataset.remMeal) { S.reminders.meals ||= {}; S.reminders.meals[t.dataset.remMeal] = t.value; saveDB(); return; }
  if (t.dataset.setField) {
    const r = getDayRec(); r.exLogs[t.dataset.ex] ||= []; r.exLogs[t.dataset.ex][+t.dataset.s] ||= { reps: "", load: "", done: false };
    r.exLogs[t.dataset.ex][+t.dataset.s][t.dataset.setField] = t.value; saveDB(); return;
  }
  if (t.dataset.baseQty) {
    const [i, j] = t.dataset.baseQty.split("-").map(Number);
    S.plan.meals[i].items[j].q = Math.max(0, +t.value || 0); saveDB();
    const mt = S.plan.meals[i].items.reduce((a, it) => a.map((v, k) => v + foodMac(it.f, it.q)[k]), [0, 0, 0, 0, 0]);
    if ($(`#mealSum-${i}`)) $(`#mealSum-${i}`).textContent = `${Math.round(mt[0])} kcal · P ${Math.round(mt[1])}g · C ${Math.round(mt[2])}g · F ${Math.round(mt[3])}g`;
    const tot = dayPlanTot();
    if ($("#fpKcal")) $("#fpKcal").textContent = Math.round(tot[0]);
    if ($("#fpProt")) $("#fpProt").textContent = Math.round(tot[1]) + "g";
    if ($("#fpCarb")) $("#fpCarb").textContent = Math.round(tot[2]) + "g";
  }
});

document.addEventListener("change", async e => {
  const t = e.target;
  if (t.id === "datePicker") { activeDay = t.value || isoDate(); draw(); return; }
  if (t.dataset.ob && draftProfile) { draftProfile[t.dataset.ob] = t.value; if (onboardStep === 3) draw(); return; }
  if (t.dataset.actionSelect === "swap-workout") { getDayRec().workoutDow = +t.value; saveDB(); draw(); return; }
  if (t.dataset.actionSelect === "pick-lift") { selectedLiftId = t.value; draw(); return; }
  if (t.dataset.mealCheck !== undefined) {
    const i = +t.dataset.mealCheck, r = getDayRec(); r.mealChecks[i] = t.checked;
    S.plan.meals[i].items.forEach((_, j) => r.itemChecks[`${i}-${j}`] = t.checked);
    saveDB();
    if (t.checked && S.plan.meals.every((_, k) => r.mealChecks[k])) { VT_UI.confetti(55); toast("All meals complete! 🎉"); }
    draw(); return;
  }
  if (t.dataset.itemCheck) {
    const r = getDayRec(); r.itemChecks[t.dataset.itemCheck] = t.checked;
    const mi = +t.dataset.itemCheck.split("-")[0];
    r.mealChecks[mi] = S.plan.meals[mi].items.every((_, j) => !!r.itemChecks[`${mi}-${j}`]);
    saveDB(); draw(); return;
  }
  if (t.dataset.dayQty) { const r = getDayRec(); if (t.value === "") delete r.qtyOv[t.dataset.dayQty]; else r.qtyOv[t.dataset.dayQty] = Math.max(0, +t.value); saveDB(); draw(); return; }
  if (t.dataset.setDone) {
    const r = getDayRec(), exId = t.dataset.setDone, s = +t.dataset.s;
    r.exLogs[exId] ||= []; r.exLogs[exId][s] ||= { reps: "", load: "", done: false }; r.exLogs[exId][s].done = t.checked;
    if (t.checked && !r.exLogs[exId][s].reps) { const p = getLastEx(exId)?.sets?.[s]; if (p?.reps) r.exLogs[exId][s].reps = p.reps; if (p?.load && !r.exLogs[exId][s].load) r.exLogs[exId][s].load = p.load; }
    saveDB();
    if (t.checked && +t.dataset.rest > 0) startRest(+t.dataset.rest);
    if (activeWorkoutOpen) renderActiveWorkoutOverlay(); else draw();
    return;
  }
  if (t.id === "lensFile" && t.files[0]) {
    const st = $("#lensStatus"); st.innerHTML = `<div class="banner banner-info" style="margin:0">Compressing &amp; analyzing plate…</div>`;
    try {
      const comp = await VT_AI.compressImage(t.files[0], 1024, 0.82);
      const res = await VT_AI.analyzeFoodImage(comp.base64, comp.mimeType, $("#lensNote").value, S);
      pendingLensItems = res.items.map(it => ({ name: it.name || "Food item", kcal: Math.round(+it.kcal || 0), p: +(+it.p || 0).toFixed(1), c: +(+it.c || 0).toFixed(1), f: +(+it.f || 0).toFixed(1), fib: +(+it.fib || 0).toFixed(1) }));
      const totalK = pendingLensItems.reduce((a, x) => a + x.kcal, 0);
      const totalP = pendingLensItems.reduce((a, x) => a + x.p, 0);
      st.innerHTML = `<img src="${comp.previewUrl}" alt="Plate preview" style="width:100%;max-height:170px;object-fit:cover;border-radius:12px;margin:8px 0;border:1px solid var(--line)">
        <div class="row" style="margin:4px 0 8px"><strong style="font-size:13px">Detected via ${esc(res.source)}</strong><span class="badge badge-acc tnum">${totalK} kcal · ${totalP.toFixed(0)}g P</span></div>
        ${pendingLensItems.map((it, i) => `<div class="extra-row" style="gap:6px"><input type="text" data-lens-edit="name" data-i="${i}" value="${esc(it.name)}" style="flex:1;padding:5px 7px;font-size:12.5px"><input type="number" data-lens-edit="kcal" data-i="${i}" value="${it.kcal}" style="width:68px;padding:5px 6px;font-size:12.5px;text-align:right"><input type="number" step="0.5" data-lens-edit="p" data-i="${i}" value="${it.p}" style="width:54px;padding:5px 6px;font-size:12.5px;text-align:right"><button class="icon-btn icon-btn-sm" data-action="del-lens-item" data-i="${i}">✕</button></div>`).join("")}
        <button class="btn-primary btn-block" style="margin-top:10px" data-action="commit-lens">Log to Today ✓</button>`;
    } catch (err) {
      pendingLensItems = null;
      st.innerHTML = `<div class="banner banner-warn" style="margin:0">${esc(err.message)}</div>`;
    }
    return;
  }
  if (t.id === "photoInput" && t.files[0]) {
    const fr = new FileReader();
    fr.onload = () => {
      S.photos ||= []; S.photos.push({ date: isoDate(), data: fr.result });
      saveDB(); draw(); toast("Progress photo saved locally!");
    };
    fr.readAsDataURL(t.files[0]);
  }
});

// Tactile swipe-right on meals to mark eaten
let sx = 0, sy = 0, swipeEl = null;
document.addEventListener("touchstart", e => {
  const m = e.target.closest("[data-swipe-meal]");
  if (!m) return;
  sx = e.touches[0].clientX; sy = e.touches[0].clientY; swipeEl = m;
}, { passive: true });
document.addEventListener("touchend", e => {
  if (!swipeEl) return;
  const dx = e.changedTouches[0].clientX - sx, dy = Math.abs(e.changedTouches[0].clientY - sy);
  if (dx > 72 && dy < 40) {
    const i = +swipeEl.dataset.swipeMeal, r = getDayRec();
    r.mealChecks[i] = !r.mealChecks[i];
    S.plan.meals[i].items.forEach((_, j) => r.itemChecks[`${i}-${j}`] = r.mealChecks[i]);
    navigator.vibrate?.(30); saveDB(); draw(); toast(r.mealChecks[i] ? "Meal marked eaten ✓" : "Meal unchecked");
  }
  swipeEl = null;
}, { passive: true });

window.addEventListener("resize", positionNavPill);
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modalRoot").hidden) closeModal(); });

// ---------- Boot ----------
(async () => {
  try {
    db = await openDB();
    const saved = await loadDB();
    if (saved) S = { ...S, ...saved };
    if (!S.aiConfig?.backendUrl && window.VT_CONFIG?.defaultBackendUrl) {
      S.aiConfig = { ...(S.aiConfig || {}), backendUrl: window.VT_CONFIG.defaultBackendUrl };
    }
  } catch (_) {}
  navigator.serviceWorker?.register("sw.js", { updateViaCache: "none" })
    .then(reg => reg.update().catch(() => {}))
    .catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
  draw();
  setInterval(checkReminders, 60000);
})();
