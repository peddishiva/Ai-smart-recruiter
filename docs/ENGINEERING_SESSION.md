# Engineering session, 31 December 2026

The branch is ready for review. Nothing was pushed or merged, and your running copy, its database and the approved UI were not touched.

## Where things are

| | |
|---|---|
| Baseline | `3fb7a34fea79e95b42ba9389547b51630342a96e` on `main`, still checked out and clean in your usual folder |
| Branch | `engineering/evidence-reliability-20261231`, local only |
| Folder | `Ai-smart-recruiter-eng`, a separate Git worktree next to your usual folder |
| Commits | `6b29ca4` evaluation set, `38cf246` evidence matching, `67dc137` search and DOCX, `ce1db5e` benchmarks, `dfc2aae` backups and tests, then this documentation at the branch tip |

To resume, from your usual project folder:

```powershell
Set-Location ..\Ai-smart-recruiter-eng
git log --oneline 3fb7a34..HEAD
npm.cmd test
npx.cmd tsx tests/evaluation/run.ts --errors
```

## The product and its starting point

Smart Recruiter is a private, single-PC CRM. It scores résumés against a job's explicit criteria, shows the supporting text and leaves every decision to the recruiter. It started in good shape: the build, lint, typecheck, 24 unit tests and 6 browser tests all passed. Ownership checks, duplicate handling and transactions were already sound. The weak point was how the engine read evidence.

## What changed

| Symptom | Cause | Fix | Tests |
|---|---|---|---|
| "Without downtime using Docker" lost Docker, and `scikit-learn` hid the skills after it. "Kubernetes: none" counted as Kubernetes | Any negative word earlier in the sentence cancelled a skill, and notes after it were ignored | Work out what the negative word refers to, on both sides (`engine/skills.ts`) | `evidence.test.ts` |
| "React calmly", "D.C.", "R&D" and "10 ml" counted as skills. `Python3` and `Java8` did not | Words were matched without context or version numbers | Context rules for a short list of everyday words (`engine/skills.ts`) | `evidence.test.ts` |
| "Contact-centre agent using Zendesk" was discarded. Skills in web addresses counted | Contact labels were matched too loosely, bare domains not at all | Stricter label and domain rules (`engine/profile.ts`) | `evidence.test.ts` |
| "Eight years" and "Years of experience: 7" read as none. A four-year degree and a firm's "40 years in trading" counted as experience | Only one number format was read, with little context | Read spelled-out, combined and labelled durations, and skip study, contracts and company history (`engine/profile.ts`) | `evidence.test.ts` |
| A skill or duration split across PDF lines was missed, and requirements in a pasted advert counted | Each line was read alone | Join clearly wrapped lines and ignore sentences with hiring wording (`engine/profile.ts`) | `evidence.test.ts` |
| A surname such as Docker could earn skill credit | The name was mistaken for a skill list | Accept it as a name when an email address follows (`engine/profile.ts`) | `evidence.test.ts` |
| AI search never showed lines starting with "Contact center…", "Phone support…" or "Address complaints…" | The privacy filter treated them as contact details | Require a contact-like value after the label (`semantic.ts`) | `retrieval.test.ts` |
| Visible text disappeared from some Word files | "Not hidden" and hidden paragraph marks were read as hidden text | Respect the setting's value and scope (`engine/extract-worker.mjs`) | `formats.test.ts` |
| After a job edit, the stored years could disagree with the summary | One field was not refreshed | Refresh both (`recruiting.ts`) | `records.test.ts` |
| A full disk would be reported as "cannot rollback" | The rollback error replaced the original | Keep the original error (`database.ts`) | `records.test.ts` |

Paths are under `src/server`. Scoring weights, rounding, response shapes, status codes, the database schema and dependencies are unchanged.

Also added: `scripts/backup-database.mjs`, with the backup and restore steps in [Operations](OPERATIONS.md), and new tests for account isolation, signed-out access, restarts, queue limits and CSV export.

## Measured results

