# Why plain conformal prediction hides critical clinical failures

Most clinical extraction demos report one headline F1 score and stop there. That leaves the only question a clinician actually cares about unanswered: *when should I stop trusting this output?*

## The trap with marginal coverage

Standard conformal prediction gives you a marginal guarantee across all fields pooled together. At `α = 0.10`, hitting 90% overall coverage looks great on a slide — until you slice by field criticality and document quality.

In **Clinical Document Intelligence**, clean non-critical fields are easy and abundant. Degraded, noisy notes on critical fields (`AllergyIntolerance`, high-risk `Condition`, dosing) are rare. Under a global threshold on 37,724 synthetic benchmark fields:

- **Global threshold (`α = 0.10`):** pooled review drops to `2.3%`, but low-quality/critical coverage collapses to **`67.8%` (FAIL)** and low-quality/non-critical drops to **`84.7%` (FAIL)**.
- **Mondrian Conformal Risk Control (4 observable strata):** stratifies calibration over `(high/low quality) × (critical/non-critical)`. It holds every single stratum at target (`89.0%`–`93.9%` coverage) at just `5.2%` pooled review.

## What broke out of distribution (V1 → V2)

Moving from synthetic discharge notes to **250 real Spanish clinical case reports (CodiEsp `dev`)** broke the V1 scorer completely:

- **V1 `calibrated-lr-v1` (zero-shot synthetic):** `0.445` AUC (worse than random), `0.1%` review volume, and **`79.76%` critical miss** (`20.24%` coverage). It latched onto formatting cues that vanished in real prose.
- **V2 `coder-v2` (refit on 150 CodiEsp `train` notes, zero dev leakage):** jumped to **`0.895` AUC**, `0.119` Brier, and **`91.43%` coverage** at `α = 0.10` (`71.6%` review).
- **End-to-end exact micro F1:** doubled from **`20.0%` → `40.8%`** (`+20.79 pp`, paired bootstrap `p = 0.0000`).

## Takeaway

Calibration only holds on the distribution and strata you actually measure. Aggregate scores hide catastrophic slices, and formatting-correlated features silently invert the moment you touch real clinical prose.

[Open live workbench](https://cdi-demo.calmstone-15cbb8f5.spaincentral.azurecontainerapps.io/) · [Read the 8-page paper (PDF)](https://github.com/gonzalo-cruz/clinical-doc-intelligence/blob/main/paper/paper.pdf) · [GitHub repository](https://github.com/gonzalo-cruz/clinical-doc-intelligence)
