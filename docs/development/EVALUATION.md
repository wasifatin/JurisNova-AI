# AI Evaluation & Benchmark Methodology
## JurisNova AI — Empirical Performance & Safety Evaluation

**Challenge:** GovernanceIQ | **Event:** AI Builders World Congress 2026

---

## 1. Scope

The deterministic benchmark runs 50 scenarios across retrieval, citation verification, obligation alignment, risk scoring and input filtering. It uses local vectors and rule-based analysis even when a provider is configured. Its results do not measure a live model.

## 2. Retrieval

Each of ten queries has one labeled relevant document. Precision@3 counts relevant results divided by all returned results. The highest possible score on this dataset is 10/30. Hit rate@3 counts queries with a match in the top three. Recall@3 measures the proportion of all labeled relevant documents retrieved. With one relevant document per query recall equals hit rate.

## 3. Reproduced local results

| Measure | Result |
|---|---:|
| Precision@1 | 1.000 |
| Precision@3 | 0.333 |
| Hit rate@3 | 1.000 |
| Recall@3 | 1.000 |
| Citation classification accuracy | 1.000 |
| Literal support for excerpts and matched indicators | 16/16 |
| Written policy gap F1 | 0.923 |
| Written policy benchmark | 46/50 |
| Strict decision gap F1 against original labels | 0.750 |
| Strict decision benchmark against original labels | 43/50 |

### What changed in metric version 3

The original scenarios use “Implemented” for detailed policy descriptions. A written mandate cannot confirm actual enforcement. Version 3 retains the original labels, compares document coverage with them, and reports direct status comparisons separately in `legacy_status_gap_f1` and `legacy_status_passed`. The 0.80 regression threshold applies to policy gap F1. The stricter decision metric falls below that threshold. This change is a measurement distinction, not an improvement in accuracy.

| Cases | Observed limitation |
| --- | --- |
| SC-24, SC-25, SC-26 | Generic access, privacy and incident policies did not establish the specific MFA, erasure or reporting clauses. Original labels gave partial credit. |
| SC-29 | The deletion passage did not reach the full written coverage threshold. Review its wording manually. |
| SC-21, SC-22, SC-23 | Archive, authentication and encryption clauses describe the expected control. Only the written coverage comparison awards full credit. The workflow requests independent evidence. |

The ten gap cases are too few to estimate performance in a new jurisdiction. A future evaluation should include independently reviewed operational records and balanced examples in both languages.

The legacy field faithfulness_score measures literal support in the supplied evidence. It does not assess every sentence of an answer. English and Bengali held-out similarity checks run separately in tests/test_reliability.py. Neither the synthetic benchmark nor those two checks establishes real-world performance.

## 4. Running the benchmark

Users can execute the benchmark directly from the platform:
1. Via REST API: `POST /api/v1/evaluations/run-benchmark`
2. Via Python CLI:
```powershell
cd backend
$env:PYTHONPATH="."
python -c "from app.evaluation.benchmark import EvaluationBenchmark; import json; print(json.dumps(EvaluationBenchmark.run_benchmark(), indent=2))"
```
The REST endpoint saves a run. The CLI prints the results without persistence.
