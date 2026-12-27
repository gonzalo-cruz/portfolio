# Portfolio — Gonzalo Cruz Gómez

Personal portfolio site, interactive CV, writing notes, and terminal TUI for Gonzalo Cruz Gómez — Data Intelligence Platform intern at Repsol and final-year Data Science & Engineering student at URJC.

Live at: **https://gonzalo-cruz.github.io/portfolio/**

## Contents

- `index.html` — Klein Blue frameless half-dial portfolio (vanilla HTML/CSS/JS, zero build step)
- `css/` — `tokens.css` (Klein Blue `#002FA7`, chalk `#F5F4EE`, acid `#E6FF4C`), `base.css`, `styles.css`
- `js/main.js` — 60fps damped flywheel dial (1:1 drag + viscous coasting, wheel, mobile swipe, arrows), hash deep links, `?role=fde|de|ai|ds` lens, interactive CDI `Explore α` & Control Tower `Explore ROI` demos, Markdown essay reader, fullscreen lightbox, and articulated SVG rim character
- `writing/` — zero-build Markdown blog (`posts.json`, `feed.xml`, post `.md` files)
- `images/` — `og-card.png` (1200×630 social card), `clinical-doc-intelligence/`, `control-tower/`
- `cv/` — interactive CV (`Fraunces` + `Instrument Sans`, printable A4) generated from `cv.toml`
- `CV.pdf` / `CV_print.pdf` — one-page compiled PDFs from `CV.tex` / `CV_print.tex`
- `CV.md` / `cv/cv.json` / `llms.txt` — machine-readable views for agents
- `portfolio_cli.py` — Textual TUI version in matching Klein Blue palette
- `robots.txt` / `sitemap.xml` — crawler hints

## Views

- Human: `/` (supports `?role=fde`, `?role=de`, `?role=ai`, `?role=ds`, and `#cdi`, `#control-tower`, `#writing/<slug>`)
- CV: `/cv/` (print-ready) and `/CV.pdf` (one-page PDF)
- Terminal: `uvx --with textual python portfolio_cli.py`
- Agents: `/llms.txt`, `/CV.md`, `/cv/cv.json`

## Build & checks

```bash
python3 build_cv.py             # regenerate CV.md, cv/cv.json, cv/index.html
python3 build_cv.py --check     # verify generated outputs match cv.toml
pdflatex CV.tex                 # recompile 1-page PDF (and CV_print.tex)
pre-commit run --all-files
```
