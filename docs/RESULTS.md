# What the experiments measured

[Home](../README.md) · [Detailed research report in Russian](../FINAL_RESEARCH_REPORT.md)

These are small, project-authored evaluations. The DeepSeek experiments used the official Flash API and local components of the plugin. Desktop integration was tested separately with a synthetic agent. The numbers do not estimate general intelligence or relative performance against other providers.

## Constrained JavaScript synthesis

A complete pass required 38 successful checks per task, including negative weights, index ordering, overlapping substrings and exact counts above 2⁵³. The first 30 cases used enumeration on small inputs. The last eight had analytically known results. Programs ran in QuickJS with bounded memory and time. Invalid output, incomplete programs and timeouts counted as failures.

| Condition | First 12 tasks | Further 6 tasks | Generation cap |
|---|---:|---:|---:|
| Direct Flash | 0 | — | 4096 |
| Flash with algorithm guidance | 2 | 0 | 4096 |
| Flash with high reasoning effort | 0 | — | 8192 |
| JSON contract prototype | 0 | — | 4096 |
| Shared solver with a rules function | 3 | — | 2048 |
| Two local functions | 2 | — | 4096 |
| Scoring separated from validity | 7 | 2 | 2048 |

The first four conditions were fixed before testing. The later designs used information from earlier failures. High reasoning effort reached the generation cap in all 12 trials. The final compiler supplies a search algorithm, parses signed score terms and asks the model only for local validity rules. Six further tasks used new combinations in this same domain after the implementation was frozen. This is a different task decomposition and a different prompt budget. A separate audit of the nine passing solutions checked all 3,280 words of length 0 through 7 for each solution. It exercised local validity and bonuses on single-path instances.

[Initial manifest](hard-manifest.json) · [Additional manifest](factor-manifest.json) · [Direct and early results](hard.json) · [Kernel](kernel.json) · [Projection](project.json) · [Final results](factor.json) · [Limitations in Russian](SYNTHESIS.md)

## General coding and repairs

The base model passed 12/12 implementation tasks and 10/12 repair tasks. Generic strategy advice reduced these to 10/12 and 8/12. SMART was changed after observing this failure. A later selection experiment kept a baseline unless an alternative improved a test without losing a pass. On new inputs the selected candidates scored 12/12 and 11/12. That single additional success required two candidates. This experiment did not compare against two ordinary model calls or measure the effect of long-term memory.

[Implementation data](coding.json) · [Repair data](repairs.json) · [Selection data](selection.json) · [Study in Russian](CODING.md)

## Structured diagnosis

On 24 synthetic tasks, Flash scored 15/24 with a 2048-token generation limit, 22/24 with 4096 tokens and 24/24 with a computed hint and 2048 tokens. The solver already computes the answer to these structured cases. All nine gains over the smaller baseline came from outputs that hit the token limit. A user with the exact table can call the local solver directly.

[Flash data](flash.json) · [Protocol in Russian](FLASH.md)

## Verify offline

Node.js 20.20+ or 24 and Python 3.10+ suffice for the following commands. They do not issue API requests.

```sh
npm test
npm run bench
python bench/flash_report.py
python bench/coding_eval.py
```

The optional JS execution checks require quickjs-ng 0.18.0.2. Run them in a disposable, isolated environment only after reviewing the fixtures. Provider outputs are untrusted. Do not point the runner at unknown files.

```sh
python bench/recheck.py
python bench/hard_eval.py
python bench/kernel_eval.py
python bench/project_eval.py
python bench/transfer.py
python bench/words.py
```

The archive contains aggregate results, per-task outcomes, generators and selected source fixtures. The direct and guided responses in the synthesis study have hashes but no raw source. Those results cannot be fully regraded from this package. The optional replay checks cover the included candidates and contracts only.
