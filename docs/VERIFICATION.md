# Independent verification of the evidence and storage changes

The original engineering report describes the pre-merge checkpoint at 7b4f2e7. See [the upgrade guide](UPGRADE.md) before starting this version with existing data.

## Checks

On Windows with Node 22.24.0, the original 49 unit tests and 8 Chromium browser tests passed. With the follow-up changes, 52 unit tests and 8 browser tests passed. Lint, typecheck, the production build and production dependency audit passed. The app, workspace components, shared types and public assets are unchanged from 3fb7a34. Browser checks used isolated synthetic databases.

## Evidence

- On the original development cases, 99 true mentions, one false positive and zero misses. On the original holdout, 45 true mentions, zero false positives and one miss. Correct durations on 46 of 47 scored cases. Top passage on 14 of 14 semantic queries. The engine still confuses lean muscle with Lean, misses one wrapped Power BI mention and misses one executive assistant duration. These cases are not training targets.
- The separate tests/independent.test.ts uses 10 job profiles and 12 controlled variations per profile, including partial matches, negation, confusing tokens, contact changes and split lines. Acceptance threshold set before the first run was at least 95% precision and recall. Of 240 skill checks, 120 positive and 120 negative, all were correct on both runs. Each of Java, Docker, SQL, Tableau, React, TypeScript, Python, Excel, Figma, CSS, C++, Git, AWS, Terraform, Selenium, Jenkins, Kubernetes, Linux, C# and Azure had six true positives, six true negatives and no errors. Changing the synthetic identity left scores unchanged.
- These are synthetic English text cases, not independently collected real applicants. The templates share structure. Do not extrapolate to other languages, document formats, OCR or hiring outcomes.

## Storage and throughput

The storage benchmark used a disposable SQLite database. Median note-edit latency for 1,000 KB originals fell from 14.9 to 3.3 ms and rescoring 50 of them took 212 ms versus 486 ms. Small-file timings varied under concurrent system load. These are individual runs, not universal speed guarantees.

The production HTTP benchmark used two concurrent uploads with synthetic TXT, PDF and DOCX files. Batches of 10, 50 and 100 took 3.1, 13.5 and 24.8 seconds with no errors. Duplicate, invalid file, retry, restart and database integrity checks passed. This does not measure OCR speed.

## Reproduce

Use an isolated checkout with dependencies and the local model installed. Run the README verification commands sequentially. Then run these commands from the repository root.

~~~powershell
node --import tsx tests/evaluation/run.ts --errors
node --import tsx tests/evaluation/retrieve.ts
node --import tsx tests/benchmark/storage.ts
node --import tsx tests/benchmark/ingest.ts --sizes 10,50,100 --mix mixed --port 3319
~~~

The migration tests cover original file hashes, backup restoration, transaction rollback, duplicate refresh prevention, open-job scoping, reopening closed jobs, cascade deletion and preservation of human decisions.
