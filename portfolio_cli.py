#!/usr/bin/env python3
"""
Gonzalo Cruz — Portfolio CLI
─────────────────────────────
pip install textual
python portfolio_cli.py

Keys: [1-7] jump to section · [↑↓] scroll · [q] quit
"""

from rich import box as rbox
from rich.console import Group
from rich.padding import Padding
from rich.rule import Rule
from rich.table import Table
from rich.text import Text
from textual.app import App, ComposeResult
from textual.binding import Binding
from textual.containers import ScrollableContainer, Vertical
from textual.widgets import Footer, Label, ListItem, ListView, Static

# ── PALETTE (Klein Blue + Acid + Chalk) ─────────────────────────────────────

P = "#E6FF4C"   # acid highlight
K = "#3B6EFF"   # lifted Klein accent for dark terminals
M = "#8A94B0"   # muted
W = "#F5F4EE"   # chalk white
BG = "#001859"  # deep Klein background
BC = "#00227D"  # sidebar Klein surface
BR = "#1B3D99"  # subtle hairline

NAV = [
    ("01", "About"),
    ("02", "Education"),
    ("03", "Experience"),
    ("04", "Stack"),
    ("05", "Projects"),
    ("06", "Now"),
    ("07", "Contact"),
]
SECTIONS = [name for _, name in NAV]


# ── HELPERS ────────────────────────────────────────────────────────────────

def sh(num: str, title: str):
    """Section header with rule."""
    t = Text()
    t.append(f" {num}  ", style=f"bold {P}")
    t.append(title.upper(), style=f"bold {W}")
    return Group(t, Rule(style=BR))


def entry(date: str, kind: str, title: str, org: str, desc: str) -> Text:
    t = Text()
    t.append(f"\n  {date:<18}", style=M)
    t.append(f"{kind}\n", style=P)
    t.append(f"  {title}\n", style=f"bold {W}")
    t.append(f"  {org}\n", style=M)
    t.append(f"  {desc}\n", style=W)
    return t


def cat_table(rows: list[tuple[str, str]]) -> Table:
    tbl = Table(box=None, show_header=False, padding=(0, 2), expand=False)
    tbl.add_column(style=W, width=22, no_wrap=True)
    tbl.add_column(style=M)
    for name, desc in rows:
        tbl.add_row(name, desc)
    return tbl


# ── SECTION RENDERERS ──────────────────────────────────────────────────────

def render_about():
    parts = [sh("01", "About")]

    for body in [
        "Machine learning is mostly plumbing, and the model is rarely the hard part. "
        "I build the pipelines, retrieval systems, and evaluation harnesses that keep "
        "systems honest when they break.",

        "At Repsol I intern on the Data Intelligence Platform team; at URJC I am finishing "
        "Data Science & Engineering (two academic years completed in one, thesis on "
        "multimodal ANN search over PDASC). Before that, three years of telecommunications "
        "engineering at UC3M and founding Datalab, URJC's first data science association.",
    ]:
        parts.append(Text(f"\n  {body}\n", style=W))

    parts.append(Text("\n  CORE STACK\n", style=f"bold {P}"))

    tbl = Table(box=None, show_header=False, padding=(0, 2), expand=False)
    tbl.add_column(style=M, width=20, no_wrap=True)
    tbl.add_column(style=W)
    tbl.add_row("Data Engineering", "Airflow · Kafka · PySpark · Delta Lake · dbt · DuckDB · Polars")
    tbl.add_row("AI & Modeling",    "PyTorch · ONNX · LangGraph · Conformal Prediction · OR-Tools · MLflow")
    tbl.add_row("Languages & Infra","Python · SQL · R · C · Bash · Terraform · Azure · Docker")
    tbl.add_row("Spoken",           "ES (Native) · EN (C2) · DE (B1) · ZH (HSK3)")
    parts.append(Padding(tbl, (0, 0, 1, 0)))

    return Group(*parts)


