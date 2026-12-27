# Gonzalo Cruz Gómez

**Data & AI Engineer** · Madrid, Spain

- Email: gonza.c.gomez03@gmail.com
- GitHub: https://github.com/gonzalo-cruz
- LinkedIn: https://www.linkedin.com/in/gonzalo-cruz-gomez-788516235
- Portfolio: https://gonzalo-cruz.github.io/portfolio/
- Availability: Open to junior data, ML/AI engineering and MLOps roles from mid-2027

## Summary

Final-year Data Science & Engineering student at URJC (graduating June 2027), currently on Repsol's Data Intelligence Platform team. Builds data systems end to end: orchestration, streaming, and models that hold up on real data. Founder of Asociación Datalab. Three years of Telecommunications Engineering at UC3M before switching to data.

## Experience

### Data Intelligence Platform Intern — Repsol

Sep 2026 – Mar 2027 · Madrid, Spain

Talent Energy internship on the Data Intelligence Platform team at Repsol's Madrid Campus, running in parallel with the final year of the degree.

### Founder & President — Asociación Datalab

May 2025 – present · URJC, Madrid

Started the association because project-driven learning didn't exist at the university yet.

- Handled legal registration and defined the strategic roadmap from zero.
- Organised technical workshops and coordinated the first collaborative data projects.

### Mathematics & Physics Tutor — Self-employed

Sep 2021 – Jun 2026 · Madrid, Spain

Tutored high-school students through calculus, linear algebra, mechanics and electromagnetism, including Selectividad preparation.

- 100% pass rate over five years; 90% of students improved by at least three grade points.
- Built individual study plans per student rather than a shared syllabus.

## Projects

### Clinical Document Intelligence

Clinical AI · FHIR R4 · Conformal Risk Control · Oct 2026 – present

<https://github.com/gonzalo-cruz/clinical-doc-intelligence>

Turns Spanish and English hospital discharge summaries and real clinical case reports into validated FHIR R4 resources with official CIE-10-ES codes and per-stratum Mondrian conformal risk control behind a live FastAPI workbench on Azure.

- Doubled end-to-end CIE-10-ES exact micro F1 on 250 real CodiEsp dev case reports (20.0% → 40.8%, paired bootstrap +20.79 pp, p = 0.0000) with hybrid BM25 + multilingual dense embeddings, ONNX cross-encoder, and constrained LLM candidate selection.
- Replaced static synthetic calibration (0.445 OOD AUC, 79.76% critical miss at α = 0.10) with refitted coder-v2 + Mondrian Conformal Risk Control (0.895 AUC, 91.43% coverage at α = 0.10, 0 dev/test leakage).
- Shipped production serving with verbatim [start:end] evidence grounding (250/250 valid), API-key auth, rate limiting, daily EUR spend circuit breaker, MLflow @production bundle registry, Helm, and Terraform on Azure Container Apps.

Keywords: Python, FastAPI, FHIR R4, CIE-10-ES, ONNX, MLflow, Terraform, Azure

### Iberian Supply Chain Disruption Control Tower

Data Engineering · Optimization · LLM Systems · Nov 2026 – present

<https://github.com/gonzalo-cruz/control-tower>

Autonomous closed-loop neuro-symbolic control tower for simulated B2B industrial disruptions across 18 Spain and Portugal hubs. Five public Spanish/EU APIs trigger 72h cascades; a time-expanded OR-Tools MILP exposes binding shadow prices and IIS conflicts while a bbox-grounded LangGraph RAG unlocks Force Majeure waivers by proven EUR ROI.

- Enforced an import-boundary rule so LLMs never do optimization or legal-threshold math: all 72h flow balance, ADR Class 3, Scope 3 carbon, and Force Majeure checks stay pure Python + OR-Tools (100% valid across 30/30 dev and 15/15 golden incidents, 0.0% optimality gap).
- Built checkpointed time-travel forking at evidence_join with zero SQL/RAG re-executions (fork p95 = 169.96 ms < 300 ms) and verified 100% PyMuPDF bbox citation faithfulness across 1,174 verbatim spans (F1 = 1.0000, 0 critical FN).
- Hardened JSON gate parsing after pre-fix ablation showed 32/52 (61.5%) raw-schema fallbacks on DeepSeek; caught 6/6 injected chaos faults (HTTP 500 feed outage, schema drift, SQL retry, duplicate ERP commit, INFEASIBLE rescue).

