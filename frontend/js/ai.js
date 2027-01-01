/* V-Taper 3.0 — Hybrid Free AI Service
 * Priority: 1) Companion Spring Boot API  2) BYO Free Google AI Studio Gemini Key  3) Smart Offline Fallback
 * Features: Coach Chat (+ Grill-to-Plan JSON hook), Photo Food Lens (compressed Vision + editable preview),
 *           Natural-Language Meal Parser, Voice Input, and Live Connection Tester.
 */

const VT_AI = {
  DEFAULT_MODEL: "gemini-3.5-flash-lite",

  getModel(state) {
    const raw = (state.aiConfig?.model || this.DEFAULT_MODEL).trim() || this.DEFAULT_MODEL;
    if (raw === "gemini-2.5-flash" || raw === "gemini-2.5-flash-lite") return this.DEFAULT_MODEL;
    return raw;
  },

  getMode(state) {
    const cfg = state.aiConfig || {};
    if (cfg.backendUrl) return { id: "backend", label: "Spring Boot API" };
    if (cfg.geminiKey) return { id: "byo", label: `Gemini (${this.getModel(state)})` };
    return { id: "offline", label: "Offline Coach" };
  },

  getCoachSystem(profile, plan) {
    const style = VT_COACH_STYLES.find(c => c.id === (profile?.coachStyle || "bro")) || VT_COACH_STYLES[0];
    const T = plan?.targets || {};
    const validExIds = VT_EXERCISES.map(e => e.id).join(", ");
    const validFoods = Object.keys(VT_FOODS).join(", ");
    return `${style.prompt}
User context: Name=${profile?.name || "User"}, ${profile?.age || "?"}y ${profile?.sex || "?"}, ${profile?.cm || "?"}cm, ${profile?.kg || "?"}kg, Target=${profile?.tw || "?"}kg, Goals=${(profile?.goals || []).join("/")}, Equipment=${(profile?.equipment || []).join("/")}, Diet=${profile?.diet || "Vegetarian"}, Region=${profile?.region || "north"}, Days=${profile?.days || 5}, Allergies=${(profile?.allergies || []).join("/")}, CurrentTargets=${T.k || "?"}kcal/${T.p || "?"}gP.
Keep answers practical, concise, India-friendly where relevant, and never give unsafe medical advice.
When the user asks you to "grill me" to build or personalize their plan:
- Ask ONE tight round of 2-3 numbered questions at a time (injuries/equipment/days/region/food dislikes/schedule).
- Once you have enough context (usually 2 rounds, or immediately if the user says "generate my plan now"), summarize the updated plan briefly in plain text and end your reply with a single JSON block wrapped in <vtaper_plan>...</vtaper_plan>.
Use ONLY these exercise IDs: ${validExIds}
Use ONLY these food names: ${validFoods}
Day keys are weekday numbers "1"=Mon, "2"=Tue, "3"=Wed, "4"=Thu, "5"=Fri, "6"=Sat.
Schema (omit workouts or meals if unchanged):
<vtaper_plan>{"targets":{"k":2050,"p":135,"c":255,"f":56,"fib":30},"region":"north","note":"4-day V-Taper cut for bands + dumbbells","workouts":{"1":{"title":"Back & Width","items":[{"id":"lat_pulldown","sets":4,"reps":"10-15"},{"id":"lateral_raise","sets":4,"reps":"12-20","superset":"A"},{"id":"face_pull","sets":3,"reps":"15-20","superset":"A"}]}},"meals":[{"name":"Breakfast","time":"08:00","items":[["Rolled oats",50],["Toned milk",250],["Banana",80]]}]}</vtaper_plan>`;
  },

  friendlyError(status, detail) {
    if (status === 400 || status === 401 || status === 403) return "Invalid, revoked, or restricted Gemini API key. Generate a fresh key at aistudio.google.com/apikey.";
    if (status === 404) return "Selected Gemini model wasn't found. Try gemini-3.5-flash-lite or gemini-4-hydrogen.";
    if (status === 429) return "Free-tier rate limit hit (429). Wait ~30 seconds and try again.";
    if (status === 503) return "Google's AI server is momentarily overloaded (503). Tap send again in a few seconds!";
    return detail || `Request failed (${status}).`;
  },

  extractPlanBlock(text, state = null) {
    const m = String(text || "").match(/<vtaper_plan>([\s\S]*?)<\/vtaper_plan>/i);
    if (!m) return { cleanText: text, planUpdate: null };
    try {
      const obj = JSON.parse(m[1].trim());
      if (!obj || typeof obj !== "object") return { cleanText: text, planUpdate: null };
      const tSrc = obj.targets && typeof obj.targets === "object" ? obj.targets : obj;
      const kcal = Number(tSrc.k);
      const hasTargets = Number.isFinite(kcal) && kcal >= 1200 && kcal <= 4500 && Number(tSrc.p) > 0;
      const targets = hasTargets ? {
        k: Math.round(kcal),
        p: Math.max(40, Math.round(Number(tSrc.p))),
        c: Math.max(50, Math.round(Number(tSrc.c || 200))),
        f: Math.max(25, Math.round(Number(tSrc.f || 55))),
        fib: Math.max(18, Math.round(Number(tSrc.fib || 28)))
      } : null;

      // Validate & hydrate workout split against catalog so demo photos & cues always stay intact
      const eq = state?.profile?.equipment || ["bands"];
      const customEx = state?.customExercises || [];
      let workouts = null;
      if (obj.workouts && typeof obj.workouts === "object") {
        const cleanW = {};
        for (const [dayKey, w] of Object.entries(obj.workouts)) {
          const d = Number(dayKey);
          if (!(d >= 0 && d <= 6) || !w || !Array.isArray(w.items)) continue;
          const items = [];
          for (const rawItem of w.items) {
            const ex = findExercise(rawItem?.id, customEx);
            if (!ex) continue;
            items.push({
              id: ex.id,
              name: pickVariant(ex, eq),
              sets: Math.min(6, Math.max(1, Math.round(Number(rawItem.sets || ex.defaultSets)))),
              reps: String(rawItem.reps || ex.defaultReps).slice(0, 20),
              restSec: ex.restSec,
              tempo: ex.tempo,
              superset: rawItem.superset ? String(rawItem.superset).slice(0, 2).toUpperCase() : null,
              vtaper: !!ex.vtaper,
              category: ex.category
            });
          }
          if (items.length) cleanW[d] = { title: String(w.title || "Workout").slice(0, 48), items };
        }
        if (Object.keys(cleanW).length) workouts = cleanW;
      }

      // Validate meals against VT_FOODS catalog (plus user's customFoods)
      const foodCatalog = { ...VT_FOODS, ...(state?.customFoods || {}) };
      let meals = null;
      if (Array.isArray(obj.meals) && obj.meals.length) {
        const cleanM = [];
        for (const meal of obj.meals.slice(0, 6)) {
          if (!meal || !Array.isArray(meal.items)) continue;
          const items = [];
          for (const entry of meal.items) {
            const fName = Array.isArray(entry) ? entry[0] : entry?.f;
            const qty = Number(Array.isArray(entry) ? entry[1] : entry?.q);
            if (typeof fName === "string" && foodCatalog[fName] && Number.isFinite(qty) && qty > 0 && qty <= 1000) {
              items.push({ f: fName, q: Math.round(qty) });
            }
          }
          if (items.length) {
            cleanM.push({
              name: String(meal.name || "Meal").slice(0, 30),
              time: /^\d{2}:\d{2}$/.test(String(meal.time || "")) ? String(meal.time) : "12:00",
              items
            });
          }
        }
        if (cleanM.length >= 2) meals = cleanM;
      }

      const validRegions = new Set(VT_REGIONS.map(r => r.id));
      const region = validRegions.has(obj.region) ? obj.region : null;
      const validDiets = new Set(["Vegetarian", "Eggetarian", "Non-veg"]);
      const diet = validDiets.has(obj.diet) ? obj.diet : null;

      if (!targets && !workouts && !meals && !region) {
        return { cleanText: text.replace(m[0], "").trim(), planUpdate: null };
      }
      return {
        cleanText: text.replace(m[0], "").trim(),
        planUpdate: {
          // Flat top-level k/p/c/f/fib preserved for compatibility with older chat history entries
          ...(targets || {}),
          targets,
          workouts,
          meals,
          region,
          diet,
          note: String(obj.note || "AI Coach personalized update").slice(0, 140)
        }
      };
    } catch (_) {}
    return { cleanText: text, planUpdate: null };
  },

  async testConnection(state) {
    const cfg = state.aiConfig || {};
    if (cfg.backendUrl) {
      const url = `${cfg.backendUrl.replace(/\/$/, "")}/api/health`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Backend returned HTTP ${res.status}.`);
      const data = await res.json();
      return {
        ok: true,
        source: "Spring Boot API",
        detail: data.geminiConfigured
          ? `Server online (v${data.version}) · Gemini key configured ✓`
          : `Server online (v${data.version}), but GEMINI_API_KEY is empty on server.`
      };
    }
    if (cfg.geminiKey) {
      const model = this.getModel(state);
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.geminiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: "Reply with exactly: OK" }] }] })
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(this.friendlyError(res.status, body?.error?.message));
      }
      return { ok: true, source: model, detail: `Connected to ${model} (Google AI Studio Free Tier) ✓` };
    }
    throw new Error("Paste a free Gemini API key or a Spring Boot backend URL first.");
  },

  async chat(messages, state) {
    const cfg = state.aiConfig || {};
    const sys = this.getCoachSystem(state.profile, state.plan);

    // 1. Companion Spring Boot backend (keeps GEMINI_API_KEY off the browser)
    if (cfg.backendUrl) {
      try {
        const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/coach/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
          body: JSON.stringify({ systemPrompt: sys, coachStyle: state.profile?.coachStyle || "bro", messages })
        });
        if (res.ok) {
          const data = await res.json();
          const parsed = this.extractPlanBlock(data.reply, state);
          return { text: parsed.cleanText, planUpdate: parsed.planUpdate, source: `Spring Boot · ${data.provider || "Gemini"}` };
        }
        const errBody = await res.json().catch(() => ({}));
        if (!cfg.geminiKey) {
          return { text: `⚠️ Backend error: ${this.friendlyError(res.status, errBody.message)}`, source: "Error", isError: true };
        }
      } catch (e) {
        if (!cfg.geminiKey) {
          return { text: `⚠️ Couldn't reach Spring Boot backend (${cfg.backendUrl}). Check that it's running or add a free Gemini key in Me → AI Coach.`, source: "Error", isError: true };
        }
      }
    }

    // 2. Direct BYO Free Google AI Studio Gemini Key (with automatic 503/429 fallback)
    if (cfg.geminiKey) {
      const primary = this.getModel(state);
      const secondary = primary === "gemini-3.5-flash-lite" ? "gemini-4-hydrogen" : "gemini-3.5-flash-lite";
      const candidates = [primary, secondary];
      const contents = messages.slice(-12).map(m => ({ role: m.role === "ai" ? "model" : "user", parts: [{ text: m.text }] }));
      let lastErr = null;
      for (const model of candidates) {
        try {
          const payload = { system_instruction: { parts: [{ text: sys }] }, contents };
          if (model.startsWith("gemini-4-")) payload.generationConfig = { thinkingConfig: { thinkingLevel: "LOW" } };
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.geminiKey },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            const data = await res.json();
            const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
            if (raw) {
              const parsed = this.extractPlanBlock(raw, state);
              return { text: parsed.cleanText, planUpdate: parsed.planUpdate, source: model };
            }
          } else {
            const errBody = await res.json().catch(() => ({}));
            lastErr = { status: res.status, message: errBody?.error?.message };
            if (![503, 429, 404].includes(res.status)) break;
          }
        } catch (e) {
          lastErr = { status: 0, message: "Network issue reaching Gemini API. Check your connection and try again." };
        }
      }
      if (lastErr) {
        const msg = lastErr.status ? this.friendlyError(lastErr.status, lastErr.message) : lastErr.message;
        return { text: `⚠️ ${msg}`, source: "Gemini Error", isError: true };
      }
    }

    // 3. Smart offline coach fallback (when no backend/key configured)
    const last = (messages.at(-1)?.text || "").toLowerCase();
    const T = state.plan?.targets || { k: 2000, p: 110 };
    if (last.includes("grill")) {
      return {
        text: `I'd love to grill you and update your targets! First quick round:\n1) Any injuries or foods you dislike?\n2) How many minutes per workout can you realistically give?\n3) Home, gym, or both?\n\n(Add your free Google AI Studio key in Me → AI Coach for full live Gemini grilling + auto plan updates!)`,
        source: "Offline Coach"
      };
    }
    if (last.includes("protein") || last.includes("eat") || last.includes("dinner")) {
      return {
        text: `For your ${state.profile?.diet || "Vegetarian"} plan (${T.p} g protein target): try soya chunks (50 g dry ≈ 26 g P), low-fat paneer (100 g ≈ 20 g P), Greek yogurt/curd, or 1 scoop whey/plant protein.\n\n(Add a free Gemini key in Me → AI Coach for personalized chat!)`,
        source: "Offline Coach"
      };
    }
    if (last.includes("stall") || last.includes("plateau") || last.includes("weight")) {
      return {
        text: `Weight stalls usually come from unmeasured cooking oil, fewer steps, or short sleep. Check your 7-day rolling average in Progress—if flat for 14+ days, add 1,500 steps or trim 100–150 kcal.`,
        source: "Offline Coach"
      };
    }
    return {
      text: `Got it! Stay focused on hitting ${T.p} g protein inside ${T.k} kcal and keeping lateral raises + pulldowns controlled.\n\nTip: Paste a free Google AI Studio Gemini key in Me → AI Coach to unlock live multi-turn coaching & Photo Food Lens!`,
      source: "Offline Coach"
    };
  },

  compressImage(file, maxDim = 1024, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image format."));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w; canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", quality);
          resolve({ base64: dataUrl.split(",")[1], mimeType: "image/jpeg", previewUrl: dataUrl });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  async analyzeFoodImage(base64Data, mimeType, note, state) {
    const cfg = state.aiConfig || {};
    const prompt = `Identify every visible food item on this plate and estimate realistic Indian/global portion calories (kcal), protein (g), carbs (g), fat (g), and fibre (g). Note from user: "${note || "none"}". Return a JSON array matching: [{"name":"Item (portion)","kcal":180,"p":8,"c":26,"f":5,"fib":3}].`;

    if (cfg.backendUrl) {
      const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/lens/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
        body: JSON.stringify({ imageBase64: base64Data, mimeType, note })
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length) return { items: data.items, source: `Spring Boot · ${data.provider || "Gemini Vision"}` };
      } else if (!cfg.geminiKey) {
        const err = await res.json().catch(() => ({}));
        throw new Error(this.friendlyError(res.status, err.message));
      }
    }

    if (cfg.geminiKey) {
      const model = this.getModel(state);
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.geminiKey },
        body: JSON.stringify({
          generationConfig: { responseMimeType: "application/json" },
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }]
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(this.friendlyError(res.status, err?.error?.message));
      }
      const data = await res.json();
      const raw = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return { items: parsed, source: `${model} Vision` };
      throw new Error("No food items detected. Try a brighter, closer photo.");
    }

    throw new Error("Add your free Gemini API key in Me → AI Coach (or connect the Spring Boot backend) to enable Photo Food Lens.");
  },

  async parseFoodText(text, state) {
    const cfg = state.aiConfig || {};
    const prompt = `Parse this meal description into estimated macros: "${text}". Return a JSON array: [{"name":"Item","kcal":120,"p":6,"c":15,"f":4,"fib":2}].`;

    if (cfg.backendUrl) {
      try {
        const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/nutrition/parse`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
          body: JSON.stringify({ text })
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items) && data.items.length) return { items: data.items, source: `Spring Boot · ${data.provider || "Gemini"}` };
        }
      } catch (_) {}
    }

    if (cfg.geminiKey) {
      const model = this.getModel(state);
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": cfg.geminiKey },
          body: JSON.stringify({
            generationConfig: { responseMimeType: "application/json" },
            contents: [{ parts: [{ text: prompt }] }]
          })
        });
        if (res.ok) {
          const data = await res.json();
          const raw = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/```json|```/g, "").trim();
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) return { items: parsed, source: model };
        }
      } catch (_) {}
    }

    // Smart local keyword parser fallback
    const low = text.toLowerCase();
    const hits = [];
    const lookup = [
      { rx: /(\d+)?\s*(butter\s+)?roti|chapati/, mult: m => Number(m[1] || 1), build: (n, m) => ({ name: `${n} ${m[2] ? "Butter " : ""}Roti`, kcal: n * (m[2] ? 135 : 105), p: +(n * 3.5).toFixed(1), c: n * 21, f: n * (m[2] ? 4 : 0.6), fib: n * 3 }) },
      { rx: /(\d+)?\s*(boiled\s+)?egg/, mult: m => Number(m[1] || 1), build: n => ({ name: `${n} Egg${n > 1 ? "s" : ""}`, kcal: n * 72, p: +(n * 6.5).toFixed(1), c: +(n * 0.5).toFixed(1), f: n * 5, fib: 0 }) },
      { rx: /paneer/, mult: () => 1, build: () => ({ name: "Paneer bowl", kcal: 240, p: 16, c: 8, f: 16, fib: 2 }) },
      { rx: /dal/, mult: () => 1, build: () => ({ name: "Dal bowl", kcal: 130, p: 8, c: 22, f: 1.5, fib: 4 }) },
      { rx: /soya/, mult: () => 1, build: () => ({ name: "Soya chunks serving", kcal: 173, p: 26, c: 16, f: 0.3, fib: 6.5 }) },
      { rx: /chai|tea/, mult: () => 1, build: () => ({ name: "Chai", kcal: 75, p: 2, c: 11, f: 2.5, fib: 0 }) },
      { rx: /whey|protein shake/, mult: () => 1, build: () => ({ name: "1 Scoop whey", kcal: 120, p: 24, c: 2.5, f: 1.5, fib: 0 }) },
      { rx: /banana/, mult: () => 1, build: () => ({ name: "1 Banana", kcal: 95, p: 1.2, c: 24, f: 0.3, fib: 2.8 }) },
      { rx: /sattu/, mult: () => 1, build: () => ({ name: "Sattu sharbat", kcal: 160, p: 8, c: 26, f: 2.5, fib: 4 }) },
      { rx: /idli/, mult: () => 2, build: () => ({ name: "2 Idli + sambar", kcal: 175, p: 6, c: 34, f: 1.2, fib: 3 }) },
      { rx: /poha/, mult: () => 1, build: () => ({ name: "Poha bowl", kcal: 220, p: 5, c: 40, f: 4.5, fib: 2.5 }) }
    ];
    for (const row of lookup) {
      const m = low.match(row.rx);
      if (m) hits.push(row.build(row.mult(m), m));
    }
    if (!hits.length) {
      hits.push({ name: text.trim().slice(0, 40) || "Meal item", kcal: 200, p: 10, c: 25, f: 6, fib: 2 });
    }
    return { items: hits, source: "Offline Estimate" };
  },

  startVoice(onResult, onError) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { onError?.("Voice input isn't supported in this browser (try Chrome or Edge)."); return null; }
    const rec = new SR();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = e => onResult?.(e.results[0][0].transcript);
    rec.onerror = () => onError?.("Couldn't catch voice—check mic permission or type instead.");
    rec.start();
    return rec;
  }
};