def render_education():
    return Group(
        sh("02", "Education"),
        entry("2024 — Present", "CURRENT",
              "B.S. Data Science & Engineering", "URJC · Madrid",
              "Final year (exp. June 2027). Two full academic years in one (2024–2025). "
              "Coursework: ML, Distributed Systems, Deep Learning, HPC, Statistical Inference."),
        Rule(style=BR),
        entry("2020 — 2023", "TRANSFERRED",
              "B.S. Telecommunications Engineering", "UC3M · Madrid",
              "120+ credits in Networking, Physics, and Signal Processing. "
              "Transferred to specialize in Data Science. The math carries directly into ML engineering."),
        Rule(style=BR),
        entry("2019", "CERTIFICATION",
              "Certificate of Advanced English, C2", "Cambridge Assessment",
              "Highest level of the Cambridge English suite."),
    )


def render_experience():
    return Group(
        sh("03", "Experience"),
        entry("2026 — Present", "INTERNSHIP",
              "Data Intelligence Platform Intern", "Repsol · Madrid Campus",
              "Prácticas Talent Energy (Sep 2026 to Mar 2027). Production data pipelines, "
              "orchestration, and platform infrastructure running alongside the final year."),
        Rule(style=BR),
        entry("2025 — Present", "COMMUNITY",
              "Founder & President, Datalab", "URJC · Madrid",
              "Founded the first data science student association at URJC. "
              "Strategic roadmap, legal registration, technical workshops, and collaborative projects."),
        Rule(style=BR),
        entry("2021 — 2026", "TEACHING · 5 YEARS",
              "Math & Physics Tutor", "Self-employed · Madrid",
              "Five years tutoring high school students in calculus, linear algebra, mechanics, "
              "and electromagnetism (100% pass rate)."),
    )


def render_stack():
    parts = [sh("04", "Stack")]

    categories = [
        ("Data Engineering", [
            ("Airflow & dbt",     "TaskFlow DAG orchestration and lakehouse transformations"),
            ("Kafka & PySpark",   "Streaming ingestion, Structured Streaming, DStreams invFunc"),
            ("Delta Lake",        "Bronze → Gold lakehouse with schema quarantine"),
            ("Polars & DuckDB",   "Chunked and in-process analytical pipelines"),
            ("FastAPI & Docker",  "Production APIs, SSE streams, containerized clusters"),
        ]),
        ("AI & Modeling", [
            ("Conformal Risk",    "Decoupled Mondrian CRC, online ACI, MAPIE abstention"),
            ("LangGraph & RAG",   "Bbox-grounded PDF RAG, verifier/critic fail-closed loops"),
            ("OR-Tools MILP",     "Time-expanded optimization, dual shadow prices, IIS conflicts"),
            ("PyTorch & ONNX",    "Model serving, contextual cross-encoders, QLoRA"),
            ("MLflow & R / mgcv", "Tracked evaluation gates, GAMs, GLMs, inference"),
        ]),
        ("Languages & Infra", [
            ("Python & SQL",      "Primary engineering stack (uv, ruff, mypy, pytest)"),
            ("Terraform & Azure", "Azure Container Apps, Helm/kind, CI eval gates"),
            ("PostgreSQL",        "Checkpointed state, idempotent ledgers"),
            ("R, C & Bash",       "Statistical modeling, STM32 firmware, automation"),
        ]),
    ]

    for cat_name, rows in categories:
        parts.append(Text(f"\n  {cat_name}", style=f"bold {P}"))
        parts.append(Padding(cat_table(rows), (0, 0, 1, 0)))

    return Group(*parts)


