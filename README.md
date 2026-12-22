# Portfolio — Gonzalo Cruz Gómez

Personal portfolio site and CV for Gonzalo Cruz Gómez, Data Science & Engineering student at URJC.

Live at: **https://gonzalo-cruz.github.io/portfolio/**

## Contents

- `index.html` — single-file portfolio site (vanilla HTML/CSS/JS)
- `css/` — `tokens.css` (light/dark tokens), `base.css` (reset & typography base), `styles.css` (layout, interactive project stage, accordion index & lightbox)
- `js/` — theme toggle, nav, scroll progress, reveal, interactive project stage, lightbox, project filter & accordion, email copy
- `images/control-tower/` — product captures of the Control Tower, copied from its repo
- `images/clinical-doc-intelligence/` — captures of the live Clinical Document Intelligence workbench (desktop and phone) and its Benchmark 1.0 leaderboard
- `cv/` — interactive CV with an index, expandable detail per entry, and a print stylesheet
- `CV.pdf` — up-to-date curriculum vitae (one page, the submission artifact)
- `CV.md` — machine-readable CV for agents
- `cv/cv.json` — the same CV in JSON Resume format
- `llms.txt` — stable pointers so agents fetch the Markdown instead of scraping HTML
- `cv.toml` — the canonical CV source; `build_cv.py` renders the Markdown, JSON and HTML views from it

## CV

One source, four views. Edit `cv.toml`, then:

```bash
python3 build_cv.py     # or: uv run --python 3.11 --no-project python build_cv.py
```

The LaTeX CV is hand-tuned and stays that way. To recompile the PDF:

```bash
pdflatex CV.tex
```
