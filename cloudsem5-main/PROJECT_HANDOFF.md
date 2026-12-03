# Active completion handover ? 2026-12-02

## Vercel preparation update - 2026-12-03

Current branch: `main` (`a1a61bd` + local uncommitted object-in-image matching, `docs/`, and Vercel frontend config). Pre-Antigravity checkpoint `v0.9-codex-checkpoint` and branch `antigravity-finalization` are preserved.
Added [client/vercel.json](client/vercel.json) (`framework: "vite"`, `installCommand: "npm install"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, SPA rewrite `/(.*) -> /index.html`) and updated [DEPLOYMENT.md](DEPLOYMENT.md) with Vercel Hobby deployment instructions, Spark-plan compatibility, and backend dependency classification. Preserved `firebase.json` for future Firebase Hosting.
Verification: `tsc --project client/tsconfig.json --noEmit` PASS (0 errors); `npm --prefix client test` PASS (19/19); guarded production `npm --prefix client run build` with `VITE_USE_FIREBASE_EMULATORS=false` and synthetic non-demo `VITE_FIREBASE_*` config PASS (built `client/dist`, zero Cloudinary/Admin secrets bundled; `connectLocalEmulators` remains gated by `useEmulators === false`).
No public Vercel deployment, Git push, or production Firestore writes have been performed yet; awaiting explicit user approval.

This section is authoritative. Older entries below are historical and may describe superseded behaviour.

## Project Context
Existing React/Vite frontend, Firebase Auth/Firestore/Functions, Cloudinary media; preserve architecture and saved emulator data. Application: client/src; backend: functions/src; integration tests: functions/test; rules: firestore.rules; local runner: scripts/emulators.mjs.

## Audit Baseline
54 backend tests, 17 frontend tests, 267 numbered emulator assertions plus auth/health passed. Builds and isolated export/import passed. Core report ? match ? claim ? review ? chat/contact ? return verified locally. Defects: approved dispute dead-end; role revocation/self-demotion safeguards; date matching; malformed browse records; counters; bell/mobile navigation; upload quota/lifecycle; production configuration; test wiring/docs. Live provider and production checks require separate verification/approval.

## Development Progress
| ID | Priority | Status | Files / work / verification / remaining |
|---|---|---|---|
| P1-01 | Critical | Verified | claims.ts and finder-review.emulator.mjs: disputed approvals atomically reopen to pending, release reservations, close chat; existing admin UI handles rejection/proof/reapproval. Backend build passed; finder review 44 assertions passed in demo-completion. Existing competing-approval tests will run with Phase 1 regression. |
| P1-02 | Critical | Verified | adminAuthorization.ts, roles.ts, index.ts, claims.ts, firestore.rules, roles.emulator.mjs/package script: current Auth + transactional revocation marker, serialized durable role intent, self/last-admin safeguards and audit. Backend build, 14 role assertions, 48 claim assertions and 44 finder assertions passed. Interrupted Auth operations fail closed and require operator reconciliation; external console role edits require matching marker updates. |
| P2-01..05 | High | Implemented | Date order gate (10 matching tests pass); defensive browse normalization and actionable counters (19 client tests pass); return timestamp; live unread bell; route-click/Escape mobile dismissal; idempotent reviewer notification trigger. Notification/browser regression pending. |
| P3-01..03 | High | Implemented | images.ts: transactional 10s/20-per-UTC-day attempt quota and imageAssets lifecycle registry. Explicit single-asset cleanup script defaults to dry run, retains archived/proof references, locks writes during deletion, retains lock on uncertain provider failure. Four targeted validation/provider/quota/lifecycle tests pass. Live upload/delivery and destructive cleanup NOT run; approval required. End-to-end quota/maintenance tests pending. |
| P4-01..03 | High | Implemented | firebase.json Hosting + SPA/cache/predeploy; Vite build/runtime reject emulator production and live development. Production env template added. build:emulator passed; deployment runbook added; guarded production build test pending. No public deployment. |
| P5-01..03 | Normal | In Progress | Existing client tests now run via npm --prefix client test (19 pass); moved forward as Phase 2 regression dependency. Route lazy-loading implemented; emulator build passed (entry 241 kB + shared Firebase 555 kB; remaining chunk warning). Final full verification pending. |
| P6 | Normal | Implemented | README rewritten to current behaviour; DEPLOYMENT.md includes prerequisites, exact commands, live checks, safe cleanup and role-operation recovery. Final results/handoff update pending.

## Current Working State
Branch: antigravity-finalization (checkpoint commit 9d27fd5c00ca81394d349938e41ab27df47dd783 on main, annotated tag v0.9-codex-checkpoint, both pushed and verified on origin). Local commit a701294 plus uncommitted client auth fallback and handoff updates remain on antigravity-finalization (not merged into main and not pushed after checkpoint/a701294 without approval). Saved local emulator data (emulator-data/, .firebase/watch-photo-20261201) and ignored env/secret files remain untouched.
Completed takeover tasks and remaining defects fixed:
- Phase 0 Git/GitHub backup: committed 66 reviewed files (9d27fd5), pushed main, created and pushed annotated tag v0.9-codex-checkpoint, created and pushed branch antigravity-finalization.
- Fixed unhandled Firestore serialization failure in functions/src/claimNotifications.ts (relatedItemId: after.foundItemId ?? null, guarded claimantId deletion).
- Fixed media-maintenance bypass gap in firestore.rules by requiring mediaWritable() on claimant proof resubmission updates (claims/{claimId}) and added regression assertions in functions/test/completion.emulator.mjs.
- Fixed functions/src/roles.ts to roll back roleOperations/current lock and previous adminAccess state if setAdministratorRole aborts before Auth claims are mutated, while keeping fail-closed behavior once Auth mutation begins.
- Investigated and resolved intermittent matching-trigger timeout in functions/src/matchingTriggers.ts by pre-filtering unmatched active candidates with scoreReports >= 50 before opening reconcileMatch transactions (cutting per-trigger latency in multi-test runs from ~1390 ms to ~33-59 ms) and building functions before starting emulators:exec in package.json / functions/package.json.
- Added signInWithRedirect fallback and getRedirectResult completion in client/src/authService.ts and client/src/context/AuthContext.tsx when signInWithPopup is blocked (auth/popup-blocked).
Modified files since checkpoint 9d27fd5: firestore.rules, functions/package.json, functions/src/claimNotifications.ts, functions/src/matchingTriggers.ts, functions/src/roles.ts, functions/test/completion.emulator.mjs, package.json, client/src/authService.ts, client/src/context/AuthContext.tsx, PROJECT_HANDOFF.md.
Remaining tasks and blockers:
- Live Cloudinary upload/delivery/cleanup verification (Phase 3): PASS — controlled single-asset live test via uploadReportImage (asset ec450294-adca-4e5e-b383-bd7f86c4b582) returned HTTPS delivery URL (HTTP 200, image/png), recorded imageAssets status "ready", and was cleanly destroyed on Cloudinary (result: "ok") with temporary emulator docs removed.
- Production deployment (Phase 4) is blocked on manual operator actions: firebase login authentication, Blaze billing activation on lost-and-found-b2b5c, Firebase Hosting/OAuth authorized domain verification, setting CLOUDINARY_CLOUD_NAME in functions/.env.lost-and-found-b2b5c and Firebase secrets (CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET), creating ignored client/.env.production.local from client/.env.production.example, deploying rules/indexes/storage/functions/hosting, and bootstrapping the first production administrator + adminAccess marker.
Exact next task: Complete Firebase CLI login, Blaze billing, production env/secrets, and OAuth domain setup (Step 2 of deployment runbook), then deploy and run post-deployment smoke tests.

## Testing Information
Use Node 22 (local nvm install v22.23.2), npm.cmd on Windows. Run isolated emulators with --project demo-cloudsem5-check or demo-final-verify without importing/exporting emulator-data. Never overwrite emulator-data or .firebase/watch-photo-20261201.
Verified final results on antigravity-finalization:
- npm run typecheck: PASS (0 errors across functions and client).
- npm test: PASS — 58/58 backend unit tests (health-check, matching, images, report-matching, media-lifecycle) and 19/19 client tests (77 total).
- Full emulator integration suite (emulators:exec --project demo-cloudsem5-check): PASS (exit 0) — health-check, auth-emulator, 133/133 Firestore rules, 13/13 matching triggers, 8/8 match notification triggers, 48/48 claim lifecycle, 39/39 private chat/contact, 44/44 finder review/dispute, 15/15 admin roles, 13/13 completion integration (upload race, maintenance lock on reports and claim proof resubmission, notification replay, partial-claim safety, recipients; no live provider calls).
- Guarded production/emulator client builds: build:emulator PASS (entry 241.59 kB, shared firebase chunk 555.60 kB with existing Vite native-loader and >500 kB chunk warnings); production build with emulator mode active REJECTED (exit 1); production build with demo- project ID REJECTED (exit 1); production build with synthetic non-demo config PASS (385 ms).
- End-to-end browser workflow (isolated demo-final-verify, http://127.0.0.1:5173): PASS across Steps 1-8 — Google sign-in via signInWithRedirect fallback, lost/found report creation + Browse visibility, score-100 match + claim submission, finder review approval, private chat + consented phone sharing (+919876543210), participant dispute reopening to admin review, admin verification checklist approval + confirm return, closed read-only chat (send form and Call finder hidden), notification read-state toggle and reload persistence (5 unread -> 4 unread), and student /admin redirect guard. Note: browser walkthrough ran on the pre-merge working tree with auth redirect edits before final branch switch; isolated persistence and full automated suites ran after all edits on antigravity-finalization.
- Isolated emulator export/import restart persistence: PASS — exported demo-final-verify to temporary scratch directory, stopped emulators, restarted with --import, and verified 3 Auth users + admin custom claim, returned reports, resolved match, disputed/returned claim, closed conversation + 2 messages, and 1 read / 4 unread notifications all survived restart.

## Deployment Information
Local Cloudinary configuration check (keys only, values not printed): functions/.env.local has CLOUDINARY_CLOUD_NAME=SET; functions/.secret.local has CLOUDINARY_API_KEY=SET and CLOUDINARY_API_SECRET=SET; client/.env.local has VITE_USE_FIREBASE_EMULATORS=SET. Missing for production: client/.env.production.local and functions/.env.lost-and-found-b2b5c. Firebase CLI currently reports unauthenticated ("Failed to authenticate, have you run firebase login?"). .firebaserc defaults to lost-and-found-b2b5c; firebase.json configures Hosting (client/dist, SPA rewrite, cache headers, predeploy), Functions (node 22), Firestore rules/indexes, and Storage deny-all rules. Production deployment, billing activation, production writes, and live Cloudinary verification remain blocked pending explicit user approval and manual account setup.

## Agent Resume Instructions
Read this active section first and inspect Git diff; do not repeat audit. Complete phases in order, update this section before/after tasks and tests. Keep local work moving without minor approvals; no subagents needed. Record partial work honestly. Historical entries below are context, not the current task queue.

---

# PROJECT HANDOFF — CLOUD-BASED SMART COLLEGE LOST & FOUND MANAGEMENT SYSTEM

## Matching and ownership verification update ? 2026-12-01

Production matching now uses functions/src/reportMatching.ts. It rejects self-pairs, empty/mismatched categories, explicitly conflicting brands, and candidates without shared identifying terms beyond color/brand. Names and keywords are tokenized together with a small explicit synonym list; overlap is symmetric and punctuation/case/order tolerant. Evidence score combines name/keyword overlap (35), brand (10), color (5), category (30), and location token overlap (20). Threshold remains 50. For schema compatibility the existing matchingFactors.keywords field now represents the combined 50-point item-evidence component. Scores are heuristics, not probabilities or proof of ownership. Wrong categories, misspelled brands and unknown synonyms may still require report correction; no image recognition is implemented.

Name/brand/color edits now trigger reconciliation too. Claims recheck the new scoring server-side, so stale self/irrelevant matches cannot authorize submission or approval. Admins cannot approve or confirm their own claims; return confirmation rejects owner/finder self-pairs. Self-match notifications are suppressed. Matches are sorted by descending similarity; the claim form asks for independent evidence without full ID numbers/passwords.

Approval requires server-validated identityChecked and ownershipChecked flags and a 20?2000-character verification note. Admin UI provides both checkboxes, disables approval until completed, and shows recorded verification notes in Admin Activity. Evidence is stored in the existing adminLogs.details map; no collection/rule changes. This is an accountable human review, not automatic identity verification. Admins should inspect college identity plus a receipt, serial number, device unlock, or independently supplied hidden detail. Historical approvals are retained; they are not retroactively marked verified by the new checklist.

Existing pending matches are refreshed when relevant report fields change; previously stored scores/notifications are not automatically migrated. A one-time rescore should be run against the intended environment before rollout; preserve verified/resolved history. No deployment or live database migration was performed.

Validation: 54 unit tests and production client build passed. The earlier full emulator run passed auth/profile checks, all 133 rules cases and 12 matching cases before reaching an obsolete notification wording assertion. The targeted disposable emulator rerun exited 0: 13 matching cases, 8 notification cases, and 48 claim assertions passed, including self-match suppression, missing-verification rejection, admin self-approval rejection, and audit-note persistence. Existing Vite config and bundle-size warnings remain. No browser walkthrough of the new checklist yet.

## Watch photo browser acceptance test ? 2026-12-01

Completed with the user's supplied Rubees watch JPEG and three new local emulator identities: watch-owner@example.test (student), watch-finder@example.test (student), watch-admin@example.test (admin custom claim). Authentication used synthetic Google credentials against the Auth emulator; this does not verify production Google OAuth. No real Firebase accounts or production Firestore writes were created.

Both students submitted their own lost/found reports through the actual browser forms, each uploading the supplied photo to Cloudinary. Both delivered images loaded in Browse. Matching generated score 100 using identical category, keywords and location (no image recognition). An existing watch report also produced a lower score 50 candidate. The owner submitted proof through Matches; the admin approved it and simulated return confirmation through the admin UI. Firestore verification: lost quicaQc5UQOAvTXdAIPJ and found DCslwRo4X4dwcYEWJCbT are returned; their match is resolved at score 100; claim is approved and reviewedBy watch-admin. Owner notifications UI displays MATCH_FOUND, CLAIM_APPROVED and ITEM_RETURNED.

The browser is left signed in as Watch Owner on Notifications. Both real Cloudinary photos are retained for these demonstration reports. Separate emulator snapshot location: .firebase/watch-photo-20261201 (original emulator-data export preserved). Restore that snapshot with --import when needed. Frontend and emulator processes were left running. This validates the happy-path workflow; image replacement/invalid-file browser checks are not covered by this run.

## Photo upload implementation ? 2026-12-01

Optional report photos are implemented on both lost/found forms: JPEG/PNG/WebP up to 3 MB, local preview, selection cancellation, existing-photo preservation and cached upload URL for report-save retries. Successful saves close/reset the form. The authenticated uploadReportImage callable checks size and file signatures, uploads through server-only Cloudinary credentials, and returns an HTTPS URL for the existing imageUrl field. No schema/rules changes or dependencies were added. Claim proof uploads remain separate.

Cloudinary is now configured locally for cloud gzwbfmzb in ignored functions/.env.local and functions/.secret.local. On 2026-12-01, a real upload through the compiled uploadReportImage handler succeeded, its delivered image returned HTTP 200, and the test asset was deleted successfully. Credentials were not printed; the console secret was hidden afterward. This validates backend/provider connectivity, not the browser-to-emulator workflow. Restart any running Functions emulator to load these settings. Production secrets/deployment remain unconfigured.

For local Functions emulators, functions/.env.local contains CLOUDINARY_CLOUD_NAME and functions/.secret.local contains CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET. Both files are ignored by Git. Do not put secrets into VITE_ variables. For a future authorized production deployment, configure the two Firebase secrets with the Firebase CLI and set CLOUDINARY_CLOUD_NAME for the target project. See [Cloudinary upload documentation](https://cloudinary.com/documentation/upload_images).

Images are public by URL; the form warns against personal information. Report saving and Cloudinary uploading are separate operations: abandoned uploads and replaced photos remain in Cloudinary. Automatic media deletion/retention and stronger per-user upload quotas remain future work; maxInstances limits concurrency, not per-user usage. The implementation does not delete existing assets or deploy anything.

Validation: TypeScript checks, production client build, and all 46 unit tests passed (existing Vite configuration/bundle-size warnings remain). New mocked-provider tests cover authentication, invalid/oversized images, upload parameters, successful URL handling and sanitized provider failures. Live Cloudinary backend upload/delivery/cleanup passed; browser file-selection verification remains pending.

## Current verified status — 2026-12-01

Campus-wide discovery is now available through Browse reports in student navigation. It subscribes to active lost/found reports across users, sorts newest first, and provides combined text, report-type, category and location filters. Details guide users to report an item and use the existing Matches claim flow; personal reports link to their management page. Closed reports disappear live. Loading, failure/retry, refresh, and empty states are included. Existing signed-in read permissions are reused; no schema, rule or index changes were needed.

Discovery validation: typecheck and production client build passed. A disposable emulator/browser walkthrough verified cross-student visibility, exclusion of an archived fixture, combined case-insensitive filters, details/claim guidance, and live removal when a displayed report was archived. Search/filtering currently loads all active reports; pagination or indexed full-text search remains a scaling enhancement. Nothing was deployed and saved emulator exports were not changed.

Next phase: image uploads, requiring Cloudinary account configuration. The earlier next-step references to discovery below are now complete.

### Previous report editing and matching verification

Report edit/archive controls and matching refresh are now implemented. This section supersedes the earlier statements that report controls and edit-triggered matching are missing.

- Both report pages reuse their forms to edit active reports, retain existing image URLs, show save errors within the form, and provide an inline archive confirmation/cancel flow. Archived reports remain visible in history; only active reports expose controls. Existing rules prohibit editing or archiving matched, claimed, returned, and archived reports, including for administrators.
- Report creation and changes to category, keywords, location, or status reconcile matches using current report documents inside transactions. Qualifying edits create new matches or update existing scores. Below-threshold/unavailable pairs become rejected; corrected active pairs can become pending again without changing their original creation time. Verified/resolved matches are preserved. Existing noncanonical match IDs are reconciled in place. No collection, document-field, or status additions were needed.
- Claim submission and approval also calculate eligibility from current report details, preventing stale matching data from authorizing a claim during trigger delay. Pending claims are retained for review rather than silently deleted. Existing match notifications remain historical; rescoring/restoring an existing match does not send duplicate creation notifications.
- Validation: typecheck, client production build, and 44 unit tests passed. The full disposable emulator suite exited 0 in demo-cloudsem5-edit: auth/profile checks, **133 rules cases**, **12 matching cases**, **8 notification cases**, and **43 claim assertions**. New cases cover score changes, invalidation/restoration, new matches after editing, archiving either report, replay safety, preserved verified/resolved history, locked report writes, and stale-match claim rejection.
- Browser checks with synthetic emulator credentials passed for lost/found editing and archiving, including archive cancellation. Stored reports retained the updated names and archived statuses; their match became rejected with its recalculated score. No production writes, deployment, dependency changes, or saved emulator export changes were made. Test servers were stopped afterward.

Next: broader item discovery, followed by image uploads as a separate configured phase. Matching still scans active candidates; pagination/scaling and actual Google OAuth verification remain separate work. Existing build warnings remain.

Implementation: [lost reports](client/src/pages/LostItems/LostItemsPage.tsx), [found reports](client/src/pages/FoundItems/FoundItemsPage.tsx), [matching triggers](functions/src/matchingTriggers.ts).

## Previous claim lifecycle status — 2026-12-01

The user approved the optional claim matchId and explicit return workflow. This section supersedes the earlier status and outstanding lifecycle items below. The seven collections are unchanged; existing claims remain readable. No production deployment, billing changes, dependency installation, or saved emulator export changes were made.

### Claim-to-return workflow

- New claims use the submitClaim callable, validate the claimant's lost report and pending match, and store matchId. A deterministic hash of claimant/item serializes simultaneous submissions. Existing random-ID claims are also checked, including rejected claims; additional proof is resubmitted through the existing claim.
- reviewItemClaim requires an admin custom claim. Approval atomically marks both reports claimed and the match verified. Transactions prevent competing approvals for the same lost or found report. Rejection and requests for more proof keep reports available.
- confirmItemReturn requires an approved claim and admin privileges. Only after physical handover should the admin use Confirm return. Both reports become returned and the match resolved. The claim remains approved. Retrying confirmation does not duplicate its notification or audit entry.
- Review/return changes, notifications, and audit logs commit together. The admin screen refreshes claims and activity after each action.
- Older unlinked claims require an explicit selection from that claimant's pending matches for the found item. Old approved claims can be linked and returned while both reports are still available. Conflicting old approved claims are blocked for manual record reconciliation; no automatic migration is performed.
- Direct client claim creation/review and match status updates are denied. Claimant proof resubmission remains allowed by rules only from more_proof_required to pending, preserving matchId and identity fields.
- My Claims supports proof resubmission and status filtering. Matches hides claiming for non-owners or unavailable reports.

### Validation

- Typecheck, Functions build, client production build and 44 existing unit tests passed. Existing Vite configuration and bundle-size warnings remain.
- The complete integration suite exited 0 in disposable demo-cloudsem5-lifecycle: auth/profile/roles, 125 rules cases, 9 matching-trigger cases, 8 notification-trigger cases, and the initial 31 claim-lifecycle assertions.
- The expanded claim suite passed all 40 assertions on a targeted rerun (exit 0), covering anonymous access, duplicate submissions (including old random IDs), wrong owner/match, invalid proof, concurrent approvals sharing either report, stale reviews, archived items, old approved-claim conflicts, atomic status changes, and idempotent return notifications/logs. Obsolete direct-write claim rule tests were replaced by server-call validation plus direct-write denial/resubmission tests.
- Browser walkthrough with separate synthetic emulator student/admin identities: submit claim → request more proof → resubmit proof → approve → confirm return. The admin showed Return confirmed, both stored reports were returned, the stored match was resolved, and the student saw the return notification. Actual Google OAuth remains unverified.

### Next phase and deployment notes

Report edit/archive controls and broader discovery remain unfinished. Cloudinary upload is a separate phase requiring account configuration. A future approved deployment must coordinate the new callable Functions, client, rules, and local indexes; older clients that write claims directly will be denied by the new rules. No production deployment is authorized by this work.

Implementation: [claim callables](functions/src/claims.ts), [client claim service](client/src/services/firestore/claims.ts), [admin workflow](client/src/pages/Admin/AdminPage.tsx), [claim lifecycle tests](functions/test/claims.emulator.mjs).

## Previous correctness-pass status — 2026-11-30

This section supersedes the historical phase, completion, and test statements below. Recovery Phase 1 (existing-functionality verification) is complete. The approved follow-up correctness pass now includes local source, rule, index, and test changes described below. No dependency versions, collection names, document shapes, production resources, or billing settings were changed. Nothing has been deployed.

### Architecture and implementation

React/Vite uses Firebase Auth, Firestore, and callable Functions directly. Functions implement profile initialization, custom-claim administration, deterministic matching on report creation, and match notifications. The client includes student and administrator screens backed by Firestore. The seven collections remain users, lostItems, foundItems, matches, claims, notifications, and adminLogs.

Matching scores normalized category equality (30), the proportion of lost keywords shared with the found report (up to 50), and location equality (20). Scores of at least 50 create potential matches. No image recognition is implemented. Existing report edits do not trigger recalculation.

Cloudinary is not integrated. Report forms currently save imageUrl as null; claim proof images are empty. Firebase Storage remains denied by rules. Hosting is not configured. Earlier statements about production deployments are historical and have not been remotely verified.

### Verification results

- Correctness pass: typecheck, Functions build, client build, and root `npm test` passed. Root tests now include matching and report 44 passing results, zero failures (including parent groups).
- The full integration suite exited 0 against disposable project `demo-cloudsem5-fixes`: authentication/profile checks, **129/129 Firestore rule cases**, **9/9 matching-trigger cases**, and **8/8 notification-trigger cases**. Seven new rule cases cover missing/closed found items, empty proof, forged reviewer IDs, backdated reviews, approval after archiving, and empty proof resubmission. Existing allowed review and resubmission cases continue to pass.
- Browser fault injection: a simulated profile-service 503 blocked authenticated screens and exposed Retry/Sign out. Removing the fault and retrying opened the dashboard. The same guard worked for a restored session; signing out from the error screen returned to login. These checks used synthetic emulator credentials and the application's auth observer, without manually initializing the profile.
- Browser dashboard recovery: temporarily denying reads in the disposable emulator produced an alert and unavailable counts, without the misleading empty-activity message. Restoring repository rules and clicking Retry dashboard recovered successfully. Temporary rules were restored before shutdown.

- Phase 0: Functions compilation and client typecheck passed. Client build passed, with bundle-size and Vite config-loader warnings. Backend health-check plus matching unit tests reported 44 passes, zero failures (Node counts parent test groups as well as child tests).
- Phase 1: Existing complete emulator script exited 0 against `demo-cloudsem5-phase1`, using fresh in-memory data. It ran the health endpoint check, authentication/profile/role assertions, 122 Firestore rules cases, 9 matching-trigger cases, and 8 notification-trigger cases. Expected permission-denied logs were produced by negative authorization tests.
- Browser walkthrough: distinct owner and finder created lost/found wallet reports through the forms. Both reports produced a 100-point match visible in the UI. Owner submitted proof through the claim UI; an emulator-only administrator approved it. The owner received the approval notification, marked it read, and the read state persisted after page reload. A student navigating to /admin was redirected to the dashboard.
- Emulator identities used synthetic Google credentials via the browser Firebase SDK because the integrated browser did not expose the sign-in popup. Profile initialization was called explicitly. This verifies authenticated application flows, not the normal Google popup or its profile-initialization timing.
- An independent saved-export import check started Auth, Firestore, and Storage successfully with `--import=./emulator-data`, without Functions and without export-on-exit. Original saved files were checked by SHA-256 before and after this import.
- Production indexes, production Google authentication, full responsive-device testing, and image workflows remain unverified. Frontend service test files still lack a configured package test command.

### Confirmed gaps and next priorities

1. After claim approval, the claim is approved but the match remains pending and both reports remain active. Return/resolution requires an explicit application workflow.
2. More-proof resubmission is now available in My Claims, including existing proof, a status filter, validation, retry/error feedback, and a return to pending review using the existing rules and schema. Typecheck and production client build passed; this new UI has not yet had a browser walkthrough. Report edit/archive controls remain missing.
3. Item discovery only lists personal reports. Cloudinary upload, validation, persistence metadata, and cleanup are missing.
4. Missing owner/claimant plus createdAt indexes are now defined locally. They still require an approved deployment; emulator success does not prove production index readiness.
5. Claim creation, resubmission, and approval now require an existing active/matched found item. Rules require nonempty proof on creation/resubmission and bind review identity/time to the authenticated administrator/server request time. Duplicate claims and competing approvals remain unresolved; those require a coordinated lifecycle/uniqueness design.
6. Dashboard errors now show an alert and retry rather than zero counts/empty activity. Notification lists still fetch on mount rather than updating live. Admin activity does not refresh immediately after a review.
7. Root npm test now covers health and matching unit tests. Root build still compiles Functions only; client service test runner configuration remains outstanding.

Recommended next task: define and complete the claim-to-return lifecycle, including duplicate/competing claim protection and proof resubmission. Approval should verify ownership; physical return should be an explicit action, subject to agreement before implementing the lifecycle. Cloudinary integration remains a separate subsequent phase requiring account configuration. This work does not authorize deployment or billing changes.

### Correctness-pass changes

- [Auth service](client/src/authService.ts), [Auth context](client/src/context/AuthContext.tsx), and [App](client/src/App.tsx): profile initialization gates new/restored authenticated sessions, ignores obsolete async completions, and supports retry/sign-out on failure.
- [Dashboard](client/src/pages/Dashboard/DashboardPage.tsx): visible errors, unavailable metrics, and retry.
- [Claim service](client/src/services/firestore/claims.ts): requires an item ID and trimmed ownership proof before creating a claim.
- [Firestore rules](firestore.rules): reference eligibility, nonempty proof, authoritative reviewer UID/timestamp; closed items can still have claims rejected.
- [Indexes](firestore.indexes.json): added three status-unfiltered personal-list query indexes without removing existing indexes.
- [Functions scripts](functions/package.json) and [rules tests](functions/test/phase3-firestore.emulator.mjs): matching included in normal unit tests and seven new rule regression cases.

Known verification limits: actual Google popup flow, production index provisioning, and deployed rule behavior are not verified. Existing Vite configuration and bundle-size warnings remain. No saved emulator exports were imported or altered during this correctness pass.

### Reproducible local commands

Node 22.23.2 and Java 21 were available. The default nvm shim reported no active Node runtime. For these checks only, PATH was prefixed in each command process with the existing installation; no persistent system setting was changed:

```powershell
$env:PATH = 'C:\Users\parth\AppData\Local\Author Software\nvm\installs\v22.23.2;' + $env:PATH
npm.cmd run typecheck
node --test functions/test/health-check.test.mjs functions/test/matching.test.mjs
npm.cmd --prefix client run build

# Fresh disposable integration tests: do not import the saved interactive data.
node node_modules/firebase-tools/lib/bin/firebase.js emulators:exec --project demo-cloudsem5-phase1 --only auth,firestore,storage,functions "npm --prefix functions run test:emulator"

# Interactive verification, terminal 1:
node node_modules/firebase-tools/lib/bin/firebase.js emulators:start --project demo-cloudsem5-phase1 --only auth,firestore,storage,functions

# Interactive verification, terminal 2 (with Node on PATH):
$env:VITE_USE_FIREBASE_EMULATORS = 'true'
$env:VITE_FIREBASE_PROJECT_ID = 'demo-cloudsem5-phase1'
npm.cmd --prefix client run dev -- --host 127.0.0.1
```

Open http://127.0.0.1:5173. The CLI and client must use the same project ID. Vite environment configuration belongs in the client directory or its process environment; the root example is not automatically loaded by the current client configuration. Firebase CLI required permission to access its local configuration outside the restricted workspace. No dependencies were installed. All task-started servers were stopped after verification; disposable walkthrough data was not exported.

---

## Historical handoff (retained for context)

## 1. Project Overview

The **Cloud-Based Smart College Lost & Found Management System** is a serverless, event-driven web application designed to connect users who have lost items with those who have found them within a college campus environment.

The system uses:
* **Firebase Authentication** for identity management (Google Sign-In).
* **Cloud Firestore** for flexible, highly secured document storage.
* **Cloud Functions (v2)** for background event triggers, deterministic matching, and user notification dispatch.
* **Firebase Security Rules & Custom Claims** for robust authorization and schema validation.
* **Firebase Local Emulator Suite** for offline, zero-cost local integration testing.

---

## 2. Current Phase

* **Current Status**: Handoff at the conclusion of **Phase 4.5D (Production Deployment)**.
* **Next Major Phase**: **Phase 5 — Frontend UI Development & Firebase Integration**.

---

## 3. Completed Work

* **Phase 1 — Firebase Local Development Foundation**: Environment setup, package configuration, and Firebase Local Emulator Suite integration.
* **Phase 2 — Authentication & Identity Architecture**: Google Auth integration, UI-independent `authService.ts`, profile initialization trigger (`initializeProfile`), and custom claim administration (`setAdministrator`).
* **Phase 3 — Firestore Data Model & Security**: 7 domain collection schemas (`users`, `lostItems`, `foundItems`, `matches`, `claims`, `notifications`, `adminLogs`), comprehensive security rules (`firestore.rules`), and query composite indexes (`firestore.indexes.json`).
* **Phase 4.3 — Pure Matching Engine & Event-Driven Triggers**: Deterministic scoring model (`functions/src/matching.ts`), automated Firestore creation triggers (`onLostItemCreated`, `onFoundItemCreated`), deterministic match IDs, duplicate prevention, and 43 unit tests + 9 trigger integration tests.
* **Phase 4.4 — Notification Triggers**: Automated match notification trigger (`onMatchCreated`), lost-owner and found-finder notifications, self-match deduplication, retry idempotency protection, and 8 notification trigger integration tests.
* **Phase 4.5A — Firebase Deployment Readiness Inspection**: Strictly read-only audit of configuration, security boundaries, and service readiness.
* **Phase 4.5B — Client Firebase Configuration**: Centralized client initialization module (`client/src/firebase.ts`), Vite environment variable support (`.env.example`), and idempotent local emulator connector (`client/src/connectEmulators.ts`).
* **Phase 4.5C — Production Pre-Deployment Verification**: Final read-only readiness audit confirming 187/187 test pass rate and zero blocking code bugs.
* **Phase 4.5D — Production Deployment**: Production deployment of Firestore Security Rules and Composite Indexes to project `lost-and-found-b2b5c`.

---

## 4. Matching Engine

The matching engine ([functions/src/matching.ts](file:///c:/College%20VIT/semester%205/Cloud%20Computing/cp/functions/src/matching.ts)) implements a pure, deterministic scoring algorithm:

* **Category Match**: Exact match = **30 points** (0 points if different).
* **Keyword Match**: Common normalized keyword ratio × **50 points** (0 points if lost item has no keywords).
* **Location Match**: Exact match = **20 points** (0 points if different).
* **Total Score**: Sum clamped to range `[0, 100]`.
* **Match Threshold**: Minimum score of **50** required to form a match.
* **Deterministic Match ID Format**: `match_${lostItemId}_${foundItemId}`.

The matching engine is written as pure functions decoupled from database dependencies and covered by 43 unit tests.

---

## 5. Event-Driven Workflows

### Lost Item Creation Workflow (`onLostItemCreated`)
1. Client creates `lostItems/{lostItemId}` with `status = "active"`.
2. Cloud Function trigger queries all `foundItems` with `status == "active"`.
3. Calculates match score for each candidate found item.
4. If score ≥ 50, creates `matches/match_${lostItemId}_${foundItemId}` with `status = "pending"`.
5. Already existing match documents are safely skipped (idempotent duplicate prevention).

### Found Item Creation Workflow (`onFoundItemCreated`)
1. Client creates `foundItems/{foundItemId}` with `status = "active"`.
2. Cloud Function trigger queries all `lostItems` with `status == "active"`.
3. Calculates match score for each candidate lost item.
4. If score ≥ 50, creates `matches/match_${lostItemId}_${foundItemId}` with `status = "pending"`.
5. Already existing match documents are safely skipped.

### Match Notification Workflow (`onMatchCreated`)
1. Trigger detects creation of `matches/{matchId}`.
2. Fetches associated lost and found item documents.
3. Identifies lost item `ownerId` and found item `finderId`.
4. Deduplicates recipient list (handling self-match cases where owner == finder).
5. Creates recipient notification documents `notifications/notif_${matchId}_${recipientId}` with `type = "MATCH_FOUND"`.

---

## 6. Firebase Services

* **Authentication**: Google Provider enabled via Firebase Auth.
* **Cloud Firestore**: 7 collection schemas protected by `firestore.rules` and indexed by `firestore.indexes.json`. Production security rules and composite indexes are already deployed.
* **Cloud Functions (v2)**: Exported functions in `functions/src/index.ts`:
  1. `healthCheck` (v2 HTTP `onRequest`)
  2. `initializeProfile` (v2 HTTP `onCall`)
  3. `setAdministrator` (v2 HTTP `onCall`)
  4. `onLostItemCreated` (v2 Firestore `onDocumentCreated`)
  5. `onFoundItemCreated` (v2 Firestore `onDocumentCreated`)
  6. `onMatchCreated` (v2 Firestore `onDocumentCreated`)
* **Firebase Storage**: Intentionally **DISABLED**. `storage.rules` denies all client read/write access (`allow read, write: if false;`). Storage uploads are deferred to a future dedicated phase.
* **Firebase Hosting**: Not configured yet.

---

## 7. Firebase Project

* **Firebase Project ID**: `lost-and-found-b2b5c`
* **Configuration File**: [.firebaserc](file:///c:/College%20VIT/semester%205/Cloud%20Computing/cp/.firebaserc)

> [!IMPORTANT]
> Having the project ID in `.firebaserc` does **NOT** grant administrative or deployment permissions. A new developer must be added as a collaborator in the Firebase Console / GCP IAM to deploy functions or manage production state.

---

## 8. Local Development Requirements

### Software Prerequisites
* Git
* Node.js 22 LTS
* npm
* Java Runtime Environment (JRE/JDK 11+) — Required by Firestore Emulator
* Firebase CLI (`firebase-tools` provided via root `npm install`)

### Setup Instructions

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd cp
   ```
2. Install root and functions dependencies:
   ```bash
   npm install
   npm --prefix functions install
   ```
3. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```
4. Configure local emulator mode in `.env`:
   ```env
   VITE_USE_FIREBASE_EMULATORS=true
   ```
5. Run TypeScript compilation check:
   ```bash
   npm run typecheck
   ```
6. Run pure matching unit tests:
   ```bash
   node --test functions/test/matching.test.mjs
   ```
7. Run complete emulator integration test suite:
   ```bash
   npm run emulators:check
   ```
8. Start local emulators for interactive development:
   ```bash
   npm run emulators
   ```

---

## 9. Environment Configuration

Public Vite environment variables are documented in [.env.example](file:///c:/College%20VIT/semester%205/Cloud%20Computing/cp/.env.example):

* `VITE_FIREBASE_API_KEY`
* `VITE_FIREBASE_AUTH_DOMAIN`
* `VITE_FIREBASE_PROJECT_ID`
* `VITE_FIREBASE_STORAGE_BUCKET`
* `VITE_FIREBASE_MESSAGING_SENDER_ID`
* `VITE_FIREBASE_APP_ID`
* `VITE_USE_FIREBASE_EMULATORS`

When `VITE_USE_FIREBASE_EMULATORS=true`, the client automatically routes Auth, Firestore, and Functions requests to local emulator ports (9099, 8083, 5001).

---

## 10. Production Status

| Component | Status | Details |
| --- | --- | --- |
| **Firestore Security Rules** | **DEPLOYED** | Live on project `lost-and-found-b2b5c` |
| **Firestore Composite Indexes** | **DEPLOYED** | Live on project `lost-and-found-b2b5c` |
| **Cloud Functions** | **NOT DEPLOYED** | Requires upgrading project billing to Blaze plan in Firebase Console |
| **Storage Rules** | **INTENTIONALLY DISABLED** | Rules block all access (`allow read, write: if false;`) |
| **Hosting** | **NOT CONFIGURED** | Deferred to frontend phase |

---

## 11. Remaining Deployment Work

To complete production deployment when authorized:

1. Upgrade Firebase project `lost-and-found-b2b5c` to the **Blaze (pay-as-you-go)** plan in the Firebase Console (required for 2nd-gen Cloud Functions Cloud Build / Artifact Registry APIs).
2. Deploy Cloud Functions:
   ```bash
   npx firebase deploy --only functions
   ```
3. Verify function deployment and HTTP endpoint:
   ```bash
   curl https://us-central1-lost-and-found-b2b5c.cloudfunctions.net/healthCheck
   ```
4. Perform post-deployment initial admin bootstrap.
5. Storage remains locked down until binary file upload support is implemented.

*Note: Upgrading project billing is a project-owner decision.*

---

## 12. Admin Security & First-Admin Bootstrap

* **Authorization Source**: Custom claim `admin: true` in the user's Firebase Auth token (`request.auth.token.admin == true`).
* **Display Field**: The `role` field in `users/{uid}` Firestore document is a display label only and cannot authorize requests.
* **Callable Guard**: `setAdministrator` requires caller `request.auth.token.admin == true`.
* **First-Admin Bootstrap Procedure**: Because no admin exists initially in production, the first administrator must be bootstrapped via a one-time script using `firebase-admin` with project service account credentials:
  ```javascript
  import { initializeApp } from "firebase-admin/app";
  import { getAuth } from "firebase-admin/auth";
  
  initializeApp();
  await getAuth().setCustomUserClaims(FIRST_ADMIN_UID, { admin: true });
  ```

> [!CAUTION]
> Never commit service account credentials, private keys, or `.env` files to Git.

---

## 13. Test Status

* **Typecheck (`npm run typecheck`)**: **PASS** (0 errors)
* **Build (`npm run build`)**: **PASS** (0 errors)
* **Matching Unit Tests (`node --test functions/test/matching.test.mjs`)**: **43/43 PASS**
* **Emulator Integration Test Suite (`npm run emulators:check`)**: **144/144 PASS**
  * `health-check.emulator.mjs`: 1/1 Pass
  * `auth-emulator.integration.mjs`: 4/4 Pass
  * `phase3-firestore.emulator.mjs`: 122/122 Pass
  * `matching-trigger.emulator.mjs`: 9/9 Pass
  * `notification-trigger.emulator.mjs`: 8/8 Pass
* **Total Automated Tests**: **187/187 PASSING**

---

## 14. Git Workflow For New Developer

When working on this repository:

```bash
# 1. Fetch latest changes
git pull origin main

# 2. Make code changes and verify locally
npm run typecheck
node --test functions/test/matching.test.mjs
npm run emulators:check

# 3. Check modified files
git status --short
git diff

# 4. Stage specific files (DO NOT use git add . blindly)
git add client/src/components/MyComponent.tsx

# 5. Commit with descriptive message
git commit -m "feat(ui): add item list component"

# 6. Push to remote
git push origin main
```

**Files NEVER to commit**:
* `.env`, `.env.local`, `.env.*` (except `.env.example`)
* `serviceAccountKey.json`, `*-service-account.json`, `*.pem`
* `node_modules/`, `functions/lib/`
* `firebase-debug.log`, `firestore-debug.log`

---

## 15. Phase 5 Starting Point

The next developer should begin **Phase 5 — Frontend UI Development & Firebase Integration**.

### Recommended Starting Order:
1. **Audit Client Layer**: Review `client/src/firebase.ts`, `client/src/authService.ts`, and `client/src/services/firestore/`.
2. **Define Application Structure**: Set up Vite/React routing, global layout, and navigation shell.
3. **Authentication UI**: Build Google Sign-In button, auth state listener hook, and profile loading screen using `authService.ts`.
4. **Dashboard**: Build user dashboard showing personal lost/found items and unread notification counts.
5. **Lost Item UI**: Report lost item form, lost item list/detail views using `client/src/services/firestore/lostItems.ts`.
6. **Found Item UI**: Report found item form, found item list/detail views using `client/src/services/firestore/foundItems.ts`.
7. **Matches UI**: View potential matches (filtered by user ownership/finder role) using `matches.ts`.
8. **Notifications UI**: Real-time notification feed, mark-as-read toggles using `notifications.ts`.
9. **Claims UI**: Claim submission form, claim status tracker, and admin review interface using `claims.ts`.
10. **Admin UI**: Administrative user management, system audit logs (`adminLogs.ts`), and claim decision management.
11. **Integration Verification**: Run frontend tests against local emulators (`VITE_USE_FIREBASE_EMULATORS=true`).

---

## Private chat and consent-based calls - 2026-12-01

Implemented Messages & contact at /messages. Claim approval atomically creates conversations/{claimId} for the claimant/owner and finder. Only those participants can read the conversation and messages; unrelated admins have no application access. Return confirmation closes sending and contact lookup while retaining read-only history (UI shows latest 100 messages). Firebase project operators with privileged server access are outside this rule boundary; this is not end-to-end encryption.

Optional phone preferences live separately in privateContacts/{uid}; sharing defaults off and is opt-in for all of the user's approved claims. Each Call action checks current consent and claim/report status on the server and opens the device dialer. Phone numbers are not OTP verified, calls are not in-app VoIP, and revocation cannot erase numbers already saved by recipients. No phone is added to public profiles.

Server callables: saveContactPreferences, getChatContact, sendChatMessage, syncMyConversations in [chat.ts](functions/src/chat.ts). Direct client writes are denied. Messages have authenticated sender IDs, a 2000-character limit, retry-safe IDs, and a one-second per-user/per-conversation send limit. Existing linked approved claims are backfilled on the messages page; unlinked legacy claims require existing admin linking first. The backfill scans a user's claims/found reports and should be replaced by a bounded migration if volumes become large.

Validation: TypeScript and frontend production build passed. Disposable demo-private-chat emulator run passed 39 chat/access/contact assertions, 48 claim lifecycle assertions and 133 Firestore rules checks (exit 0). git diff --check passed. Existing Vite configuration and bundle-size warnings remain. Browser interaction and real device dialing were not exercised in this update. No production deployment performed. Frontend, Functions and Firestore rules must be released together.

## Optional administrator involvement - 2026-12-01

New lost reports choose reviewMode admin (default) or finder. The choice is immutable after creation; existing reports without the field keep administrator review. The server copies the mode and actual finder UID onto submitted claims, ignoring client-supplied reviewer values. Finder-mode claim decisions and return confirmation are restricted to that finder; self-review and unrelated admins are denied. Approval retains identity/ownership checkboxes and a verification note. The My Claims page includes a finder review queue with proof, approve/reject/request-more-proof and explicit handover confirmation.

Either participant can report a dispute (minimum 20 characters). The server records the reason/reporter/time and transfers decisions to an administrator. Rejected or more-proof claims reopen pending; approved claims keep their reservation. Completed returns cannot be disputed through this workflow. Admin queues exclude undisputed finder claims. This limits claim decisions; it does not remove existing administrator read access or general report-management privileges. Chat still becomes available only after approval, and closes after return. No automatic identity verification is implied.

Validation: 26 finder-review assertions, 48 existing claim assertions, 39 chat assertions and 133 Firestore rule checks passed in disposable emulators (exit 0). TypeScript, frontend production build and diff whitespace checks passed. Existing Vite/bundle warnings remain. No deployment performed. Release frontend, Functions and Firestore rules together.

## Local emulator persistence fix - 2026-12-02

Use npm run emulators (scripts/emulators.mjs) for interactive development. It imports emulator-data, exports every 60 seconds after readiness, and requests export-on-exit on normal Ctrl+C shutdown. npm run emulators:save explicitly exports the running environment. Earlier direct starts imported an October 7 snapshot without export-on-exit, so newer in-memory accounts/reports were lost on process termination. The separate .firebase/watch-photo-20261201 backup is retained, not automatically restored. Hard shutdowns can still lose changes since the last successful export. Do not use this development runner for disposable integration tests; keep emulators:exec test commands separate.
