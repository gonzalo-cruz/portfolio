/* ─────────────────────────────────────────────────────────────
   Gonzalo Cruz — Half-Dial & Ledge Buddy Interactions
   Continuous circular dial (drag, wheel, click, arrows),
   Web Audio tick, directional panel transitions, project filter,
   accordion, lightbox, email copy, and interactive ledge buddy.
   ───────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  const panels = [...document.querySelectorAll(".panel[data-stop]")];
  const wheel = document.getElementById("dialWheel");
  const ticksSvg = document.getElementById("dialTicks");
  const dialZone = document.getElementById("dialZone");
  const topbarBrand = document.getElementById("topbarBrand");
  const buddyBtn = document.getElementById("buddyBtn");
  const buddyBubble = document.getElementById("buddyBubble");

  const TOTAL = panels.length;
  // Tight 18deg spacing so neighbor labels sit cleanly on the visible upper arc
  const STEP_DEG = 18;
  let logicalStep = 0;
  let activeIndex = 0;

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
      )}" stroke="rgba(245,244,238,${major ? 0.58 : 0.22})" stroke-width="${
        major ? 1.3 : 0.85
      }" />`;
    }
    ticksSvg.innerHTML = svgLines;
  }

  // ── Mount stop buttons radially on the wheel (re-indexed around active stop) ──
  const stopEls = panels.map((panel, i) => {
    const wrap = document.createElement("div");
    wrap.className = "dial-stop";
    const btn = document.createElement("button");
    btn.className = "dial-stop-btn";
    btn.type = "button";
    btn.textContent = panel.dataset.label || panel.dataset.stop;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      goToIndex(i);
    });
    wrap.appendChild(btn);
    wheel.appendChild(wrap);
    return wrap;
  });

  function positionStops() {
    // Keep stops clustered around current logicalStep so neighbors are always visible left & right
    stopEls.forEach((el, i) => {
      let diff = i - activeIndex;
      if (diff > TOTAL / 2) diff -= TOTAL;
      if (diff < -TOTAL / 2) diff += TOTAL;
      const slot = logicalStep + diff;
      el.style.transform = `rotate(${slot * STEP_DEG}deg)`;
      el.classList.toggle("is-active", i === activeIndex);
    });
  }

  // ── 60fps Articulated Ledge Buddy (runs on spin, sits & chats when idle) ──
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
      return { onSpin() {}, onSection() {} };
    }

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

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

    // Pose state (smoothly damped every frame)
    let state = "sit"; // "run" | "stand" | "sit"
    let facing = 1; // 1 = right, -1 = left
    let runEnergy = 0; // 0..1 decays smoothly after spin
    let runPhase = 0;
    let sitBlend = 1; // 0 = standing/running, 1 = seated on rim
    let hopY = 0;
    let hopVel = 0;
    let idleMs = 0;
    let nextChatMs = 6500;
    let chatIdx = 0;
    let bubbleTimer = null;
    let currentStopKey = "about";
    let blinkTimer = 3200;

    // Smoothed joint angles (degrees, relative to vertical down = 0, forward = +)
    const J = {
      hipY: 51,
      lean: 4,
      lHip: 78,
      lKnee: -72,
      rHip: 66,
      rKnee: -64,
      lSh: 26,
      lElb: 18,
      rSh: 16,
      rElb: 14,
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

    function onSpin(dir) {
      if (dir === 0) return;
      // Wheel turns left when dir > 0 -> character runs right (+1) to stay on top
      facing = dir > 0 ? 1 : -1;
      runEnergy = Math.min(1, runEnergy + 0.65);
      state = "run";
      idleMs = 0;
      nextChatMs = 7000;
      hideBubble();
    }

    function onSection(stopKey) {
      currentStopKey = stopKey || "about";
    }

    if (buddyBtn) {
      buddyBtn.addEventListener("click", (e) => {
        e.stopPropagation();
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
        runEnergy = Math.max(0, runEnergy - dt * 1.45);
        state = "run";
        idleMs = 0;
      } else {
        runEnergy = 0;
        idleMs += dt * 1000;
        if (state === "run") {
          state = "stand";
          idleMs = 0;
        } else if (state === "stand" && idleMs > 2600) {
          state = "sit";
          idleMs = 0;
          nextChatMs = 3600;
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
        sitBlend = lerp(sitBlend, 0, Math.min(1, dt * 14));
        const speed = 10.5 + runEnergy * 7.5;
        runPhase += dt * speed;
        const s = Math.sin(runPhase);
        const sOpp = Math.sin(runPhase + Math.PI);
        const bounce = Math.abs(Math.cos(runPhase)) * 3.4;

        tHipY = 41.5 - bounce;
        tLean = 19 + runEnergy * 7;
        tLHip = s * 46 + 6;
        tLKnee = Math.max(0, -Math.cos(runPhase) * 58 + 26) * -1;
        tRHip = sOpp * 46 + 6;
        tRKnee = Math.max(0, -Math.cos(runPhase + Math.PI) * 58 + 26) * -1;
        tLSh = sOpp * 44;
        tLElb = 48;
        tRSh = s * 44;
        tRElb = 48;
      } else if (state === "stand") {
        sitBlend = lerp(sitBlend, 0, Math.min(1, dt * 7));
        const breath = Math.sin(t * 2.4) * 0.6;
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
        sitBlend = lerp(sitBlend, 1, Math.min(1, dt * 5.5));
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

      // Smoothly damp every joint (higher responsiveness when breaking into a run)
      const k = Math.min(1, dt * (state === "run" ? 22 : 9.5));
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

      // Build torso, neck, head, arms, and legs in local space (origin x=32)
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

      // Legs (thigh 8.5, shin 8.5, small foot 3.2)
      legF.setAttribute(
        "d",
        limbPath(hipX, hipY, J.lHip, 8.5, J.lKnee, 8.5, 3.2)
      );
      legB.setAttribute(
        "d",
        limbPath(hipX, hipY, J.rHip, 8.5, J.rKnee, 8.5, 3.2)
      );

      // Arms (upper 6.2, forearm 5.8)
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

      // Subtle dust puffs behind feet while sprinting
      if (dustGrp && dust1 && dust2) {
        const dustAlpha = state === "run" ? Math.min(0.85, runEnergy * 1.1) : 0;
        dustGrp.setAttribute("opacity", dustAlpha.toFixed(2));
        if (dustAlpha > 0.05) {
          const p1 = (runPhase * 0.7) % 1;
          const p2 = (runPhase * 0.7 + 0.5) % 1;
          dust1.setAttribute("cx", (32 - facing * (9 + p1 * 12)).toFixed(1));
          dust1.setAttribute("cy", (56 - p1 * 4).toFixed(1));
          dust2.setAttribute("cx", (32 - facing * (12 + p2 * 14)).toFixed(1));
          dust2.setAttribute("cy", (54 - p2 * 5).toFixed(1));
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
    return { onSpin, onSection };
  })();

  // ── Navigate to stop ──
  function setStep(nextStep, silent = false) {
    const dir = nextStep - logicalStep;
    logicalStep = nextStep;
    const nextIndex = ((logicalStep % TOTAL) + TOTAL) % TOTAL;

    if (!silent && dir !== 0) {
      playTick();
      buddy.onSpin(dir);
    }

    activeIndex = nextIndex;
    buddy.onSection(panels[activeIndex]?.dataset.stop || "about");
    positionStops();
    wheel.style.transform = `rotate(${-logicalStep * STEP_DEG}deg)`;

    panels.forEach((p, i) => {
      p.classList.remove("is-active", "enter-right", "enter-left");
      if (i === activeIndex) {
        p.classList.add("is-active");
        if (!silent && dir !== 0) {
          p.classList.add(dir > 0 ? "enter-right" : "enter-left");
        }
      }
    });

    const stageMain = document.getElementById("main");
    if (stageMain) stageMain.scrollTop = 0;

    if (topbarBrand) {
      topbarBrand.classList.toggle("is-hidden", activeIndex === 0);
    }
  }

  function goToIndex(targetIndex) {
    let diff = targetIndex - activeIndex;
    if (diff > TOTAL / 2) diff -= TOTAL;
    if (diff < -TOTAL / 2) diff += TOTAL;
    if (diff !== 0) setStep(logicalStep + diff);
  }

  if (topbarBrand) {
    topbarBrand.addEventListener("click", () => goToIndex(0));
  }

  // Jump links inside panels (e.g. jump to Clinical Doc or Control Tower)
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.jump;
      const idx = panels.findIndex((p) => p.dataset.stop === targetId);
      if (idx >= 0) goToIndex(idx);
    });
  });

  // ── Drag the half-dial left/right ──
  let dragStartX = null;
  let dragBaseStep = 0;

  if (dialZone) {
    dialZone.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      dragStartX = e.clientX;
      dragBaseStep = logicalStep;
      dialZone.setPointerCapture(e.pointerId);
    });

    dialZone.addEventListener("pointermove", (e) => {
      if (dragStartX === null) return;
      const dx = e.clientX - dragStartX;
      const delta = Math.round(-dx / 85);
      const target = dragBaseStep + delta;
      if (target !== logicalStep) setStep(target);
    });

    dialZone.addEventListener("pointerup", () => {
      dragStartX = null;
    });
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

  // ── Keyboard navigation ──
  document.addEventListener("keydown", (e) => {
    const lightbox = document.getElementById("lightbox");
    if (lightbox && lightbox.classList.contains("is-open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
      return;
    }
    if (e.key === "ArrowRight") setStep(logicalStep + 1);
    if (e.key === "ArrowLeft") setStep(logicalStep - 1);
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

  setStep(0, true);
})();