def render_projects():
    parts = [sh("05", "Projects")]

    projects = [
        ("01", "Clinical AI · FHIR R4", "Clinical Document Intelligence",
         "2× F1 · 1.46% crit. miss",
         "ES/EN hospital discharge summaries to validated FHIR R4 + CIE-10-ES codes with "
         "decoupled Mondrian conformal risk control (α_crit = 0.0075, α_non = 0.10) behind "
         "a live FastAPI workbench on Azure. 2× CodiEsp exact F1 (20.0% → 40.8%), 0.895 OOD AUC.",
         ["Python", "FastAPI", "FHIR R4", "ONNX", "MLflow", "Terraform", "Azure"],
         "github.com/gonzalo-cruz/clinical-doc-intelligence"),

        ("02", "Data Eng · Optimization · AI", "Iberian Supply Chain Control Tower",
         "169 ms fork · 100% bbox",
         "Closed-loop 72h disruption twin across 18 Iberian hubs. OR-Tools MILP exposes shadow "
         "prices while bbox-grounded LangGraph RAG unlocks Force Majeure waivers by proven ROI. "
         "15/15 golden gates, 6/6 chaos faults caught, 1,174/1,174 verified PDF spans.",
         ["Python", "OR-Tools", "LangGraph", "Delta Lake", "DuckDB", "dbt", "FastAPI"],
         "github.com/gonzalo-cruz/control-tower"),

        ("03", "Clinical AI · In Build", "Neuro Tumor Board",
         "RANO 2.0",
         "Neuro-symbolic glioblastoma follow-up copilot over Orthanc DICOMweb and HAPI FHIR R4. "
         "MONAI BraTS segmentation, MAPIE conformal abstention, Qwen2.5-3B QLoRA, and LangGraph debate.",
         ["Python", "MONAI", "MAPIE", "LangGraph", "FHIR R4"],
         "github.com/gonzalo-cruz"),

        ("04", "Data Engineering / MLOps", "TripAdvisor Restaurants Pipeline",
         "1M+ rows · Live SSE",
         "Airflow DAG on 1M+ rows, PySpark ML KMeans with auto-K selection (silhouette, K=10–80), "
         "dual Spark Structured Streaming consumers, and FastAPI + React web app over SSE.",
         ["Airflow", "PySpark", "Kafka", "FastAPI", "React", "Docker"],
         "github.com/gonzalo-cruz/Tripadvisor-restaurants-pipeline"),

        ("05", "Streaming / Distributed", "Real-Time Hashtag Trending",
         "O(slide interval)",
         "PySpark DStreams with inverse reduction (invFunc) over a 5-min sliding window.",
         ["PySpark", "DStreams", "Streaming"],
         "github.com/gonzalo-cruz/real-time-twitter-hashtag-analysis"),

        ("06", "Data Engineering", "Hadoop Sentiment Analysis",
         "314MB corpus",
         "AFINN-111 sentiment scoring via MapReduce on a scratch-built Docker Compose Hadoop cluster.",
         ["Hadoop", "MapReduce", "YARN", "Docker"],
         "github.com/gonzalo-cruz/Twitter-sentiment-analysis-hadoop"),

        ("07", "Applied ML", "Stroke Risk Prediction",
         "0.88 Recall · 0.84 AUC",
         "Imbalanced binary classification (5,110 patients, ~5% positive) optimized for Recall.",
         ["scikit-learn", "SMOTE", "SVM"],
         "github.com/gonzalo-cruz/Predictive-stroke-analysis"),

        ("08", "ML & Benchmarks", "Bank Customer Churn",
         "0.87 AUC / 0.75 Recall",
         "XGBoost led held-out test churn detection (0.82 specificity); plus scratch algorithms in base R.",
         ["R", "XGBoost", "PCA", "K-Means"],
         "github.com/gonzalo-cruz/Bank-customer-churn"),

        ("09", "Statistical Modeling", "Forest Fire Prediction",
         "GAM > GLM / OLS",
         "Burned-area modeling on zero-inflated, right-skewed meteorological data with R/mgcv.",
         ["R", "GAM", "GLM", "mgcv"],
         "github.com/gonzalo-cruz/Forest-fires-prediction"),

        ("10", "Embedded Systems", "Dual-Mode RC Robot",
         "STM32 interrupt-driven",
         "Autonomous ultrasonic avoidance + Android Bluetooth control (TIM2 capture, TIM3 PWM).",
         ["C", "STM32", "PWM", "Bluetooth"],
         "github.com/gonzalo-cruz/RC-object-avoiding-robot"),

        ("11", "Statistical Inference", "Whitehead Sample Size Analysis",
         "p0 = 0.003",
         "Score Test vs Exact Binomial vs Wilcoxon validated via Monte Carlo simulation.",
         ["R", "Score Test", "Monte Carlo"],
         "github.com/gonzalo-cruz/Whitehead-sample-size-IE"),

        ("12", "Time Series", "Time Series Analysis with SARIMA",
         "Kaggle awarded",
         "Box-Jenkins forecasting across four series with grid search and Fourier terms.",
         ["Python", "statsmodels", "SARIMA"],
         "github.com/gonzalo-cruz/time-series-analysis"),
    ]

    for num, cat, title, callout, desc, tags, url in projects:
        t = Text()
        t.append(f"\n  {num}  ", style=f"bold {P}")
        t.append(f"{cat}\n", style=M)
        t.append(f"  {title}", style=f"bold {W}")
        if callout:
            t.append(f"  [{callout}]", style=P)
        t.append(f"\n  {desc}\n", style=W)
        t.append("  ")
        for tag in tags:
            t.append(f" {tag} ", style="reverse dim")
            t.append(" ")
        t.append(f"\n  {url}\n", style=K)
        parts.append(t)
        parts.append(Rule(style=BR))

    return Group(*parts)


