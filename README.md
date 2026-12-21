# Hinkah · حنكة

A campus places and reviews web app for Umm Al-Qura University students: find restaurants, cafés and services, compare ratings on a 1–5 scale, read first-hand reviews and share your own.

Final project for **HCI 2011 — User Interface Design** (Phases 1–4).

| | |
|---|---|
| Live app | https://hinkah.vercel.app |
| Live monitoring dashboard | https://hinkah.vercel.app/monitoring (admin accounts only) |
| In-app SUS questionnaire | https://hinkah.vercel.app/sus |
| Figma design | https://www.figma.com/design/XJUUp5Qc2sjp82UNvYXER8/ |

## Features

- **Discover:** search, categories, branch and minimum-rating filters (All, 3+, 4+, 5), place details with location inside campus.
- **Rate in three steps:** score 1–5, then optional tags, comment and photos, then a review step before sending; a progress bar shows "Step n of 3".
- **Feedback on every action:** success screen and toasts after sending, deleting, favouriting, reporting and replying; an accessible confirmation dialog before any delete.
- **Usual places first (context-aware):** places a student opens at least twice appear at the top of Home; counts stay on the device and can be cleared.
- **Suggest a place:** three-step form, moderated before publication.
- **Use it without an account:** guests rate places with a private per-device guest key (`submit_guest_review`); signing in or registering moves those reviews into the account under its name. No e-mail verification step.
- **Adaptive UX:** after repeated errors or a 15-second hesitation on a field, the form simplifies itself and contrast is raised once per visit; both are announced to screen readers and reversible.
- **Accessibility:** right-to-left Arabic layout, high-contrast mode, password show/hide, `aria-live`, `aria-invalid`, `aria-current`.
- **Post-launch monitoring (live):** task completion, time on task, drop-off screens, rolling SUS, repeated errors, hesitation alerts, feedback sentiment and adaptive-UI activations, streamed from Cloud Firestore.

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 19, TypeScript, Vite, Tailwind CSS, lucide-react |
| Identity | Firebase Authentication (e-mail/password and anonymous guests) |
| UX telemetry and monitoring | **Cloud Firestore** (`uxEvents`, `taskRuns`, `feedback`, `susResponses`) with real-time `onSnapshot` |
| Places, reviews, moderation | Supabase PostgreSQL with row-level security, accepting Firebase ID tokens |
| Hosting | Vercel |

## Project structure

```
src/
  pages/          one file per screen (Home, Explore, PlaceDetails, Rate, AddPlace, Account, Admin, Sus, Monitoring, Auth)
  components/     AppShell (header, menu, bottom navigation), QuickFeedback, LevelBadge, ErrorBoundary
  lib/
    analytics.ts  Firestore telemetry: screen views, task runs, friction, feedback, SUS
    useAdaptiveUx.ts  hesitation and repeated-error detection, simplified form
    firebase.ts   Firebase app, Auth and Firestore
    auth.ts       guest sessions and profile linking
    database.ts   Supabase reads and writes
  ui.tsx          shared components (buttons, cards, fields, rating badge)
firestore.rules   Firestore security rules (create-only telemetry, admin-only reads)
supabase/migrations/  database schema, policies and the Firebase token bridge
```

## Firestore data model

All telemetry is **privacy-minimised**: no names, e-mail addresses, user ids, typed text or passwords. A random per-tab session code links one visit's events.

| Collection | One document per | Fields |
|---|---|---|
| `uxEvents` | screen view, validation error, hesitation or adaptive trigger | `type`, `screen`, `taskId`, `fieldKey`, `errorCount`, `reason`, `dwellMs`, `mode`, `trigger`, `enabled` |
| `taskRuns` | finished or abandoned task | `taskId` (`find_place`, `review`, `place_suggestion`), `success`, `durationMs`, `errors`, `exitScreen` |
| `feedback` | in-app rating after a task | `taskId`, `ease` (1–5), `sentiment` |
| `susResponses` | SUS questionnaire | `answers` (10 × 1–5), `score` (0–100), `participant` code |
| `admins/{uid}` | admin account (added by hand in the console) | any field |

Every document also has `sessionId` and a server `createdAt`. `firestore.rules` lets anyone **create** a schema-checked document, never edit or delete one, and lets only accounts listed in `admins` read them.

## Run locally

```bash
npm ci
cp .env.example .env   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

`npm run build` type-checks and builds for production; `npm run lint` runs Oxlint.

## Backend setup

1. **Firebase Console → Authentication → Sign-in method:** enable *Email/Password* and *Anonymous*.
2. **Firestore → Rules:** paste `firestore.rules` and publish (or `firebase deploy --only firestore:rules`).
3. **Firestore → Data:** create collection `admins` with a document whose ID is the admin's Firebase UID (shown on `/monitoring` when access is denied).
4. **Supabase → SQL Editor:** apply the files in `supabase/migrations/` in order. `202612180001_guest_and_unverified_access.sql` enables guest and unverified accounts while keeping admin rights for the verified owner accounts only.
5. **Vercel:** set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. `vercel.json` routes every path to the single-page app.

The browser uses only public keys: the Firebase web config and the Supabase anonymous key. Never put a service-role key in a `VITE_` variable.

## Phase 4 changes

- Rating filters corrected from 6+/8+ to All, 3+, 4+, 5 so every rating in the app uses the same 1–5 scale.
- Password show/hide control; Home brand title and subtitle; filled background on the active navigation item; branch name corrected to العابدية.
- Guest use and no e-mail verification, after testers reported the verification and reset e-mails as a barrier.
- Live Firestore monitoring dashboard, in-app SUS questionnaire and post-task feedback.
- Final review: three-step rating with progress, toast confirmations, delete confirmation dialog and the "usual places" section on Home.

## AI disclosure

AI assistants (Claude by Anthropic) supported planning, coding, debugging and review. Every change was checked against the requirements and verified with a production build.
