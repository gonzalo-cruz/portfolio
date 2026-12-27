/* ─────────────────────────────────────────────────────────────
   Gonzalo Cruz — Half-Dial & Ledge Buddy Interactions
   Continuous circular dial (1:1 drag + momentum snap, wheel,
   mobile swipe, click, arrow keys), hash deep links, subtle
   intro nudge, Web Audio tick, articulated runner with heavy-
   sprint catch-breath state, filter, accordion & lightbox.
   ───────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const panels = [...document.querySelectorAll(".panel[data-stop]")];
  const stopKeys = panels.map((p) => p.dataset.stop);
  const wheel = document.getElementById("dialWheel");
  const ticksSvg = document.getElementById("dialTicks");
  const dialZone = document.getElementById("dialZone");
  const stageMain = document.getElementById("main");
  const topbarBrand = document.getElementById("topbarBrand");
  const buddyBtn = document.getElementById("buddyBtn");
  const buddyBubble = document.getElementById("buddyBubble");

  const TOTAL = panels.length;
  // Tight 18deg spacing; weighted machined-dial pull ratio (155px per stop)
  const STEP_DEG = 18;
  const DEG_PER_PX = STEP_DEG / 155;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  let logicalStep = 0;
  let activeIndex = 0;
  let currentWheelDeg = 0;
  let targetWheelDeg = 0;
  let wheelVel = 0; // deg/sec
  let wheelMode = "idle"; // "idle" | "spring" | "coast" | "drag"
  let userInteracted = false;
  let nudgeTimers = [];

  function cancelNudge() {
    userInteracted = true;
    nudgeTimers.forEach((id) => clearTimeout(id));
    nudgeTimers = [];
  }

  // ── Subtle Web Audio mechanical tick ──
  let soundOn = true;
  let audioCtx = null;

  function playTick(freqStart = 1040) {
    if (!soundOn) return;
    try {
      audioCtx =
        audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        180,
        audioCtx.currentTime + 0.022
      );
      gain.gain.setValueAtTime(0.055, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioCtx.currentTime + 0.024
      );
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.026);
    } catch {
      // ignore autoplay restrictions
    }
  }

  // ── Render precision radial SVG ticks ──
  if (ticksSvg) {
    const cx = 480;
    const cy = 480;
    const rOuter = 480;
    let svgLines = "";
    for (let d = 0; d < 360; d += 2.25) {
      const major = Math.abs(d % 18) < 0.01;
      const rad = ((d - 90) * Math.PI) / 180;
      const rInner = major ? 464 : 472;
      const x1 = cx + rOuter * Math.cos(rad);
      const y1 = cy + rOuter * Math.sin(rad);
      const x2 = cx + rInner * Math.cos(rad);
      const y2 = cy + rInner * Math.sin(rad);
      svgLines += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(
        1
      )}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(
        1
      )}" stroke="rgba(245,244,238,${major ? 0.62 : 0.24})" stroke-width="${
        major ? 1.3 : 0.85
      }" />`;
    }
    ticksSvg.innerHTML = svgLines;
  }

  // ── Mount stop buttons radially on the wheel (re-indexed around active stop) ──
  let suppressNextStopClick = false;
  const stopEls = panels.map((panel, i) => {
    const wrap = document.createElement("div");
    wrap.className = "dial-stop";
    const btn = document.createElement("button");
    btn.className = "dial-stop-btn";
    btn.type = "button";
    btn.textContent = panel.dataset.label || panel.dataset.stop;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (suppressNextStopClick) {
        suppressNextStopClick = false;
        return;
      }
      if (e.detail > 0) btn.blur();
      cancelNudge();
      goToIndex(i);
    });
    wrap.appendChild(btn);
    wheel.appendChild(wrap);
    return wrap;
  });

  function positionStops(centerStep = logicalStep, centerIndex = activeIndex) {
    stopEls.forEach((el, i) => {
      let diff = i - centerIndex;
      if (diff > TOTAL / 2) diff -= TOTAL;
      if (diff < -TOTAL / 2) diff += TOTAL;
      const slot = centerStep + diff;
      el.style.transform = `rotate(${slot * STEP_DEG}deg)`;
      el.classList.toggle("is-active", i === centerIndex);
    });
  }

  // ── 60fps Articulated Ledge Buddy (runs, pants, waves, reads, tracks gaze, sleeps late at night) ──
  const buddy = (function createBuddy() {
    const rig = document.getElementById("buddyRig");
    const legF = document.getElementById("bLegFront");
    const legB = document.getElementById("bLegBack");
    const armF = document.getElementById("bArmFront");
    const armB = document.getElementById("bArmBack");
    const torso = document.getElementById("bTorso");
    const headGrp = document.getElementById("bHeadGroup");
    const eyeEl = document.getElementById("bEye");
    const bookEl = document.getElementById("bBook");
    const dustGrp = document.getElementById("buddyDust");
    const dust1 = document.getElementById("dust1");
    const dust2 = document.getElementById("dust2");

    if (!rig || !legF || !torso) {
      return {
        onSpin() {},
        onDrag() {},
        onDetent() {},
        onNudge() {},
        onWave() {},
        onReading() {},
        onExplore() {},
        onSection() {},
      };
    }

    const IDLE_LINES = {
      about: ["spin the wheel", "scroll works too", "madrid -> world"],
      cdi: ["250 real notes", "try the live demo", "zero phi"],
      "control-tower": ["169ms fork", "18 hubs", "clause 11.3"],
      projects: ["click any row", "try the ai filter"],
      writing: ["open a note"],
      experience: ["2 years in 1", "repsol + urjc"],
      stack: ["no monospace", "python & sql"],
      now: ["hsk4 loading...", "thesis mode", "你好"],
      contact: ["say hi", "click to copy"],
    };

    const EXPLORE_LINES = ["real data", "nice", "hmm", "check the math"];

    function isLateNightMadrid() {
      try {
        const h = Number(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Madrid",
            hour: "2-digit",
            hour12: false,
          }).format(new Date())
        );
        return h >= 1 && h < 6;
      } catch {
        return false;
      }
    }

    // State machine: "run" | "pant" | "wave" | "curious" | "reading" | "sleep" | "stand" | "sit"
    let state = "sit";
    let facing = 1; // 1 = right, -1 = left
    let runEnergy = 0; // 0..1.4
    let sprintHeat = 0;
    let runPhase = 0;
    let hopY = 0;
    let hopVel = 0;
    let idleMs = 0;
    let stateMs = 0;
    let nextChatMs = 6500;
    let chatIdx = 0;
    let exploreIdx = 0;
    let lastExploreAt = -20000;
    let isReading = false;
    let bubbleTimer = null;
    let currentStopKey = "about";
    let blinkTimer = 3200;
    let lastHopAt = -5000;

    // Cursor gaze tracking (normalized target offsets)
    let pointerX = null;
    let pointerY = null;
    let gazeX = 0;
    let gazeY = 0;
    let headPitch = 0;

    window.addEventListener(
      "pointermove",
      (e) => {
        pointerX = e.clientX;
        pointerY = e.clientY;
      },
      { passive: true }
    );

    const J = {
      hipY: 51.5,
      lean: 3,
      lHip: 80,
      lKnee: -72,
      rHip: 70,
      rKnee: -65,
      lSh: 24,
      lElb: 18,
      rSh: 14,
      rElb: 16,
    };

    const lerp = (a, b, k) => a + (b - a) * k;
    const rad = (deg) => (deg * Math.PI) / 180;

    function limbPath(ox, oy, a1, len1, a2, len2, footLen) {
      const kx = ox + Math.sin(rad(a1)) * len1;
      const ky = oy + Math.cos(rad(a1)) * len1;
      const fx = kx + Math.sin(rad(a1 + a2)) * len2;
      const fy = ky + Math.cos(rad(a1 + a2)) * len2;
      let d = `M${ox.toFixed(1)} ${oy.toFixed(1)} L${kx.toFixed(1)} ${ky.toFixed(
        1
      )} L${fx.toFixed(1)} ${fy.toFixed(1)}`;
      if (footLen) {
        d += ` L${(fx + footLen).toFixed(1)} ${(fy + 0.4).toFixed(1)}`;
      }
      return d;
    }

    function showBubble(text, ms = 2200) {
      if (!buddyBubble) return;
      buddyBubble.textContent = text;
      buddyBubble.classList.add("is-shown");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        buddyBubble.classList.remove("is-shown");
      }, ms);
    }

    function hideBubble() {
      if (!buddyBubble) return;
      clearTimeout(bubbleTimer);
      buddyBubble.classList.remove("is-shown");
    }

    function onSpin(dir) {
      if (dir === 0) return;
      facing = dir > 0 ? 1 : -1;
      runEnergy = Math.min(1.4, runEnergy + 0.72);
      sprintHeat = Math.min(1.5, sprintHeat + Math.abs(dir) * 0.34);
      const now = performance.now();
      if (hopY === 0 && now - lastHopAt > 360 && !reducedMotion) {
        hopVel = -195;
        lastHopAt = now;
      }
      state = "run";
      idleMs = 0;
      stateMs = 0;
      nextChatMs = 7000;
      hideBubble();
    }

    function onDrag(deltaDeg, speedRatio) {
      if (Math.abs(deltaDeg) < 0.08) return;
      facing = deltaDeg < 0 ? 1 : -1;
      const targetEnergy = Math.min(1.4, 0.42 + speedRatio * 0.98);
      runEnergy = Math.max(runEnergy, targetEnergy);
      sprintHeat = Math.min(1.5, sprintHeat + Math.abs(deltaDeg) * 0.028);
      state = "run";
      idleMs = 0;
      stateMs = 0;
      hideBubble();
    }

    function onDetent() {
      const now = performance.now();
      if (hopY === 0 && now - lastHopAt > 320 && !reducedMotion) {
        hopVel = -175;
        lastHopAt = now;
      }
    }

    function onNudge(dir) {
      facing = dir > 0 ? 1 : -1;
      runEnergy = 0.42;
      sprintHeat = 0;
      state = "run";
      idleMs = 0;
      stateMs = 0;
    }

    function onWave(label = "copied!") {
      if (isReading) return;
      runEnergy = 0;
      sprintHeat = 0;
      facing = 1;
      if (!reducedMotion) hopVel = -135;
      state = "wave";
      stateMs = 0;
      idleMs = 0;
      showBubble(label, 1800);
    }

    function onReading(active) {
      isReading = Boolean(active);
      idleMs = 0;
      stateMs = 0;
      if (isReading) {
        runEnergy = 0;
        sprintHeat = 0;
        state = "reading";
        hideBubble();
      } else if (state === "reading") {
        state = "sit";
        nextChatMs = 6000;
      }
    }

    function onExplore(customLine) {
      if (isReading) return;
      runEnergy = 0;
      sprintHeat = 0;
      facing = 1;
      if (!reducedMotion) hopVel = -125;
      const now = performance.now();
      state = "curious";
      stateMs = 0;
      idleMs = 0;
      if (now - lastExploreAt > 3200) {
        lastExploreAt = now;
        const msg =
          customLine || EXPLORE_LINES[exploreIdx % EXPLORE_LINES.length];
        exploreIdx += 1;
        showBubble(msg, 1900);
      }
    }

    function onSection(stopKey) {
      currentStopKey = stopKey || "about";
    }

    if (buddyBtn) {
      buddyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        cancelNudge();
        buddyBtn.blur();
        playTick(1480);
        hopVel = -195;
        if (isReading) {
          showBubble("good read", 1600);
          return;
        }
        if (state === "sleep") {
          state = "sit";
          showBubble("oh, hey", 1800);
          idleMs = 0;
          return;
        }
        const lines = IDLE_LINES[currentStopKey] || ["hey"];
        showBubble(lines[chatIdx % lines.length], 2000);
        chatIdx += 1;
        idleMs = 0;
        nextChatMs = 9500;
      });
    }

    let lastTs = performance.now();

    function frame(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;

      // Update state machine
      if (runEnergy > 0.02) {
        runEnergy = Math.max(0, runEnergy - dt * 1.4);
        state = "run";
        idleMs = 0;
        stateMs += dt * 1000;
      } else {
        runEnergy = 0;
        idleMs += dt * 1000;
        stateMs += dt * 1000;

        if (isReading && state !== "run") {
          state = "reading";
        } else if (state === "run") {
          if (sprintHeat >= 0.85) {
            state = "pant";
          } else {
            state = "stand";
          }
          stateMs = 0;
          idleMs = 0;
        } else if (state === "pant") {
          sprintHeat = Math.max(0, sprintHeat - dt * 0.65);
          if (stateMs > 1750) {
            sprintHeat = 0;
            state = "stand";
            stateMs = 0;
            idleMs = 0;
          }
        } else if (state === "wave") {
          if (stateMs > 1400) {
            state = "sit";
            stateMs = 0;
            idleMs = 0;
            nextChatMs = 8000;
          }
        } else if (state === "curious") {
          if (stateMs > 2200) {
            state = "sit";
            stateMs = 0;
            idleMs = 0;
            nextChatMs = 9500;
          }
        } else if (state === "stand") {
          sprintHeat = Math.max(0, sprintHeat - dt * 0.5);
          if (idleMs > 2200) {
            state = "sit";
            stateMs = 0;
            idleMs = 0;
            nextChatMs = 3800;
          }
        } else if (state === "sit") {
          if (isLateNightMadrid() && idleMs >= 6500) {
            state = "sleep";
            stateMs = 0;
            idleMs = 0;
            showBubble("zzz", 4000);
          } else if (idleMs >= nextChatMs) {
            const lines = IDLE_LINES[currentStopKey] || ["hey"];
            showBubble(lines[chatIdx % lines.length], 2600);
            chatIdx += 1;
            idleMs = 0;
            nextChatMs = 11500;
          }
        } else if (state === "sleep" && idleMs > 12000) {
          showBubble("zzz", 3500);
          idleMs = 0;
        }
      }

      // Spring hop physics
      if (hopY < 0 || hopVel !== 0) {
        hopVel += 920 * dt;
        hopY += hopVel * dt;
        if (hopY >= 0) {
          hopY = 0;
          hopVel = 0;
        }
      }

      // Smooth gaze tracking: buddy turns to face your cursor and follows it clearly
      let tgtGazeX = 0;
      let tgtGazeY = 0;
      let tgtPitch = 0;
      if (
        pointerX !== null &&
        buddyBtn &&
        (state === "sit" || state === "stand") &&
        !reducedMotion
      ) {
        const rect = buddyBtn.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height * 0.42;
        const dxWorld = pointerX - cx;
        const dyWorld = pointerY - cy;
        if (Math.abs(dxWorld) > 42) {
          facing = dxWorld >= 0 ? 1 : -1;
        }
        const dxLocal = dxWorld * facing;
        tgtGazeX = Math.max(-0.8, Math.min(2.1, dxLocal / 160));
        tgtGazeY = Math.max(-1.6, Math.min(1.4, dyWorld / 150));
        tgtPitch = Math.max(-16, Math.min(14, (dyWorld / 260) * 16));
      } else if (state === "reading") {
        tgtGazeX = 1.2;
        tgtGazeY = 1.2;
        tgtPitch = 16;
      } else if (state === "sleep") {
        tgtGazeX = 0.4;
        tgtGazeY = 1.1;
        tgtPitch = 28;
      } else if (state === "curious") {
        tgtGazeX = 1.1;
        tgtGazeY = -1.4;
        tgtPitch = -19;
      } else if (state === "wave") {
        tgtGazeX = 1.1;
        tgtGazeY = -0.7;
        tgtPitch = -6;
      }
      gazeX = lerp(gazeX, tgtGazeX, Math.min(1, dt * 10));
      gazeY = lerp(gazeY, tgtGazeY, Math.min(1, dt * 10));
      headPitch = lerp(headPitch, tgtPitch, Math.min(1, dt * 9));

      // Compute target joint angles for current state
      let tHipY, tLean, tLHip, tLKnee, tRHip, tRKnee, tLSh, tLElb, tRSh, tRElb;

      if (state === "run" && !reducedMotion) {
        const turbo = Math.max(0, Math.min(1, sprintHeat - 0.55));
        const speed = 10.5 + runEnergy * 8.5 + turbo * 4.5;
        runPhase += dt * speed;
        const s = Math.sin(runPhase);
        const sOpp = Math.sin(runPhase + Math.PI);
        const bounce = Math.abs(Math.cos(runPhase)) * (3.2 + turbo * 1.4);

        tHipY = 41.5 - bounce;
        tLean = 18 + runEnergy * 6.5 + turbo * 6;
        const stride = 44 + turbo * 10;
        tLHip = s * stride + 6;
        tLKnee = Math.max(0, -Math.cos(runPhase) * (58 + turbo * 10) + 26) * -1;
        tRHip = sOpp * stride + 6;
        tRKnee =
          Math.max(0, -Math.cos(runPhase + Math.PI) * (58 + turbo * 10) + 26) *
          -1;
        tLSh = sOpp * (42 + turbo * 12);
        tLElb = 48 + turbo * 12;
        tRSh = s * (42 + turbo * 12);
        tRElb = 48 + turbo * 12;
      } else if (state === "pant") {
        const heave = reducedMotion ? 0 : Math.sin(t * 7.8);
        tHipY = 44.2 + heave * 0.9;
        tLean = 32 + heave * 4.2;
        tLHip = 18;
        tLKnee = -24;
        tRHip = 10;
        tRKnee = -18;
        tLSh = 36 + heave * 3;
        tLElb = 24;
        tRSh = 28 + heave * 3;
        tRElb = 20;
      } else if (state === "wave") {
        const wv = reducedMotion ? 0 : Math.sin(t * 15) * 28;
        tHipY = 51.5;
        tLean = -4;
        tLHip = 80;
        tLKnee = -72;
        tRHip = 70;
        tRKnee = -65;
        tLSh = 128 + wv;
        tLElb = -16 + wv * 0.5;
        tRSh = 24;
        tRElb = 14;
      } else if (state === "curious") {
        tHipY = 51.5;
        tLean = -7;
        tLHip = 80;
        tLKnee = -74;
        tRHip = 70;
        tRKnee = -66;
        tLSh = 152;
        tLElb = -4;
        tRSh = 26;
        tRElb = 18;
      } else if (state === "reading") {
        const breath = reducedMotion ? 0 : Math.sin(t * 1.4) * 0.5;
        tHipY = 51.5;
        tLean = 10 + breath;
        tLHip = 80;
        tLKnee = -74;
        tRHip = 70;
        tRKnee = -66;
        tLSh = 56;
        tLElb = 28;
        tRSh = 50;
        tRElb = 26;
      } else if (state === "sleep") {
        const breath = reducedMotion ? 0 : Math.sin(t * 1.1) * 1.2;
        tHipY = 51.5;
        tLean = 22 + breath;
        tLHip = 84;
        tLKnee = -90;
        tRHip = 74;
        tRKnee = -82;
        tLSh = 38;
        tLElb = 52;
        tRSh = 30;
        tRElb = 48;
      } else if (state === "stand") {
        const breath = reducedMotion ? 0 : Math.sin(t * 2.4) * 0.6;
        tHipY = 41.5 + breath * 0.4;
        tLean = 2 + breath;
        tLHip = 8;
        tLKnee = -8;
        tRHip = -7;
        tRKnee = -4;
        tLSh = 6 + breath * 2;
        tLElb = 10;
        tRSh = -8 - breath * 2;
        tRElb = 10;
      } else {
        const sw1 = reducedMotion ? 0 : Math.sin(t * 2.1) * 10;
        const sw2 = reducedMotion ? 0 : Math.sin(t * 2.1 + 1.9) * 10;
        const breath = reducedMotion ? 0 : Math.sin(t * 1.6) * 0.8;
        tHipY = 51.5;
        tLean = 3 + breath;
        tLHip = 80;
        tLKnee = -72 + sw1;
        tRHip = 70;
        tRKnee = -65 + sw2;
        tLSh = 24;
        tLElb = 18;
        tRSh = 14;
        tRElb = 16;
      }

      const k = Math.min(1, dt * (state === "run" || state === "wave" ? 23 : 9.5));
      J.hipY = lerp(J.hipY, tHipY, k);
      J.lean = lerp(J.lean, tLean, k);
      J.lHip = lerp(J.lHip, tLHip, k);
      J.lKnee = lerp(J.lKnee, tLKnee, k);
      J.rHip = lerp(J.rHip, tRHip, k);
      J.rKnee = lerp(J.rKnee, tRKnee, k);
      J.lSh = lerp(J.lSh, tLSh, k);
      J.lElb = lerp(J.lElb, tLElb, k);
      J.rSh = lerp(J.rSh, tRSh, k);
      J.rElb = lerp(J.rElb, tRElb, k);

      const hipX = 0;
      const hipY = J.hipY + hopY;
      const torsoLen = 14.5;
      const shX = hipX + Math.sin(rad(J.lean)) * torsoLen;
      const shY = hipY - Math.cos(rad(J.lean)) * torsoLen;
      const headX = shX + Math.sin(rad(J.lean * 0.7)) * 6.8;
      const headY = shY - Math.cos(rad(J.lean * 0.7)) * 6.8;

      rig.setAttribute("transform", `translate(32, 0) scale(${facing}, 1)`);
      torso.setAttribute(
        "d",
        `M${hipX.toFixed(1)} ${hipY.toFixed(1)} L${shX.toFixed(1)} ${shY.toFixed(1)}`
      );
      headGrp.setAttribute(
        "transform",
        `translate(${headX.toFixed(1)}, ${headY.toFixed(1)}) rotate(${(
          J.lean * 0.35 +
          headPitch
        ).toFixed(1)})`
      );

      legF.setAttribute(
        "d",
        limbPath(hipX, hipY, J.lHip, 8.5, J.lKnee, 8.5, 3.2)
      );
      legB.setAttribute(
        "d",
        limbPath(hipX, hipY, J.rHip, 8.5, J.rKnee, 8.5, 3.2)
      );

      const armOx = shX - Math.sin(rad(J.lean)) * 2.2;
      const armOy = shY + Math.cos(rad(J.lean)) * 2.2;
      armF.setAttribute(
        "d",
        limbPath(armOx, armOy, J.lSh, 6.2, J.lElb, 5.8, 0)
      );
      armB.setAttribute(
        "d",
        limbPath(armOx, armOy, J.rSh, 6.2, J.rElb, 5.8, 0)
      );

      if (bookEl) {
        bookEl.setAttribute("opacity", state === "reading" ? "1" : "0");
      }

      if (dustGrp && dust1 && dust2) {
        const dustAlpha =
          state === "run" ? Math.min(0.95, runEnergy * 0.95) : 0;
        dustGrp.setAttribute("opacity", dustAlpha.toFixed(2));
        if (dustAlpha > 0.05) {
          const turbo = Math.max(0, Math.min(1, sprintHeat - 0.55));
          const p1 = (runPhase * 0.7) % 1;
          const p2 = (runPhase * 0.7 + 0.5) % 1;
          dust1.setAttribute(
            "cx",
            (32 - facing * (9 + p1 * (12 + turbo * 7))).toFixed(1)
          );
          dust1.setAttribute("cy", (56 - p1 * (4 + turbo * 2)).toFixed(1));
          dust1.setAttribute("r", (1.3 + turbo * 0.7).toFixed(2));
          dust2.setAttribute(
            "cx",
            (32 - facing * (12 + p2 * (14 + turbo * 8))).toFixed(1)
          );
          dust2.setAttribute("cy", (54 - p2 * (5 + turbo * 2)).toFixed(1));
          dust2.setAttribute("r", (1.0 + turbo * 0.6).toFixed(2));
        }
      }

      // Gaze + blink / sleep eyes
      if (eyeEl) {
        eyeEl.setAttribute("cx", (1.6 + gazeX).toFixed(2));
        eyeEl.setAttribute("cy", (-0.3 + gazeY).toFixed(2));
        if (state === "sleep") {
          eyeEl.setAttribute("ry", "0.18");
        } else {
          blinkTimer -= dt * 1000;
          if (blinkTimer < 0) {
            eyeEl.setAttribute("ry", "0.14");
            if (blinkTimer < -110) {
              eyeEl.setAttribute("ry", "1.15");
              blinkTimer = 2800 + Math.random() * 3400;
            }
          } else {
            eyeEl.setAttribute("ry", "1.15");
          }
        }
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
    return {
      onSpin,
      onDrag,
      onDetent,
      onNudge,
      onWave,
      onReading,
      onExplore,
      onSection,
    };
  })();

  // ── Hash deep links (#about, #cdi, #writing/slug, ...) ──
  function readHash() {
    const raw = window.location.hash.replace(/^#/, "").trim();
    if (!raw) return { idx: -1, postSlug: null };
    if (raw.startsWith("writing/")) {
      return { idx: stopKeys.indexOf("writing"), postSlug: raw.slice(8) };
    }
    return { idx: stopKeys.indexOf(raw), postSlug: null };
  }

  function readHashIndex() {
    return readHash().idx;
  }

  function syncHash(key, replace = false) {
    const search = window.location.search;
    const target = key === "about" ? window.location.pathname + search : `${window.location.pathname}${search}#${key}`;
    if (key === "about" && !window.location.hash) return;
    if (`#${key}` === window.location.hash) return;
    try {
      if (replace) {
        window.history.replaceState(null, "", target);
      } else {
        window.history.pushState(null, "", target);
      }
    } catch {
      // ignore history errors on file:// origins
    }
  }

  // ── Navigate to stop ──
  function setStep(nextStep, opts = {}) {
    const {
      silent = false,
      updateHistory = true,
      replaceHistory = false,
      forceAnimate = false,
    } = opts;
    const dir = nextStep - logicalStep;
    logicalStep = nextStep;
    const nextIndex = ((logicalStep % TOTAL) + TOTAL) % TOTAL;
    const changedPanel = nextIndex !== activeIndex;

    if (!silent && (dir !== 0 || forceAnimate)) {
      playTick();
      buddy.onSpin(dir || 1);
    }

    activeIndex = nextIndex;
    targetWheelDeg = -logicalStep * STEP_DEG;
    const stopKey = panels[activeIndex]?.dataset.stop || "about";
    buddy.onSection(stopKey);
    positionStops();

    if (silent && opts.instant !== false) {
      currentWheelDeg = targetWheelDeg;
      wheelVel = 0;
      wheelMode = "idle";
      wheel.style.transform = `rotate(${currentWheelDeg}deg)`;
    } else if (reducedMotion) {
      currentWheelDeg = targetWheelDeg;
      wheelVel = 0;
      wheelMode = "idle";
      wheel.style.transform = `rotate(${currentWheelDeg}deg)`;
    } else {
      wheelMode = "spring";
    }

    if (changedPanel || silent) {
      panels.forEach((p, i) => {
        p.classList.remove("is-active", "enter-right", "enter-left");
        if (i === activeIndex) {
          p.classList.add("is-active");
          if (!silent && dir !== 0) {
            p.classList.add(dir > 0 ? "enter-right" : "enter-left");
          }
        }
      });

      if (stageMain) stageMain.scrollTop = 0;
    }

    if (topbarBrand) {
      topbarBrand.classList.toggle("is-hidden", activeIndex === 0);
    }

    if (updateHistory) {
      syncHash(stopKey, replaceHistory);
    }
  }

  function goToIndex(targetIndex, opts = {}) {
    let diff = targetIndex - activeIndex;
    if (diff > TOTAL / 2) diff -= TOTAL;
    if (diff < -TOTAL / 2) diff += TOTAL;
    if (diff !== 0) setStep(logicalStep + diff, opts);
  }

  window.addEventListener("popstate", () => {
    cancelNudge();
    const { idx, postSlug } = readHash();
    const target = idx >= 0 ? idx : 0;
    if (target !== activeIndex) {
      goToIndex(target, { updateHistory: false });
    }
    if (postSlug) {
      openPost(postSlug, false);
    } else {
      closeReader(false);
    }
  });

  if (topbarBrand) {
    topbarBrand.addEventListener("click", () => {
      cancelNudge();
      goToIndex(0);
    });
  }

  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      cancelNudge();
      const targetId = btn.dataset.jump;
      const idx = stopKeys.indexOf(targetId);
      if (idx >= 0) goToIndex(idx);
    });
  });

  // ── 60fps Weighted Flywheel Physics (drag coast + damped spring settle) ──
  let dragging = false;
  let pointerCaptured = false;
  let dragStartX = 0;
  let dragStartDeg = 0;
  let lastDragX = 0;
  let lastDragTime = 0;
  let lastDetentStep = 0;
  let movedEnough = false;
  let lastWheelTs = performance.now();

  function tickWheel(now) {
    const dt = Math.min(0.05, (now - lastWheelTs) / 1000);
    lastWheelTs = now;

    if (wheel) {
      if (wheelMode === "coast") {
        // Heavy viscous deceleration like a weighted aluminum/brass knob
        wheelVel *= Math.pow(0.045, dt);
        const deltaDeg = wheelVel * dt;
        currentWheelDeg += deltaDeg;
        wheel.style.transform = `rotate(${currentWheelDeg.toFixed(3)}deg)`;

        const speedRatio = Math.min(1, Math.abs(wheelVel) / 170);
        buddy.onDrag(deltaDeg, speedRatio);

        const hoverStep = Math.round(-currentWheelDeg / STEP_DEG);
        if (hoverStep !== lastDetentStep) {
          lastDetentStep = hoverStep;
          playTick(920);
          buddy.onDetent();
          const hoverIdx = ((hoverStep % TOTAL) + TOTAL) % TOTAL;
          positionStops(hoverStep, hoverIdx);
        }

        if (Math.abs(wheelVel) < 28) {
          const snapStep = Math.round(-currentWheelDeg / STEP_DEG);
          setStep(snapStep, {
            silent: snapStep === logicalStep,
            instant: false,
          });
          wheelMode = "spring";
        }
      } else if (wheelMode === "spring") {
        // Heavy mass spring-damper (low stiffness, strong damping = solid weight)
        const disp = targetWheelDeg - currentWheelDeg;
        const stiffness = 62;
        const damping = 15.2;
        const acc = stiffness * disp - damping * wheelVel;
        wheelVel += acc * dt;
        currentWheelDeg += wheelVel * dt;

        if (Math.abs(disp) < 0.06 && Math.abs(wheelVel) < 0.5) {
          currentWheelDeg = targetWheelDeg;
          wheelVel = 0;
          wheelMode = "idle";
        }
        wheel.style.transform = `rotate(${currentWheelDeg.toFixed(3)}deg)`;
      }
    }

    requestAnimationFrame(tickWheel);
  }
  requestAnimationFrame(tickWheel);

  if (dialZone) {
    dialZone.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#buddyBtn")) return;
      cancelNudge();
      dragging = true;
      pointerCaptured = false;
      movedEnough = false;
      suppressNextStopClick = false;
      dragStartX = e.clientX;
      lastDragX = e.clientX;
      lastDragTime = performance.now();
      dragStartDeg = currentWheelDeg;
      wheelVel = 0;
      lastDetentStep = Math.round(-currentWheelDeg / STEP_DEG);
    });

    dialZone.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dxTotal = e.clientX - dragStartX;
      const dxFrame = e.clientX - lastDragX;
      const dt = Math.max(0.008, (now - lastDragTime) / 1000);

      if (!movedEnough) {
        if (Math.abs(dxTotal) <= 5) return;
        movedEnough = true;
        suppressNextStopClick = true;
        wheelMode = "drag";
        if (!pointerCaptured) {
          try {
            dialZone.setPointerCapture(e.pointerId);
            pointerCaptured = true;
          } catch {
            // ignore synthetic pointer events
          }
        }
      }

      const nextDeg = dragStartDeg + dxTotal * DEG_PER_PX;
      const deltaDeg = nextDeg - currentWheelDeg;
      currentWheelDeg = nextDeg;

      const instVel = (dxFrame * DEG_PER_PX) / dt;
      wheelVel = wheelVel * 0.5 + instVel * 0.5;
      lastDragX = e.clientX;
      lastDragTime = now;

      wheel.style.transform = `rotate(${currentWheelDeg.toFixed(3)}deg)`;

      const speedRatio = Math.min(1, Math.abs(wheelVel) / 170);
      buddy.onDrag(deltaDeg, speedRatio);

      const hoverStep = Math.round(-currentWheelDeg / STEP_DEG);
      if (hoverStep !== lastDetentStep) {
        lastDetentStep = hoverStep;
        playTick(920);
        buddy.onDetent();
        const hoverIdx = ((hoverStep % TOTAL) + TOTAL) % TOTAL;
        positionStops(hoverStep, hoverIdx);
      }
    });

    function finishDrag(e) {
      if (!dragging) return;
      dragging = false;
      if (pointerCaptured && dialZone.hasPointerCapture(e.pointerId)) {
        dialZone.releasePointerCapture(e.pointerId);
      }
      pointerCaptured = false;

      if (!movedEnough) return;

      setTimeout(() => {
        suppressNextStopClick = false;
      }, 60);

      // Cap release velocity so flicks coast 1-4 stops with heavy momentum
      wheelVel = Math.max(-260, Math.min(260, wheelVel * 1.15));
      if (Math.abs(wheelVel) > 34 && !reducedMotion) {
        wheelMode = "coast";
      } else {
        const snapStep = Math.round(-currentWheelDeg / STEP_DEG);
        setStep(snapStep, {
          silent: snapStep === logicalStep,
          instant: false,
        });
      }
    }

    dialZone.addEventListener("pointerup", finishDrag);
    dialZone.addEventListener("pointercancel", finishDrag);
  }

  // ── Mobile horizontal swipe on the main stage ──
  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let touchActive = false;

  if (stageMain) {
    stageMain.addEventListener(
      "touchstart",
      (e) => {
        const reader = document.getElementById("readerSheet");
        if (reader && reader.classList.contains("is-open")) return;
        const lightbox = document.getElementById("lightbox");
        if (lightbox && lightbox.classList.contains("is-open")) return;
        if (e.touches.length !== 1) return;
        cancelNudge();
        touchActive = true;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
        touchStartTime = performance.now();
      },
      { passive: true }
    );

    stageMain.addEventListener(
      "touchend",
      (e) => {
        if (!touchActive || e.changedTouches.length !== 1) return;
        touchActive = false;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        const elapsed = performance.now() - touchStartTime;
        if (
          elapsed < 700 &&
          Math.abs(dx) > 48 &&
          Math.abs(dx) > Math.abs(dy) * 1.35
        ) {
          setStep(logicalStep + (dx < 0 ? 1 : -1));
        }
      },
      { passive: true }
    );
  }

  // ── Mouse wheel turns the dial (unless lightbox/reader open or scrolling inner list) ──
  let wheelLock = false;
  window.addEventListener(
    "wheel",
    (e) => {
      const reader = document.getElementById("readerSheet");
      if (reader && reader.classList.contains("is-open")) return;
      const lightbox = document.getElementById("lightbox");
      if (lightbox && lightbox.classList.contains("is-open")) return;

      const scrollable = e.target.closest(".project-list, .timeline");
      if (scrollable) {
        const atTop = scrollable.scrollTop <= 0 && e.deltaY < 0;
        const atBottom =
          scrollable.scrollTop + scrollable.clientHeight >=
            scrollable.scrollHeight - 1 && e.deltaY > 0;
        if (!atTop && !atBottom) return;
      }

      if (Math.abs(e.deltaY) < 8 && Math.abs(e.deltaX) < 8) return;
      cancelNudge();
      if (wheelLock) return;
      wheelLock = true;
      const delta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      setStep(logicalStep + (delta > 0 ? 1 : -1));
      setTimeout(() => {
        wheelLock = false;
      }, 280);
    },
    { passive: true }
  );

  // ── Keyboard navigation (Arrow keys + Escape in lightbox/reader only) ──
  document.addEventListener("keydown", (e) => {
    const reader = document.getElementById("readerSheet");
    if (reader && reader.classList.contains("is-open")) {
      if (e.key === "Escape") closeReader();
      return;
    }
    const lightbox = document.getElementById("lightbox");
    if (lightbox && lightbox.classList.contains("is-open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
      return;
    }
    if (e.key === "ArrowRight") {
      cancelNudge();
      setStep(logicalStep + 1);
    }
    if (e.key === "ArrowLeft") {
      cancelNudge();
      setStep(logicalStep - 1);
    }
  });

  // ── Sound toggle ──
  const soundBtn = document.getElementById("soundBtn");
  if (soundBtn) {
    soundBtn.addEventListener("click", () => {
      soundOn = !soundOn;
      soundBtn.textContent = soundOn ? "Sound on" : "Sound off";
      if (soundOn) playTick();
    });
  }

  // ── Shot View Switchers (CDI & Control Tower, supporting interactive tabs) ──
  let activeLightboxStage = null;
  let activeLightboxIndex = 0;

  document.querySelectorAll("[data-shots]").forEach((stage) => {
    const slides = [...stage.querySelectorAll(".shot-slide")];
    const tabs = [...stage.querySelectorAll(".shot-tab")];
    const frame = stage.querySelector(".shot-frame");
    const expandBtn = stage.querySelector(".shot-expand");

    function selectShot(idx) {
      playTick(1120);
      slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      tabs.forEach((t, i) => t.classList.toggle("is-active", i === idx));
      stage.dataset.activeIndex = String(idx);
      const isInteractive = slides[idx]?.dataset.interactive === "true";
      if (frame) frame.classList.toggle("is-interactive", isInteractive);
      if (expandBtn) expandBtn.classList.toggle("is-hidden", isInteractive);
      if (isInteractive) buddy.onExplore();
    }

    tabs.forEach((t, i) => t.addEventListener("click", () => selectShot(i)));

    const open = () => {
      const idx = Number(stage.dataset.activeIndex || 0);
      if (slides[idx]?.dataset.interactive === "true") return;
      // Map slide index to image-only list inside lightbox
      openLightbox(stage, idx);
    };
    if (frame) frame.addEventListener("click", (e) => {
      if (e.target.closest(".demo-panel")) return;
      open();
    });
    if (expandBtn) expandBtn.addEventListener("click", open);
  });

  // ── Interactive CDI α-policy Explorer (Decoupled Best + CodiEsp Real) ──
  const CDI_DATASETS = {
    decoupled: {
      defaultIdx: 2,
      revLabel: "Degraded review",
      items: [
        {
          name: "B2 raw extraction + FHIR repair",
          miss: 36.1,
          review: 0.0,
          cov: "63.9% crit.",
          note: "Degraded dev split (400 ES/EN docs). No conformal routing — 1 in 3 critical errors slips through.",
        },
        {
          name: "B3 Mondrian CRC (uniform α = 0.10)",
          miss: 21.4,
          review: 22.4,
          cov: "78.6% crit.",
          note: "37,724 fields. Uniform α = 0.10 protects strata equally but leaves critical miss above strict safety budgets.",
        },
        {
          name: "Decoupled Mondrian CRC · α_crit 0.0075",
          miss: 1.46,
          review: 37.1,
          cov: "98.54% crit.",
          note: "70/4,800 degraded critical misses (α_non = 0.10, 26.8% combined review). Holds 92.4% non-critical coverage and saves 31.0 pp vs uniform 0.0075.",
        },
      ],
    },
    codesp: {
      defaultIdx: 2,
      revLabel: "Human review",
      items: [
        {
          name: "V1 static calibrated-lr-v1 (α = 0.10)",
          miss: 79.76,
          review: 0.1,
          cov: "20.24% (FAIL)",
          note: "2,796 fields. Synthetic calibration collapsed out of distribution on real Spanish clinical prose.",
        },
        {
          name: "V2 deployed coded-only policy",
          miss: 15.06,
          review: 50.1,
          cov: "84.94% · 69.8% prec.",
          note: "1,813 coded mentions. 49.9% auto-accepted while escalating ambiguous codes to a human reviewer.",
        },
        {
          name: "V2 Mondrian CRC (α = 0.10)",
          miss: 8.57,
          review: 71.6,
          cov: "91.43% cov.",
          note: "3,184 fields. Guarantees per-stratum coverage on real Spanish prose with zero dev/test leakage.",
        },
        {
          name: "V2 least-review at ≤ 2% miss (α = 0.025)",
          miss: 1.92,
          review: 89.0,
          cov: "98.08% cov.",
          note: "3,184 fields. Cuts critical miss under 2% while still automating 11% of high-confidence fields.",
        },
        {
          name: "V1 fail-safe (manual review)",
          miss: 0.0,
          review: 100.0,
          cov: "100.00% cov.",
          note: "2,796 fields. Zero risk only because zero fields are automated.",
        },
      ],
    },
  };

  let activeCdiMode = "decoupled";
  const cdiSlider = document.getElementById("cdiAlphaSlider");

  function renderCdiDemo() {
    if (!cdiSlider) return;
    const ds = CDI_DATASETS[activeCdiMode];
    const p = ds.items[Number(cdiSlider.value)];
    if (!p) return;
    document.getElementById("cdiPolicyName").textContent = p.name;
    document.getElementById("cdiCovBadge").textContent = p.cov;
    document.getElementById("cdiRevLabel").textContent = ds.revLabel;
    document.getElementById("cdiMissBar").style.width = `${p.miss}%`;
    document.getElementById("cdiMissVal").textContent = `${p.miss.toFixed(2)}%`;
    document.getElementById("cdiRevBar").style.width = `${p.review}%`;
    document.getElementById("cdiRevVal").textContent = `${p.review.toFixed(1)}%`;
    document.getElementById("cdiNote").textContent = p.note;
  }

  function setCdiMode(mode) {
    if (!cdiSlider || !CDI_DATASETS[mode]) return;
    activeCdiMode = mode;
    const ds = CDI_DATASETS[mode];
    cdiSlider.max = String(ds.items.length - 1);
    cdiSlider.value = String(ds.defaultIdx);
    document.querySelectorAll("[data-cdi-mode]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.cdiMode === mode);
    });
    renderCdiDemo();
  }

  document.querySelectorAll("[data-cdi-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playTick(1140);
      setCdiMode(btn.dataset.cdiMode);
    });
  });

  if (cdiSlider) {
    cdiSlider.addEventListener("input", () => {
      playTick(1080);
      renderCdiDemo();
      buddy.onExplore();
    });
    setCdiMode("decoupled");
  }

  // ── Interactive Control Tower Counterfactual ROI Explorer (replays-bundle.json) ──
  const CT_SCENARIOS = {
    s1: {
      badge: "+€64,000 ROI",
      max: 184200,
      bars: [
        { label: "Sin Acción", val: 184200, display: "€184.2k", cls: "bar-fill--dim" },
        { label: "MILP Baseline", val: 132640.03, display: "€132.6k", cls: "bar-fill--chalk" },
        { label: "Clause 11.3 FM", val: 68640.03, display: "€68.6k", cls: "bar-fill--acid" },
      ],
      note: "Clause 11.3 Force Majeure (€0 fee) verified via SHA-256 Open-Meteo marine telemetry hash.",
    },
    s4: {
      badge: "+€243,753 ROI",
      max: 405935.63,
      bars: [
        { label: "Blocked (IIS)", val: 405935.63, display: "€405.9k", cls: "bar-fill--dim" },
        { label: "Clause 9.2", val: 162182.27, display: "€162.2k", cls: "bar-fill--acid" },
      ],
      note: "Operator bans caused INFEASIBLE. Emergency spot charter (€5,900 fee) rescues feasibility at 42.3× ROI.",
    },
  };

  function renderCtScenario(key) {
    const scn = CT_SCENARIOS[key];
    const barsEl = document.getElementById("ctBars");
    if (!scn || !barsEl) return;
    document.getElementById("ctRoiBadge").textContent = scn.badge;
    document.getElementById("ctNote").textContent = scn.note;
    barsEl.innerHTML = scn.bars
      .map(
        (b) => `<div class="demo-bar-row">
          <span class="demo-bar-lbl">${b.label}</span>
          <div class="bar-track"><div class="bar-fill ${b.cls}" style="width:${(
          (b.val / scn.max) *
          100
        ).toFixed(1)}%"></div></div>
          <span class="demo-bar-val">${b.display}</span>
        </div>`
      )
      .join("");
  }

  document.querySelectorAll("[data-ct-scn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playTick(1080);
      document
        .querySelectorAll("[data-ct-scn]")
        .forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderCtScenario(btn.dataset.ctScn);
      buddy.onExplore();
    });
  });
  renderCtScenario("s1");

  // ── Role Lens (?role=fde|de|ai|ds) ──
  const ROLE_COPY = {
    all: `Machine learning is mostly plumbing, and the model is rarely the hard part. I build the pipelines, retrieval systems, and evaluation harnesses that keep systems <em>honest when they break</em>.`,
    fde: `I ship end-to-end operational AI systems directly against messy constraints: live telemetry, legal contracts, HITL escalation, and <em>proven ROI over chat demos</em>.`,
    de: `Production data engineering first: Airflow, Kafka, PySpark, Delta Lake, dbt, and DuckDB — pipelines with <em>chaos tests and zero-recompute forks</em>.`,
    ai: `Applied AI engineering built around evals and abstention: Mondrian conformal risk control, bbox-grounded RAG, LangGraph state machines, and <em>hard cost budgets</em>.`,
    ds: `Statistical rigor over hype: paired bootstrap evaluation, out-of-distribution calibration, GAMs on zero-inflated data, and <em>algorithms derived from first principles</em>.`,
  };

  const ROLE_PROJECTS = {
    fde: [
      "Clinical Document Intelligence",
      "Iberian Supply Chain Control Tower",
      "TripAdvisor Restaurants Pipeline",
      "Neuro Tumor Board",
    ],
    de: [
      "Iberian Supply Chain Control Tower",
      "TripAdvisor Restaurants Pipeline",
      "Real-Time Hashtag Trending",
      "Hadoop Sentiment Analysis",
      "Clinical Document Intelligence",
    ],
    ai: [
      "Clinical Document Intelligence",
      "Iberian Supply Chain Control Tower",
      "Neuro Tumor Board",
    ],
    ds: [
      "Clinical Document Intelligence",
      "Stroke Risk Prediction",
      "Bank Customer Churn",
      "Forest Fire Prediction",
      "Whitehead Sample Size Analysis",
      "Time Series Analysis with SARIMA",
    ],
  };

  const projectListEl = document.querySelector(".project-list");
  const originalProjectOrder = [...document.querySelectorAll(".project-row")];

  function applyRole(role, updateUrl = true) {
    const valid = Object.keys(ROLE_COPY).includes(role) ? role : "all";
    const ledeEl = document.getElementById("aboutLede");
    if (ledeEl) ledeEl.innerHTML = ROLE_COPY[valid];

    document.querySelectorAll(".role-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.role === valid);
    });

    if (projectListEl) {
      if (valid === "all") {
        originalProjectOrder.forEach((row) => {
          row.classList.remove("is-role-dim");
          projectListEl.appendChild(row);
        });
      } else {
        const preferred = ROLE_PROJECTS[valid] || [];
        const sorted = [...originalProjectOrder].sort((a, b) => {
          const na = a.querySelector(".project-name")?.textContent.trim() || "";
          const nb = b.querySelector(".project-name")?.textContent.trim() || "";
          const ia = preferred.indexOf(na);
          const ib = preferred.indexOf(nb);
          const sa = ia === -1 ? 999 : ia;
          const sb = ib === -1 ? 999 : ib;
          return sa - sb;
        });
        sorted.forEach((row) => {
          const name = row.querySelector(".project-name")?.textContent.trim() || "";
          row.classList.toggle("is-role-dim", !preferred.includes(name));
          projectListEl.appendChild(row);
        });
      }
    }

    if (updateUrl) {
      try {
        const url = new URL(window.location.href);
        if (valid === "all") {
          url.searchParams.delete("role");
        } else {
          url.searchParams.set("role", valid);
        }
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch {
        // ignore URL update issues on file://
      }
    }
  }

  document.querySelectorAll(".role-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      playTick(1160);
      applyRole(btn.dataset.role);
    });
  });

  // ── Writing / Blog (zero-build Markdown loader + Reading Sheet) ──
  const writingListEl = document.getElementById("writingList");
  const readerBackdrop = document.getElementById("readerBackdrop");
  const readerSheet = document.getElementById("readerSheet");
  const readerMeta = document.getElementById("readerMeta");
  const readerArticle = document.getElementById("readerArticle");
  const readerClose = document.getElementById("readerClose");
  let postsCache = [];

  function escHtml(s) {
    return s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function inlineMd(text) {
    let out = escHtml(text);
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    out = out.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>'
    );
    return out;
  }

  function renderMarkdown(md) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let listTag = null;
    const closeList = () => {
      if (listTag) {
        html.push(`</${listTag}>`);
        listTag = null;
      }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        closeList();
        continue;
      }
      if (line.startsWith("## ")) {
        closeList();
        html.push(`<h2>${inlineMd(line.slice(3))}</h2>`);
      } else if (line.startsWith("# ")) {
        closeList();
        html.push(`<h1>${inlineMd(line.slice(2))}</h1>`);
      } else if (/^[-*]\s+/.test(line)) {
        if (listTag !== "ul") {
          closeList();
          listTag = "ul";
          html.push("<ul>");
        }
        html.push(`<li>${inlineMd(line.replace(/^[-*]\s+/, ""))}</li>`);
      } else if (/^\d+\.\s+/.test(line)) {
        if (listTag !== "ol") {
          closeList();
          listTag = "ol";
          html.push("<ol>");
        }
        html.push(`<li>${inlineMd(line.replace(/^\d+\.\s+/, ""))}</li>`);
      } else {
        closeList();
        html.push(`<p>${inlineMd(line)}</p>`);
      }
    }
    closeList();
    return html.join("");
  }

  async function loadPosts() {
    if (!writingListEl) return [];
    try {
      const res = await fetch("writing/posts.json");
      if (!res.ok) return [];
      postsCache = await res.json();
      writingListEl.innerHTML = postsCache
        .map(
          (post) => `<button class="writing-row" type="button" data-slug="${escHtml(
            post.slug
          )}">
            <span class="writing-title">${escHtml(post.title)}</span>
            <span class="writing-meta">${escHtml(post.date)} · ${escHtml(
            post.readTime
          )}</span>
            <span class="writing-summary">${escHtml(post.summary)}</span>
          </button>`
        )
        .join("");
      writingListEl.querySelectorAll(".writing-row").forEach((row) => {
        row.addEventListener("click", () => {
          playTick(1200);
          openPost(row.dataset.slug, true);
        });
      });
      return postsCache;
    } catch {
      return [];
    }
  }

  async function openPost(slug, updateHash = true) {
    if (!readerSheet || !readerBackdrop || !readerArticle) return;
    if (!postsCache.length) await loadPosts();
    const post = postsCache.find((p) => p.slug === slug);
    if (!post) return;

    if (readerMeta) {
      readerMeta.textContent = `${post.topic} · ${post.date} · ${post.readTime}`;
    }
    readerArticle.innerHTML = "<p>Loading...</p>";
    readerSheet.classList.add("is-open");
    readerBackdrop.classList.add("is-open");
    readerSheet.setAttribute("aria-hidden", "false");
    readerSheet.scrollTop = 0;
    buddy.onReading(true);

    if (updateHash) {
      syncHash(`writing/${slug}`);
    }

    try {
      const res = await fetch(post.file);
      const md = await res.text();
      readerArticle.innerHTML = renderMarkdown(md);
    } catch {
      readerArticle.innerHTML = "<p>Could not load note.</p>";
    }
    if (readerClose) readerClose.focus();
  }

  function closeReader(updateHash = true) {
    if (!readerSheet || !readerBackdrop) return;
    if (!readerSheet.classList.contains("is-open")) return;
    readerSheet.classList.remove("is-open");
    readerBackdrop.classList.remove("is-open");
    readerSheet.setAttribute("aria-hidden", "true");
    buddy.onReading(false);
    if (updateHash && window.location.hash.startsWith("#writing/")) {
      syncHash(stopKeys[activeIndex] || "about", true);
    }
  }

  if (readerClose) readerClose.addEventListener("click", () => closeReader(true));
  if (readerBackdrop)
    readerBackdrop.addEventListener("click", () => closeReader(true));

  document.querySelectorAll("[data-open-post]").forEach((btn) => {
    btn.addEventListener("click", () => {
      playTick(1200);
      openPost(btn.dataset.openPost, true);
    });
  });

  // ── Fullscreen Lightbox ──
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  function imageSlidesOf(stage) {
    return [...stage.querySelectorAll(".shot-slide:not([data-interactive])")];
  }

  function renderLightbox() {
    if (!activeLightboxStage || !lightbox) return;
    const slides = imageSlidesOf(activeLightboxStage);
    const slide = slides[activeLightboxIndex];
    if (!slide) return;
    const img = slide.querySelector("img");
    if (img && lightboxImg) {
      lightboxImg.src = img.src;
      lightboxImg.alt = img.alt;
    }
    if (lightboxTitle) {
      lightboxTitle.textContent = `${activeLightboxStage.dataset.project} — ${
        slide.dataset.label || ""
      }`;
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = `${activeLightboxIndex + 1} / ${slides.length}`;
    }
  }

  function openLightbox(stage, idx) {
    if (!lightbox) return;
    const imgs = imageSlidesOf(stage);
    if (!imgs.length) return;
    activeLightboxStage = stage;
    activeLightboxIndex = Math.max(0, Math.min(imgs.length - 1, idx));
    renderLightbox();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    activeLightboxStage = null;
  }

  function stepLightbox(delta) {
    if (!activeLightboxStage) return;
    const len = imageSlidesOf(activeLightboxStage).length;
    activeLightboxIndex = (activeLightboxIndex + delta + len) % len;
    playTick();
    renderLightbox();
  }

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener("click", () => stepLightbox(-1));
  if (lightboxNext) lightboxNext.addEventListener("click", () => stepLightbox(1));
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  // ── All Projects Filter & Accordion ──
  const projectRows = [...document.querySelectorAll(".project-row")];
  projectRows.forEach((row) => {
    const trigger = row.querySelector(".project-trigger");
    if (!trigger) return;
    trigger.addEventListener("click", () => {
      playTick(1180);
      const willOpen = !row.classList.contains("is-open");
      projectRows.forEach((o) => {
        if (o !== row) {
          o.classList.remove("is-open");
          const b = o.querySelector(".project-trigger");
          if (b) b.setAttribute("aria-expanded", "false");
        }
      });
      row.classList.toggle("is-open", willOpen);
      trigger.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) buddy.onExplore();
    });
  });

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      playTick(1100);
      document
        .querySelectorAll(".filter-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const f = btn.dataset.filter;
      projectRows.forEach((row) => {
        const cats = (row.dataset.cat || "").split(" ");
        const show = f === "all" || cats.includes(f);
        row.hidden = !show;
        if (!show) row.classList.remove("is-open");
      });
    });
  });

  // ── Copy email (topbar + contact panel) ──
  document.querySelectorAll("[data-copy-email]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const email = btn.dataset.copyEmail;
      const orig = btn.textContent;
      playTick(1280);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(email).catch(() => {});
      }
      cancelNudge();
      buddy.onWave("copied!");
      btn.textContent = "Copied";
      btn.classList.add("copied", "is-copied");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("copied", "is-copied");
      }, 1500);
    });
  });

  // ── Initial stop, ?role lens, writing manifest & intro nudge ──
  const params = new URLSearchParams(window.location.search);
  const initialRole = (params.get("role") || "all").toLowerCase();
  applyRole(initialRole, false);

  const initialHash = readHash();
  setStep(initialHash.idx >= 0 ? initialHash.idx : 0, {
    silent: true,
    updateHistory: false,
  });

  loadPosts().then(() => {
    if (initialHash.postSlug) {
      openPost(initialHash.postSlug, false);
    }
  });

  if (initialHash.idx < 0 && !reducedMotion && wheel) {
    nudgeTimers.push(
      setTimeout(() => {
        if (userInteracted || dragging) return;
        targetWheelDeg = -6;
        wheelMode = "spring";
        buddy.onNudge(1);
      }, 300)
    );
    nudgeTimers.push(
      setTimeout(() => {
        if (userInteracted || dragging) return;
        targetWheelDeg = 0;
        wheelMode = "spring";
        buddy.onNudge(1);
      }, 860)
    );
  }
})();
