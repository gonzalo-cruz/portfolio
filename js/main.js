/* ─────────────────────────────────────────────────────────────
   Gonzalo Cruz — Portfolio Interactions
   Theme, mobile nav, active section, scroll progress, reveal,
   interactive project stage, lightbox, accordion & filter.
   ───────────────────────────────────────────────────────────── */

(function () {
  "use strict";

  function getStored(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function setStored(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch {
      // ignore storage errors on file:// origins
    }
  }

  // ── Theme toggle ──
  const themeBtn = document.getElementById("themeBtn");
  const html = document.documentElement;
  const savedTheme = getStored("theme_v7");
  const initialTheme = savedTheme || html.dataset.theme || "light";

  function applyTheme(theme) {
    html.dataset.theme = theme;
    if (themeBtn) {
      themeBtn.textContent = theme === "dark" ? "☾ dark" : "☼ light";
    }
  }

  applyTheme(initialTheme);

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = html.dataset.theme === "dark" ? "light" : "dark";
      applyTheme(next);
      setStored("theme_v7", next);
    });
  }

  // ── Mobile navigation ──
  const navMenuBtn = document.getElementById("navMenuBtn");
  const mastheadNav = document.getElementById("mastheadNav");
  const railBody = document.getElementById("railBody");

  if (navMenuBtn && railBody && mastheadNav) {
    navMenuBtn.addEventListener("click", () => {
      const isOpen = railBody.classList.toggle("open");
      navMenuBtn.textContent = isOpen ? "close" : "menu";
      navMenuBtn.setAttribute("aria-expanded", String(isOpen));
    });

    mastheadNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        railBody.classList.remove("open");
        navMenuBtn.textContent = "menu";
        navMenuBtn.setAttribute("aria-expanded", "false");
      });
    });
  }

  // ── Active nav highlighting ──
  if (mastheadNav) {
    const navAnchors = mastheadNav.querySelectorAll("a[data-nav]");
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            navAnchors.forEach((a) => a.classList.remove("active"));
            const active = mastheadNav.querySelector(
              `a[data-nav="${entry.target.id}"]`
            );
            if (active) active.classList.add("active");
          }
        });
      },
      { rootMargin: "-35% 0px -55% 0px" }
    );

    document.querySelectorAll("section[id]").forEach((section) => {
      sectionObserver.observe(section);
    });
  }

  // ── Scroll progress ──
  const scrollProgress = document.getElementById("scrollProgress");
  if (scrollProgress) {
    window.addEventListener(
      "scroll",
      () => {
        const total =
          document.documentElement.scrollHeight - window.innerHeight;
        if (total > 0) {
          scrollProgress.style.width = `${(window.scrollY / total) * 100}%`;
        }
      },
      { passive: true }
    );
  }

  // ── Scroll reveal (one-shot, no flicker) ──
  const revealEls = document.querySelectorAll(".reveal");
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.05, rootMargin: "0px 0px -4% 0px" }
  );

  revealEls.forEach((el) => revealObserver.observe(el));

  // ── Interactive Visual Stage (Selected Work) ──
  const stages = document.querySelectorAll("[data-stage]");
  let activeLightboxStage = null;
  let activeLightboxIndex = 0;

  stages.forEach((stage) => {
    const slides = [...stage.querySelectorAll(".stage-slide")];
    const tabs = [...stage.querySelectorAll(".stage-tab")];
    const captionEl = stage.querySelector(".stage-caption");
    const statusEl = stage.querySelector(".stage-status");
    const viewport = stage.querySelector(".stage-viewport");
    const expandBtn = stage.querySelector(".stage-expand");

    function selectSlide(idx) {
      slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      tabs.forEach((t, i) => {
        const active = i === idx;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      const current = slides[idx];
      if (current) {
        if (captionEl) captionEl.textContent = current.dataset.caption || "";
        if (statusEl) statusEl.textContent = current.dataset.label || "";
      }
      stage.dataset.activeIndex = String(idx);
    }

    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => selectSlide(idx));
    });

    const openFromStage = () => {
      const idx = Number(stage.dataset.activeIndex || 0);
      openLightbox(stage, idx);
    };

    if (viewport) viewport.addEventListener("click", openFromStage);
    if (expandBtn) expandBtn.addEventListener("click", openFromStage);
  });

  // ── Lightbox ──
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");

  function renderLightbox() {
    if (!activeLightboxStage || !lightbox) return;
    const slides = [...activeLightboxStage.querySelectorAll(".stage-slide")];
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
      } (${activeLightboxIndex + 1}/${slides.length})`;
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = slide.dataset.caption || "";
    }
  }

  function openLightbox(stage, index) {
    if (!lightbox) return;
    activeLightboxStage = stage;
    activeLightboxIndex = index;
    renderLightbox();
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeLightboxStage = null;
  }

  function stepLightbox(delta) {
    if (!activeLightboxStage) return;
    const slides = activeLightboxStage.querySelectorAll(".stage-slide");
    activeLightboxIndex =
      (activeLightboxIndex + delta + slides.length) % slides.length;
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

  document.addEventListener("keydown", (e) => {
    if (!lightbox || !lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });

  // ── Project Index Accordion ──
  const projectRows = [...document.querySelectorAll(".project-row")];

  projectRows.forEach((row) => {
    const trigger = row.querySelector(".project-trigger");
    if (!trigger) return;

    trigger.addEventListener("click", () => {
      const willOpen = !row.classList.contains("is-open");
      projectRows.forEach((other) => {
        if (other !== row) {
          other.classList.remove("is-open");
          const otherBtn = other.querySelector(".project-trigger");
          if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
        }
      });
      row.classList.toggle("is-open", willOpen);
      trigger.setAttribute("aria-expanded", String(willOpen));
    });
  });

  // ── Project Category Filter ──
  const filterBtns = document.querySelectorAll(".filter-btn");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const filter = btn.dataset.filter;
      let visibleIndex = 1;
      projectRows.forEach((row) => {
        const categories = (row.dataset.cat || "").split(" ");
        const show = filter === "all" || categories.includes(filter);
        row.hidden = !show;
        if (!show) {
          row.classList.remove("is-open");
          const trigger = row.querySelector(".project-trigger");
          if (trigger) trigger.setAttribute("aria-expanded", "false");
        } else {
          const numEl = row.querySelector(".project-num");
          if (numEl) {
            numEl.textContent = String(visibleIndex).padStart(2, "0");
            visibleIndex += 1;
          }
        }
      });
    });
  });

  // ── Copy email ──
  const copyBtn = document.getElementById("copyEmailBtn");
  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      const email = copyBtn.dataset.email;
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(email).then(() => {
        copyBtn.textContent = "copied!";
        copyBtn.classList.add("copied");
        setTimeout(() => {
          copyBtn.textContent = "copy";
          copyBtn.classList.remove("copied");
        }, 2000);
      });
    });
  }
})();
