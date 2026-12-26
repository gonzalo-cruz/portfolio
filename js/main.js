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

  // ── Buddy momentum lean ──
  let leanTimer = null;
  function leanBuddy(dir) {
    if (!buddyBtn) return;
    buddyBtn.classList.remove("lean-left", "lean-right");
    if (dir === 0) return;
    buddyBtn.classList.add(dir > 0 ? "lean-left" : "lean-right");
    clearTimeout(leanTimer);
    leanTimer = setTimeout(() => {
      buddyBtn.classList.remove("lean-left", "lean-right");
    }, 320);
  }

  // ── Navigate to stop ──
  function setStep(nextStep, silent = false) {
    const dir = nextStep - logicalStep;
    logicalStep = nextStep;
    const nextIndex = ((logicalStep % TOTAL) + TOTAL) % TOTAL;

    if (!silent && dir !== 0) {
      playTick();
      leanBuddy(dir);
    }

    activeIndex = nextIndex;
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

  // ── Ledge Buddy click micro-delight ──
  const BUDDY_LINES = ["hey", "spin the dial", "3am pipeline", "你好", "0% slop"];
  let buddyMsgIdx = 0;
  let bubbleTimer = null;

  if (buddyBtn && buddyBubble) {
    buddyBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      buddyBtn.blur();
      playTick(1720);
      buddyBtn.classList.remove("is-hopping");
      void buddyBtn.offsetWidth;
      buddyBtn.classList.add("is-hopping");
      buddyBubble.textContent = BUDDY_LINES[buddyMsgIdx % BUDDY_LINES.length];
      buddyMsgIdx += 1;
      buddyBubble.classList.add("is-shown");
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        buddyBubble.classList.remove("is-shown");
      }, 1500);
    });
  }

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
