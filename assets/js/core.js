/* Sam's Stash — Shared core state, tamper-evident saves, run validation, Web Audio SFX (muted by default), seeded Daily PRNG, achievements & leaderboard */
(function () {
  "use strict";

  const STORAGE_KEY = "sams_stash_v2";
  const LEGACY_KEY = "sams_stash_v1";
  const SALT_KEY = "sams_stash_id";
  const INTEGRITY_PEPPER = "SS::2026::7f3c9b1e::no-shortcuts";

  const GAMES = [
    {
      id: "gate-crash",
      title: "Gate Crash",
      category: "cs",
      unit: "pts",
      accent: "#3fd8e8",
      url: "games/gate-crash/",
      maxScore: 5000,
      minDurationMs: 2500,
      rivals: [
        { name: "BITFLIP99", score: 780 },
        { name: "BYTE_BANDIT", score: 620 },
        { name: "BOOL_BOSS", score: 490 },
        { name: "NAND_FAN", score: 340 },
        { name: "CTRL_Z", score: 210 }
      ]
    },
    {
      id: "packet-thief",
      title: "Packet Thief",
      category: "cs",
      unit: "pts",
      accent: "#3fd8e8",
      url: "games/packet-thief/",
      maxScore: 6000,
      minDurationMs: 2500,
      rivals: [
        { name: "FIBRE_WIZ", score: 1250 },
        { name: "WIFI_BLAMER", score: 940 },
        { name: "PING_400", score: 710 },
        { name: "PIXEL_GHOST", score: 520 },
        { name: "LOOSE_CAT6", score: 320 }
      ]
    },
    {
      id: "db-millionaire",
      title: "Who Wants to Be Rich?",
      category: "cs",
      unit: "$",
      accent: "#3fd8e8",
      url: "games/db-millionaire/",
      maxScore: 1000000,
      minDurationMs: 2000,
      validScores: [0, 100, 250, 500, 1000, 2000, 4000, 8000, 16000, 32000, 125000, 500000, 1000000],
      rivals: [
        { name: "3NF_ENJOYER", score: 500000 },
        { name: "NULL_PTR", score: 125000 },
        { name: "JOIN_MYTH", score: 32000 },
        { name: "DROP_TABLE", score: 8000 },
        { name: "EXCEL_USER", score: 1000 }
      ]
    },
    {
      id: "biscuit-bake-off",
      title: "Biscuit Bake-Off",
      category: "fun",
      unit: "pts",
      accent: "#f4c84a",
      url: "games/biscuit-bake-off/",
      maxScore: 100,
      minDurationMs: 4000,
      rivals: [
        { name: "CRUMB_LORD", score: 94 },
        { name: "OVEN_TIMER", score: 86 },
        { name: "SCONE_WIZ", score: 77 },
        { name: "BURNT_TOP", score: 63 },
        { name: "RAW_MIDDLE", score: 48 }
      ]
    },
    {
      id: "one-more-run",
      title: "One More Run",
      category: "fun",
      unit: "pts",
      accent: "#f4c84a",
      url: "games/one-more-run/",
      maxScore: 1000,
      minDurationMs: 1200,
      rivals: [
        { name: "RING_SNIPER", score: 42 },
        { name: "LAG_EXCUSE", score: 29 },
        { name: "ARC_CHASER", score: 22 },
        { name: "ONE_SEC_BRO", score: 14 },
        { name: "MISSED_IT", score: 7 }
      ]
    },
    {
      id: "wobble-waiter",
      title: "Wobble Waiter",
      category: "fun",
      unit: "s",
      accent: "#f4c84a",
      url: "games/wobble-waiter/",
      maxScore: 1200,
      minDurationMs: 1000,
      rivals: [
        { name: "TRAY_GOES_BRR", score: 48 },
        { name: "NO_PANCAKE", score: 35 },
        { name: "TRAY_PRO", score: 26 },
        { name: "CHICKEN_OP", score: 18 },
        { name: "BANANA_VICTIM", score: 9 }
      ]
    }
  ];

  const GAME_IDS = new Set(GAMES.map((g) => g.id));

  const ACHIEVEMENTS = [
    { id: "first-coin", icon: "🪙", title: "First Coin", desc: "Start a run in any game.", quip: "Productive afternoon officially cancelled." },
    { id: "o-adjacent", icon: "📘", title: "O-Adjacent", desc: "Play any Computer Science game.", quip: "Technically studying if nobody asks." },
    { id: "full-pantry", icon: "🕹️", title: "Full Pantry", desc: "Play all 6 games in Sam's Stash.", quip: "There is definitely homework due soon." },
    { id: "brave-audio", icon: "🔊", title: "Living Dangerously", desc: "Unmute the arcade sound effects.", quip: "Bold move in a quiet room." },
    { id: "daily-regular", icon: "📅", title: "Daily Regular", desc: "Complete any Daily Challenge.", quip: "Same seed, same questionable reflexes." },
    { id: "boolean-boss", icon: "⚡", title: "Boolean Boss", desc: "Score 400+ in Gate Crash.", quip: "AND / OR / NOT sorry about it." },
    { id: "copper-clear", icon: "🧙", title: "Packet Paladin", desc: "Clear Act 1 (Copper) in Packet Thief.", quip: "Sir Latency filed a complaint." },
    { id: "dba-material", icon: "💾", title: "Unpaid DBA", desc: "Reach $16,000+ in Who Wants to Be Rich?", quip: "Still normalized, still broke." },
    { id: "flaky-legend", icon: "🥐", title: "Flaky Legend", desc: "Score 85+ in Biscuit Bake-Off.", quip: "Would have gotten a 7, easily." },
    { id: "just-one-more", icon: "🎯", title: "Just One More", desc: "Hit a 5x PERFECT streak in One More Run.", quip: "That is what everyone says." },
    { id: "chicken-wrangler", icon: "🐔", title: "Chicken Wrangler", desc: "Stack 8+ items in Wobble Waiter.", quip: "Health code violations: muted." },
    { id: "top-of-board", icon: "👑", title: "Top of the Stash", desc: "Take #1 on any game's leaderboard.", quip: "Screenshot it before the rivals wake up." }
  ];

  const ACH_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // Two independent keyed 32-bit digests combined for tamper-evident client saves
  function computeDigest(payload) {
    const salt = getDeviceSalt();
    const inputA = `${INTEGRITY_PEPPER}|${salt}|A|${payload}`;
    const inputB = `${payload}|B|${salt}|${INTEGRITY_PEPPER}`;
    let h1 = 0x811c9dc5 >>> 0;
    let h2 = 0x9e3779b9 >>> 0;
    for (let i = 0; i < inputA.length; i++) {
      h1 ^= inputA.charCodeAt(i);
      h1 = Math.imul(h1, 0x01000193) >>> 0;
      h1 = ((h1 << 7) | (h1 >>> 25)) >>> 0;
    }
    for (let i = 0; i < inputB.length; i++) {
      h2 ^= inputB.charCodeAt(i) + ((i * 31) & 0xff);
      h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
      h2 ^= h2 >>> 13;
      h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
    }
    const h3 = (hashString(inputA + "::" + inputB) ^ h1 ^ (h2 << 1)) >>> 0;
    return [h1, h2, h3].map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function encodePayload(jsonStr) {
    try {
      const bytes = new TextEncoder().encode(jsonStr);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch {
      return btoa(unescape(encodeURIComponent(jsonStr))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }
  }

  function decodePayload(b64url) {
    const pad = b64url.length % 4 ? "=".repeat(4 - (b64url.length % 4)) : "";
    const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const bin = atob(b64);
    try {
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch {
      return decodeURIComponent(escape(bin));
    }
  }

  function getDeviceSalt() {
    try {
      let salt = localStorage.getItem(SALT_KEY);
      if (!salt || !/^[a-f0-9]{16,32}$/.test(salt)) {
        salt = (
          Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, "0") +
          Date.now().toString(16).padStart(12, "0").slice(-8)
        );
        localStorage.setItem(SALT_KEY, salt);
      }
      return salt;
    } catch {
      return "ephemeral0000001";
    }
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getGameMeta(gameId) {
    return GAMES.find((g) => g.id === gameId) || null;
  }

  function sanitizeHandle(name) {
    const clean = String(name ?? "SAM")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 12);
    return clean || "SAM";
  }

  function validateScore(gameId, rawScore) {
    const meta = getGameMeta(gameId);
    if (!meta) return null;
    const n = Number(rawScore);
    if (!Number.isFinite(n) || n < 0) return null;
    const score = Math.round(n);
    if (score > meta.maxScore) return null;
    if (Array.isArray(meta.validScores) && !meta.validScores.includes(score)) return null;
    return score;
  }

  function defaultState() {
    return {
      v: 2,
      muted: true, // Always mute by default
      playerName: "SAM",
      totalPlays: 0,
      plays: {},
      best: {},
      daily: {}, // { "YYYY-MM-DD": { "game-id": score } }
      achievements: {}, // { "id": timestamp }
      scores: {} // { "game-id": [ { name, score, date, daily } ] }
    };
  }

  function sanitizeState(raw) {
    const clean = defaultState();
    if (!raw || typeof raw !== "object") return clean;
    clean.muted = typeof raw.muted === "boolean" ? raw.muted : true;
    clean.playerName = sanitizeHandle(raw.playerName);

    let sumPlays = 0;
    if (raw.plays && typeof raw.plays === "object") {
      for (const [gid, count] of Object.entries(raw.plays)) {
        if (!GAME_IDS.has(gid)) continue;
        const c = Math.max(0, Math.min(100000, Math.floor(Number(count) || 0)));
        if (c > 0) {
          clean.plays[gid] = c;
          sumPlays += c;
        }
      }
    }
    clean.totalPlays = sumPlays;

    if (raw.scores && typeof raw.scores === "object") {
      for (const [gid, list] of Object.entries(raw.scores)) {
        if (!GAME_IDS.has(gid) || !Array.isArray(list)) continue;
        const valid = [];
        for (const entry of list) {
          if (!entry || typeof entry !== "object") continue;
          const sc = validateScore(gid, entry.score);
          if (sc === null || sc <= 0) continue;
          const dt = typeof entry.date === "string" && DATE_RE.test(entry.date) ? entry.date : todayKey();
          valid.push({
            name: sanitizeHandle(entry.name || clean.playerName),
            score: sc,
            date: dt,
            daily: Boolean(entry.daily)
          });
        }
        valid.sort((a, b) => b.score - a.score);
        if (valid.length) clean.scores[gid] = valid.slice(0, 10);
      }
    }

    if (raw.best && typeof raw.best === "object") {
      for (const [gid, val] of Object.entries(raw.best)) {
        if (!GAME_IDS.has(gid)) continue;
        const sc = validateScore(gid, val);
        if (sc === null || sc <= 0) continue;
        // Personal best cannot exceed highest recorded legitimate score when scores exist
        const topRecorded = clean.scores[gid] && clean.scores[gid][0] ? clean.scores[gid][0].score : 0;
        if (topRecorded > 0 && sc <= topRecorded) clean.best[gid] = sc;
        else if (topRecorded > 0) clean.best[gid] = topRecorded;
      }
    }

    if (raw.daily && typeof raw.daily === "object") {
      for (const [dk, map] of Object.entries(raw.daily)) {
        if (!DATE_RE.test(dk) || !map || typeof map !== "object") continue;
        const cleanMap = {};
        for (const [gid, val] of Object.entries(map)) {
          if (!GAME_IDS.has(gid)) continue;
          const sc = validateScore(gid, val);
          if (sc !== null) cleanMap[gid] = sc;
        }
        if (Object.keys(cleanMap).length) clean.daily[dk] = cleanMap;
      }
    }

    if (raw.achievements && typeof raw.achievements === "object") {
      for (const [aid, ts] of Object.entries(raw.achievements)) {
        if (!ACH_IDS.has(aid)) continue;
        const t = Number(ts);
        if (Number.isFinite(t) && t > 1700000000000 && t <= Date.now() + 86400000) {
          clean.achievements[aid] = Math.floor(t);
        }
      }
    }

    return clean;
  }

  let tamperedOnLoad = false;

  function loadState() {
    try {
      const envelope = localStorage.getItem(STORAGE_KEY);
      if (envelope) {
        if (!envelope.startsWith("v2:")) {
          tamperedOnLoad = true;
          return defaultState();
        }
        const body = envelope.slice(3);
        const dot = body.lastIndexOf(".");
        if (dot <= 0) {
          tamperedOnLoad = true;
          return defaultState();
        }
        const encoded = body.slice(0, dot);
        const sig = body.slice(dot + 1);
        const expected = computeDigest(encoded);
        if (sig !== expected) {
          tamperedOnLoad = true;
          return defaultState();
        }
        const parsed = JSON.parse(decodePayload(encoded));
        return sanitizeState(parsed);
      }

      // One-time clean migration from v1 (sanitized strictly)
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        localStorage.removeItem(LEGACY_KEY);
        const migrated = sanitizeState(JSON.parse(legacy));
        persistState(migrated);
        return migrated;
      }
      return defaultState();
    } catch {
      tamperedOnLoad = true;
      return defaultState();
    }
  }

  function persistState(obj) {
    try {
      const cleanJson = JSON.stringify(obj);
      const encoded = encodePayload(cleanJson);
      const sig = computeDigest(encoded);
      localStorage.setItem(STORAGE_KEY, `v2:${encoded}.${sig}`);
    } catch {
      // Storage unavailable (private browsing, etc.)
    }
  }

  let state = loadState();
  function saveState() {
    persistState(state);
  }

  // Active in-memory run sessions to prevent fake/double/instant score submissions
  const activeRuns = new Map();

  function formatScore(gameId, val) {
    const meta = getGameMeta(gameId);
    const n = Math.round(Number(val) || 0);
    if (!meta) return String(n);
    if (meta.unit === "$") return "$" + n.toLocaleString("en-US");
    if (meta.unit === "s") return n + "s";
    return n.toLocaleString("en-US");
  }

  // ---- Toast queue ----
  let toastStack = null;
  function ensureToastStack() {
    if (toastStack && document.body.contains(toastStack)) return toastStack;
    toastStack = document.createElement("div");
    toastStack.className = "toast-stack";
    toastStack.setAttribute("aria-live", "polite");
    document.body.appendChild(toastStack);
    return toastStack;
  }

  function showToast(icon, kicker, title, sub) {
    const stack = ensureToastStack();
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML =
      `<div class="toast-icon">${escapeHtml(icon)}</div>` +
      `<div><div class="toast-kicker">${escapeHtml(kicker)}</div>` +
      `<div class="toast-title">${escapeHtml(title)}</div>` +
      (sub ? `<div class="toast-sub">${escapeHtml(sub)}</div>` : "") +
      `</div>`;
    stack.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 350);
    }, 3600);
  }

  // ---- Achievements ----
  function unlockAchievement(id) {
    if (!ACH_IDS.has(id) || state.achievements[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    state.achievements[id] = Date.now();
    saveState();
    showToast(def.icon, "ACHIEVEMENT UNLOCKED", def.title, def.quip);
    SFX.achievement();
    document.dispatchEvent(new CustomEvent("stash:achievement", { detail: def }));
    return true;
  }

  function checkCollectionAchievements(gameId) {
    unlockAchievement("first-coin");
    const meta = getGameMeta(gameId);
    if (meta && meta.category === "cs") unlockAchievement("o-adjacent");
    const playedAll = GAMES.every((g) => (state.plays[g.id] || 0) > 0);
    if (playedAll) unlockAchievement("full-pantry");
  }

  // ---- Plays / Scores / Leaderboard ----
  function recordPlay(gameId) {
    if (!GAME_IDS.has(gameId)) return false;
    activeRuns.set(gameId, {
      startedAt: Date.now(),
      daily: isDailyMode(),
      token: Math.random().toString(36).slice(2)
    });
    state.totalPlays = (state.totalPlays || 0) + 1;
    state.plays[gameId] = (state.plays[gameId] || 0) + 1;
    saveState();
    checkCollectionAchievements(gameId);
    return true;
  }

  function submitScore(gameId, rawScore, opts) {
    const meta = getGameMeta(gameId);
    const prevBest = state.best[gameId] || 0;
    if (!meta) return { score: 0, prevBest, isNewBest: false, best: prevBest, rejected: true };

    const score = validateScore(gameId, rawScore);
    if (score === null) {
      return { score: 0, prevBest, isNewBest: false, best: prevBest, rejected: true };
    }

    // Enforce active run session & minimum plausible duration
    const run = activeRuns.get(gameId);
    const now = Date.now();
    if (!run) {
      return { score: 0, prevBest, isNewBest: false, best: prevBest, rejected: true };
    }
    activeRuns.delete(gameId); // Single-use run token

    const elapsed = now - run.startedAt;
    if (score > 0 && elapsed < meta.minDurationMs) {
      showToast("🛡️", "NICE TRY", "Run Rejected", "Impossible completion speed detected.");
      return { score: 0, prevBest, isNewBest: false, best: prevBest, rejected: true };
    }

    // Additional duration sanity for time-based Wobble Waiter
    if (gameId === "wobble-waiter" && score > Math.floor(elapsed / 1000) + 3) {
      return { score: 0, prevBest, isNewBest: false, best: prevBest, rejected: true };
    }

    const isDaily = Boolean(opts && opts.daily) && run.daily;
    const isNewBest = score > prevBest;
    if (isNewBest) state.best[gameId] = score;

    if (isDaily) {
      const tk = todayKey();
      if (!state.daily[tk]) state.daily[tk] = {};
      const prevDaily = state.daily[tk][gameId] || 0;
      if (score >= prevDaily) state.daily[tk][gameId] = score;
      unlockAchievement("daily-regular");
    }

    if (!state.scores[gameId]) state.scores[gameId] = [];
    if (score > 0) {
      state.scores[gameId].push({
        name: sanitizeHandle(state.playerName),
        score,
        date: todayKey(),
        daily: isDaily
      });
      state.scores[gameId].sort((a, b) => b.score - a.score);
      state.scores[gameId] = state.scores[gameId].slice(0, 10);
    }
    saveState();

    const board = getLeaderboard(gameId);
    if (board.length > 0 && board[0].isYou && score > 0) {
      unlockAchievement("top-of-board");
    }

    return { score, prevBest, isNewBest, best: state.best[gameId] || 0, rejected: false };
  }

  function getLeaderboard(gameId) {
    const meta = getGameMeta(gameId);
    if (!meta) return [];
    const rivals = meta.rivals.map((r) => ({ name: r.name, score: r.score, isYou: false, date: "NPC" }));
    const mine = (state.scores[gameId] || [])
      .filter((s) => validateScore(gameId, s.score) !== null)
      .map((s) => ({
        name: sanitizeHandle(s.name || state.playerName),
        score: s.score,
        isYou: true,
        date: s.daily ? "DAILY" : (DATE_RE.test(s.date) ? s.date : "")
      }));
    const combined = rivals.concat(mine);
    combined.sort((a, b) => b.score - a.score);
    return combined.slice(0, 8);
  }

  function setPlayerName(name) {
    state.playerName = sanitizeHandle(name);
    saveState();
    return state.playerName;
  }

  function isDailyMode() {
    return new URLSearchParams(window.location.search).get("daily") === "1";
  }

  function createDailyRng(gameId) {
    const seed = hashString(todayKey() + "::" + gameId + "::sams-stash");
    return mulberry32(seed);
  }

  function createGameRng(gameId) {
    if (isDailyMode()) return createDailyRng(gameId);
    const seed = hashString(gameId + "::" + Date.now() + "::" + Math.random());
    return mulberry32(seed);
  }

  function getDailyStatus(gameId) {
    const tk = todayKey();
    const map = state.daily[tk] || {};
    return gameId ? map[gameId] : map;
  }

  // ---- Web Audio API procedural SFX (MUTED BY DEFAULT) ----
  let audioCtx = null;
  function ensureAudio() {
    if (state.muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || "triangle";
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol || 0.12, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq || 900, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  const SFX = {
    click() { tone(520, 0.055, "square", 0.06, 680); },
    coin() {
      tone(988, 0.08, "square", 0.08);
      tone(1319, 0.22, "square", 0.08, null, 0.07);
    },
    success(combo) {
      const mult = Math.pow(1.06, Math.min(combo || 0, 12));
      tone(440 * mult, 0.09, "triangle", 0.12);
      tone(660 * mult, 0.14, "triangle", 0.12, null, 0.06);
    },
    perfect(combo) {
      const mult = Math.pow(1.07, Math.min(combo || 0, 12));
      tone(587 * mult, 0.08, "sine", 0.13);
      tone(880 * mult, 0.16, "triangle", 0.12, null, 0.05);
      tone(1174 * mult, 0.22, "sine", 0.1, null, 0.1);
    },
    hit() {
      noiseBurst(0.08, 0.12, 420);
      tone(180, 0.11, "sawtooth", 0.09, 75);
    },
    fail() {
      tone(280, 0.16, "sawtooth", 0.09, 210);
      tone(200, 0.28, "sawtooth", 0.1, 95, 0.13);
    },
    pop(pitch) { tone(pitch || 420, 0.06, "sine", 0.09, (pitch || 420) * 1.45); },
    whoosh() { noiseBurst(0.16, 0.09, 1400); },
    ding() {
      tone(1046, 0.45, "sine", 0.12);
      tone(1568, 0.35, "triangle", 0.06);
    },
    squash() {
      tone(240, 0.09, "sine", 0.09, 140);
      tone(170, 0.12, "sine", 0.08, 320, 0.06);
    },
    squawk() {
      tone(640, 0.09, "sawtooth", 0.07, 960);
      tone(880, 0.1, "sawtooth", 0.07, 520, 0.08);
    },
    achievement() {
      tone(523, 0.09, "triangle", 0.1);
      tone(659, 0.09, "triangle", 0.1, null, 0.08);
      tone(784, 0.09, "triangle", 0.1, null, 0.16);
      tone(1046, 0.26, "triangle", 0.12, null, 0.24);
    },
    tone,
    noiseBurst
  };

  function setMuted(val) {
    state.muted = Boolean(val);
    saveState();
    syncMuteButtons();
    if (!state.muted) {
      ensureAudio();
      SFX.click();
      unlockAchievement("brave-audio");
    }
  }

  function toggleMute() {
    setMuted(!state.muted);
    return state.muted;
  }

  function syncMuteButtons() {
    document.querySelectorAll("[data-mute-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(!state.muted));
      btn.classList.toggle("active", !state.muted);
      const label = btn.querySelector("[data-mute-label]");
      const icon = btn.querySelector("[data-mute-icon]");
      if (label) label.textContent = state.muted ? "Muted" : "Sound On";
      if (icon) icon.textContent = state.muted ? "🔇" : "🔊";
    });
  }

  function wireMuteButtons() {
    document.querySelectorAll("[data-mute-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleMute());
    });
    syncMuteButtons();
    if (tamperedOnLoad) {
      saveState();
      showToast("🛡️", "SAVE RESET", "Nice Try", "Integrity check failed—save restored to clean defaults.");
    }
  }

  function resetAllData() {
    state = defaultState();
    activeRuns.clear();
    saveState();
    syncMuteButtons();
    document.dispatchEvent(new CustomEvent("stash:reset"));
  }

  document.addEventListener("pointerdown", () => {
    if (!state.muted && audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }, { passive: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wireMuteButtons);
  } else {
    wireMuteButtons();
  }

  window.SamStash = {
    GAMES,
    ACHIEVEMENTS,
    SFX,
    escapeHtml,
    getState: () => state,
    getGameMeta,
    formatScore,
    todayKey,
    hashString,
    mulberry32,
    isDailyMode,
    createDailyRng,
    createGameRng,
    getDailyStatus,
    recordPlay,
    submitScore,
    getLeaderboard,
    setPlayerName,
    unlockAchievement,
    isMuted: () => state.muted,
    setMuted,
    toggleMute,
    syncMuteButtons,
    showToast,
    resetAllData
  };
})();
