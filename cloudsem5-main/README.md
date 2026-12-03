# Cloud-Based College Lost & Found

React/Vite frontend with Firebase Authentication, Firestore, Cloud Functions and Cloudinary report photos. This is the existing college project; no additional backend is required.

## Features and architecture

Students sign in with Google, create/edit/archive reports, browse campus reports, review potential matches and submit private ownership evidence. The lost reporter chooses administrator or finder review when creating the report. Approval requires identity and independent ownership checks plus a recorded explanation. It is accountable human verification, not automatic identity verification.

Approved participants can chat and optionally share a phone number. The call link opens a device's configured telephone handler; desktops may have none. Copy number remains available. Numbers are consent-controlled, not published on reports. Contact sharing ends when the handover closes; already viewed/copied numbers cannot be recalled.

Firestore stores reports, claims, conversations, notifications and audit information. Rules enforce ownership and constrain direct writes. Functions atomically control approval, reservations and returns. Server-only collections hold role revocation markers, role-operation intents, upload quotas, asset metadata and maintenance locks.

## Matching and claims

Matching normalizes names/keywords, common synonyms, brand, colour, category and location. Category contributes 30 points, item evidence up to 50, location up to 20; the candidate threshold is 50. Same-owner pairs, category/brand conflicts and missing shared identifying terms are rejected. A valid found date earlier than the loss date rejects the pair; same-day/later finds are allowed. Missing or invalid legacy dates do not supply chronological evidence. Scores are similarity heuristics, not probabilities. Photos are not analyzed by AI.

Transitions: pending ? approved/rejected/more_proof_required. Claimants may resubmit rejected/requested proof under the existing rules. Approval reserves both reports and verifies the match. Return confirmation marks reports returned, resolves the match and closes chat.

A participant may escalate a finder-reviewed claim. An approved but unreturned claim atomically reopens to pending, releases its reservations and closes communication access. An administrator then reviews it using the same evidence checklist. Competing approvals still require available reports. Completed returns cannot be reopened. Repeating an escalation does not undo the administrator's subsequent decision.

## Local setup

Use Node 22, npm and a Java runtime compatible with the installed Firebase Emulator Suite. Install the locked dependencies from the repository root, client and functions directories with `npm ci` when first setting up. Do not reinstall merely to restart development.

Configure `client/.env.local` with `VITE_USE_FIREBASE_EMULATORS=true` and the Firebase public client configuration for the project used by the emulator runner. Never put server secrets in VITE_ variables.

```sh
npm run build
npm run emulators
# In a second terminal:
npm --prefix client run dev -- --host 127.0.0.1
```

The default frontend is http://127.0.0.1:5173. Emulator UI: http://127.0.0.1:4000; Auth 9099, Firestore 8083, Functions 5001, Storage 9199. Development refuses live-backend configuration. Emulator endpoints use loopback; testing from a physical phone requires an explicitly configured reachable environment or approved deployment.

The normal runner imports `emulator-data` when present, autosaves periodically and requests export on exit. Use `npm run emulators:save` before stopping and wait for success. Keep a backup before important demonstrations. Abrupt termination can lose changes since the last export. Do not run tests against this saved dataset.

## Testing

```sh
npm test                         # backend + frontend tests
npm run typecheck                # backend and frontend TypeScript
npm --prefix client run build:emulator
npm run emulators:check          # separate disposable demo project; stop other emulators first
```

Frontend tests use the existing Node test runner and TypeScript compiler. Their configuration reuses Node types from the installed functions development dependencies; install all three dependency trees on a fresh checkout. No lint configuration is currently provided.

For an already-running isolated suite, set `GCLOUD_PROJECT` to its demo project, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8083`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099`, and `FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199`, then run `npm --prefix functions run test:emulator`.

## Photos and maintenance

Authenticated server uploads accept JPEG/PNG/WebP signatures up to 3 MB. Each user has 20 attempts per UTC day, with at least 10 seconds between attempts; failed attempts count. This limits repeated errors/abuse, but does not replace project budgets or protect against many abusive accounts. Images are public by URL: never upload identity documents or other sensitive content as report photos.

Configure server-only `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`. Local Functions settings belong in ignored `functions/.env.local` and `functions/.secret.local`. Production uses Firebase secrets. The asset registry retains predetermined public IDs even when provider outcome is uncertain.

Archiving retains images because history still references them. Explicit orphan cleanup retains all report and claim-proof references, including archived records. See [deployment and recovery](DEPLOYMENT.md) before running cleanup. It is never automatic or a bulk deletion.

## Production and evaluation

See [deployment instructions](DEPLOYMENT.md) for Hosting, configuration, secrets, authorization bootstrap, billing prerequisites and recovery. `npm --prefix client run build` is guarded production mode; it intentionally fails if emulator settings remain enabled. Use the supplied production environment template.

A reproducible demo uses two students and an administrator: report the same watch on the same date/location from different students, inspect the match, submit hidden identifying evidence, have the finder verify it, test chat and consent, escalate a dispute, request more proof, approve as admin, and confirm physical return. Verify notification read state and saved data after an orderly emulator restart. Test an unrelated item and an unauthorized account as negative cases.

## Known limitations and current verification

No image recognition, phone OTP, automatic proof of ownership, push/email notifications, or in-app voice calling. Campus browsing and candidate matching still have collection-scan costs at larger scale. Route-based loading reduces page-code loading, but the shared Firebase bundle still triggers a size warning. Existing legacy assets are not automatically registered or deleted. Historical returned claims without a return timestamp use resolved matches in dashboard counting where available.

Current implementation progress, exact verification results, unfinished checks and resume instructions are maintained in [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md). Emulator success is not proof of production OAuth, billing, secrets, delivery, or deployment.