Keywords: Python, OR-Tools, LangGraph, Delta Lake, DuckDB, dbt, PostgreSQL, FastAPI, Next.js

### Neuro Tumor Board

Clinical AI · Neuro-symbolic Systems · Dec 2026 – present · in build

<https://github.com/gonzalo-cruz>

Neuro-symbolic clinical decision support copilot for glioblastoma surveillance under RANO 2.0, anchored on Orthanc DICOMweb and HAPI FHIR R4. Every claim cites a FHIR resource or DICOM slice.

- Combines MONAI BraTS segmentation, delta-radiomics with calibrated LightGBM and MAPIE cross-conformal abstention, local Qwen2.5-3B QLoRA extraction, and a LangGraph adversarial debate.

Keywords: Python, MONAI, LightGBM, MAPIE, LangGraph, Orthanc DICOMweb, FHIR R4

### TripAdvisor Restaurants Pipeline

Data Engineering / MLOps · Sep 2025 – Jan 2026

<https://github.com/gonzalo-cruz/Tripadvisor-restaurants-pipeline>

Full-stack data system over European restaurant data: a five-task Airflow DAG for ETL plus ML plus streaming, a distributed clustering stage, and a web app on top.

- Orchestrated a five-task Airflow DAG over 1M+ rows in 50k-row chunks — extract, clean, EDA, preprocess (normalisation, OHE or label encoding by cardinality, incremental PCA), stream to Kafka — so the pipeline stays memory-safe on a laptop.
- Applied PySpark ML KMeans with automatic K selection via silhouette scoring (K = 10–80); every parameter (chunk size, thresholds, Kafka config) lives in one config.toml read at runtime.
- Built two Spark Structured Streaming consumers — a fast filter path and an ML-scored path computing centroid distances — writing timestamped classifications in real time.
- Shipped a FastAPI + React/Vite app: restaurant search by cosine similarity within clusters, plus a live scoring tab pushing classifications to the browser over Server-Sent Events.
- Streamed to Kafka with a fault-tolerant producer (acks=all, sub-batch delivery).

Keywords: Airflow, PySpark, Kafka, Spark Streaming, FastAPI, React, Docker, Python

### Stroke Risk Prediction

Applied ML · Imbalanced classification · Feb 2025 – May 2025

<https://github.com/gonzalo-cruz/Predictive-stroke-analysis>

Binary classification of stroke risk on 5,110 patients at roughly 5% positive, where a false negative costs far more than a false positive. Logistic regression ended up the model worth shipping.

- Optimised for recall over accuracy and moved the decision threshold explicitly, since the clinical cost of a missed stroke dominates the cost of a false alarm.
- Rebalanced with SMOTE and selected features with RFECV rather than hand-picking.
- Benchmarked an MLP on the same split; the linear model held the recall/precision trade-off better, so the extra capacity did not earn its place.

Keywords: scikit-learn, TensorFlow, SMOTE, RFECV, logistic regression

### Real-Time Hashtag Trending

Streaming / Distributed · Oct 2025 – Dec 2025

<https://github.com/gonzalo-cruz/real-time-twitter-hashtag-analysis>

Continuous ranking of trending hashtags over a live tweet feed, using Spark DStreams and a five-minute sliding window.

- Filtered to US-only tweets before aggregation to keep the ranking meaningful instead of dominated by non-English noise.
- Implemented the window with a reduceByKeyAndWindow inverse function, so each slide costs the interval rather than the whole window.

Keywords: PySpark, DStreams, Windowing, TCP sockets, Python

### Hadoop Sentiment Analysis

Data Engineering · Mar 2025 – Jun 2025

<https://github.com/gonzalo-cruz/Twitter-sentiment-analysis-hadoop>

AFINN-111 sentiment scoring over a 314MB Twitter corpus on a cluster built from scratch rather than borrowed.

- Stood up HDFS and YARN across containers with Docker Compose, including the deploy script, instead of using a pre-built image.
- Wrote the MapReduce job to score each tweet against the AFINN-111 lexicon and aggregate by term.

Keywords: Hadoop, MapReduce, HDFS, YARN, Docker Compose

### Forest Fire Spread Prediction

Statistical Modeling · Apr 2025 – Jun 2025

<https://github.com/gonzalo-cruz/Forest-fires-prediction>

Predicting burned area in Montesinho Natural Park from meteorological covariates, on data that is zero-inflated and heavily right-skewed — the case where OLS quietly fails.

