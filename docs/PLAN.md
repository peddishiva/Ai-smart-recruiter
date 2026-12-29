# Recruiter CRM delivery plan

Accepted on 29 December 2026. This plan supersedes the demo milestones.

## What success means

A recruiter can create an opening, add a batch of real documents, inspect the best supported matches, compare evidence, decide whom to contact, arrange interviews and report outcomes. Every record survives a restart and belongs to the recruiter who created it. A score is a review aid. Only a person can change a hiring decision.

## Build and acceptance order

1. Checkpoint the existing work on GitHub. Preserve the ignored local demo database separately.
2. Replace browser seeds with authenticated, isolated workspaces. Verify ownership at the server on every read, write and download.
3. Accept PDF, Word and text files. Validate size and actual content, isolate extraction, block duplicate bytes per job, and surface per-file feedback. Match explicit requirements against text and show the supporting evidence.
4. Ship job management, comparison, review, notes, interview scheduling, hiring decisions, analytics and exports. Retain the source document for review and enable intentional deletion.
5. Verify with generated documents, two separate accounts, parallel uploads, changed criteria, invalid files, browser testing, a production build and a clean remote comparison.

## Architecture decision

Use one Next.js Node server and SQLite with transactions on a persistent local disk. One account owns each workspace. Sessions use opaque revocable cookies. Store each original alongside its extracted text in the same transaction as the analysis. Changes to job criteria recalculate scores while preserving human decisions.

The previous JSON read-modify-write store could drop concurrent writes. A managed SQL service plus object storage would support multiple servers but introduces infrastructure and external processing of applicant data. SQLite supports a private single-host installation with a simple backup boundary. Move to managed storage and durable worker queues before horizontal scaling.

Keep scoring local and reproducible. Separate any optional semantic assistance from the human decision. Do not transmit applicant data to a hosted service by default. Avoid identity, address, photos and other personal attributes as ranking inputs. Missing evidence means a reviewer should verify a claim.
