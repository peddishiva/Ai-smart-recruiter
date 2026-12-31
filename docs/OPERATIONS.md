# Operating Smart Recruiter on one PC

## Back up

The app can stay open. Run this in PowerShell from the project folder:

```powershell
$stamp = Get-Date -Format yyyyMMdd-HHmmss
$backup = ".data\backups\recruiter-$stamp.sqlite"
New-Item -ItemType Directory -Force .data\backups | Out-Null
node scripts/backup-database.mjs backup .data\recruiter.sqlite $backup
```

The command opens the database read-only, writes one consistent file and checks it. It never overwrites a file. The check covers database integrity, record ownership and a hash of every stored résumé.

Do not copy only `recruiter.sqlite` while the app is running. Recent changes sit in `recruiter.sqlite-wal`. In a rehearsal the main file was 4 KB and every record was still in the WAL file.

A backup contains résumés, notes, password hashes and sessions. Keep a second copy on an encrypted drive, not in a folder that syncs to a cloud service.

## Restore

Before you start:

- Stop the app with Ctrl+C in its window. Restoring under a running app can damage the database.
- Set `$backup` to the file you want, for example `$backup = ".data\backups\recruiter-20261231-190000.sqlite"`.
- If `.env.local` sets `RECRUITER_DATABASE`, use that path instead of `.data\recruiter.sqlite`.

```powershell
node scripts/backup-database.mjs verify $backup      # Stop here if this fails.
$stamp = Get-Date -Format yyyyMMdd-HHmmss
$old = ".data\replaced-$stamp"
New-Item -ItemType Directory $old | Out-Null
Get-ChildItem .data -File -Filter 'recruiter.sqlite*' | Move-Item -Destination $old
Copy-Item $backup .data\recruiter.sqlite
node scripts/backup-database.mjs verify .data\recruiter.sqlite
npm.cmd start
```

Sign in and open a few candidates. Passwords and sessions return to what they were when the backup was made. Anything added later exists only in the `replaced-…` folder.

To undo the restore, stop the app and run:

```powershell
$failed = ".data\failed-restore-$stamp"
New-Item -ItemType Directory $failed | Out-Null
Get-ChildItem .data -File -Filter 'recruiter.sqlite*' | Move-Item -Destination $failed
Get-ChildItem $old -File | Move-Item -Destination .data
```

These steps, including the undo, were rehearsed on a disposable database on 31 December 2026. They have not been run on the real one.

## Limits and settings

| Topic | What to know |
|---|---|
| Access | The server listens on 127.0.0.1 only. |
| Encryption | The app does not encrypt its database. Turn on Windows device encryption or BitLocker, and lock the PC when you leave it. |
| Registration | Open by default. Set `RECRUITER_REGISTRATION=closed` in `.env.local` and restart once your accounts exist. |
| Passwords | There is no automatic recovery. Without the password, an account and its workspace cannot be opened from the app. Use a password manager. |
| Sign-in limits | 10 attempts per email address and 80 in total every 10 minutes. The total is shared by all accounts. |
| Sessions | They last 7 days. Changing the password ends all other sessions. |
| Files | 10 MiB and 150,000 characters each, 50 pages for text PDFs, 3 pages for English OCR. |
| Uploads | Two documents are parsed at a time and 24 can wait. Beyond that, a file is refused with a request to retry. |
| AI search | Needs the files in `.models`. Without them, search shows an error and scoring still works. `npm run setup:ai` restores them. |

## Retention

Deleting a job or application removes it from the live database only. It stays in earlier backups and in any `replaced-…` folder. Decide how long you keep applicant data, and delete old copies on the same schedule. The app does not do this for you.
