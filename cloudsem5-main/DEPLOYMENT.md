# Deployment, operation and recovery

## Approval boundary

Local preparation is authorized. Public deployment, billing changes, production writes and live provider tests require explicit user approval. No production deployment is implied by a successful build.

## Configuration and prerequisites

1. Select the intended Firebase project. Check `firebase projects:list` and `firebase use`; do not assume a sample/demo project is production. Authenticate using `firebase login`.
2. Register/check its Web App. Copy `client/.env.production.example` to ignored `client/.env.production.local`. Fill the public `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`; set `VITE_USE_FIREBASE_EMULATORS=false`. Compare project IDs before deploying.
3. Enable Google provider in Firebase Authentication, configure support email and authorized deployed domains. Test actual Google OAuth after deployment. Local synthetic emulator credentials do not verify this.
4. Confirm Firestore is created in the intended location and billing supports the deployed Cloud Functions and secret access. Review Firebase/Google Cloud and Cloudinary budgets/quotas. Do not activate billing without approval. Alerts are not hard spending caps.
5. Set `CLOUDINARY_CLOUD_NAME` in `functions/.env.<project-id>` (never commit secrets). Set Firebase secrets interactively:

```sh
firebase functions:secrets:set CLOUDINARY_API_KEY --project <project-id>
firebase functions:secrets:set CLOUDINARY_API_SECRET --project <project-id>
```

6. Bootstrap the first administrator through a trusted Admin SDK operator: set the Auth custom claim `admin: true`, ensure the user is enabled, and create `adminAccess/<uid>` with `active: true`. Keep profile role consistent for display. Never grant roles through client profile edits. Existing custom-claim administrators without markers remain compatible; initialize markers for them during rollout. Use the application callable for subsequent managed role changes.
7. Review `firestore.rules`, `firestore.indexes.json` and Storage deny rules. New access/quota/asset/operation documents are server-only; do not loosen them to fix a failing client call.

## Build and deploy after approval

```sh
npm test
npm run typecheck
npm --prefix client run build
firebase deploy --only firestore:rules,firestore:indexes,storage --project <project-id>
firebase deploy --only functions --project <project-id>
firebase deploy --only hosting --project <project-id>
```

Deploy matching rules and functions in a controlled window. New maintenance/revocation protections depend on both rules and backend code. Wait for required indexes to finish building before acceptance testing. Hosting serves `client/dist`, rewrites application routes to `index.html`, caches hashed assets for a year and revalidates the HTML. Hosting predeploy rebuilds in guarded production mode.

Production must not contain an emulator build. A `build:emulator` artifact is only for local testing. Build guards prevent both localhost-backed production builds and accidental live-data Vite development.

## Post-deployment checklist

- Verify the deployed hostname and Firebase project identifiers.
- Open `/lost`, `/messages` and `/admin` directly and refresh; verify SPA routing.
- Use real Google login for two approved test accounts; check profile creation and student/admin access.
- Run the report ? match ? evidence ? review ? chat/contact ? dispute ? reapproval ? return flow using designated test data.
- Verify unread/read notifications and that revoked admins are denied by both rules and callables.
- With approval, upload one non-sensitive image, fetch its delivery URL, inspect registry metadata and provider asset; distinguish successful upload from successful display.
- Verify no network requests target localhost and inspect function errors and costs.
- Record actual results in PROJECT_HANDOFF.md. Do not declare production ready before these pass.

## Interrupted role operation recovery

Managed changes use `roleOperations/current` to serialize operations and `adminAccess/<uid>` to deny access before changing Auth. Successful operations update claims/profile/marker and create an audit entry. A failure deliberately retains the pending intent and denies target access because Auth may already have changed.

A trusted operator must inspect that intent, the target's current Auth claims/enabled status, and access markers. Preserve at least one active administrator. Finish the intended change or restore the approved prior role consistently in Auth, profile and marker; record the recovery, then set `pending:false`. Do not clear the lock first or delete revocation markers blindly. Direct console changes bypass managed concurrency; update the marker immediately when disabling/revoking an administrator. Cached frontend UI can remain visible temporarily; backend access is authoritative.