def render_now():
    cells = [
        ("REPSOL",
         "Interning on the Data Intelligence Platform team. Real pipelines, real deadlines."),
        ("TFG",
         "Final-year thesis: approximate nearest-neighbour search over multimodal data on PDASC."),
        ("CONTROL TOWER",
         "Closed-loop MILP, legal RAG, and 2.5D war room over a Delta Lakehouse. v2.0 complete; public deploy next."),
        ("NEURO TUMOR BOARD",
         "Glioblastoma tumor board copilot under RANO 2.0: DICOMweb, FHIR R4, MONAI, conformal LightGBM, LangGraph."),
        ("FINAL YEAR",
         "Algorithms, irregular-domain data analysis, NoSQL databases, and visualization."),
        ("CHINESE",
         "Early mornings pushing toward HSK4."),
    ]

    parts = [sh("06", "Now")]
    for label, text in cells:
        t = Text()
        t.append(f"\n  {label}\n", style=f"bold {P}")
        t.append(f"  {text}\n", style=W)
        parts.append(t)

    parts.append(Text("\n  — Updated December 2026\n", style=M))
    return Group(*parts)


def render_contact():
    t = Text()
    t.append("\n  LET'S ", style=f"bold {W}")
    t.append("TALK.\n\n", style=f"bold {P}")
    t.append(
        "  Graduating June 2027. Open to conversations about AI engineering,\n"
        "  MLOps, data engineering, and FDE roles — Madrid or remote.\n\n",
        style=W,
    )

    tbl = Table(box=None, show_header=False, padding=(0, 2), expand=False)
    tbl.add_column(style=M, width=12, no_wrap=True)
    tbl.add_column(style=W)
    tbl.add_row("Email",     "gonza.c.gomez03@gmail.com")
    tbl.add_row("GitHub",    "github.com/gonzalo-cruz")
    tbl.add_row("LinkedIn",  "linkedin.com/in/gonzalo-cruz-gomez-788516235")
    tbl.add_row("Portfolio", "gonzalo-cruz.github.io/portfolio/")

    return Group(sh("07", "Contact"), Padding(t, (1, 0)), Padding(tbl, (0, 0, 2, 0)))


