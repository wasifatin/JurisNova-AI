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
| Literal support for excerpts and matched indicators | 28/28 |
| Gap detection F1 | 0.923 |
| Total passed | 46/50 |

The legacy field faithfulness_score measures literal support in the supplied evidence. It does not assess every sentence of an answer. English and Bengali held-out similarity checks run separately in tests/test_reliability.py. Neither the synthetic benchmark nor those two checks establishes real-world performance.

## 4. Running the benchmark

Users can execute the benchmark directly from the platform:
1. Via REST API: `POST /api/v1/evaluations/run-benchmark`
2. Via Python CLI:
```bash
cd backend
$env:PYTHONPATH="."
python -c "from app.evaluation.benchmark import EvaluationBenchmark; import json; print(json.dumps(EvaluationBenchmark.run_benchmark(), indent=2))"
```
The REST endpoint saves a run. The CLI prints the results without persistence.
