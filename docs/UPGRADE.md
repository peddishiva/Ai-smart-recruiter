# Upgrading an existing Smart Recruiter database

New installations create schema 1. For a pre-upgrade database, stop every process that can write to it, including old preview servers. Run these commands from the upgraded checkout with Node 22.24 or 24 and the lockfile dependencies installed. Use the actual database path if you set RECRUITER_DATABASE. Keep the database, backups and temporary files on private local storage with space for multiple copies.

~~~powershell
$db = ".data/recruiter.sqlite"
New-Item -ItemType Directory -Force .data/backups | Out-Null
$backup = ".data/backups/before-upgrade-$(Get-Date -Format yyyyMMdd-HHmmss).sqlite"
node --import tsx scripts/upgrade.ts preview $db --open
~~~

Review the counts. Preview operates on a temporary verified snapshot. To apply, keep writers stopped and run each command separately. Stop at any error.

~~~powershell
node --import tsx scripts/upgrade.ts apply $db --open $backup
node scripts/backup-database.mjs verify $db
node --import tsx scripts/upgrade.ts preview $db --open
~~~

Expect zero further refreshes. Verify the original file downloads, hiring stages, notes and appointments before allowing new edits. Keep the backup encrypted and out of Git. It includes account information and active sessions.

The apply command creates a new verified backup and refuses to overwrite an existing destination. The schema upgrade and refresh run in one SQLite transaction. Original file bytes move to application_files with cascading deletion. Each original is checked against its upload digest. Schema migration affects all files, even if the refresh scope is narrower. Existing unversioned scores are marked legacy. New scores use evidence-2. Ranges like 3–5 years use 3 while the source quotation retains the range. Weights are unchanged.

Use --open for every open job in every workspace on this database, an open job ID for one job, or --schema-only for no immediate score refresh. Closed jobs retain their prior results until reopened or their criteria change. A partial refresh can leave older scores in open jobs. Prefer --open before accepting more uploads. Routine edits do not mark old scores current. A maintenance refresh preserves manual decisions and timestamps.

## Rollback

Keep all writers offline. Verify the pre-upgrade backup using the upgraded backup script. Follow the file replacement procedure in [Operations](OPERATIONS.md), preserving the current database and its matching sidecars in a separate folder. Restore the verified standalone backup to a fresh path. For a schema 0 backup, run the previous application build (3fb7a34) with that restored database. Never use old server code with schema 1. A restore loses subsequent changes, so reconcile any later edits before swapping. A Git revert alone cannot undo a data migration.