RENDERERS = {
    "About":      render_about,
    "Education":  render_education,
    "Experience": render_experience,
    "Stack":      render_stack,
    "Projects":   render_projects,
    "Now":        render_now,
    "Contact":    render_contact,
}


# ── WIDGETS ────────────────────────────────────────────────────────────────

class HeroPanel(Static):
    """Left-panel hero: identity and quick facts."""

    def render(self):
        name = Text()
        name.append("GONZALO\n", style=f"bold {W}")
        name.append("CRUZ\n", style=f"bold {P}")

        tbl = Table(
            box=rbox.SIMPLE,
            show_header=False,
            padding=(0, 0),
            border_style=BR,
            expand=True,
        )
        tbl.add_column(style=M, no_wrap=True)
        tbl.add_column(style=W, no_wrap=True)
        tbl.add_row("Location", "Madrid, ES")
        tbl.add_row("Role",     "Repsol Intern")
        tbl.add_row("Degree",   "DS&E · URJC")
        tbl.add_row("Grad.",    "June 2027")

        return Group(name, tbl)


# ── APP ────────────────────────────────────────────────────────────────────

class Portfolio(App):
    """Gonzalo Cruz — interactive portfolio CLI."""

    TITLE = "Gonzalo Cruz"
    SUB_TITLE = "Data & AI Engineer"

    CSS = """
    Screen {
        layout: horizontal;
        background: #001859;
    }

    #sidebar {
        width: 26;
        height: 100%;
        background: #00227D;
        border-right: solid #1B3D99;
        padding: 1 1;
    }

    HeroPanel {
        height: auto;
    }

    #nav {
        height: auto;
        background: #00227D;
        border: none;
        margin-top: 1;
    }

    #nav > ListItem {
        background: #00227D;
        color: #8A94B0;
        padding: 0 1;
    }

    #nav > ListItem.--highlight {
        background: #E6FF4C;
        color: #001859;
    }

    #nav > ListItem:hover {
        background: #002FA7;
        color: #F5F4EE;
    }

    #main {
        width: 1fr;
        height: 100%;
        background: #001859;
        padding: 1 3;
    }

    #content {
        height: auto;
    }

    Footer {
        background: #00227D;
        border-top: solid #1B3D99;
        color: #8A94B0;
        height: 1;
    }
    """

    BINDINGS = [
        Binding("1", "jump(0)", "About",      show=True),
        Binding("2", "jump(1)", "Education",  show=True),
        Binding("3", "jump(2)", "Experience", show=True),
        Binding("4", "jump(3)", "Stack",      show=True),
        Binding("5", "jump(4)", "Projects",   show=True),
        Binding("6", "jump(5)", "Now",        show=True),
        Binding("7", "jump(6)", "Contact",    show=True),
        Binding("q", "quit",    "Quit",       show=True),
    ]

    def compose(self) -> ComposeResult:
        with Vertical(id="sidebar"):
            yield HeroPanel()
            yield Static(Rule(style=BR))
            yield ListView(
                *[
                    ListItem(Label(f"  {n}  {name}"), id=f"nav-{i}")
                    for i, (n, name) in enumerate(NAV)
                ],
                id="nav",
            )
        with ScrollableContainer(id="main"):
            yield Static(id="content")
        yield Footer()

    def on_mount(self) -> None:
        self._show(0)

    def _show(self, idx: int) -> None:
        self.query_one("#content", Static).update(RENDERERS[SECTIONS[idx]]())
        self.query_one("#nav", ListView).index = idx
        self.query_one("#main", ScrollableContainer).scroll_home(animate=False)

    def action_jump(self, idx: int) -> None:
        self._show(idx)

    def on_list_view_selected(self, event: ListView.Selected) -> None:
        idx = int(event.item.id.split("-")[1])
        self._show(idx)


if __name__ == "__main__":
    Portfolio().run()