## Safe media cleanup

No cleanup is scheduled. Default command only identifies candidates:

```sh
# Explicit project and trusted credentials/environment are required.
node scripts/cleanup-media.mjs
```

Set `GCLOUD_PROJECT` explicitly. Never point emulator tests at production. Dry run reports only candidate IDs; no deletion. Only new registry-backed assets with a confirmed URL, age at least 24 hours and zero references qualify. Archived/returned reports and claim proof images count as references. Uncertain/unfinished uploads require provider reconciliation and are never automatically deleted.

After reviewing a specific candidate and obtaining approval for production deletion, supply its UUID:

```sh
node scripts/cleanup-media.mjs <single-asset-uuid>
```

The operator environment needs the three CLOUDINARY_ server values. Do not paste them in command history. This locks `mediaMaintenance/current`, checks all references, deletes one asset and unlocks after confirmed provider success. Application rules and claim/upload callables block writes that could introduce references during maintenance. Do not perform concurrent Admin SDK/console data writes. A provider timeout leaves maintenance locked and the asset marked deleting: inspect that exact public ID, reconcile the outcome, then unlock. Never blindly unlock and retry a possibly completed deletion. The deployed rules/functions must include this maintenance guard before using cleanup.

## Recovery and rollback

Retain the previous known working source/build and take an approved Firestore backup before production migrations. No destructive migration is required by this work. Firebase Hosting release history can restore a prior frontend release; verify API compatibility first. Redeploy known-good backend/rules from a reviewed checkout if required, preserving the newer security controls and data schema. Do not use Git reset on the user's dirty working tree.

Local emulator exports are not production backups. Preserve `emulator-data` and `.firebase/watch-photo-20261201`. Use isolated demo projects for tests; never import/export tests over saved demos.

---

## Vercel Frontend Deployment (Firebase Spark Plan)

Use [client/vercel.json](client/vercel.json) to deploy only the React + Vite frontend on the Vercel Hobby plan without modifying `firebase.json`:

- **Framework Preset**: `Vite`
- **Root Directory**: `client`
- **Install Command**: `npm install`
- **Build Command**: `npm run build` (`tsc -b && vite build`)
- **Output Directory**: `dist`
- **Node.js Version**: `22.x`
- **SPA Routing**: Rewrites `/(.*)` to `/index.html`

### Required Vercel Environment Variables (Public `VITE_` Only)
Set these in **Vercel Project Settings -> Environment Variables** using your Firebase Web App config (never add `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, or Firebase Admin SDK keys):

- `VITE_USE_FIREBASE_EMULATORS=false`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

### Firebase Spark Compatibility & Backend Limitations
- **Works directly on Spark**: Google Sign-In (`firebase/auth`) and direct Firestore operations (`lostItems`, `foundItems`, `browse`, reading `matches`/`claims`/`notifications`/`conversations`, marking notifications read, and proof resubmission) once `firestore.rules` and `firestore.indexes.json` are deployed (`firebase deploy --only firestore:rules,firestore:indexes --project <project-id>`).
- **Requires a deployed backend (unavailable on Spark without Cloud Functions)**: `initializeProfile` (note: `AuthContext` blocks the signed-in UI until `initializeProfile` succeeds), `uploadReportImage` (Cloudinary), `submitClaim`, `reviewItemClaim`, `confirmItemReturn`, `reportClaimDispute`, `syncMyConversations`, `saveContactPreferences`, `getChatContact`, `sendChatMessage`, and `setAdministrator`.
- **Requires Firestore event triggers (not directly replaceable by Vercel Serverless Functions)**: `onLostItemCreated`, `onLostItemUpdated`, `onFoundItemCreated`, `onFoundItemUpdated`, `onMatchCreated`, and `onClaimReviewNeeded`.
- **Authorized Domain**: Add your `*.vercel.app` domain under **Firebase Console -> Authentication -> Settings -> Authorized domains**.
