# Smart Recruiter

A local recruiting CRM for reviewing batches of résumés against individual jobs. Recruiters can compare up to three candidates side by side, inspect matched passages, correct contact information, save notes and record decisions. Each account has a private workspace.

**Existing installations** should follow [the offline database upgrade guide](docs/UPGRADE.md) before starting the updated server.

## Start on one computer

Use Node.js 22.24+ or Node.js 24, npm and curl. The initial installation and model download require internet access. All résumé processing runs locally.

```sh
npm ci
npm run setup:ai
npm run build
npm start
```

Open [Smart Recruiter](http://127.0.0.1:3000) and select **Create account**. There is no shared password or sample data. For development, run `npm run dev` instead of the build and start commands.

1. Create an open job. Enter a description, list required skills separated by commas, then add preferred skills and a minimum duration such as `3 years` if relevant.
2. Upload PDF, DOCX, DOC or TXT files. Leave the tab open until the queue finishes. A rejected file can be replaced without losing completed uploads. Identical file content is deduplicated within a job.
3. Open **Candidates**. Search by name or skill, filter by stage and compare applications for one job. Use **Find related experience with AI** to search the filtered batch by meaning.
4. Review the evidence and original document. Correct any contact extraction errors, add notes and decide whether to shortlist. Scheduling checks for overlapping interviews across your jobs.
5. Use **Interviews** to download calendar events and **Reports** to export filtered CSV data. Scheduling stores one current appointment per application. No emails or invitations are sent automatically.

## How matching works

Job match measures coverage of explicitly listed criteria. Required skills start at 70 points, preferred skills at 10 and stated experience at 20. Unused weights return to required skills. The engine looks for distinct skill mentions and known aliases. It ignores mentions that are negated, appear only in contact details or belong to a pasted job advert. It uses explicit duration statements, capped at the requested minimum. It does not calculate tenure from employment dates. [The evaluation](docs/EVALUATION.md) lists measured results and known limits. Education and other review criteria are for human review. Editing criteria recalculates matches while preserving decisions and notes.

Local AI search uses the [quantized MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) with ONNX Runtime on CPU. Setup verifies pinned SHA-256 checksums. The model retrieves verbatim passages and does not affect the job score. It samples up to 64 passages per document. Without model files, structured matching and the rest of the CRM still work. Run `npm run setup:ai` to restore semantic search.

Scores reflect text mentions, not verified proficiency. Formatting, language and OCR errors can hide information. Review the source before deciding. Only the recruiter can change a stage or make a hiring decision.

## Limits and operations

- Each file is limited to 10 MiB and 150,000 extracted characters. Text PDFs may have up to 50 pages. English OCR runs for PDFs with fewer than 20 readable characters and at most three pages. Mixed text and image PDFs may need external OCR. Password-protected documents must be unlocked first.
- Use a single persistent Node host. SQLite stores accounts, sessions, originals, extracted text and recruiting records at `.data/recruiter.sqlite`. The former demo JSON file remains separate. See [the delivery plan](docs/PLAN.md) for the architecture decision.
- The server listens on loopback. Files are stored unencrypted at the application level. Use a private encrypted disk and restrict access to the application directory and any backups. Do not place the database under `public/`. Back up with `node scripts/backup-database.mjs`. [Operations](docs/OPERATIONS.md) covers backup, restore and retention.
- Copy `.env.example` to `.env.local` for overrides. Set `RECRUITER_REGISTRATION=closed` after provisioning accounts and restart. Keep a record of passwords in a password manager. Passwords can be changed in Account while signed in. There is no email recovery service.
- For a network deployment, configure a trusted HTTPS proxy, set the exact `RECRUITER_ORIGIN`, implement access and retention policies, and isolate document processing at the OS level. The local build is intended for private use on a single host. Ephemeral serverless filesystems will lose records.

## Dashboard

Use the left sidebar to switch jobs or press Ctrl+K (Cmd+K on Mac) to search candidates. On narrow screens, use the menu at the top left. The review queue shows up to five new or reviewing applications, ordered by match score. Select a name to inspect résumé evidence, then open the application for the full breakdown. Select a calendar day to filter interviews and select it again to clear the filter.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start a separate server on port 3227 with disposable synthetic records in a unique database. They use installed Chrome on Windows when available. Set `RECRUITER_TEST_PORT` to change the port. Run AI setup first to include the model checks. [Performance](docs/PERFORMANCE.md) describes the local benchmarks.
