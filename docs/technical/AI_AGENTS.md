# Investigation workflow

The [LangGraph implementation](../../backend/app/agents/workflow.py) has eight stages. Six analysis and planning stages feed an independent citation check and a human review gate. A stage can be a deterministic function. Eight stages do not imply eight model calls.

| Stage | Input and result |
| --- | --- |
| 1 · Document intelligence | Select organization-scoped passages with document, page and section references. |
| 2 · Regulatory research | Load the selected obligations, jurisdiction and source metadata. |
| 3 · Evidence retrieval | Collect additional evidence through the MCP client and merge retrieved passages. |
| 4 · Control mapping | Check relevance and distinguish written policy evidence from operational proof. |
| 5 · Risk assessment | Estimate likelihood and impact for reviewer prioritization. |
| 6 · Remediation planning | Propose corrective work and supporting evidence to request. |
| 7 · Independent verification | Check quoted text against the corpus and flag uncertainty. A literal match does not establish legal applicability. |
| 8 · Human review | Record the pending assessment for a reviewer. Approval or an override requires a separate human decision. |

## Inspecting a result

Compare the source, jurisdiction and timing with the actual requirement. Read the stored passage before reviewing the proposed action. A missing or irrelevant citation requires another search. Historical assessments retain their original decisions. The findings register flags known mismatches for re-investigation.

The dashboard displays the configured inference mode. Review the trace for the mode used by a particular run. A configured provider can fall back to local analysis. The [guided exercise](https://jurisnovaai.vercel.app/walkthrough) always uses local processing and the fictional sample PDF. It neither consumes external model tokens nor saves a finding.
