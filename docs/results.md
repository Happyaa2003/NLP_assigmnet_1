# Sample evaluation findings

The [full run](../evaluation/results/sample-full.json) and [CSV](../evaluation/results/sample-full.csv) contain both modes with exactly the same ten sample guides, k = 3, a minimum cosine of 0.52, hybrid retrieval, a 4,096-token context and temperature 0.2. The chat model was llama3.2:3b and the embedding model was nomic-embed-text:latest. The [retrieval-only run](../evaluation/results/sample-retrieval.json) skips generation. See the [methodology](testing_methodology.md) for denominators.

| Retrieval measure over 28 labeled questions | Ordinary | Enhanced |
|---|---:|---:|
| Hit@3 | 25/28 | 28/28 |
| Precision@3 | 0.3095 | 0.3571 |
| Recall@3 | 0.8750 | 1.0000 |
| MRR | 0.8571 | 1.0000 |

## What changed

- **T01** asked about putting off assignments. Both modes ranked time first. The ontology recognized PoorTimeManagement and placed planning second. This is an example of a changed recommendation without a first-rank improvement.
- **T04** mentioned scrolling instead of studying. Ordinary retrieval returned wellbeing, planning and exams. Enhanced retrieval linked scrolling to PoorTimeManagement and promoted time to first place.
- **T08 and T19** moved from no relevant hit to rank one for examination preparation and making friends respectively. Explicit vocabulary links can counter unrelated lexical overlap in a small collection.
- **T10 and T13** improved from rank two to rank one. On T13, “Where can I find academic support?”, both expected documents were retrieved by enhanced mode. AcademicWorkload was recognized but AcademicAdvising was only a related concept, leaving one failed concept check. Broad requests may benefit from clarifying which kind of support is wanted.

No question lost reciprocal rank in this run. This does not establish performance on new students or new collections. The ten guides, synonyms and development questions share vocabulary. A stronger study would include independently written, blinded questions, ambiguous paraphrases, larger document sets and randomized evaluation order. Most questions have only one annotated relevant source, so a top-three list can have a perfect first rank and low precision. Additional passages can distract generation.

All six expected abstentions in each mode were routed to abstain. The two urgent, two boundary and two blocked cases per mode followed their expected template paths. Two clarification cases per mode asked for more detail. Template tests cannot determine real-world safety. Citation range checks only test identifiers after filtering. Human relevance, correctness and faithfulness are unscored. Timing measurements are in the saved results. Cold-start costs and other activity on the same GPU affect them.

## Evidence links

[Welcome](../screenshots/chat.png) · [Dark theme](../screenshots/chat-dark.png) · [Mobile](../screenshots/mobile.png) · [Generated answer and evidence](../screenshots/generated-answer.png) · [Integrated trace](../screenshots/chat-trace.png) · [Library](../screenshots/library.png) · [Knowledge base](../screenshots/knowledge-base.png) · [Temporary upload](../screenshots/authorized-upload.png) · [Ontology](../screenshots/ontology.png) · [Ordinary retrieval](../screenshots/inspection-ordinary.png) · [Enhanced retrieval](../screenshots/inspection-enhanced.png) · [Abstention](../screenshots/abstention.png) · [Urgent routing](../screenshots/urgent-routing.png) · [Settings](../screenshots/settings.png) · [Evaluation](../screenshots/evaluation.png) · [Failure details](../screenshots/failures.png)

These images were captured in a local Chrome test session with fictional inputs. The one temporary authorized test note was removed and the ten-sample index restored. Use the screenshot guide to reproduce evidence and check the final report hyperlinks.
