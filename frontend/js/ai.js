/* V-Taper 3.0 — Hybrid Free AI Service (Spring Boot API -> BYO Free Gemini Key -> Local Smart Fallback)
 * Includes: Interactive Coach Chat, Photo Food Lens (Vision), Natural-Language Meal Parser & Voice Input.
 */

const VT_AI = {
  getCoachSystem(profile) {
    const style = VT_COACH_STYLES.find(c => c.id === (profile?.coachStyle || "bro")) || VT_COACH_STYLES[0];
    return `${style.prompt}
User context: Name=${profile?.name || "User"}, ${profile?.age || "?"}y ${profile?.sex || "?"}, ${profile?.cm || "?"}cm, ${profile?.kg || "?"}kg, Target=${profile?.tw || "?"}kg, Goals=${(profile?.goals || []).join("/")}, Equipment=${(profile?.equipment || []).join("/")}, Diet=${profile?.diet || "Vegetarian"}, Region=${profile?.region || "north"}, Allergies=${(profile?.allergies || []).join("/")}.
Keep answers practical, concise, India-friendly where relevant, and never give unsafe medical advice.`;
  },

  async chat(messages, state) {
    const cfg = state.aiConfig || {};
    const sys = this.getCoachSystem(state.profile);

    // 1. Companion Spring Boot backend (keeps server GEMINI_API_KEY hidden & safe)
    if (cfg.backendUrl) {
      try {
        const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/coach/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
          body: JSON.stringify({ systemPrompt: sys, coachStyle: state.profile?.coachStyle || "bro", messages })
        });
        if (res.ok) {
          const data = await res.json();
          return { text: data.reply, source: "Spring Boot + Gemini" };
        }
      } catch (_) { /* fall through cleanly */ }
    }

    // 2. BYO Free Google AI Studio Gemini API key (stored only in user's browser)
    if (cfg.geminiKey) {
      try {
        const contents = messages.slice(-10).map(m => ({ role: m.role === "ai" ? "model" : "user", parts: [{ text: m.text }] }));
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.geminiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ system_instruction: { parts: [{ text: sys }] }, contents })
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (txt) return { text: txt, source: "Gemini Free Key" };
        }
      } catch (_) { /* fall through cleanly */ }
    }

    // 3. Smart deterministic offline coach fallback
    const last = (messages.at(-1)?.text || "").toLowerCase();
    const T = state.plan?.targets || { k: 2000, p: 110 };
    if (last.includes("protein") || last.includes("eat") || last.includes("dinner")) {
      return {
        text: `For your ${state.profile?.diet || "Vegetarian"} plan (${T.p} g protein target): try pairing soya chunks (50 g dry ≈ 26 g P), low-fat paneer (100 g ≈ 20 g P), Greek yogurt/curd, or 1 scoop whey/plant protein.\n\n(Add a free Gemini key or connect the Spring Boot backend in Me → AI Coach for full personalized grilling chat!)`,
        source: "Offline Coach"
      };
    }
    if (last.includes("stall") || last.includes("plateau") || last.includes("weight")) {
      return {
        text: `Weight stalls usually come from 3 quiet culprits: unmeasured cooking oil, fewer steps on busy days, or short sleep. Check your 7-day rolling average in Progress first—if flat for 14+ days, add 1,500 steps or trim 100–150 kcal.`,
        source: "Offline Coach"
      };
    }
    return {
      text: `Got it! Based on your ${(state.profile?.goals || ["vtaper"]).join(" + ")} goal (${T.k} kcal / ${T.p} g P), focus on hitting protein first, keeping lateral raises + pulldowns controlled, and staying consistent 80% of days.\n\nTip: Paste a free Google AI Studio Gemini key in Me → AI Coach (or run the Spring Boot backend) to unlock live multi-turn grilling & Photo Food Lens!`,
      source: "Offline Coach"
    };
  },

  async analyzeFoodImage(base64Data, mimeType, note, state) {
    const cfg = state.aiConfig || {};
    const prompt = `Identify every visible food item on this plate and estimate calories (kcal), protein (g), carbs (g), fat (g), and fibre (g). Note from user: "${note || "none"}". Respond strictly as a JSON array: [{"name":"Item (portion)","kcal":180,"p":8,"c":26,"f":5,"fib":3}]. No markdown fences.`;

    // 1. Spring Boot Vision endpoint
    if (cfg.backendUrl) {
      try {
        const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/lens/analyze`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
          body: JSON.stringify({ imageBase64: base64Data, mimeType, note })
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items) && data.items.length) return { items: data.items, source: "Spring Boot Vision" };
        }
      } catch (_) {}
    }

    // 2. Direct BYO Free Gemini Vision
    if (cfg.geminiKey) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.geminiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        const raw = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return { items: parsed, source: "Gemini Vision" };
      }
    }

    throw new Error("Connect the Spring Boot backend or add a free Gemini API key in Me → AI Coach to enable Photo Food Lens.");
  },

  async parseFoodText(text, state) {
    const cfg = state.aiConfig || {};
    const prompt = `Parse this meal description into estimated macros: "${text}". Respond strictly as a JSON array: [{"name":"Item","kcal":120,"p":6,"c":15,"f":4,"fib":2}]. No markdown.`;

    if (cfg.backendUrl) {
      try {
        const res = await fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/nutrition/parse`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(state.authToken ? { Authorization: `Bearer ${state.authToken}` } : {}) },
          body: JSON.stringify({ text })
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items) && data.items.length) return { items: data.items, source: "Spring Boot + Gemini" };
        }
      } catch (_) {}
    }

    if (cfg.geminiKey) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cfg.geminiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        });
        if (res.ok) {
          const data = await res.json();
          const raw = (data?.candidates?.[0]?.content?.parts?.[0]?.text || "").replace(/```json|```/g, "").trim();
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return { items: parsed, source: "Gemini Free Key" };
        }
      } catch (_) {}
    }

    // Smart local keyword parser so voice/text quick-log still feels awesome offline!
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