| Measure | Before | After |
|---|---|---|
| Skill mentions, development set (37 résumés) | 87 correct, 25 false, 12 missed | 99 correct, 1 false, 0 missed |
| Skill mentions, holdout (12 résumés) | 43 correct, 4 false, 3 missed, F1 92.5% | 45 correct, 0 false, 1 missed, F1 98.9% |
| Durations, both sets | 32 of 47 | 46 of 47 |
| AI search, right passage first | 9 of 14 | 14 of 14 |
| 100 mixed uploads, two workers | 24.5 s, no errors | 23.5 s, no errors |

These are small, synthetic and deliberately difficult sets written by the same author as the fixes, so treat them as regression checks and not as accuracy on real applicants. Method and limits are in [Evaluation](EVALUATION.md). Timings are in [Performance](PERFORMANCE.md).

## Verification

Final run on the branch, using disposable databases and ports 3297–3299 and 3311–3314.

| Check | Result | Exit |
|---|---|---|
| `npm.cmd run lint` | Passed | 0 |
| `npm.cmd run typecheck` | Passed | 0 |
| `npm.cmd test` | 49 passed, 0 failed, 0 skipped | 0 |
| `npm.cmd run build` | Passed | 0 |
| `npm.cmd run test:e2e` | 8 passed, 0 failed, 0 skipped, run as three parallel groups | 0 |
| `npm.cmd audit --omit=dev` | No known vulnerabilities on 31 December 2026 | 0 |
| Old and new screens at 1366, 1024, 768 and 360 px | 40 of 41 identical. The other differs by 1 of 255 color levels in the dashboard illustration's shadow | 0 |
| Backup, restore and undo | Passed on a disposable database | 0 |

Two failures along the way came from this session's tooling, not the app. A scratch script in `test-results` broke one typecheck and build, and one typecheck ran while a build was replacing `.next/types`. Both passed when rerun. Run typecheck and build one after the other.

An audit without findings does not prove the app is secure.

## Boundaries

- **UI:** all 51 protected files match their starting hashes in both folders. That covers `src/workspace`, `public`, `src/types`, pages, API routes and configuration.
- **Live data:** the real database was never opened, copied or changed. Every test used its own temporary database. The AI model files were copied from your folder and matched their published hashes.
- **Network:** servers listened on 127.0.0.1 only. The internet was used for `npm ci` and `npm audit`.
- **GitHub:** nothing was pushed, and no pull request was created.

## Before you merge

- **Scores can move for new uploads.** Some résumés gain skills that were missed and others lose false ones.
- **Stored results stay as they are** until you edit that job's criteria. Until then, one job can hold scores from both engines, which are not strictly comparable.
- **Undoing it is simple.** Before a merge there is nothing to undo. After one, revert the merge commit and rebuild. The database format is the same in both versions.

## Decisions for you

1. **Existing jobs:** leave old scores alone, or refresh them? Changing a job's criteria rescores it and keeps stages, notes, contacts and interviews. Back up first. I recommend refreshing only jobs that are still open.
2. **Ranges:** should "3–5 years of experience" count as 5, as it does today, or as 3? I left the policy alone. The lower value is the safer reading.
3. **Original files:** may they move to their own table? See the second task below. It needs a data migration.

## Not verified

- Real résumés, or résumés in languages other than English.
- Legacy `.doc` files with real content, and OCR speed. One OCR test passes.
- The error message for missing AI files through the running server. The function itself is tested.
- Browsers other than Chrome.

## Next three tasks

1. **Independent evaluation set.** Done when someone other than the engine's author has labelled at least 100 anonymized or synthetic résumés, the target precision and recall were agreed beforehand, and results are reported per skill.
2. **Store original files separately.** Today every note rewrites the whole file: 30 ms per note at 1 MB, and 1.2 s to rescore 50 such applications. Done when a note on a 1 MB application takes under 5 ms, every stored file still matches its hash after migration, and the rollback has been rehearsed from a backup.
3. **Record which engine produced each score.** Done when each application stores an engine version, a local command previews and applies a rescore for one job, and a test proves that human decisions survive it.
