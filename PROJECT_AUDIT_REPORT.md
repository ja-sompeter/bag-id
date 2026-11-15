# BAG ID — Full Project Audit & Development Status Report

**Audit date:** 14 November 2026  
**Repository:** https://github.com/ja-sompeter/bag-id  
**Branch:** `main` (clean, equal to `origin/main`)  
**Commit audited:** `7dda7a96c13b293ef8486e433b7173739507cca2`  
**Local runtime:** Windows, system Node `v18.14.0` (below the project's `>=20.9.0` engine); all checks below were run with the project's portable Node `v22.23.5`.  
**Backend state during audit:** no `.env.local`, no Supabase project connected, migrations not applied.

> **Post-audit update (15 November 2026):** the repository has since been connected to a Supabase project with a publishable key, and targeted fixes were made: publishable-key env support, terminal revocation (action + database trigger), storage cleanup on replace/remove/account deletion, CSV formula neutralization, safer redirects, and hidden luggage type when details are disabled. The database itself is still empty, so the runtime findings below remain valid. See `SUPABASE_SETUP.md`, `DATABASE_SCHEMA.md` and `SECURITY_AUDIT.md` for the current state. The audit snapshot below describes the code at commit `7dda7a9`.

## Scope and method

This audit inspected the actual repository, not the intended product. It combined:

- Full source review of routes, server actions, shared libraries, API handlers and middleware.
- Static review of all three SQL migrations, including RLS policies, grants, triggers and functions.
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm audit`, and direct repository state checks.
- HTTP probes against a running production build/dev server for public routes, protected routes and APIs.
- Rendered UI inspection at 1440×900 and 390×844, plus DOM checks for headings, labels, alt text and anchors.
- Logic-level tests of token generation, activation-code normalization/hashing, IP hashing and CSV serialization.

No application code, schema or configuration was changed during this audit. Only this report was added.

**Hard limit:** because Supabase credentials do not exist in this workspace, no database-backed flow could be executed. Anything that requires registration, login, RLS, storage, email delivery or admin data is marked **NOT TESTED**, not "working". Compilation is not evidence that those flows work.

---

## 1. Executive Summary

BAG ID is a well-structured, high-fidelity **pre-MVP prototype**. The application code for the complete product loop exists: public landing site, Supabase authentication, dashboard, NFC activation, public luggage profiles, lost mode, finder contact inbox, admin inventory and a production NFC-writer API. The codebase is clean, consistent and builds without errors.

It is **not a functional MVP in this workspace**, because the backend has never been connected. There is no `.env.local`, no Supabase project and no applied migration. The login screen explicitly reports that Supabase is not configured. Every core user flow (register → activate → public profile → contact → inbox → admin) is therefore unproven.

What is proven:

- TypeScript, ESLint and the production build all pass.
- Public pages return 200; unknown public tokens return 404; protected pages redirect to login; admin and production APIs reject anonymous callers.
- Security headers (nosniff, referrer policy, frame denial, permissions policy) are present.
- Token generation produces 14-character, 81-bit random identifiers; activation codes normalize and hash consistently; CSV escaping is correct.
- The landing and login pages render cleanly on desktop and mobile with no browser console errors.
- The schema and RLS design are substantially better than typical prototypes: anon has no table grants, owners are scoped by `auth.uid()`, public data is exposed only through a filtering function, activation codes are hashed and cleared, and the service-role key is server-only.

What is not proven, and must not be described as working:

- Registration, login, logout, email confirmation, password reset and session persistence.
- Tag activation, one-time-code enforcement and ownership checks against a real database.
- Public profile rendering and privacy toggles against real data.
- Lost mode, contact submission, message storage, inbox and email notifications.
- Admin generation/export, production logs and CSV output from real data.
- RLS behaviour at runtime and with two accounts.

The most serious confirmed issues are:

1. **No configured backend** — the product cannot be used at all until Supabase is connected and migrated.
2. **Uploaded images are never deleted** on replace, removal or account deletion, and the storage bucket is public; deleted users' photos remain fetchable by URL.
3. **`NEXT_PUBLIC_SITE_URL` silently falls back to `http://localhost:3000`**; this was observed redirecting auth callbacks to the wrong origin and generating a localhost sitemap URL.
4. **A revoked tag can be reactivated through a crafted server-action request**, despite the UI promising revocation is permanent; this defeats admin revocation.
5. **Spreadsheet formula injection is possible in the admin CSV export** through a user-controlled full name.
6. **No automated tests and no CI** for a product whose core value is security-sensitive ownership and privacy.

**Verdict:** prototype, not a functional MVP, and definitely not production-ready. The distance to a credible MVP is mostly integration and verification work, not new features — but that work is mandatory and currently unstarted.

---

## 2. Project Architecture

### Technology stack

| Layer | Technology | Version / notes |
|---|---|---|
| Framework | Next.js App Router | 15.5.29, React Server Components |
| UI | React | 19.3.1 |
| Language | TypeScript | 5.9.3, `tsc --noEmit` passes |
| Styling | Tailwind CSS | 3.4.19, custom design tokens, no component library |
| Icons | lucide-react | 0.460.0 |
| Validation | Zod | 3.25.76 |
| Database | Supabase Postgres | schema, RLS, functions and triggers in `supabase/migrations/` |
| Auth | Supabase Auth | cookie-based sessions via `@supabase/ssr` 0.7 |
| Storage | Supabase Storage | public `media` bucket, 5 MB limit, JPEG/PNG/WebP |
| Email | Resend REST API | optional; direct `fetch`, no SDK |
| Hosting target | Vercel | documented in README; no `vercel.json` |
| Package manager | npm | `package-lock.json` committed |

### Frontend architecture

- `app/` uses the App Router with route groups: `(auth)` for login/register/forgot/reset, `dashboard/` for the authenticated area, `admin/` for operations, `b/[token]/` for public profiles.
- Server Components perform reads directly through the cookie-bound Supabase client, so RLS applies to every user query.
- Client Components are limited to interactive forms: `components/auth-forms.tsx`, `profile-editor.tsx`, `image-upload.tsx`, `generate-tags.tsx`, `confirm-action-button.tsx`, `toggle.tsx`, `submit-button.tsx`.
- Mutations use React Server Actions (`app/actions/*.ts`) with `useActionState` for field errors and success messages.
- The design system is centralized in `components/ui.tsx` (buttons, inputs, alerts, cards, stats, status badges) and Tailwind tokens in `tailwind.config.ts` / `app/globals.css`.
- Copy is centralized in `lib/i18n.ts`, but only English is implemented.

### Backend architecture

- Server Actions handle auth, luggage/profile editing, lost mode, tag status, image upload/removal, contact submission, account changes and admin actions.
- Four Route Handlers exist:
  - `GET /auth/callback` — Supabase PKCE code exchange.
  - `GET /auth/confirm` — token-hash email confirmation/recovery.
  - `POST /api/admin/tags` — batch generation, returns a one-time CSV.
  - `GET /api/admin/tags/export` — inventory CSV.
  - `GET|POST /api/production/tags` — shared-key NFC writer API (excluded from middleware).
- `middleware.ts` refreshes the Supabase session, protects `/dashboard` and `/admin`, and redirects signed-in users away from `/login` and `/register`.
- Authorization is layered: middleware for coarse redirects, `requireUser`/`requireAdmin` in pages/actions, RLS for row ownership, and service-role checks inside cross-user operations.
- Cross-user operations that RLS cannot express (activation, contact insert, admin writes) run through `SECURITY DEFINER` SQL functions or the service-role client, always on the server.

### Data flow

1. A physical tag carries `https://<site>/b/<14-char-token>`.
2. `app/b/[token]/page.tsx` calls the `get_public_profile(token)` SQL function through the anon client. The function returns only published fields, or a neutral status for inactive/revoked/orphaned tags.
3. Finder contact goes through `submitContactAction` → service-role RPC `submit_contact_message`, which validates, rate-limits, stores the message and returns owner metadata for optional email notification.
4. Activation goes through `activateTagAction` → service-role RPC `activate_tag`, which locks the tag row, checks status and expiry, claims it, creates the luggage profile and default privacy settings, and clears the code hash.
5. Dashboard and admin reads use RLS-scoped or service-role queries respectively.

### External integrations

| Integration | Required? | Purpose | Failure behaviour |
|---|---|---|---|
| Supabase | Yes | Postgres, Auth, Storage | App shows setup errors; no core flow works |
| Resend | No | Email notification to owner on new message | Message still stored; notification failures are logged and swallowed |
| Production NFC writer | No | Local hardware reads unassigned tags and records write/verify/lock logs | 401 without key; 503-like behaviour via 401 when key missing |
| Vercel | Deployment target | Hosting | No deployment configuration committed |

### Environment variables

| Variable | Exposure | Required | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Yes | RLS-protected browser/server key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Yes for activation/contact/admin | Bypasses RLS in controlled server paths |
| `NEXT_PUBLIC_SITE_URL` | Public | Yes in production | NFC URLs, auth redirects, CSV/sitemap links |
| `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | Public | No | Defaults to `media` |
| `RESEND_API_KEY` | Server only | No | Enables owner email notifications |
| `NOTIFICATION_FROM_EMAIL` | Server only | No | Verified Resend sender |
| `PRODUCTION_API_KEY` | Server only | No | NFC writer shared secret, minimum 16 characters |
| `CONTACT_IP_SALT` | Server only | Recommended | Salt for contact IP hashes; falls back to `bagid-local-salt` |

Only `.env.example` exists; there is no `.env.local`. No secret values are committed or reproduced in this report.

### Git state

- Branch `main`, clean, tracking `origin/main`.
- One commit: `Initial commit: BAG ID project setup`.
- Remote: `https://github.com/ja-sompeter/bag-id.git`.
- 96 tracked files. `.tools/` (portable Node and GitHub CLI) and build artifacts are untracked/ignored.

---

## 3. Repository Structure

```
app/
  (auth)/                 login, register, forgot-password, reset-password
  actions/                auth, tags, contact, account, admin server actions
  admin/                  overview and tag inventory
  api/                    admin batch/export, production NFC writer
  auth/                   callback and token-hash confirm handlers
  b/[token]/              public luggage profile
  dashboard/              overview, activate, messages, settings, tag editor
  privacy/, terms/        legal pages
  layout.tsx, page.tsx    root shell and landing page
components/               UI system, forms, profile editor, tag card, landing visual
lib/                      env, auth, validation, tokens, storage, rate limit, CSV, i18n
supabase/migrations/      schema, functions, RLS/grants/storage policies
scripts/seed-demo.mjs     optional demo data (service role)
.github/                  issue templates, PR template
README.md                 setup, schema, deployment, limitations
```

Important files:

| File | Responsibility |
|---|---|
| `middleware.ts` | Session refresh; route protection; auth-page redirects |
| `lib/env.ts` | Environment access and configuration guards |
| `lib/auth.ts` | `currentUser`, `requireUser`, `isAdmin`, `requireAdmin` |
| `lib/validation.ts` | All Zod input schemas |
| `lib/tokens.ts` | Token/code generation, normalization, SHA-256 hashing, IP hashing |
| `lib/storage.ts` | Image validation and upload to the user's folder |
| `lib/rate-limit.ts` | In-memory activation limiter (documented shortcut) |
| `lib/notify.ts` | Optional Resend email notification |
| `app/actions/tags.ts` | Activation, profile save, lost mode, tag status, images, inbox |
| `app/actions/account.ts` | Account update, avatar, account deletion |
| `supabase/migrations/*` | Tables, indexes, triggers, functions, RLS, storage policies |
| `app/api/production/tags/route.ts` | Key-protected NFC writer API and production logs |

---

## 4. Implemented Features

### Public website

The landing page is a complete, custom marketing page with hero, three-step explanation, six feature cards, a public-profile preview, privacy section, FAQ using native `<details>`, and a final call to action. Navigation links to `#how-it-works`, `#features` and `#faq`; all anchor targets exist. The page has metadata, Open Graph image, icon, sitemap and robots rules. Legal pages (`/terms`, `/privacy`) are present and specific to the product. Auth pages share a clean card layout and the public shell.

### Authentication

Supabase email/password auth is implemented: registration with name and terms checkbox, login with `next` redirect, logout, forgot-password (always returns a neutral response), reset-password with recovery session, and both PKCE callback and token-hash confirmation routes. Errors are mapped to friendly messages, including unconfirmed email and missing configuration. Middleware refreshes cookies and protects `/dashboard` and `/admin`. `safeNext` restricts redirects to relative paths.

### Dashboard

The dashboard shows greeting, four statistics, tag cards with luggage type/destination and lost toggle, empty state, lost-mode banner, email-configuration notice and inbox link. The tag editor combines account contact fields, luggage details, travel details, privacy toggles, image upload/removal, lost message, deactivate/reactivate, revoke, and a public-profile link. Settings cover name, phone, alternative contact, language preference, avatar, and account deletion with confirmation. Inbox lists messages and supports mark-read/all-read.

### NFC activation

Admin batch generation creates `unassigned` tags with random public tokens, hashed one-time activation codes, a two-year expiry and batch records. Activation accepts a normalized code, rate-limits attempts, and calls `activate_tag`, which locks the row, rejects expired/used codes, claims ownership, creates the luggage profile and default privacy row, and clears the hash. Admin can also manually assign an unassigned tag to an existing user.

### Public profiles and lost mode

`/b/[token]` is dynamic, `noindex`, and reads only through `get_public_profile`. It renders owner identity, contact channels, luggage details, travel details and a contact form according to privacy toggles, with a prominent lost notice and contact-first layout when lost. Inactive/revoked tags show a neutral state; unknown tokens return 404. Travel details can auto-hide after the return date.

### Contact and inbox

The contact form validates name, email and message, hashes the sender IP with a salt, and calls a service-role RPC that enforces 5 messages per IP per 10 minutes and 15 per profile per hour, respects the owner's contact toggle, and stores the message. The owner sees it in the inbox; Resend notification is optional and never blocks storage. Messages can be marked read.

### Admin

Admin overview shows tag/customer counts, lost count, recent production logs and batches. Tag inventory supports search by UUID/token, status changes, manual assignment, batch generation with downloadable CSV of tokens and one-time codes, and inventory CSV export. All admin routes and APIs require an authenticated admin; anonymous probes returned 403.

### Database

Three migrations define seven tables (`profiles`, `production_batches`, `tags`, `luggage_profiles`, `privacy_settings`, `contact_messages`, `production_logs`), two enums, foreign keys, checks, unique indexes, updated-at triggers, a new-user trigger, four functions, full RLS, column-level grants, and storage bucket policies. The application uses these tables directly; there is no mock-data layer. `scripts/seed-demo.mjs` is explicitly optional demo seeding.

> Important: "implemented" above means the code and SQL exist and were inspected. It does not mean any of it ran against a database.

---

## 5. Feature Status Table

Status definitions: **WORKING** = implemented and successfully tested; **PARTIALLY WORKING** = implemented but incomplete or limited; **UI ONLY** = interface exists without connected functionality; **BROKEN** = implementation exists but fails; **NOT IMPLEMENTED** = absent; **NOT TESTED** = insufficient evidence.

| Feature | Status | Evidence | Remaining work |
|---|---|---|---|
| Landing page | WORKING | `/` returned 200; rendered at 1440×900 and 390×844; no console errors; all sections present | None for the page itself |
| Navigation | PARTIALLY WORKING | Desktop links and anchor targets verified; no dead `href="#"`; mobile menu not opened | Exercise mobile menu and keyboard navigation |
| Responsive design | PARTIALLY WORKING | Hero and nav rendered cleanly at 1440 and 390; no page-wide responsive audit | Check every public/dashboard section at 360–430 px |
| How it works section | WORKING | Section `#how-it-works` and three steps render | None |
| Features section | WORKING | Section `#features` and six cards render | None |
| FAQ | PARTIALLY WORKING | Questions/answers render inside native `<details>`; disclosure not toggled | Click each item; verify keyboard/screen-reader behaviour |
| Footer | WORKING | Renders on landing and auth pages with legal/support links | Confirm mailbox/domain ownership |
| Links and buttons (public) | PARTIALLY WORKING | CTAs route to existing pages; anchor targets exist; auth/dashboard destinations not traversed | Full link crawl after backend setup |
| Mobile usability | PARTIALLY WORKING | Hero, buttons and nav visible at 390 px; forms and dashboard not viewed | Test forms, editor and tables on a real phone |
| User registration | NOT TESTED | UI and `registerAction` exist; Supabase unconfigured | Configure Supabase; test email confirmation and duplicate email |
| Login | NOT TESTED | `/login` returns 200 and shows configuration banner; no account exists | Test valid, invalid and unconfirmed credentials |
| Logout | NOT TESTED | `signOutAction` exists | Verify cookie cleared and protected routes redirect |
| Email verification | NOT TESTED | Callback and token-hash routes exist; Supabase email delivery unconfigured | Test confirmation link, expiry and reuse |
| Password reset | NOT TESTED | Forgot/reset pages and actions exist | Test delivery, recovery session, expiry and password change |
| Session persistence | NOT TESTED | Middleware refresh and cookie client implemented | Reload, tab-close, expiry and refresh-token tests |
| Authentication error handling | PARTIALLY WORKING | Missing-config banner verified; friendly branches exist in code | Test wrong password, unconfirmed email, rate limit and network failure |
| Protected routes | WORKING | `/dashboard` and `/admin` returned 307 to `/login?next=…` when signed out | Re-test with expired and valid sessions |
| Dashboard loading | PARTIALLY WORKING | `app/dashboard/loading.tsx` exists; authenticated render not executed | Verify skeleton and slow-query behaviour |
| Displaying user information | NOT TESTED | Profile query and greeting implemented | Test with/without profile row and long names |
| Displaying registered tags | NOT TESTED | Query and `TagCard` implemented | Test 0, 1 and many tags; revoked/inactive/lost states |
| Adding tags (activation) | NOT TESTED | Activation page, action and SQL function implemented | Run full activation flow with real codes |
| Removing tags | PARTIALLY WORKING | Owners can deactivate/revoke; no hard delete (documented intent) | Verify revoked tags cannot be reactivated; clarify retention |
| Editing tags | NOT TESTED | Editor and `updateLuggageAction` implemented | Test all fields, privacy toggles, validation and reload |
| Empty states | PARTIALLY WORKING | Empty dashboard and image states implemented | Render with a new account |
| Loading states | PARTIALLY WORKING | Dashboard skeleton only; no route-level loading for other pages | Add where queries are slow; test |
| Error states | PARTIALLY WORKING | Error boundary, not-found and alert components exist | Force DB/storage failures and verify user-facing messages |
| Unique tag identification | WORKING | 5,000 generated tokens were all unique, 14 alphanumeric chars; DB unique constraint present | None |
| Activation code generation | WORKING | 1,000 generated codes matched `XXXX-XXXX-XX`, excluded `0/1/O/I`; normalization/hash stable | None |
| Activation code validation | NOT TESTED | SQL function checks hash, status and expiry | Execute against Postgres |
| One-time activation | NOT TESTED | Hash nulled on success; row locked | Attempt code reuse after activation |
| Preventing duplicate activation | NOT TESTED | Status filter + row lock + unique index | Concurrent activation attempts with two users |
| Ownership verification | NOT TESTED | `activate_tag` sets `owner_id` from authenticated user; server action uses `requireUser` | Attempt activation while signed out/other account |
| Connecting tag to account | NOT TESTED | Activation inserts luggage + privacy rows | Verify dashboard and public URL after claim |
| Unique public URL | WORKING | `/b/<token>` format confirmed; unknown token returns 404 | Verify generated URL for a real tag |
| Dynamic routing | WORKING | Route responds and renders not-found for invalid tokens | Test valid token and malformed paths |
| Correct public profile | NOT TESTED | `get_public_profile` and page implemented | Test two tags and two owners |
| Editing public profile | NOT TESTED | Editor and save action implemented | Test all fields and validation |
| Saving changes | NOT TESTED | Three table updates implemented | Verify persistence and partial-failure behaviour |
| Displaying updated information | NOT TESTED | Revalidation calls implemented | Reload public page after edits |
| Public profile privacy | PARTIALLY WORKING | Privacy toggles filter fields in SQL; `noindex` set; luggage **type** is exposed even when details are hidden | Test every toggle; hide type when details are off |
| QR code fallback | NOT IMPLEMENTED | No QR generation or display code | Decide whether NFC-only is acceptable |
| Activate lost mode | NOT TESTED | Dashboard toggle and action implemented | Toggle, reload, inspect public page |
| Deactivate lost mode | NOT TESTED | Same action with `isLost=false` | Test recovery flow |
| Public lost status | NOT TESTED | Function returns `lost`, page renders notice | Verify while active, inactive and expired travel |
| Contact owner while lost | NOT TESTED | Contact form rendered when allowed | Submit from public page and check inbox/email |
| Update profile after recovery | NOT TESTED | Same editor path | Verify lost notice disappears everywhere |
| Contact form | NOT TESTED | Public form and server action implemented | Submit valid/invalid/disabled/rate-limited cases |
| Contact validation | PARTIALLY WORKING | Zod bounds plus SQL bounds; not executed | Unit-test schema and integration-test RPC |
| Contact database storage | NOT TESTED | RPC inserts into `contact_messages` | Verify row, RLS visibility and retention |
| Email notifications | PARTIALLY WORKING | Resend path optional; failures do not lose messages | Configure Resend, verify delivery, SPF/DKIM and failure handling |
| Spam protection | PARTIALLY WORKING | 5/IP/10 min, 15/profile/hour, hashed IP | Test spoofed headers, shared IPs and limit boundaries |
| Rate limiting | PARTIALLY WORKING | Contact limits are DB-backed; activation limiter is per-instance memory | Move activation limiter to shared storage if abuse appears |
| Contact privacy | PARTIALLY WORKING | IP hashed; default salt exists if env unset; public bucket retains images | Require a private salt; fix image lifecycle |
| Admin authentication | PARTIALLY WORKING | `requireAdmin`, RLS and API 403s verified anonymously | Test admin and non-admin accounts |
| Creating tags (admin) | NOT TESTED | Batch POST implemented; anonymous request returned 403 | Run as admin and inspect DB/CSV |
| Generating unique URLs | WORKING | Token uniqueness tested; URL builder inspected | Verify with `NEXT_PUBLIC_SITE_URL` set |
| Generating activation codes | WORKING | Format and normalization tested | Verify hash storage and expiry in DB |
| Batch generation | NOT TESTED | Loop inserts tags and returns CSV | Test 1, 100 and partial-failure cases |
| Production logs | NOT TESTED | Writer API and `production_logs` insert implemented | Post write/verify/lock/failure events |
| CSV export | PARTIALLY WORKING | Anonymous request 403; serializer tested for quotes/newlines/BOM; DB export unexecuted | Export real inventory; fix formula injection |
| Tag activation status (admin) | NOT TESTED | Status update action and UI exist | Change statuses and verify public page |
| Admin error handling | PARTIALLY WORKING | Clear JSON errors; partial batch leaves rows and does not reissue codes | Add transaction/idempotency and recovery path |
| Database schema | PARTIALLY WORKING | Seven tables, enums, checks, indexes inspected | Apply migrations to a real Supabase project |
| Primary/foreign keys | PARTIALLY WORKING | Defined with cascade/set-null rules | Verify behaviour on deletion |
| Unique constraints | PARTIALLY WORKING | Token, NFC UID and activation hash unique | Test collisions/concurrency |
| Indexes | PARTIALLY WORKING | Owner, status, batch, token and activation indexes | Confirm query plans at scale |
| Relationships | PARTIALLY WORKING | Tag → luggage → privacy/messages; profiles → tags | Verify orphan handling |
| Row Level Security | PARTIALLY WORKING | RLS enabled, anon grants revoked, owner/admin policies defined | **Runtime test with two accounts is mandatory** |
| Triggers | PARTIALLY WORKING | `updated_at` and new-user profile trigger | Verify signup creates profile and timestamps update |
| Functions | PARTIALLY WORKING | `is_admin`, `get_public_profile`, `submit_contact_message`, `activate_tag` | Execute all paths, including invalid/expired input |
| Real database vs mock | PARTIALLY WORKING | All app paths call Supabase; seed script is optional demo data | Connect and verify no mock fallback exists |
| Test flows A–G | NOT TESTED | Blocked by missing Supabase configuration | Execute after setup (see §8) |

---

## 6. Successful Tests

| Check | Method | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` (Node 22.23.5) | Exit 0 |
| Lint | `npm run lint` | Exit 0 |
| Production build | `npm run build` | Exit 0; 15 pages + 5 route handlers compiled |
| Public routes | HTTP GET `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`, `/robots.txt`, `/sitemap.xml` | All 200 |
| Unknown public token | GET `/b/notarealtag123` | 404 with “This page does not exist” |
| Protected pages | GET `/dashboard`, `/admin` signed out | 307 to `/login?next=%2Fdashboard` / `%2Fadmin` |
| Admin generation API | POST `/api/admin/tags` anonymously | 403 JSON |
| Admin export API | GET `/api/admin/tags/export` anonymously | 403 JSON |
| Production API | GET `/api/production/tags` without key | 401 JSON |
| Security headers | HEAD `/` | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` present |
| Token generation | 5,000 generated tokens | All 14-char alphanumeric; all unique |
| Activation codes | 1,000 generated codes | All match `XXXX-XXXX-XX`; excluded ambiguous characters |
| Code normalization/hash | Variants `ab-cd ef`, `ABCDEF`, `ABCD-EF` | Normalize to `ABCDEF`; hashes equal |
| IP hash salt | Different salts, same IP | Different hashes |
| CSV serialization | Quotes, comma, quote and newline cells | Correct quoting, CRLF, UTF-8 BOM |
| Landing render | 1440×900 and 390×844 screenshots | Clean layout, no console errors; only React DevTools info |
| DOM accessibility basics | Login and landing | One `h1`, `lang=en`, all images have alt, all user fields labeled, no unnamed buttons/links, anchors resolve |
| Git state | `git status` | Clean; `main` equals `origin/main` |

### What these tests do *not* prove

The build compiles code; it does not execute database queries. The token tests exercise only pure functions. The HTTP probes prove route wiring and authorization gates, not business logic. No test signed in, wrote a row, uploaded a file, sent an email or rendered a public profile with real data.

---

## 7. Failed Tests

No functional assertion failed, because **no automated test suite exists** and no database-backed flow could run. The following checks did fail or expose defects:

| Check | Result | Meaning |
|---|---|---|
| `npm audit --omit=dev` | 3 vulnerabilities: 1 moderate (`next` via PostCSS), 2 high (`postcss`, `zod`) | Production dependency gate is not clean |
| Auth callback origin | GET `/auth/callback` on port 52437 redirected to `http://localhost:3000/login?error=config` | `NEXT_PUBLIC_SITE_URL` fallback produces the wrong origin (AUD-03) |
| Generated robots sitemap | `Sitemap: http://localhost:3000/sitemap.xml` while serving on 52437 | Same site-URL fallback; would ship localhost URLs if unset |
| End-to-end flows A–G | Blocked | No Supabase project or `.env.local`; this is an untested failure, not a pass |

`npm audit` full output includes seven moderate dev-only advisories in the ESLint/`minimatch` chain. `npm audit fix --force` proposes Next 16.4.6 and Zod 4.6.7, both breaking upgrades; do not apply blindly.

---

## 8. Untested Features and Flows

All flows below require a real Supabase project with the migrations applied, at least two confirmed users and a configured storage bucket.

| Flow | Steps | Why untested |
|---|---|---|
| A | Register → confirm email → login → dashboard | No Supabase, no SMTP, no account |
| B | Generate tag → enter activation code → tag appears in dashboard | No DB, no admin account, no code |
| C | Open `/b/<token>` → correct profile and privacy | No activated tag |
| D | Edit profile → save → reload public URL | No tag/profile row |
| E | Enable lost mode → public page shows lost notice → disable | No tag/profile row |
| F | Submit contact form → row stored → inbox shows it → email optional | No public profile or DB |
| G | Second account attempts to read/modify first account's data | No accounts; RLS has never executed |

Also untested:

- Email confirmation, recovery and redirect URLs in Supabase.
- RLS at runtime, including admin reads and cross-owner writes.
- Storage upload, public URL access, replacement, removal and deletion behaviour.
- Admin batch generation, CSV download, inventory export and production logs.
- Production writer authentication and duplicate NFC UID handling.
- Mobile menu, all forms, keyboard navigation, focus visibility and screen-reader output.
- Rate-limit boundaries, concurrent activation and partial-failure recovery.
- Any performance or load behaviour.

---

## 9. Bugs and Errors

### AUD-01 — CRITICAL — No configured backend or applied database

- **Affected feature:** every authenticated/database feature.
- **Files:** `.env.local` (absent), `lib/env.ts`, `supabase/migrations/*`.
- **Observed:** only `.env.example` exists; `/login` displays “Supabase is not configured yet”; all database flows are blocked.
- **Cause:** setup was never performed in this workspace; migrations have not been applied to any project.
- **Impact:** the product cannot register, log in, activate, store or display anything. It is a codebase, not a running product.
- **Recommendation:** create a Supabase project, apply the three migrations in order, configure env values, create an admin, and deploy a staging instance.
- **Blocks further development:** **Yes.** Nothing else can be validated until this is done.

### AUD-02 — HIGH — Uploaded media is never deleted and the bucket is public

- **Affected feature:** luggage photos, avatars, account deletion, privacy.
- **Files:** `app/actions/account.ts`, `app/actions/tags.ts`, `lib/storage.ts`, `supabase/migrations/20261114000300_policies.sql`.
- **Observed:** replacing an image uploads a new object; removing an image only nulls `image_url`; account deletion revokes tags and deletes the auth user but never calls `storage.remove`. The `media` bucket is `public = true` with anon read policy.
- **Cause:** no object lifecycle management; the comment in `lib/supabase/admin.ts` claims storage cleanup exists, but no cleanup code does.
- **Impact:** orphaned personal photos remain publicly fetchable forever, including after account deletion. This conflicts with the privacy policy's deletion promise and creates a GDPR/data-retention risk.
- **Recommendation:** delete old objects on replace/remove; enumerate and delete `${userId}/` objects before deleting the account; consider a private bucket with signed URLs for avatars/non-public images, or a documented retention job.
- **Blocks launch:** **Yes**, until retention/deletion is correct and documented.

### AUD-03 — HIGH — Site URL silently defaults to localhost

- **Affected feature:** auth redirects, email links, NFC URLs, CSV exports, sitemap.
- **Files:** `lib/env.ts`, `app/auth/callback/route.ts`, `app/auth/confirm/route.ts`, `app/actions/auth.ts`, `app/robots.ts`.
- **Observed:** `/auth/callback` on port 52437 redirected to `http://localhost:3000/login?error=config`; robots advertised `http://localhost:3000/sitemap.xml`.
- **Cause:** `env.siteUrl` falls back to `http://localhost:3000` when unset, and all redirect/link builders use it unconditionally.
- **Impact:** a production deployment missing this variable sends confirmation/reset links and printed NFC URLs to localhost. It also breaks the auth callback origin.
- **Recommendation:** require `NEXT_PUBLIC_SITE_URL` in production (fail fast at startup), set it to the canonical HTTPS origin, and add the exact callback URLs in Supabase.
- **Blocks launch:** **Yes** if unset; easy to fix.

### AUD-04 — HIGH — Revoked tags can be reactivated by a crafted request

- **Affected feature:** tag revocation, admin moderation.
- **Files:** `app/actions/tags.ts`, `components/profile-editor.tsx`.
- **Observed:** the UI hides controls when `status === "revoked"`, but `setTagStatusAction` accepts `active` for any owned tag. An owner can submit a crafted server-action request and revive a revoked tag. The confirmation text says revocation “cannot be undone.”
- **Cause:** server-side state validation is missing; only the UI enforces the terminal state.
- **Impact:** an owner can undo an admin revocation or self-revocation, so “permanent” revocation is not an enforceable security state. This undermines abuse handling.
- **Recommendation:** reject `revoked → active` in the action and ideally with a DB constraint/trigger; provide an explicit support-only restore path if needed.
- **Blocks launch:** **Yes** for moderation integrity.

### AUD-05 — MEDIUM — Profile save is not atomic

- **Affected feature:** tag editor save.
- **File:** `app/actions/tags.ts` (`updateLuggageAction`).
- **Observed:** profile, luggage and privacy updates are three separate queries. If a later query fails, earlier changes remain, while the user receives “Some changes could not be saved.”
- **Cause:** no transaction/RPC wraps the three tables.
- **Impact:** inconsistent profile state after partial failure; the user cannot tell what was saved.
- **Recommendation:** move the save into one `SECURITY DEFINER`/service-role Postgres function or accept and clearly report per-section failures.
- **Blocks launch:** No, but should be fixed before relying on edits.

### AUD-06 — MEDIUM — Batch generation is not transactional and codes cannot be reissued

- **Affected feature:** admin production batches.
- **File:** `app/api/admin/tags/route.ts`, `app/admin/tags/page.tsx`.
- **Observed:** a batch row is created, then tags are inserted in a loop. On a non-duplicate error, the endpoint returns after some tags exist; the batch stays. Only the code hash is stored, and there is no “regenerate activation code” flow.
- **Cause:** no transaction, idempotency key, or recovery workflow.
- **Impact:** a lost/interrupted CSV can leave physically unusable tags; repeat requests can create duplicate batches. Manual assignment is the only recovery.
- **Recommendation:** generate inside one RPC transaction; return a batch ID and allow authenticated re-download/reissue for unactivated tags; add an idempotency key.
- **Blocks launch:** No, but a serious operational risk.

### AUD-07 — MEDIUM — CSV formula injection in admin export

- **Affected feature:** admin inventory export.
- **Files:** `lib/csv.ts`, `app/api/admin/tags/export/route.ts`.
- **Observed:** `profiles.full_name` is written directly to CSV. `toCsv` quotes commas/quotes/newlines but does not neutralize cells beginning with `=`, `+`, `-`, `@`, tab or carriage return.
- **Cause:** CSV escaping addresses structure, not spreadsheet formulas.
- **Impact:** a malicious customer name can execute a formula when an admin opens the export in Excel/LibreOffice (data exfiltration or command execution depending on the client). Confirmed data path; not exploited during this audit.
- **Recommendation:** prefix risky cells with an apostrophe or space, or reject formula-leading names; add a serializer test.
- **Blocks launch:** No, but fix before admin use at scale.

### AUD-08 — MEDIUM — No audit trail for admin actions

- **Affected feature:** admin status changes and manual assignment.
- **File:** `app/actions/admin.ts`.
- **Observed:** admin actions update tags but write no record of actor, time, old/new status or reason; `production_logs` covers NFC writer events only.
- **Cause:** no admin audit table/action logging.
- **Impact:** abuse or accidental revocation cannot be investigated; no accountability.
- **Recommendation:** append an `admin_audit_log` row for every admin mutation, including actor and before/after state.
- **Blocks launch:** No, required before public operations.

### AUD-09 — MEDIUM — Luggage type leaks when details are hidden

- **Affected feature:** public profile privacy.
- **Files:** `supabase/migrations/20261114000200_functions.sql`, `components/profile-editor.tsx`.
- **Observed:** `get_public_profile` always returns `luggage.type`, even when `show_luggage_details = false`. Brand, colour, size, description and photo are correctly hidden.
- **Cause:** the field is outside the privacy condition.
- **Impact:** minor privacy leak contrary to the toggle's label; luggage name is also always public (needed for identification).
- **Recommendation:** return `type` only when details are enabled, or relabel the toggle to explain what remains visible.
- **Blocks launch:** No.

### AUD-10 — MEDIUM — No CSP or HSTS

- **Affected feature:** browser security hardening.
- **File:** `next.config.ts`.
- **Observed:** nosniff, referrer policy, frame denial and permissions policy are present; no Content-Security-Policy, Strict-Transport-Security, COOP/COEP or explicit cache policy.
- **Cause:** headers list is incomplete.
- **Impact:** reduced defense-in-depth against XSS/clickjacking variants and protocol downgrade; HSTS may be added by the host, but it is not guaranteed by the app.
- **Recommendation:** add a nonce-based CSP compatible with Next.js, HSTS at the edge, and verify headers on the deployed domain.
- **Blocks launch:** No, but expected for production.

### AUD-11 — MEDIUM — Activation rate limit is per instance

- **Affected feature:** activation abuse protection.
- **File:** `lib/rate-limit.ts`, `app/actions/tags.ts`.
- **Observed:** limiter is an in-memory `Map`; resets on deploy/restart and is not shared across serverless instances.
- **Cause:** documented shortcut.
- **Impact:** an attacker can spread attempts across instances; 50-bit codes and expiry still make guessing impractical, so this is abuse control rather than a break.
- **Recommendation:** use a shared store (Upstash/Redis or a Postgres attempt table) if activation abuse appears.
- **Blocks launch:** No.

### AUD-12 — MEDIUM — Contact rate limit trusts `X-Forwarded-For`

- **Affected feature:** contact spam protection.
- **File:** `app/actions/contact.ts`.
- **Observed:** the first `X-Forwarded-For` value is hashed and used for limits. On Vercel this header is normally controlled by the platform; on a self-hosted/proxied deployment it may be spoofable.
- **Cause:** no trusted-proxy configuration or platform-specific client IP source.
- **Impact:** an attacker could bypass per-IP limits or cause other users to be limited by forging headers, depending on hosting.
- **Recommendation:** derive the client IP from a trusted platform header/configuration; document the hosting assumption.
- **Blocks launch:** No if deployed on a trusted proxy; verify.

### AUD-13 — LOW — No self-service data export despite privacy policy

- **Affected feature:** account data rights.
- **Files:** `app/privacy/page.tsx`, `app/dashboard/settings/page.tsx`.
- **Observed:** policy says users can export their data; no export UI or endpoint exists.
- **Cause:** feature not implemented.
- **Impact:** compliance/expectation gap for GDPR access requests.
- **Recommendation:** add a JSON/CSV export of profile, tags, luggage and messages, or change the policy to a manual request process with a stated response time.
- **Blocks launch:** No, but resolve before claiming compliance.

### AUD-14 — LOW — Terms acceptance is validated but not stored

- **Affected feature:** registration/legal evidence.
- **Files:** `lib/validation.ts`, `app/actions/auth.ts`, `supabase/migrations/20261114000100_schema.sql`.
- **Observed:** registration requires the checkbox, but no timestamp/version is persisted.
- **Cause:** no fields for acceptance.
- **Impact:** cannot prove which terms a user accepted.
- **Recommendation:** store `terms_accepted_at` and terms version in profile metadata on signup.
- **Blocks launch:** No, but advisable.

### AUD-15 — LOW — No password change while signed in

- **Affected feature:** account security.
- **Files:** `app/dashboard/settings/page.tsx`, `app/actions/auth.ts`.
- **Observed:** password can only be changed through the email reset flow; settings has no current-password + new-password form.
- **Cause:** not implemented.
- **Impact:** extra friction; users with a compromised email account have no in-app rotation path.
- **Recommendation:** add a re-authenticated password change form.
- **Blocks launch:** No.

### AUD-16 — LOW — Several mutations ignore database errors

- **Affected feature:** lost mode, tag status, image removal, mark-read.
- **File:** `app/actions/tags.ts`.
- **Observed:** `setLostModeAction`, `setTagStatusAction`, `removeLuggageImageAction`, `markMessageReadAction` and `markAllMessagesReadAction` await updates without checking `error`; failures are silent.
- **Cause:** fire-and-forget updates.
- **Impact:** UI may claim or imply success while nothing changed; hard to diagnose.
- **Recommendation:** check errors and return a user-visible failure; log server-side without PII.
- **Blocks launch:** No.

### AUD-17 — LOW — Registration can reveal whether an email exists

- **Affected feature:** registration.
- **File:** `app/actions/auth.ts`.
- **Observed:** Supabase's raw `error.message` is returned on signup failure, unlike the deliberately generic login/forgot-password responses.
- **Cause:** direct error passthrough.
- **Impact:** account enumeration; also exposes technical messages.
- **Recommendation:** map errors to a generic “check your email or log in” response while preserving server logs.
- **Blocks launch:** No.

### AUD-18 — LOW — No pagination on large lists

- **Affected feature:** dashboard tags, admin inventory, inbox, export.
- **Files:** `app/dashboard/page.tsx`, `app/admin/tags/page.tsx`, `app/dashboard/messages/page.tsx`, `app/api/admin/tags/export/route.ts`.
- **Observed:** dashboard/inbox load all rows for the user; admin caps at 100; export caps at 10,000; production API caps at 200.
- **Cause:** MVP-scale queries.
- **Impact:** slow pages and silent truncation at scale; production writer cannot page beyond 200 unassigned tags.
- **Recommendation:** add cursor/offset pagination and document export limits.
- **Blocks launch:** No for early volumes; fix before scale.

### AUD-19 — LOW — Production dependencies have known advisories

- **Affected feature:** supply chain.
- **Files:** `package-lock.json`, `package.json`.
- **Observed:** `npm audit --omit=dev` reports 3 vulnerabilities: `postcss` high (bundled under Next), `next` moderate (via PostCSS), `zod` high (memory exhaustion with oversized constrained collections). No critical.
- **Cause:** pinned ranges resolved to currently advised versions.
- **Impact:** PostCSS issues are build-time and not driven by untrusted runtime CSS here; Zod inputs are length-bounded, reducing practical exposure. Still a security gate failure.
- **Recommendation:** upgrade to patched Next 15/Zod 4 releases when compatible; test the upgrade rather than using `--force`.
- **Blocks launch:** No, but track and patch.

### AUD-20 — LOW — No automated tests, CI, or branch protection

- **Affected feature:** engineering quality.
- **Files:** repository root; `.github/` contains templates only.
- **Observed:** no test files, runner config or workflow; `main` has no required checks.
- **Cause:** project stage.
- **Impact:** regressions in RLS and privacy logic are undetectable; every release depends on manual review.
- **Recommendation:** add unit tests (tokens, validation, CSV), integration tests against a disposable Supabase project (RLS, activation, contact), and a CI workflow with typecheck/lint/build.
- **Blocks launch:** No, but strongly advised before handling real personal data.

### AUD-21 — LOW — Local Node version is below the engine requirement

- **Affected feature:** developer setup.
- **File:** `package.json`.
- **Observed:** system Node is 18.14.0; `engines` requires `>=20.9.0`; all checks used portable Node 22.23.5.
- **Cause:** no `.nvmrc`/Volta pin, and the host default is old.
- **Impact:** `npm install`/build under Node 18 may fail or behave differently; onboarding friction.
- **Recommendation:** add `.nvmrc` (22) and document it; ensure CI/Vercel uses a supported version.
- **Blocks launch:** No.

### AUD-22 — LOW — Placeholder support addresses and domain

- **Affected feature:** legal/support contact.
- **Files:** `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/page.tsx`, `app/dashboard/activate/page.tsx`, `README.md`.
- **Observed:** `hello@bagid.sk` and `privacy@bagid.sk` are used throughout; `bagid.sk` is also the example production domain.
- **Cause:** brand placeholders.
- **Impact:** support/privacy requests may bounce; legal pages may name an unowned domain.
- **Recommendation:** confirm domain and mailboxes before launch, or update addresses.
- **Blocks launch:** **Yes** if the domain/mailboxes are not live.

### AUD-23 — LOW — Service-role module has no `server-only` guard

- **Affected feature:** secret containment.
- **File:** `lib/supabase/admin.ts`.
- **Observed:** the module uses the service-role key but does not import `server-only`; all current importers are server-side.
- **Cause:** convention rather than enforcement.
- **Impact:** a future accidental client import would fail at runtime (the key is not public) but could complicate bundling; no current leak.
- **Recommendation:** add `import "server-only"` and keep the key unprefixed.
- **Blocks launch:** No.

### AUD-24 — LOW (potential) — `safeNext` may allow a backslash open redirect

- **Affected feature:** post-login redirect.
- **File:** `lib/forms.ts`.
- **Observed:** `safeNext` rejects values starting with `//` but accepts `/\evil.example`. Browsers may normalize `\` to `/`, turning the Location into a protocol-relative URL.
- **Cause:** incomplete relative-path validation.
- **Impact:** potential open redirect after login; not confirmed end-to-end because authentication is unavailable.
- **Recommendation:** reject any value containing `\`, control characters, or a scheme; resolve against a fixed origin and compare.
- **Blocks launch:** No, but test and harden.

---

## 10. Security Audit

### Confirmed strengths (by source inspection)

| Area | Finding |
|---|---|
| RLS | Enabled on all seven tables. `anon` has no table grants. Owner policies use `auth.uid()`; admin reads use `is_admin()`. |
| Public exposure | Public pages use only `get_public_profile()`, which filters fields and returns nothing for inactive/revoked tags. No anon query to `luggage_profiles`. |
| Service role | Used only in server actions, route handlers and server components; key is unprefixed and never exposed. |
| Activation | Codes are hashed (SHA-256), only the hash is stored, the row is locked during claim, the code is cleared on success, and it expires after two years. |
| Token entropy | 14 chars from a 57-symbol alphabet ≈ 81 bits; 5,000-sample uniqueness test passed. |
| Auth redirects | Login uses `safeNext`; no absolute URLs are accepted. |
| Input validation | Zod schemas at every form/action boundary, mirrored by SQL length checks for contact messages. |
| SQL injection | Queries use Supabase parameterization; no string-built SQL with user input. |
| XSS | React escapes output; no `dangerouslySetInnerHTML`; user content is rendered as text. |
| API auth | Admin endpoints check session + admin; production endpoint uses length-checked `timingSafeEqual`. |
| Secrets | No `.env.local` or keys in the repository; `.env.example` contains placeholders only. |
| Headers | nosniff, strict-origin referrer, frame denial and permissions policy are set; `poweredByHeader` is off. |
| Logging | Contact failures log codes/messages, not message bodies; Resend logs status only. |

### Confirmed vulnerabilities / defects

1. **Public, never-collected media (HIGH):** see AUD-02. Deleted users' images remain publicly retrievable; replacement/removal leaks storage.
2. **Revocation bypass (HIGH):** see AUD-04. A crafted request can reactivate a revoked tag.
3. **CSV formula injection (MEDIUM):** see AUD-07. User-controlled names are exported without formula neutralization.
4. **Missing CSP/HSTS (MEDIUM):** see AUD-10.
5. **Default contact salt (MEDIUM/LOW):** `CONTACT_IP_SALT` falls back to `bagid-local-salt`; if unset in production, IP hashes are easier to correlate/brute-force. Require it.
6. **Admin actions unaudited (MEDIUM):** see AUD-08.

### Potential risks requiring runtime testing

- **Open redirect via backslash** in `safeNext` (AUD-24): likely blocked by browser/Next normalization, but unverified.
- **CSRF on route handlers:** admin `POST /api/admin/tags` relies on session cookies, which are `SameSite=Lax` by default. No explicit Origin check. Low risk, but verify cookie attributes after deployment.
- **`X-Forwarded-For` spoofing** for contact limits (AUD-12), host-dependent.
- **Account enumeration** during registration (AUD-17).
- **Brute force:** no app-level login throttle; Supabase provides platform rate limits. Confirm the project's auth rate limits and CAPTCHA settings.
- **Storage content validation:** MIME type comes from the browser; the bucket restricts allowed types, but magic bytes are not checked. Low risk for images.
- **Public bucket URLs:** random UUID paths make guessing impractical, but anyone with a URL can fetch the object, including after revocation/deletion (AUD-02).
- **Dependency advisories** (AUD-19): flagged, not demonstrated exploitable in this app.
- **`get_public_profile` fallback email:** when `show_email` is true, it falls back to `auth.users.email` if `contact_email` is blank. Intended, but users may not realize the account email becomes public.

### RLS assessment

The policy design is sound on paper: anon has no direct table access; authenticated users can select/update only their own profile, luggage and privacy rows; messages are visible only to the luggage owner; admin reads are gated by `is_admin`; service-role functions are revoked from `anon`/`authenticated`.

**However, RLS has never executed.** A policy can be syntactically valid and still fail due to missing grants, function ownership, recursive policy references or trigger behaviour. Before launch, run a two-account test matrix covering:

- Owner A cannot select/update B's profile, tags, luggage, privacy or messages.
- Non-admin cannot read production tables or call admin-only service paths.
- Admin can read what the UI expects, and nothing more.
- `get_public_profile` exposes only enabled fields for active tags and nothing for inactive/revoked/orphaned tags.
- `submit_contact_message` respects `allow_contact_form` and rate limits.
- `activate_tag` rejects reuse, expiry, unknown codes and missing profiles.
- Storage: owner A cannot write/delete under B's folder.

### Token and activation-code strength

- Public token: 57^14 ≈ 2^81 combinations; unique index; unguessable at internet scale.
- Activation code: 32^10 ≈ 2^50 combinations, formatted for humans, hashed and expiring. Online guessing is impractical with rate limiting; unsalted SHA-256 is acceptable for a high-entropy one-time code, though an HMAC/pepper would add defense if the database leaks.

---

## 11. Missing Features

### Essential for a functional MVP

- Configured Supabase project with migrations applied and environment variables set.
- A verified end-to-end activation → public profile → contact → inbox loop.
- Runtime RLS verification with two accounts.
- Media deletion/retention matching the privacy policy.
- Correct production site URL and Supabase redirect configuration.
- Enforced terminal revoked state.
- Automated tests and CI for the security-critical paths.
- Admin audit logging and a recoverable activation-code workflow.
- Confirmed support/privacy mailboxes and domain.

### Important before public launch

- Self-service data export (promised by the privacy policy).
- Terms acceptance persistence.
- Password change while signed in.
- CSV formula-injection protection.
- CSP/HSTS and a deployed-header check.
- Pagination for dashboard, inbox, admin and writer API.
- Monitoring/error tracking, backups and a documented incident/retention policy.
- Email deliverability setup (SPF/DKIM/DMARC) if Resend is enabled.

### Optional / later

- QR code fallback/printing alongside NFC.
- Additional languages (only English exists despite `preferred_language`).
- Dark mode.
- Bulk tag operations and richer admin analytics.
- User-facing notification preferences and in-app email status.
- Account email change flow.
- Shipping/order integration or customer self-service tag replacement.

---

## 12. Technical Debt

| Item | Impact | Priority |
|---|---|---|
| No automated tests or CI | Security/privacy regressions invisible | P1 |
| Server actions contain business logic and multi-step writes | Hard to reuse, test or make transactional | P1 |
| Three-step profile save without a transaction | Partial state | P2 |
| Non-transactional batch generation; no code reissue | Dead inventory, duplicate batches | P2 |
| No generated Supabase types | Hand-written types can drift from schema | P2 |
| In-memory rate limiter | Bypassable across instances | P3 |
| `status = 'lost'` enum is effectively unused; lost state lives on luggage | Confusing model; admin counts special-case it | P3 |
| `lib/supabase/admin.ts` claims storage cleanup that does not exist | Misleading maintenance comment | P2 (fix with AUD-02) |
| No `server-only` guard on admin client | Convention-only secret isolation | P3 |
| No boot-time env validation | Misconfiguration surfaces at request time | P2 |
| No pagination / silent caps | Scale and data-completeness issues | P3 |
| No observability (Sentry/analytics/log aggregation) | Production failures hard to detect | P2 |
| Only dashboard has a route-level loading state | Inconsistent perceived performance | P3 |
| English-only copy despite language preference | Product/market gap | P3 |
| Placeholder `bagid.sk` addresses/domain | Legal/support failure | P2 |
| Raw provider error on registration | Enumeration and poor UX | P3 |

### Performance observations

- The production build reports ~103 kB shared First Load JS; the public profile route is ~118 kB and the editor ~120 kB. This is reasonable for the feature set.
- Public profiles are dynamically rendered and uncached; every scan hits Postgres. That is the correct trade-off for fresh lost status, but it needs monitoring at scan volume.
- Dashboard and inbox queries are unbounded; admin inventory is capped at 100 and export at 10,000 without pagination. At scale these become slow or silently incomplete.
- Batch generation performs one insert per tag sequentially, so a 1,000-tag batch is 1,000 round trips; this is acceptable for occasional production runs but not for large batches.
- Admin overview loads all tag statuses to compute counts, which will not scale indefinitely.
- No load, query-plan or Core Web Vitals testing was performed.

---

## 13. UI/UX Assessment

### Strengths

- Coherent visual system: warm canvas, white surfaces, restrained blue accent, consistent borders, radii, spacing and type scale.
- Clear hierarchy on the landing page; the hero communicates the value proposition and the concept visual explains the physical tag without requiring a video.
- Auth pages are focused, with visible terms/legal links and a clear configuration banner when setup is missing.
- Forms use labeled inputs, hints, inline errors, optional markers, 16px mobile inputs and descriptive submit states.
- Dashboard and editor provide empty states, lost-mode prominence, privacy explanations and destructive-action confirmations.
- Public profile puts the contact action first and handles inactive/revoked tags neutrally.
- Accessibility basics are present: `lang`, one `h1`, heading order, alt text, labels, native `<details>`, `aria-hidden` on decorative icons and visible focus styles in the component system.

### Limitations and risks

- The configuration banner is developer-facing; it must not appear in production, which depends on correct env setup.
- Mobile inspection covered the hero/nav only; long forms, sticky save bars and tables were not exercised at 390 px.
- No automated accessibility audit; contrast, focus order, screen-reader announcements and error focus management remain unverified.
- The mobile menu was not opened; keyboard navigation was not tested.
- Some destructive actions use `window.confirm`, which is functional but visually inconsistent and not customizable/accessible as the rest of the system.
- No QR fallback means a phone without NFC cannot use the physical tag unless the printed URL is typed.
- English-only interface for a Slovak product; the language preference field currently has no visible effect.
- No dark mode, but none was required.

**Do not redesign the working visual system.** The issues above are verification and targeted fixes, not a reason to restyle.

---

## 14. Deployment Readiness

| Requirement | Status | Action needed |
|---|---|---|
| Production build | Ready | `npm run build` passes under Node 22 |
| Type/lint gates | Ready | Both pass; add to CI |
| Supabase project | Missing | Create project; apply migrations in order |
| Database migrations | Not applied | Run schema → functions → policies; verify bucket |
| Environment variables | Missing | Set all required values in Vercel; never commit |
| `NEXT_PUBLIC_SITE_URL` | Missing | Set canonical HTTPS origin; fail fast if absent |
| Supabase auth URLs | Unconfigured | Site URL + `/auth/callback`, `/auth/confirm` redirects |
| SMTP/email confirmation | Unconfigured | Configure Supabase email or custom SMTP |
| Admin bootstrap | Undefined | Promote first admin via SQL; document it |
| Storage | Migration defines bucket/policies | Apply; verify upload/read/delete |
| Domain/DNS | Unverified | Confirm `bagid.sk` ownership, TLS and mailboxes |
| Email notifications | Optional/off | Configure Resend + verified sender + SPF/DKIM/DMARC |
| Security headers | Partial | Add CSP/HSTS; verify on deployed origin |
| CI/CD | None | Add GitHub Actions for typecheck/lint/build/tests |
| Monitoring/backups | None | Add error tracking, uptime checks, Supabase backups |
| Branch protection | None | Require checks/review on `main` |
| Legal pages | Drafted | Confirm entity, addresses, retention and DPA terms |

**GitHub repository:** public, with README, MIT license, contribution guide, PR template and issue templates. There are no GitHub Actions workflows, required status checks, branch protection, releases or security policy; the issue-template security link points to the generic GitHub site rather than a private reporting channel. Repository hygiene is good for a prototype but does not yet enforce quality or disclosure handling.

**Deployment readiness: not ready.** The build is deployable, but the product is not operable. A deployment without Supabase will show configuration errors and cannot serve any user.

Required minimum before production:

1. Supabase project, migrations, env vars, auth URLs and storage verified.
2. Flows A–G pass with two accounts on a staging domain.
3. Image deletion and revocation invariants fixed and tested.
4. Site URL, CSP/HSTS, email deliverability and support mailboxes confirmed.
5. Backups, monitoring and an incident contact established.

---

## 15. Development Priorities

### P0 — Critical (must be fixed immediately)

- **P0-1:** Create and configure the Supabase project; apply all migrations; set `.env.local`/hosting env; confirm admin bootstrap.
- **P0-2:** Execute flows A–G on a staging deployment and record actual results. Fix any failure before adding features.
- **P0-3:** Verify RLS with two accounts, including direct API attempts against another owner's rows and storage folder.

### P1 — Essential (required for a functional MVP)

- **P1-1:** Delete media on replace/remove/account deletion; decide public vs private bucket and document retention (AUD-02).
- **P1-2:** Require a production site URL and correct all auth/NFC/CSV/sitemap links (AUD-03).
- **P1-3:** Enforce terminal revocation in the server action/DB (AUD-04).
- **P1-4:** Add automated tests for tokens, validation, CSV, activation/RLS and a CI workflow (AUD-20).
- **P1-5:** Add unit/integration coverage for the contact RPC and rate limits.

### P2 — Important (before public launch)

- **P2-1:** Neutralize CSV formulas and add a regression test (AUD-07).
- **P2-2:** Make profile save and batch generation transactional; add activation-code reissue (AUD-05, AUD-06).
- **P2-3:** Add admin audit logging (AUD-08).
- **P2-4:** Add CSP/HSTS and verify deployed headers (AUD-10).
- **P2-5:** Require `CONTACT_IP_SALT`; verify trusted client-IP handling (AUD-12).
- **P2-6:** Add data export, terms persistence, password change and pagination (AUD-13/14/15/18).
- **P2-7:** Add monitoring, backups, CI branch protection and a retention/incident policy.
- **P2-8:** Confirm domain/mailboxes and remove placeholder addresses (AUD-22).

### P3 — Optional (later)

- QR fallback/printing.
- Additional languages.
- Shared rate-limit store.
- Generated database types and stronger `server-only` enforcement.
- Dark mode, richer admin analytics, bulk operations.
- Full accessibility and performance audits.

---

## 16. Recommended Next Steps and Roadmap

The roadmap is dependency-ordered: do not build features before the data and auth foundations are proven.

### Step 0 — Freeze features and fix the environment (P0)

**Frontend:** none. **Backend/DB:** create Supabase, apply `schema.sql` → `functions.sql` → `policies.sql`, configure auth URLs and storage. **Security:** set `NEXT_PUBLIC_SITE_URL` and `CONTACT_IP_SALT`; keep the service key server-only.

**Done when:** `/login` no longer shows the config banner; a test user can register, confirm and reach the dashboard; the `profiles` row and default luggage/privacy rows are created; an admin can load `/admin`.

### Step 1 — Prove the core loop (P0)

Run flows A–G exactly as written, with two accounts and one admin. Test invalid/expired/reused activation codes, disabled contact forms, lost mode, and cross-account access. **Security:** attempt direct Supabase REST calls with the anon key and each user's token against foreign rows.

**Done when:** every flow passes, RLS denies cross-owner access, and results are recorded in this report or a test log.

### Step 2 — Fix privacy and state integrity (P1)

**Backend:** delete storage objects on replace/remove/delete; enforce `revoked → active` rejection in the action and DB; make the public profile hide type when details are hidden. **Security:** choose private bucket/signed URLs or explicitly document public media retention.

**Done when:** a deleted account leaves no accessible image URL; a revoked tag cannot be revived by a crafted request; privacy toggles hide all claimed fields.

### Step 3 — Make operations recoverable (P2)

Wrap profile saves and batch generation in transactions; add batch idempotency and code reissue; add admin audit logs; add CSV formula protection and pagination.

**Done when:** an interrupted batch can be resumed/reissued; every admin mutation is attributable; exports are safe to open; large lists page correctly.

### Step 4 — Establish engineering safety nets (P1/P2)

Add unit tests, a disposable-Supabase integration suite, GitHub Actions (typecheck, lint, build, tests), branch protection, error monitoring and backups.

**Done when:** CI is required on `main`, tests cover activation/RLS/contact, and a failed deploy or runtime error is visible to the operator.

### Step 5 — Production hardening and launch (P2)

Add CSP/HSTS, confirm domain/DNS/mailboxes, configure Resend with SPF/DKIM/DMARC, verify auth email deliverability, test on the production domain, and run a final two-account smoke test. Prepare retention, incident and support procedures.

**Done when:** the production domain passes the same flows as staging, headers are present, emails arrive, backups exist, and support addresses are monitored.

### Step 6 — Post-MVP (P3)

QR fallback, translations, shared rate limiting, generated DB types, accessibility/performance audits and richer admin tooling — only after real usage justifies them.

---

## Appendix — Commands and evidence used

```bash
# Runtime used for all checks (system Node was 18.14.0)
export PATH="$PWD/.tools/node:$PATH"
node -v                         # v22.23.5

npx tsc --noEmit                # exit 0
npm run lint                    # exit 0
npm run build                   # exit 0
npm audit --omit=dev            # 3 vulnerabilities (1 moderate, 2 high)

# Route probes on http://localhost:52437
curl -s -o /dev/null -w "%{http_code} %{redirect_url}" /dashboard
curl -s -o /dev/null -w "%{http_code} %{redirect_url}" /b/notarealtag123
curl -s -o /dev/null -w "%{http_code}" /api/production/tags
curl -s -o /dev/null -w "%{http_code}" /api/admin/tags/export
```

**Checks not performed:** registration/login/confirmation, any database write, RLS runtime, storage upload, email delivery, admin batch/export with data, production writer authentication, mobile menu, keyboard/screen-reader testing, load testing and deployed-header verification.

**Risk summary for the reader:** the code looks disciplined, but almost every high-value guarantee in this product — ownership, privacy, one-time activation, deletion — is enforced by code that has never run against a database. Treat the current state as a strong prototype awaiting integration, not as a working service.
