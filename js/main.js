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
  // Tight 18deg spacing so neighbor labels sit cleanly on the visible upper arc
  const STEP_DEG = 18;
  const DEG_PER_PX = STEP_DEG / 88;
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  let logicalStep = 0;
  let activeIndex = 0;
  let currentWheelDeg = 0;
  let userInteracted = false;
  let nudgeTimers = [];

  function cancelNudge() {
    userInteracted = true;
    nudgeTimers.forEach((id) => clearTimeout(id));
    nudgeTimers = [];
    if (wheel) wheel.classList.remove("is-nudging");
  }

  // ── Subtle Web Audio mechanical tick ──
  let soundOn = true;
  let audioCtx = null;

  function playTick(freqStart = 1380) {
    if (!soundOn) return;
    try {
      audioCtx =
        audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        260,
        audioCtx.currentTime + 0.015
      );
      gain.gain.setValueAtTime(0.048, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioCtx.currentTime + 0.018
      );
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.02);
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

  // ── 60fps Articulated Ledge Buddy (runs on spin, pants after heavy sprint, sits when idle) ──
  const buddy = (function createBuddy() {
    const rig = document.getElementById("buddyRig");
    const legF = document.getElementById("bLegFront");
    const legB = document.getElementById("bLegBack");
    const armF = document.getElementById("bArmFront");
    const armB = document.getElementById("bArmBack");
    const torso = document.getElementById("bTorso");
    const headGrp = document.getElementById("bHeadGroup");
    const eyeEl = document.getElementById("bEye");
    const dustGrp = document.getElementById("buddyDust");
    const dust1 = document.getElementById("dust1");
    const dust2 = document.getElementById("dust2");

    if (!rig || !legF || !torso) {
      return { onSpin() {}, onDrag() {}, onNudge() {}, onSection() {} };
    }

    const IDLE_LINES = {
      about: ["spin the wheel", "scroll works too", "madrid -> world"],
      cdi: ["250 real notes", "try the live demo", "zero phi"],
      "control-tower": ["169ms fork", "18 hubs", "clause 11.3"],
      projects: ["click any row", "try the ai filter"],
      experience: ["2 years in 1", "repsol + urjc"],
      stack: ["no monospace", "python & sql"],
      now: ["hsk4 loading...", "thesis mode", "你好"],
      contact: ["say hi", "click to copy"],
    };

    // State machine: "run" | "pant" | "stand" | "sit"
    let state = "sit";
    let facing = 1; // 1 = right, -1 = left
    let runEnergy = 0; // 0..1.4 (above 1.0 = full sprint)
    let sprintHeat = 0; // accumulates with rapid spins; triggers catch-breath when stopping
    let runPhase = 0;
    let hopY = 0;
    let hopVel = 0;
    let idleMs = 0;
    let stateMs = 0;
    let nextChatMs = 6500;
    let chatIdx = 0;
    let bubbleTimer = null;
    let currentStopKey = "about";
    let blinkTimer = 3200;

    // Smoothed joint angles (degrees, relative to vertical down = 0, forward = +)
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
        const tx = fx + footLen;
        const ty = fy + 0.4;
        d += ` L${tx.toFixed(1)} ${ty.toFixed(1)}`;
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

    function triggerRun(dir, boost = 0.65, heatGain = 0.28) {
      if (dir === 0) return;
      // Wheel turns counter-clockwise when step increases -> run right to stay on top
      facing = dir > 0 ? 1 : -1;
      runEnergy = Math.min(1.4, runEnergy + boost);
      sprintHeat = Math.min(1.5, sprintHeat + heatGain);
      state = "run";
      idleMs = 0;
      stateMs = 0;
      nextChatMs = 7000;
      hideBubble();
    }

    function onSpin(dir) {
      triggerRun(dir, 0.72, Math.abs(dir) * 0.34);
    }

    function onDrag(deltaDeg, speedRatio) {
      if (Math.abs(deltaDeg) < 0.08) return;
      // Negative wheel delta means advancing clockwise/rightward on stops
      facing = deltaDeg < 0 ? 1 : -1;
      const targetEnergy = Math.min(1.4, 0.42 + speedRatio * 0.98);
      runEnergy = Math.max(runEnergy, targetEnergy);
      sprintHeat = Math.min(1.5, sprintHeat + Math.abs(deltaDeg) * 0.028);
      state = "run";
      idleMs = 0;
      stateMs = 0;
      hideBubble();
    }

    function onNudge(dir) {
      // Gentle two-step wake-up on landing
      facing = dir > 0 ? 1 : -1;
      runEnergy = 0.48;
      sprintHeat = 0;
      state = "run";
      idleMs = 0;
      stateMs = 0;
    }

    function onSection(stopKey) {
      currentStopKey = stopKey || "about";
    }

    if (buddyBtn) {
      buddyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        cancelNudge();
        buddyBtn.blur();
        playTick(1720);
        hopVel = -195;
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

      // Update run energy & state machine
      if (runEnergy > 0.02) {
        runEnergy = Math.max(0, runEnergy - dt * 1.4);
        state = "run";
        idleMs = 0;
        stateMs += dt * 1000;
      } else {
        runEnergy = 0;
        idleMs += dt * 1000;
        stateMs += dt * 1000;

        if (state === "run") {
          if (sprintHeat >= 0.85) {
            state = "pant";
            stateMs = 0;
            idleMs = 0;
          } else {
            state = "stand";
            stateMs = 0;
            idleMs = 0;
          }
        } else if (state === "pant") {
          sprintHeat = Math.max(0, sprintHeat - dt * 0.65);
          if (stateMs > 1750) {
            sprintHeat = 0;
            state = "stand";
            stateMs = 0;
            idleMs = 0;
          }
        } else if (state === "stand") {
          sprintHeat = Math.max(0, sprintHeat - dt * 0.5);
          if (idleMs > 2200) {
            state = "sit";
            stateMs = 0;
            idleMs = 0;
            nextChatMs = 3800;
          }
        } else if (state === "sit" && idleMs >= nextChatMs) {
          const lines = IDLE_LINES[currentStopKey] || ["hey"];
          showBubble(lines[chatIdx % lines.length], 2600);
          chatIdx += 1;
          idleMs = 0;
          nextChatMs = 11500;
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
        // Catching breath: hunched forward, hands near knees, rhythmic heave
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
        // Seated calmly on the rim of the dial, legs dangling & swinging gently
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

      // Smoothly damp every joint (faster response when breaking into a sprint)
      const k = Math.min(1, dt * (state === "run" ? 23 : 9.5));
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
          J.lean * 0.35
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

      // Subtle dust puffs behind feet while sprinting (more prominent during turbo sprint)
      if (dustGrp && dust1 && dust2) {
        const dustAlpha =
          state === "run" ? Math.min(0.95, runEnergy * 0.95) : 0;
        dustGrp.setAttribute("opacity", dustAlpha.toFixed(2));
        if (dustAlpha > 0.05) {
          const turbo = Math.max(0, Math.min(1, sprintHeat - 0.55));
          const p1 = (runPhase * 0.7) % 1;
          const p2 = (runPhase * 0.7 + 0.5) % 1;
          dust1.setAttribute("cx", (32 - facing * (9 + p1 * (12 + turbo * 7))).toFixed(1));
          dust1.setAttribute("cy", (56 - p1 * (4 + turbo * 2)).toFixed(1));
          dust1.setAttribute("r", (1.3 + turbo * 0.7).toFixed(2));
          dust2.setAttribute("cx", (32 - facing * (12 + p2 * (14 + turbo * 8))).toFixed(1));
          dust2.setAttribute("cy", (54 - p2 * (5 + turbo * 2)).toFixed(1));
          dust2.setAttribute("r", (1.0 + turbo * 0.6).toFixed(2));
        }
      }

      // Natural eye blink
      blinkTimer -= dt * 1000;
      if (eyeEl) {
        if (blinkTimer < 0) {
          eyeEl.setAttribute("ry", "0.12");
          if (blinkTimer < -110) {
            eyeEl.setAttribute("ry", "0.95");
            blinkTimer = 2800 + Math.random() * 3400;
          }
        }
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
    return { onSpin, onDrag, onNudge, onSection };
  })();

  // ── Hash deep links (#about, #cdi, #control-tower, ...) ──
  function readHashIndex() {
    const hash = window.location.hash.replace(/^#/, "").trim();
    if (!hash) return -1;
    return stopKeys.indexOf(hash);
  }

  function syncHash(key, replace = false) {
    const target = key === "about" ? window.location.pathname + window.location.search : `#${key}`;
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
    currentWheelDeg = -logicalStep * STEP_DEG;
    const stopKey = panels[activeIndex]?.dataset.stop || "about";
    buddy.onSection(stopKey);
    positionStops();
    wheel.classList.remove("is-dragging", "is-nudging");
    wheel.style.transform = `rotate(${currentWheelDeg}deg)`;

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
    const idx = readHashIndex();
    const target = idx >= 0 ? idx : 0;
    if (target !== activeIndex) {
      goToIndex(target, { updateHistory: false });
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

  // ── 1:1 Dial Drag with Velocity & Magnetic Snap ──
  let dragging = false;
  let pointerCaptured = false;
  let dragStartX = 0;
  let dragStartDeg = 0;
  let lastDragX = 0;
  let lastDragTime = 0;
  let velDegPerSec = 0;
  let lastDetentStep = 0;
  let movedEnough = false;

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
      velDegPerSec = 0;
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
        wheel.classList.add("is-dragging");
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
      velDegPerSec = velDegPerSec * 0.55 + instVel * 0.45;
      lastDragX = e.clientX;
      lastDragTime = now;

      wheel.style.transform = `rotate(${currentWheelDeg}deg)`;

      // Feed real drag speed to the runner
      const speedRatio = Math.min(1, Math.abs(velDegPerSec) / 220);
      buddy.onDrag(deltaDeg, speedRatio);

      // Click detents & re-center labels live as wheel crosses each stop
      const hoverStep = Math.round(-currentWheelDeg / STEP_DEG);
      if (hoverStep !== lastDetentStep) {
        lastDetentStep = hoverStep;
        playTick(1320);
        const hoverIdx = ((hoverStep % TOTAL) + TOTAL) % TOTAL;
        positionStops(hoverStep, hoverIdx);
      }
    });

    function finishDrag(e) {
      if (!dragging) return;
      dragging = false;
      wheel.classList.remove("is-dragging");
      if (pointerCaptured && dialZone.hasPointerCapture(e.pointerId)) {
        dialZone.releasePointerCapture(e.pointerId);
      }
      pointerCaptured = false;

      if (!movedEnough) {
        return;
      }

      // Clear click suppression shortly after pointerup in case no click fired
      setTimeout(() => {
        suppressNextStopClick = false;
      }, 60);

      // Momentum projection capped to ±2.5 stops for controlled feel
      const momentum = Math.max(
        -STEP_DEG * 2.5,
        Math.min(STEP_DEG * 2.5, velDegPerSec * 0.16)
      );
      const projectedDeg = currentWheelDeg + momentum;
      const targetStep = Math.round(-projectedDeg / STEP_DEG);
      setStep(targetStep, { silent: targetStep === logicalStep });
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

  // ── Mouse wheel turns the dial (unless scrolling inside a scrollable list) ──
  let wheelLock = false;
  window.addEventListener(
    "wheel",
    (e) => {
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
      }, 210);
    },
    { passive: true }
  );

  // ── Keyboard navigation (Arrow keys + Escape in lightbox only) ──
  document.addEventListener("keydown", (e) => {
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

  // ── Shot View Switchers (CDI & Control Tower) ──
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
    }

    tabs.forEach((t, i) => t.addEventListener("click", () => selectShot(i)));

    const open = () => openLightbox(stage, Number(stage.dataset.activeIndex || 0));
    if (frame) frame.addEventListener("click", open);
    if (expandBtn) expandBtn.addEventListener("click", open);
  });

  // ── Fullscreen Lightbox ──
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  function renderLightbox() {
    if (!activeLightboxStage || !lightbox) return;
    const slides = [...activeLightboxStage.querySelectorAll(".shot-slide")];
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
    activeLightboxStage = stage;
    activeLightboxIndex = idx;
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
    const len = activeLightboxStage.querySelectorAll(".shot-slide").length;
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
      playTick(1560);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(email).catch(() => {});
      }
      btn.textContent = "Copied";
      btn.classList.add("copied", "is-copied");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("copied", "is-copied");
      }, 1500);
    });
  });

  // ── Initial stop from URL hash + subtle intro nudge on default landing ──
  const initialIdx = readHashIndex();
  setStep(initialIdx >= 0 ? initialIdx : 0, {
    silent: true,
    updateHistory: false,
  });

  if (initialIdx < 0 && !reducedMotion && wheel) {
    nudgeTimers.push(
      setTimeout(() => {
        if (userInteracted || dragging) return;
        wheel.classList.add("is-nudging");
        wheel.style.transform = "rotate(-5.5deg)";
        buddy.onNudge(1);
      }, 300)
    );
    nudgeTimers.push(
      setTimeout(() => {
        if (userInteracted || dragging) return;
        wheel.classList.remove("is-nudging");
        wheel.style.transform = "rotate(0deg)";
        buddy.onNudge(-1);
      }, 780)
    );
  }
})();
