# Evidence matching evaluation

This measures whether the engine reads synthetic résumé text correctly. It says nothing about who should be hired, and it is not an estimate of accuracy on real applicants.

## Run it

```powershell
npx.cmd tsx tests/evaluation/run.ts --errors      # Skills and durations
npx.cmd tsx tests/evaluation/retrieve.ts          # Local AI search
```

To compare with an earlier engine, export it and point `--engine` at the copy:

```powershell
git archive --output test-results\old-engine.zip 3fb7a34 src/server/engine
Expand-Archive test-results\old-engine.zip test-results\old-engine -Force
npx.cmd tsx tests/evaluation/run.ts --engine test-results\old-engine\src\server\engine
```

## Method

- 49 synthetic résumés across six roles: frontend, backend, data, QA, operations and support. 37 are for development and 12 are held out.
- Labels were written from the text and committed (`6b29ca4`) before any matching change. Each positive label names the wording that supports it.
- A criterion is **present** when the résumé names it as something the applicant used or holds. Work that is **described** but never named, and **ambiguous** cases, are excluded and counted separately.
- Precision, recall and F1 show `n/a` when their denominator is zero.
- The cases are deliberately difficult, so error rates here are not typical rates.

## Skill mentions

| Set | Engine | Correct | False | Missed | Precision | Recall | F1 |
|---|---|---|---|---|---|---|---|
| Development | Before | 87 | 25 | 12 | 77.7% | 87.9% | 82.5% |
| Development | After | 99 | 1 | 0 | 99.0% | 100% | 99.5% |
| Holdout | Before | 43 | 4 | 3 | 91.5% | 93.5% | 92.5% |
| Holdout | After | 45 | 0 | 1 | 100% | 97.8% | 98.9% |

The run command prints the same figures for each skill.

## Stated durations

| Set | Before | After | Left for a person to decide |
|---|---|---|---|
| Development | 26 of 35 correct | 34 of 35 | 2 |
| Holdout | 6 of 12 correct | 12 of 12 | 0 |

## Local AI search

14 queries, each with one relevant passage chosen before running the model. The model and similarity threshold did not change. The gain comes from no longer hiding relevant lines from it.

| | Before | After |
|---|---|---|
| Relevant passage ranked first | 9 of 14 | 14 of 14 |
| Relevant passage in the top three | 9 of 14 | 14 of 14 |
| Contact lines returned (20 layouts) | 0 | 0 |

## How far to trust this

- One author wrote the cases after reading the engine, and the same author changed it. The holdout was not used for tuning, but it shares that author's idea of what goes wrong. Its numbers are probably optimistic.
- Several categories rest on one or two examples. A single case moves them a lot.
- Everything is in English.
- The best next step is a set of résumés labelled by someone else. See the session report.

## Known limits

- Everyday words outside the built-in list still count. "Lean muscle goals" matches a Lean requirement.
- "Supported executives for 4 years." is not read as experience, because nothing says the period was work.
- A two-word skill split by a line break is missed when both halves are capitalized, such as "Power" and "BI".
- A bare list of requirements under a pasted advert heading still counts. Only sentences with hiring wording are ignored.
- A name containing a skill word, such as "Morgan Docker", is recognized when an email address follows within four lines. Otherwise it reads as a skill list.
- A range such as "3–5 years of experience" still reads as its upper value. That is existing behavior and a policy choice for the owner.
