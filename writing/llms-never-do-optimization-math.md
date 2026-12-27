# Why LLMs never touch the solver in Control Tower

When building agentic systems for operations, the tempting shortcut is to hand an LLM the supply chain state, a pile of contracts, and ask it to propose a mitigation plan. It reads impressively in a chat box and fails silently in production.

## Hard import boundary

In the **Iberian Supply Chain Disruption Control Tower**, LLMs are strictly banned from optimization math, carbon accounting, and legal-threshold arithmetic. An import-boundary test blocks LLM, LangGraph, DB, and HTTP imports inside `src/control_tower/domain/`.

Every 72-hour flow balance constraint, ADR Class 3 segregation rule, rail minimum lot, Scope 3 carbon calculation, and Force Majeure trigger threshold runs in pure Python + **OR-Tools MILP**.

The loop works like this:

1. The MILP solves the baseline disruption (or returns `INFEASIBLE` with its minimal **IIS** conflict set).
2. `waiver_arbitrage` reads the binding **dual shadow prices** and queries contract PDFs specifically for the bottlenecks that actually cost money.
3. Every candidate waiver or Force Majeure clause is re-solved deterministically with its exact contractual fee. An unlock move is emitted *only* when the solver proves positive net EUR ROI.

On real replay scenarios:

- **S1 Cartagena 72h outage:** unmitigated cascade reaches `€184,200`; MILP baseline lands at `€132,640`; invoking **Clause 11.3 Force Majeure** (verified by SHA-256 telemetry hash, `€0` fee) drops net cost to **`€68,640`** (`+€64,000` ROI).
- **S4 Huelva + operator bans:** blocked as `INFEASIBLE` (`€405,936` exposure); **Clause 9.2 Spot Charter** (`€5,900` fee) rescues feasibility at **`€162,182`** (**`+€243,753` net ROI**, `42.3×`).

## What broke in ablation

During `dev` evaluation, letting a generative LLM emit raw JSON gate decisions caused **DeepSeek to fall back on `32/52` (`61.5%`) decisions** at **`15.32 s` p95 latency**.

Hardening the structured parser brought both engines down to **`0/52` fallbacks**. Even after the fix, the calibrated System 1 gate (`Jev`) runs **`23×` faster p50** (`0.20 s` vs `4.63 s`) and **`39×` faster p95** (`0.24 s` vs `9.34 s`) at `€0.00 / 100` vs `€0.3075 / 100`.

Checkpointing at `evidence_join` lets operators fork counterfactuals downstream with **zero SQL or RAG re-executions** (`fork p95 = 169.96 ms`).

## Takeaway

Use LLMs where language is ambiguous (clause retrieval, natural-language what-if parsing, evidence synthesis). Use deterministic solvers where correctness is non-negotiable — and gate every single citation with verified coordinates (`100%` PyMuPDF bbox faithfulness across `1,174` spans, `0` critical false negatives).

[Explore Control Tower on GitHub](https://github.com/gonzalo-cruz/control-tower)
