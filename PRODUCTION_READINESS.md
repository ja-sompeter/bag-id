# BAG ID — Production Readiness Audit

**Date:** 15 November 2026  
**Project:** `https://specrotehblwkvhagsrq.supabase.co`  
**Code state:** uncommitted setup/security changes in the worktree  
**Database state:** project reachable, **zero BAG ID tables and no storage bucket**  
**Key available:** publishable key only; no secret/service-role key, database password or Supabase access token.

> This is not a declaration that BAG ID is finished. The application is connected to the auth service, but no database-backed feature can work until the schema is applied and the server key is added.

---

## 1. Supabase configuration

### Required environment variables

| Variable | Scope | Required | Current state | Purpose |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Yes | Set in ignored `.env.local` | Project URL (`https://specrotehblwkvhagsrq.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public | Yes | Set in ignored `.env.local` | Browser/server publishable key; RLS applies |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Legacy fallback | Not set | Only for older anon JWT projects |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Yes for activation/contact/admin/deletion | **Empty** | Bypasses RLS in server-only paths |
| `NEXT_PUBLIC_SITE_URL` | Public | Yes | Set to `http://localhost:3000` | Auth redirects, NFC URLs, CSV/sitemap |
| `NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | Public | No | `media` | Storage bucket name |
| `CONTACT_IP_SALT` | **Server only** | Recommended | Random value in `.env.local` | Hashes finder IPs for rate limiting |
| `RESEND_API_KEY` | **Server only** | No | Empty | Owner email notification |
| `NOTIFICATION_FROM_EMAIL` | **Server only** | No | Empty | Verified Resend sender |
| `PRODUCTION_API_KEY` | **Server only** | No | Empty | NFC writer shared secret |

### Key distinction

- **Project URL** identifies the Supabase project. It is not a secret.
- **Publishable key** (`sb_publishable_…`) is designed to be public. It can only do what RLS permits. It is safe in `NEXT_PUBLIC_*` variables.
- **Secret/service-role key** bypasses RLS. It must never be prefixed `NEXT_PUBLIC_`, never imported into a client component, and never committed. The current workspace has no real service key.
- **Database password / access token** is needed only for DDL outside the SQL Editor. Do not put it in the app environment.

### Migrations that must be executed

| Order | File | Status |
|---|---|---|
| 1 | `supabase/migrations/20261114000100_schema.sql` | **Not applied** |
| 2 | `supabase/migrations/20261114000200_functions.sql` | **Not applied** |
| 3 | `supabase/migrations/20261114000300_policies.sql` | **Not applied** |
| 4 | `supabase/migrations/20261115000100_hardening.sql` | **Not applied** |

`supabase/setup.sql` is the complete concatenation of all four, prepared for the SQL Editor.

### Exact SQL setup

1. Open <https://supabase.com/dashboard/project/specrotehblwkvhagsrq/sql/new>.
2. Paste the full contents of `supabase/setup.sql`.
3. Click **Run** once.
4. Run:

```bash
export PATH="$PWD/.tools/node:$PATH"
npm run check:supabase
```

Expected: `profiles`, `tags` and `media` all `OK`.

Alternative with a database password:

```bash
psql "$DATABASE_URL" -f supabase/setup.sql
```

Do not commit `DATABASE_URL`.

### Schema verification (static)

| Object | Defined | Evidence |
|---|---|---|
| Tables | 7 | `profiles`, `production_batches`, `tags`, `luggage_profiles`, `privacy_settings`, `contact_messages`, `production_logs` |
| RLS enabled | 7/7 | All seven tables altered to enable RLS |
| Policies | 16 | Owner select/update, contact visibility, admin production reads, storage policies |
| Functions/triggers | 7 | `set_updated_at`, `handle_new_user`, `is_admin`, `get_public_profile`, `submit_contact_message`, `activate_tag`, plus the revocation trigger function |
| Primary keys | All tables | `uuid primary key default gen_random_uuid()` |
| Foreign keys | Yes | `tags.owner_id → profiles`, `luggage_profiles.tag_id → tags`, `privacy_settings.luggage_profile_id → luggage_profiles`, messages, batches, logs |
| Unique constraints | Yes | `tags.token`, `tags.nfc_uid`, `luggage_profiles.tag_id`, `privacy_settings.luggage_profile_id`, partial unique activation hash |
| Indexes | Yes | Tag owner/status/batch, luggage owner, contact profile/date, contact IP/date, production tag/date |
| Storage | Defined | Public `media` bucket, 5 MB, JPEG/PNG/WebP, owner-folder write/delete policies |

**Caveat:** this is static SQL inspection. None of it has executed, so relationships, policy behaviour and function ownership are not verified at runtime.

---

## 2. Functional verification

| Feature | Status | Evidence | Remaining action |
|---|---|---|---|
| User registration | NOT TESTED | UI/action and Supabase auth wired; login page no longer shows config banner | Apply schema; create account; confirm email; verify `profiles` row |
| User login | NOT TESTED | Login page HTTP 200; auth service HTTP 200 with publishable key | Log in with confirmed user; verify dashboard |
| Session persistence | NOT TESTED | Cookie client + middleware implemented | Reload, close/reopen, token refresh |
| Creating luggage | NOT TESTED | Activation SQL creates luggage/profile/privacy rows | Activate a real tag |
| Editing luggage | NOT TESTED | Editor + three-table save implemented | Save and reload; verify persistence |
| Generating unique NFC tags | PARTIALLY WORKING | 2,000-token unit test passed; admin API exists | Apply schema, add service key, generate a batch and inspect DB/CSV |
| Activating a tag | NOT TESTED | `activate_tag` locks row, checks status/expiry, clears hash | Run with a real generated code |
| Public NFC profile | NOT TESTED | `/b/[token]` route exists; invalid token returns 404 | Apply schema; open an active tag URL |
| Lost mode on/off | NOT TESTED | Action and public lost UI exist | Toggle both directions and reload public page |
| Finder contact form | NOT TESTED | Form, Zod schema and service-role RPC exist | Submit valid/invalid/disabled/rate-limited cases |
| Receiving/viewing messages | NOT TESTED | Inbox query and read actions exist | Verify message row and owner-only visibility |
| Admin access | NOT TESTED | `/admin` redirects signed-out users; anonymous APIs 403 | Promote admin; load dashboard; verify non-admin denial |
| Admin tag management | NOT TESTED | Batch generation, status, search, export implemented | Generate, search, revoke, export |
| TypeScript/build | WORKING | `tsc --noEmit` exit 0; `next build` exit 0 | Keep in CI |
| Lint | WORKING | `eslint .` exit 0 | Keep in CI |
| Pure logic tests | WORKING | `npm run test:logic` exit 0 (tokens, hashes, CSV, redirects) | Add DB/RLS tests |
| Supabase connectivity | PARTIALLY WORKING | Auth health 200; tables/bucket 404 | Apply schema/bucket |

No feature was tested with mocks. Database features are untested because there is no database schema, not because mocks were used.

---

## 3. Security audit

| Check | Result | Evidence |
|---|---|---|
| Secret key in frontend | **PASS (static)** | No service key value exists; `.next/static` contains no service-key reference; service key is not `NEXT_PUBLIC_` |
| Secret in GitHub | **PASS (local check)** | `.env.local` is gitignored and untracked; publishable key is not in tracked files; no commit/push performed |
| RLS definitions | **PRESENT, NOT TESTED** | Seven tables RLS-enabled; sixteen policies; anon table grants revoked |
| Two-user isolation | **NOT TESTED** | Requires accounts and applied schema |
| Public data filtering | **NOT TESTED** | `get_public_profile` absent from live project; static SQL filters fields |
| Activation code reuse | **NOT TESTED** | Static function clears hash and filters status; no runtime proof |
| Token generation/validation | **WORKING (logic)** | 2,000 unique 14-char tokens; regex validation in route and public profile |
| Rate limiting | **PARTIALLY WORKING** | Contact limits are DB-backed; activation limiter is per-instance memory |
| Input validation | **PRESENT, NOT TESTED** | Zod schemas for auth, contact, luggage, activation, batch; SQL bounds for contact |
| Revoked tags cannot be reactivated | **IMPLEMENTED, NOT TESTED** | Owner action guard + `tags_revoked_is_terminal` DB trigger; schema not applied |
| CSV formula injection | **WORKING (logic)** | Unit test confirms formula prefixes are neutralized |
| Redirect safety | **WORKING (logic)** | Absolute, protocol-relative and backslash paths rejected |
| Media lifecycle | **IMPLEMENTED, NOT TESTED** | Replace/remove/account deletion now delete storage objects |
| CSP/HSTS | **NOT IMPLEMENTED** | Only nosniff, referrer, frame and permissions headers |
| RLS runtime | **NOT TESTED** | No tables exist |
| Admin audit log | **NOT IMPLEMENTED** | No audit table or writes |

### Required two-user test matrix

1. User A cannot select/update User B's profile, tags, luggage, privacy settings or messages.
2. User A cannot write/delete storage objects outside `${A.id}/`.
3. Anonymous cannot select any table or call `submit_contact_message`/`activate_tag` directly.
4. `get_public_profile` returns only enabled fields for active tags; inactive/revoked/orphaned return status only.
5. A used activation code fails; an expired code fails; a revoked tag cannot be activated or reactivated.
6. Contact limits reject the sixth message in ten minutes from one IP and the sixteenth per profile in an hour.
7. Non-admin receives 403/redirect from admin pages and APIs.

---

## 4. Final production verdict

**Not production-ready and not yet a functional MVP.** The code, schema definitions and security fixes are present, but the live project has no tables, no bucket and no server key. All data-backed flows remain **NOT TESTED**.

### Exact remaining manual steps

1. **Apply the database**
   - Open <https://supabase.com/dashboard/project/specrotehblwkvhagsrq/sql/new>.
   - Run all of `supabase/setup.sql`.
   - Confirm with `npm run check:supabase`.

2. **Add the server-only key**
   - Project Settings → API Keys → copy the secret/service_role key.
   - Add `SUPABASE_SERVICE_ROLE_KEY=…` to `.env.local`.
   - Restart the dev server.
   - Never commit it or prefix it with `NEXT_PUBLIC_`.

3. **Configure Auth URLs**
   - Site URL: `http://localhost:3000`.
   - Redirect URLs: `http://localhost:3000/auth/callback` and `/auth/confirm`.
   - Email confirmation is currently required; use a real inbox or temporarily disable it for local testing only.

4. **Promote the first admin**
   - Register, then run:
     ```sql
     update public.profiles set is_admin = true where id = '<uuid>';
     ```

5. **Run end-to-end tests**
   - Register/confirm/login.
   - Admin generates two tags.
   - Activate one; open `/b/<token>`.
   - Edit profile, toggle lost mode, submit contact, read inbox.
   - Create a second user and attempt cross-account access.
   - Revoke a tag and attempt reactivation.

6. **Production configuration**
   - Set `NEXT_PUBLIC_SITE_URL` to the deployed HTTPS origin.
   - Add the production callback URLs in Supabase.
   - Set the service key and contact salt in the host's environment.
   - Configure Resend/SPF/DKIM/DMARC if email notifications are required.
   - Add CSP/HSTS, CI and monitoring before launch.
