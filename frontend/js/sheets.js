/* V-Taper 3.0 — Multi-tab Google Sheets Sync & Lazy Excel Export/Import
 * Exact 7-tab schema: Profile, MealPlan, WorkoutPlan, DailyLog, SetLogs, Measurements, AIHistory.
 */

const VT_SHEETS = {
  loadSheetJS() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
      s.onload = () => resolve(window.XLSX);
      s.onerror = () => reject("Connect to internet to load Excel tools.");
      document.head.appendChild(s);
    });
  },

  buildWorkbookData(state) {
    const p = state.profile || {};
    const t = state.plan?.targets || {};
    const profileRows = [
      ["Field", "Value"],
      ["Name", p.name || ""], ["Age", p.age || ""], ["Sex", p.sex || ""],
      ["Height cm", p.cm || ""], ["Weight kg", p.kg || ""], ["Target kg", p.tw || ""],
      ["Goals", (p.goals || []).join(", ")], ["Equipment", (p.equipment || []).join(", ")],
      ["Diet", p.diet || ""], ["Region", p.region || ""], ["Allergies", (p.allergies || []).join(", ")],
      ["Coach Style", p.coachStyle || "bro"], ["Theme", state.theme || "mint"],
      ["Target kcal", t.k || 0], ["Target Protein g", t.p || 0], ["Target Carbs g", t.c || 0], ["Target Fat g", t.f || 0]
    ];

    const mealRows = [["Meal", "Time", "Food", "Qty", "kcal", "Protein g", "Carbs g", "Fat g", "Fibre g"]];
    (state.plan?.meals || []).forEach(m => m.items.forEach(it => {
      const f = state.customFoods?.[it.f] || VT_FOODS[it.f] || { m: [0, 0, 0, 0, 0] };
      const mac = f.m.map(v => +((v * it.q) / 100).toFixed(1));
      mealRows.push([m.name, m.time || "", it.f, it.q, ...mac]);
    }));

    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const workoutRows = [["Day", "Exercise", "Sets", "Reps", "Rest s", "Tempo", "Superset"]];
    Object.entries(state.plan?.workouts || {}).forEach(([d, w]) => {
      w.items.forEach(ex => workoutRows.push([`${dayNames[d]}: ${w.title}`, ex.name, ex.sets, ex.reps, ex.restSec || 75, ex.tempo || "", ex.superset || ""]));
    });

    const dailyRows = [["Date", "Weight kg", "Waist cm", "Steps", "Sleep h", "Water", "Meals Done", "Extras kcal", "Note"]];
    const setRows = [["Date", "Exercise", "Set #", "Reps", "Load", "Done"]];
    const measRows = [["Date", "Weight kg", "Waist cm", "Shoulder cm", "Chest cm"]];
    Object.keys(state.days || {}).sort().forEach(ds => {
      const r = state.days[ds];
      const mealsDone = Object.values(r.mealChecks || {}).filter(Boolean).length;
      const exKcal = (r.extras || []).reduce((a, b) => a + (Number(b.kcal) || 0), 0);
      dailyRows.push([ds, r.kg || "", r.waist || "", r.steps || "", r.sleep || "", r.water || 0, mealsDone, exKcal, r.note || ""]);
      if (r.kg || r.waist || r.shoulder || r.chest) measRows.push([ds, r.kg || "", r.waist || "", r.shoulder || "", r.chest || ""]);
      Object.entries(r.exLogs || {}).forEach(([exId, sets]) => {
        sets.forEach((st, idx) => setRows.push([ds, exId, idx + 1, st.reps || "", st.load || "", st.done ? "Yes" : "No"]));
      });
    });

    const aiRows = [["Role", "Message"]];
    (state.aiHistory || []).slice(-50).forEach(h => aiRows.push([h.role, h.text]));

    return { Profile: profileRows, MealPlan: mealRows, WorkoutPlan: workoutRows, DailyLog: dailyRows, SetLogs: setRows, Measurements: measRows, AIHistory: aiRows };
  },

  async exportExcel(state) {
    const X = await this.loadSheetJS();
    const u = X.utils;
    const wb = u.book_new();
    const sheets = this.buildWorkbookData(state);
    Object.entries(sheets).forEach(([name, rows]) => u.book_append_sheet(wb, u.aoa_to_sheet(rows), name));
    X.writeFile(wb, `vtaper-workbook-${new Date().toISOString().slice(0, 10)}.xlsx`);
  },

  async syncToGoogleSheets(state) {
    const url = state.aiConfig?.backendUrl?.replace(/\/$/, "");
    if (!url || !state.authToken) {
      throw new Error("Sign in with Google via the Spring Boot backend in Me → Account & Sync to sync directly to your Drive Sheet.");
    }
    const payload = { sheetTitle: `V-Taper Tracker — ${state.profile?.name || "Personal"}`, tabs: this.buildWorkbookData(state) };
    const res = await fetch(`${url}/api/sheets/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.authToken}` },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error("Google Sheets sync failed. Check OAuth token or backend logs.");
    return res.json();
  }
};