- Compared GLM and GAM fits by cross-validated RMSE; GAMs won because the covariate effects are not linear.
- Handled high skew, missing values and near-zero-variance predictors with log transforms, imputation and feature selection before modelling.

Keywords: R, mgcv, GAM, GLM, cross-validation

### Bank Customer Churn

ML & From-Scratch Benchmarks · Nov 2024 – Jan 2025

<https://github.com/gonzalo-cruz/Bank-customer-churn>

Churn modeling on 10,000 customers comparing Logistic Regression, k-NN, Random Forest, AdaBoost, GBM, and XGBoost, plus Naive Bayes, AdaBoost and K-NN implemented from first principles in base R.

- Selected XGBoost on the held-out test set for minority-class detection: 0.87 AUC, 0.75 recall, and 0.82 specificity.
- Reimplemented Naive Bayes, AdaBoost and K-NN from mathematical definitions in base R and benchmarked them against library versions.

Keywords: R, XGBoost, Naive Bayes, AdaBoost, K-NN, PCA, K-Means

### Final Degree Thesis — ANN over multimodal data

Thesis (TFG) · 15 ECTS · Sep 2026 – Jun 2027 · in progress

<https://github.com/gonzalo-cruz>

Final degree thesis on approximate nearest-neighbour search over multimodal data, on an existing algorithm owned by the advising group. Definitive title pending.

- First phase is a codebase audit and profiling of the existing implementation, not a rewrite.
- Rebuilding parts of it in Polars, with MLflow for experiment tracking and Airflow for the benchmark runs.

Keywords: Python, ANN, Multimodal, Benchmarking, Profiling

### Time Series Analysis with SARIMA

Forecasting · Feb 2025 – Apr 2025

<https://github.com/gonzalo-cruz/time-series-analysis>

Four series forecast following Box-Jenkins — identify, estimate, diagnose, repeat — with grid search, Fourier terms and temporal windowing.

Keywords: Python, statsmodels, SARIMA

### Whitehead Sample Size Analysis

Statistical Inference · May 2025 – Jun 2025

<https://github.com/gonzalo-cruz/Whitehead-sample-size-IE>

Minimum n to detect a deviation from p₀ = 0.003, comparing Score Test, exact binomial and Wilcoxon at the edge of their validity.

Keywords: R, MLE, Score Test, Monte Carlo

### Dual-Mode RC Robot

Embedded / Robotics · Sep 2024 – Dec 2024

<https://github.com/gonzalo-cruz/RC-object-avoiding-robot>

STM32 Nucleo-L152RE vehicle with autonomous ultrasonic avoidance or manual Bluetooth control, on interrupt-driven firmware (TIM2 capture, TIM3 PWM).

Keywords: C, STM32, PWM, Bluetooth

## Education

### B.S. Data Science & Engineering — Universidad Rey Juan Carlos (URJC)

Sep 2024 – Jun 2027 · final year

Final year, graduating June 2027. Completed two full academic years in one (2024–2025).

Coursework: Machine Learning, Distributed Systems, Deep Learning, HPC, Statistical Inference, Non-Relational Databases, Visualisation

### B.S. Telecommunications Engineering — Universidad Carlos III de Madrid (UC3M)

Sep 2020 – Jun 2023 · transferred

120+ credits in networking, physics and signal processing. Transferred to specialise in data science.

## Skills
- **Programming:** Python, R, SQL, C, Bash
- **Data engineering:** Airflow, Kafka, PySpark, Delta Lake, dbt, DuckDB, Polars, PostgreSQL, FastAPI, Docker
- **AI & modeling:** PyTorch, ONNX, scikit-learn, XGBoost, LangGraph, Conformal Prediction, OR-Tools, MLflow, mgcv
- **Infra & tools:** Git / GitHub, Terraform, Azure, Linux, Next.js / React, LaTeX
- **Spoken:** Spanish — native, English — C2, German — B1, Chinese — HSK3

## Languages
- Spanish — Native
- English — C2 — Cambridge
- German — B1
- Chinese — HSK3

## Certifications
- Certificate of Advanced English (C2) — Cambridge Assessment, Jun 2019

---

Canonical source: cv.toml · updated 2026-12-27 · v1.2
Interactive version: https://gonzalo-cruz.github.io/portfolio/cv/
PDF: https://gonzalo-cruz.github.io/portfolio/CV.pdf
