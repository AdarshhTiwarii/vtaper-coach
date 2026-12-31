/* V-Taper 3.0 — UI Helpers: Charts, V-Taper Gauge, Confetti, Audio/Noise & Rest Timer */

const VT_UI = {
  // Unit conversion helpers
  fmtWeight(kg, units) {
    if (kg === "" || kg == null || isNaN(Number(kg))) return "–";
    return units === "imperial" ? `${(Number(kg) * 2.20462).toFixed(1)} lb` : `${Number(kg).toFixed(1)} kg`;
  },
  fmtLen(cm, units) {
    if (cm === "" || cm == null || isNaN(Number(cm))) return "–";
    return units === "imperial" ? `${(Number(cm) / 2.54).toFixed(1)} in` : `${Number(cm).toFixed(1)} cm`;
  },

  // Subtle celebratory confetti burst (respects reduced motion)
  confetti(count = 46) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.getElementById("confettiCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = (canvas.width = window.innerWidth);
    const H = (canvas.height = window.innerHeight);
    const colors = ["#10b981", "#38bdf8", "#f59e0b", "#a3e635", "#fb7185", "#ffffff"];
    const parts = Array.from({ length: count }, () => ({
      x: W * 0.5 + (Math.random() - 0.5) * 140,
      y: H * 0.42,
      vx: (Math.random() - 0.5) * 11,
      vy: -6 - Math.random() * 8,
      r: 3 + Math.random() * 4,
      c: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 6,
      life: 1
    }));
    let frame = 0;
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      parts.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.vy += 0.34; p.rot += 0.14; p.life -= 0.017;
        ctx.save(); ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        ctx.restore();
      });
      if (++frame < 70) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(tick);
  },

  // Crisp SVG Line Chart
  lineChart(points, opts = {}) {
    if (!points.length) {
      return `<div class="mute" style="padding:14px 0;text-align:center">${opts.empty || "Log at least 1 entry to see your trend."}</div>`;
    }
    const W = 340, H = 148, padL = 38, padR = 14, padT = 14, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const vals = points.map(p => p.v);
    if (opts.goal && isFinite(opts.goal)) vals.push(opts.goal);
    if (opts.avg) vals.push(...opts.avg.map(p => p.v));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (hi === lo) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.14; lo -= pad; hi += pad;
    const t0 = Date.parse(points[0].d + "T12:00:00"), span = Date.parse(points.at(-1).d + "T12:00:00") - t0;
    const xOf = d => span > 0 ? padL + ((Date.parse(d + "T12:00:00") - t0) / span) * plotW : padL + plotW / 2;
    const yOf = v => padT + ((hi - v) / (hi - lo)) * plotH;
    const fmt = d => new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const color = opts.color || "var(--acc)";
    const ptsStr = points.map(p => `${xOf(p.d).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(" ");
    const avgStr = opts.avg ? opts.avg.map(p => `${xOf(p.d).toFixed(1)},${yOf(p.v).toFixed(1)}`).join(" ") : "";

    return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || "Trend chart"}">
      ${[hi - pad, (hi + lo) / 2, lo + pad].map(t => `<line x1="${padL}" y1="${yOf(t).toFixed(1)}" x2="${W - padR}" y2="${yOf(t).toFixed(1)}" stroke="var(--line)" stroke-dasharray="3 3"/><text x="${padL - 6}" y="${(yOf(t) + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="var(--mute)">${t.toFixed(1)}</text>`).join("")}
      ${opts.goal ? `<line x1="${padL}" y1="${yOf(opts.goal).toFixed(1)}" x2="${W - padR}" y2="${yOf(opts.goal).toFixed(1)}" stroke="var(--amber)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - padR}" y="${(yOf(opts.goal) - 4).toFixed(1)}" text-anchor="end" font-size="9" font-weight="700" fill="var(--amber)">Goal ${opts.goal}</text>` : ""}
      ${points.length > 1 ? `<polyline fill="none" stroke="${color}" stroke-opacity="${opts.avg ? 0.35 : 0.9}" stroke-width="2" points="${ptsStr}"/>` : ""}
      ${avgStr && opts.avg.length > 1 ? `<polyline fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round" points="${avgStr}"/>` : ""}
      ${points.map(p => `<circle cx="${xOf(p.d).toFixed(1)}" cy="${yOf(p.v).toFixed(1)}" r="3.4" fill="var(--bg-elev)" stroke="${color}" stroke-width="2"><title>${p.d}: ${p.v}</title></circle>`).join("")}
      <text x="${padL}" y="${H - 6}" font-size="9.5" fill="var(--mute)">${fmt(points[0].d)}</text>
      ${points.length > 1 ? `<text x="${W - padR}" y="${H - 6}" text-anchor="end" font-size="9.5" fill="var(--mute)">${fmt(points.at(-1).d)}</text>` : ""}
    </svg></div>`;
  },

  // Audio feedback (soft bell chime + optional brown noise focus sound)
  noiseCtx: null,
  noiseNode: null,
  noiseOn: false,
  playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [660, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = freq;
        g.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
        osc.connect(g); g.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14); osc.stop(ctx.currentTime + i * 0.14 + 0.36);
      });
    } catch (_) {}
  },
  toggleBrownNoise() {
    if (this.noiseOn) {
      this.noiseNode?.stop?.(); this.noiseCtx?.close?.();
      this.noiseNode = null; this.noiseCtx = null; this.noiseOn = false;
      return false;
    }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const bufSize = 2 * ctx.sampleRate, buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const w = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.02 * w) / 1.02; lastOut = out[i]; out[i] *= 1.8;
      }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const g = ctx.createGain(); g.gain.value = 0.09;
      src.connect(g); g.connect(ctx.destination); src.start();
      this.noiseCtx = ctx; this.noiseNode = src; this.noiseOn = true;
      return true;
    } catch (_) { return false; }
  }
};
