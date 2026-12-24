/* Sam's Stash — Home hub interactions, filters, modals, daily pips, coin meter & squishy crystal orb */
(function () {
  "use strict";

  const S = window.SamStash;
  if (!S) return;

  let activeLbGame = "gate-crash";

  function padCoins(n) {
    const str = String(Math.min(999999, Math.max(0, n | 0))).padStart(6, "0");
    let firstNonZero = str.search(/[1-9]/);
    if (firstNonZero === -1) firstNonZero = str.length - 1;
    const lead = str.slice(0, firstNonZero);
    const tail = str.slice(firstNonZero);
    return (lead ? `<b>${lead}</b>` : "") + tail;
  }

  function animateCoinDrop(playSound) {
    const coin = document.getElementById("coinPiece");
    if (!coin) return;
    coin.classList.remove("drop");
    void coin.offsetWidth;
    coin.classList.add("drop");
    if (playSound) S.SFX.coin();
  }

  function renderStats() {
    const st = S.getState();
    const digits = document.getElementById("coinDigits");
    if (digits) digits.innerHTML = padCoins(st.totalPlays || 0);

    const unlockedCount = Object.keys(st.achievements || {}).length;
    const totalAch = S.ACHIEVEMENTS.length;
    const badge = document.getElementById("trophyBadge");
    if (badge) badge.textContent = `${unlockedCount}/${totalAch}`;
    const tStat = document.getElementById("trophyCountStat");
    if (tStat) tStat.textContent = `${unlockedCount} / ${totalAch}`;

    const dailyMap = S.getDailyStatus() || {};
    const dailyDate = document.getElementById("dailyDateText");
    if (dailyDate) dailyDate.textContent = S.todayKey();

    let dailyDone = 0;
    const pipsEl = document.getElementById("dailyPips");
    if (pipsEl) {
      pipsEl.innerHTML = "";
      S.GAMES.forEach((g) => {
        const done = dailyMap[g.id] !== undefined;
        if (done) dailyDone++;
        const pip = document.createElement("span");
        pip.className = "daily-pip" + (done ? " done" : "");
        pip.title = `${g.title}: ${done ? "Cleared (" + S.formatScore(g.id, dailyMap[g.id]) + ")" : "Not yet cleared"}`;
        pipsEl.appendChild(pip);
      });
    }
    const dStat = document.getElementById("dailyCountStat");
    if (dStat) dStat.textContent = `${dailyDone} / ${S.GAMES.length}`;

    S.GAMES.forEach((g) => {
      const pbEl = document.querySelector(`[data-pb="${g.id}"]`);
      const playsEl = document.querySelector(`[data-plays="${g.id}"]`);
      const stampEl = document.querySelector(`[data-stamp="${g.id}"]`);
      const best = st.best[g.id];
      if (pbEl) pbEl.textContent = best ? S.formatScore(g.id, best) : "—";
      if (playsEl) playsEl.textContent = String(st.plays[g.id] || 0);
      if (stampEl && dailyMap[g.id] !== undefined) {
        stampEl.textContent = "DAILY ✓";
        stampEl.classList.add("daily-done");
      }
    });
  }

  function renderTrophies() {
    const st = S.getState();
    const grid = document.getElementById("achGrid");
    if (!grid) return;
    const unlocked = Object.keys(st.achievements || {}).length;
    const total = S.ACHIEVEMENTS.length;
    document.getElementById("achSummaryText").textContent = `${unlocked} / ${total} unlocked`;
    document.getElementById("achProgressFill").style.width = `${Math.round((unlocked / total) * 100)}%`;

    grid.innerHTML = S.ACHIEVEMENTS.map((a) => {
      const isOpen = Boolean(st.achievements[a.id]);
      return `
        <div class="ach-card ${isOpen ? "unlocked" : ""}">
          <div class="ach-icon">${isOpen ? a.icon : "🔒"}</div>
          <div>
            <h4>${a.title}</h4>
            <p>${a.desc}</p>
            ${isOpen ? `<div class="ach-quip">"${a.quip}"</div>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  function renderLeaderboard(gameId) {
    activeLbGame = gameId || activeLbGame;
    const tabs = document.getElementById("lbTabs");
    const rows = document.getElementById("lbRows");
    const input = document.getElementById("playerHandleInput");
    if (!tabs || !rows) return;
    if (input) input.value = S.getState().playerName || "SAM";

    tabs.innerHTML = S.GAMES.map((g) => `
      <button type="button" class="${g.id === activeLbGame ? "active" : ""}" data-lb-game="${g.id}">${g.title}</button>
    `).join("");

    tabs.querySelectorAll("[data-lb-game]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.SFX.click();
        renderLeaderboard(btn.dataset.lbGame);
      });
    });

    const board = S.getLeaderboard(activeLbGame);
    rows.innerHTML = board.map((entry, idx) => `
      <tr class="${entry.isYou ? "is-you" : ""}">
        <td class="lb-rank">#${idx + 1}</td>
        <td>${S.escapeHtml(entry.name)}</td>
        <td style="font-size:11.5px;color:var(--muted)">${S.escapeHtml(entry.date || "")}</td>
        <td class="lb-score">${S.escapeHtml(S.formatScore(activeLbGame, entry.score))}</td>
      </tr>
    `).join("");
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === "trophiesModal") renderTrophies();
    if (id === "leaderboardModal") renderLeaderboard(activeLbGame);
    el.classList.add("open");
    S.SFX.click();
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  function wireFilters() {
    const buttons = document.querySelectorAll(".filters button[data-filter]");
    const sections = document.querySelectorAll("section.arcade-section");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.filter;
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        sections.forEach((sec) => {
          sec.hidden = f !== "all" && sec.dataset.group !== f;
        });
        S.SFX.click();
      });
    });
  }

  function wireCardAnimations() {
    const cards = document.querySelectorAll(".card");
    cards.forEach((card) => {
      card.addEventListener("pointerenter", () => card.classList.add("go"));
      card.addEventListener("pointerleave", () => card.classList.remove("go"));
      card.addEventListener("focusin", () => card.classList.add("go"));
      card.addEventListener("focusout", (e) => {
        if (!card.contains(e.relatedTarget)) card.classList.remove("go");
      });
    });

    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("go");
            setTimeout(() => {
              if (!en.target.matches(":hover")) en.target.classList.remove("go");
            }, 2200);
          }
        });
      }, { threshold: 0.45 });
      cards.forEach((c) => io.observe(c));
    }
  }

  // Interactive footer squishy crystal orb fidget
  function initStressOrb() {
    const btn = document.getElementById("stressOrb");
    const canvas = document.getElementById("stressOrbCanvas");
    if (!btn || !canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    let squish = 0;
    let squishVel = 0;
    let pressing = false;
    const crystals = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + Math.random() * 0.4;
      const r = 10 + Math.random() * 28;
      crystals.push({
        baseX: Math.cos(a) * r,
        baseY: Math.sin(a) * r,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        color: i % 3 === 0 ? "#3fd8e8" : i % 3 === 1 ? "#f4c84a" : "#9d74ff"
      });
    }

    function press() {
      pressing = true;
      squishVel += 4.5;
      S.SFX.squash();
    }
    function release() {
      pressing = false;
      squishVel -= 3.2;
    }
    btn.addEventListener("pointerdown", press);
    window.addEventListener("pointerup", () => { if (pressing) release(); });
    btn.addEventListener("keydown", (e) => {
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); press(); setTimeout(release, 140); }
    });

    let last = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = pressing ? 0.28 : 0;
      const force = (target - squish) * 140;
      squishVel += force * dt;
      squishVel *= Math.pow(0.04, dt);
      squish += squishVel * dt;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      const sx = 1 + squish * 0.55;
      const sy = 1 - squish * 0.42;
      ctx.scale(sx, sy);

      // Outer glow
      const g = ctx.createRadialGradient(0, -14, 6, 0, 0, 60);
      g.addColorStop(0, "rgba(255,255,255,0.28)");
      g.addColorStop(0.55, "rgba(63,216,232,0.18)");
      g.addColorStop(1, "rgba(157,116,255,0.26)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();

      // Crystals floating inside
      const t = now * 0.0014;
      crystals.forEach((c, i) => {
        const push = 1 + squish * 0.35;
        const x = c.baseX * push + Math.sin(t + i) * 3;
        const y = c.baseY * push + Math.cos(t * 1.1 + i) * 3;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(c.rot + Math.sin(t + i) * 0.25 + squish * 0.6);
        ctx.fillStyle = c.color;
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.moveTo(0, -c.size);
        ctx.lineTo(c.size * 0.65, 0);
        ctx.lineTo(0, c.size);
        ctx.lineTo(-c.size * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Rim & specular highlight
      ctx.strokeStyle = "rgba(241,238,252,0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.ellipse(-18, -22, 13, 6.5, -0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function init() {
    renderStats();
    wireFilters();
    wireCardAnimations();
    initStressOrb();

    if ((S.getState().totalPlays || 0) > 0) {
      setTimeout(() => animateCoinDrop(false), 350);
    }

    document.getElementById("coinSlot")?.addEventListener("click", () => animateCoinDrop(true));
    document.getElementById("openTrophies")?.addEventListener("click", () => openModal("trophiesModal"));
    document.getElementById("footerTrophies")?.addEventListener("click", () => openModal("trophiesModal"));
    document.getElementById("openLeaderboard")?.addEventListener("click", () => openModal("leaderboardModal"));
    document.getElementById("footerLeaderboard")?.addEventListener("click", () => openModal("leaderboardModal"));

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-backdrop").forEach((bd) => {
      bd.addEventListener("click", (e) => { if (e.target === bd) bd.classList.remove("open"); });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop.open").forEach((m) => m.classList.remove("open"));
      }
    });

    const handleInput = document.getElementById("playerHandleInput");
    handleInput?.addEventListener("change", () => {
      handleInput.value = S.setPlayerName(handleInput.value);
      renderLeaderboard(activeLbGame);
    });

    document.getElementById("resetDataBtn")?.addEventListener("click", () => {
      if (confirm("Reset all local high scores, daily clears, and trophies?")) {
        S.resetAllData();
        renderStats();
        S.showToast("🧹", "SAVE WIPED", "Fresh Cabinet", "Back to pretending you never played.");
      }
    });

    document.addEventListener("stash:achievement", renderStats);
    document.addEventListener("stash:reset", renderStats);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
