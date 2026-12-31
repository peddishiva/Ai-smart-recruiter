# Local performance

Measured on 31 December 2026 with an Intel i5-1240P, 16 GB RAM, Windows 11, Node 22.24 and a production build on loopback. Documents are synthetic and generated from a fixed seed.

```powershell
npx.cmd tsx tests/benchmark/engine.ts                      # Analysis only
npx.cmd tsx tests/benchmark/storage.ts                     # SQLite only
npm.cmd run build
npx.cmd tsx tests/benchmark/ingest.ts --mix mixed          # Full upload path. Also --mix txt
```

Each benchmark uses its own temporary database. The upload benchmark also starts its own server on port 3311.

## Full upload path, two workers

A mix of one third each TXT, text PDF and DOCX. Old and new builds ran back to back.

| Documents | Build | Seconds | Per minute | Median | p95 | Errors | Peak memory |
|---|---|---|---|---|---|---|---|
| 10 (cold) | Before | 2.5 | 240 | 378 ms | 1,130 ms | 0 | 248 MB |
| 10 (cold) | After | 2.6 | 227 | 397 ms | 1,199 ms | 0 | 259 MB |
| 50 | Before | 12.4 | 242 | 385 ms | 1,106 ms | 0 | 268 MB |
| 50 | After | 12.2 | 245 | 390 ms | 1,048 ms | 0 | 267 MB |
| 100 | Before | 24.5 | 245 | 408 ms | 1,104 ms | 0 | 248 MB |
| 100 | After | 23.5 | 255 | 383 ms | 1,057 ms | 0 | 260 MB |

Throughput did not change measurably. The new build reached 633 per minute in one earlier run, so the state of the PC matters more than the code. Compare only runs made back to back.

Plain text alone took 0.8 s for 100 documents in both builds. The remaining time in a mixed batch is one short-lived parser process per PDF or DOCX. That isolation is deliberate, and a batch of 100 finishes in under half a minute, so nothing was changed.

Peak memory is the summed working set of the server and all its child processes, sampled about twice a second. Shared pages are counted more than once and brief peaks can be missed. OCR is not included.

Every run also confirmed: no lost or duplicate records, broken files rejected without affecting the next one, no parser process left behind, and every acknowledged upload still present after the server was killed mid-batch.

## Analysis only

Median of five alternating runs, because the PC's speed changed between runs by a factor of two or more.

| | Before | After |
|---|---|---|
| Ordinary résumé, median | 0.39 ms | 0.64 ms |
| Ordinary résumé, p95 | 0.69 ms | 1.14 ms |
| Slowest 150,000-character document tried | 24 ms | 59 ms |

Reading context makes analysis about 1.6 times slower. That adds a quarter of a millisecond to an upload that takes 15 ms as text or several hundred as PDF.

## Storage

| Applications in a job | List | Edit criteria and rescore |
|---|---|---|
| 100 | 4 ms | 0.2 s |
| 500 | 29 ms | 0.8 s |
| 1,000 | 67 ms | 1.7 s |

Other requests wait while a job is rescored. File size matters as well, because the original file shares a row with the record and SQLite rewrites the row on every edit:

| Original file size | Add one note | Edit criteria with 50 applications |
|---|---|---|
| 2 KB | 2.5 ms | 0.1 s |
| 200 KB | 5.3 ms | 0.4 s |
| 1,000 KB | 30 ms | 1.2 s |

Moving originals to their own table would fix this. It needs a data migration, so it is proposed in the session report and not implemented.
