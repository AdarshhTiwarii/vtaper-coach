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

  _accessToken: null,
  _tokenExpiry: 0,
  SCOPE: "openid profile email https://www.googleapis.com/auth/drive.file",
  TAB_NAMES: ["Profile", "MealPlan", "WorkoutPlan", "DailyLog", "SetLogs", "Measurements", "AIHistory"],

  getEffectiveClientId(state) {
    return (state?.sheets?.oauthClientId || window.VT_CONFIG?.googleClientId || "").trim();
  },

  loadGoogleGIS() {
    if (window.google?.accounts?.oauth2) return Promise.resolve(window.google.accounts.oauth2);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = () => resolve(window.google.accounts.oauth2);
      s.onerror = () => reject(new Error("Couldn't load Google Sign-In script. Check your internet connection."));
      document.head.appendChild(s);
    });
  },

  async requestAccessToken(clientId) {
    if (this._accessToken && Date.now() < this._tokenExpiry - 60000) {
      return this._accessToken;
    }
    const oauth2 = await this.loadGoogleGIS();
    return new Promise((resolve, reject) => {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: this.SCOPE,
        callback: resp => {
          if (resp?.error) {
            reject(new Error(resp.error_description || `Google sign-in cancelled (${resp.error}).`));
            return;
          }
          this._accessToken = resp.access_token;
          this._tokenExpiry = Date.now() + (Number(resp.expires_in || 3600) * 1000);
          resolve(this._accessToken);
        }
      });
      client.requestAccessToken({ prompt: this._accessToken ? "" : "select_account" });
    });
  },

  async signInWithGoogle(state) {
    const clientId = this.getEffectiveClientId(state);
    if (!clientId) {
      throw new Error("NO_CLIENT_ID");
    }
    const token = await this.requestAccessToken(clientId);
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error("Signed in, but couldn't read Google profile info.");
    const info = await res.json();
    return {
      user: {
        name: info.given_name || info.name || "",
        fullName: info.name || "",
        email: info.email || "",
        picture: info.picture || ""
      },
      token
    };
  },

  clearToken() {
    this._accessToken = null;
    this._tokenExpiry = 0;
  },

  async _sheetsFetch(url, token, opts = {}) {
    const res = await fetch(url, {
      ...opts,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(opts.headers || {}) }
    });
    if (res.status === 401) this.clearToken();
    return res;
  },

  async syncDirectBrowserOAuth(state) {
    const clientId = this.getEffectiveClientId(state);
    if (!clientId) {
      throw new Error("Paste your free Google OAuth Client ID first (see Setup guide below) — or use Export Excel (.xlsx) offline.");
    }
    const token = await this.requestAccessToken(clientId);
    const tabs = this.buildWorkbookData(state);
    let sheetId = (state.sheets?.spreadsheetId || "").trim();
    let sheetUrl = state.sheets?.sheetUrl || "";

    // Verify existing sheet is still accessible; otherwise create a fresh 7-tab Sheet
    if (sheetId) {
      const check = await this._sheetsFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=spreadsheetId,spreadsheetUrl,sheets.properties.title`, token);
      if (check.ok) {
        const meta = await check.json();
        sheetUrl = meta.spreadsheetUrl || sheetUrl;
        const existingTitles = new Set((meta.sheets || []).map(s => s.properties?.title));
        const missing = this.TAB_NAMES.filter(t => !existingTitles.has(t));
        if (missing.length) {
          await this._sheetsFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}:batchUpdate`, token, {
            method: "POST",
            body: JSON.stringify({ requests: missing.map(title => ({ addSheet: { properties: { title } } })) })
          });
        }
      } else if (check.status === 404 || check.status === 403) {
        sheetId = "";
      } else {
        throw new Error(`Google Sheets returned HTTP ${check.status}. Make sure Google Sheets API is enabled in your Cloud project.`);
      }
    }

    if (!sheetId) {
      const title = `V-Taper Tracker — ${state.profile?.name || "Personal"}`;
      const createRes = await this._sheetsFetch("https://sheets.googleapis.com/v4/spreadsheets", token, {
        method: "POST",
        body: JSON.stringify({
          properties: { title },
          sheets: this.TAB_NAMES.map(t => ({ properties: { title: t, gridProperties: { frozenRowCount: 1 } } }))
        })
      });
      if (!createRes.ok) {
        const err = await createRes.json().catch(() => ({}));
        throw new Error(err?.error?.message || `Couldn't create Sheet (HTTP ${createRes.status}). Enable Google Sheets API in Cloud Console.`);
      }
      const created = await createRes.json();
      sheetId = created.spreadsheetId;
      sheetUrl = created.spreadsheetUrl;
    }

    // Clear old values cleanly before writing latest snapshot across all 7 tabs
    await this._sheetsFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values:batchClear`, token, {
      method: "POST",
      body: JSON.stringify({ ranges: this.TAB_NAMES.map(t => `${t}!A1:Z5000`) })
    });

    const data = Object.entries(tabs).map(([name, rows]) => ({ range: `${name}!A1`, values: rows }));
    const writeRes = await this._sheetsFetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values:batchUpdate`, token, {
      method: "POST",
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data })
    });
    if (!writeRes.ok) {
      const err = await writeRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Couldn't update Sheet rows (HTTP ${writeRes.status}).`);
    }

    return { spreadsheetId: sheetId, sheetUrl, tabCount: data.length, mode: "Google OAuth" };
  },

  async syncToGoogleSheets(state) {
    // 1. Prefer direct browser OAuth (zero backend needed, least-privilege drive.file scope)
    if (this.getEffectiveClientId(state)) {
      return this.syncDirectBrowserOAuth(state);
    }
    // 2. Fallback: companion Spring Boot API if configured with a JWT token
    const url = state.aiConfig?.backendUrl?.replace(/\/$/, "");
    if (url && state.authToken) {
      const payload = { sheetTitle: `V-Taper Tracker — ${state.profile?.name || "Personal"}`, tabs: this.buildWorkbookData(state) };
      const res = await fetch(`${url}/api/sheets/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${state.authToken}` },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("Google Sheets sync failed. Check OAuth token or backend logs.");
      return res.json();
    }
    throw new Error("Paste a free Google OAuth Client ID in Me → Google Sheets Sync (or use Export Excel .xlsx).");
  }
};
