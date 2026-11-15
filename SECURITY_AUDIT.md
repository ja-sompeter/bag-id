# BAG ID — Security Audit (post-connection update)

**Date:** 15 November 2026  
**Project:** `https://specrotehblwkvhagsrq.supabase.co`  
**Database:** reachable, but **empty**; migrations not applied.  
**Verification key:** publishable key only. No service-role key or database password is present.

Status meanings: **VERIFIED WORKING**, **IMPLEMENTED BUT NOT TESTED**, **PARTIALLY WORKING**, **BROKEN**, **NOT IMPLEMENTED**, **BLOCKED BY MANUAL ACTION**.

## Verified working

| Control | Evidence |
|---|---|
| Publishable-key client wiring | Auth health returns HTTP 200 with the configured key; app env is read from `.env.local` |
| Type safety and lint | `npx tsc --noEmit` and `npm run lint` pass |
| Token generation | 5,000 tokens unique, 14 alphanumeric chars (~81 bits) |
| Activation code format | 1,000 codes match `XXXX-XXXX-XX`; normalization and hashing consistent |
| CSV formula neutralization | Unit probe prefixes `=`, `+`, `-`, `@` strings; negative numbers remain numeric |
| Redirect validation | `safeNext` rejects absolute and protocol-relative URLs; backslash/control characters are rejected in source |
| Security headers | nosniff, referrer policy, frame denial and permissions policy present |
| Anonymous API gates | Admin APIs 403; production API 401 |
| Secret containment | `.env.local` is gitignored; only the publishable key is in client env |

## Implemented but not tested

| Control | What changed | Why untested |
|---|---|---|
| Terminal revocation | `setTagStatusAction` rejects `revoked → active`; DB trigger `tags_revoked_is_terminal` added | Schema not applied |
| Image lifecycle | Replaced/removed images and the account folder are deleted through storage policies | Bucket missing; no account |
| Privacy filtering | `get_public_profile` no longer returns `luggage.type` when details are hidden | Migration not applied |
| RLS and grants | Policies/grants prepared | No tables |
| Activation/contact/admin | Existing service-role paths preserved | Service-role key missing |
| Account deletion | Deletes storage folder, revokes tags, deletes auth user | Requires schema and service key |

## Confirmed remaining risks

1. **Public media bucket** — images are publicly readable by URL. Deletion is now implemented but unverified; no retention job. Consider private bucket + signed URLs if photos should not be public.
2. **No CSP/HSTS** — headers are partial (`next.config.ts`). Add and verify on the deployed origin.
3. **No automated tests/CI** — the security-critical paths have no regression suite.
4. **No admin audit log** — admin status changes are unattributable.
5. **Batch recovery** — codes are hashed; a lost CSV still cannot be reissued.
6. **Contact IP trust** — `X-Forwarded-For` depends on the hosting proxy; `CONTACT_IP_SALT` is now set locally but must be set in production.
7. **Email confirmation required** — signup is enabled but `mailer_autoconfirm: false`; test accounts need a real inbox.
8. **Dependency advisories** — 3 production advisories (PostCSS/Next, Zod) remain; do not use `npm audit fix --force` blindly.

## RLS test matrix (required after schema apply)

Run with two confirmed users and an admin:

- A cannot select/update B's `profiles`, `tags`, `luggage_profiles`, `privacy_settings` or `contact_messages`.
- A cannot read B's storage folder or write outside `${A.id}/`.
- Anonymous cannot select any table; `/rest/v1/profiles` with the publishable key returns no rows or permission error.
- `get_public_profile` returns only enabled fields for active tags; inactive/revoked/orphaned return status only.
- `submit_contact_message` rejects a disabled form, oversized input and rate-limit excess.
- `activate_tag` rejects reuse, expiry, unknown hashes and a missing profile.
- Owner cannot reactivate a revoked tag; direct SQL update is blocked by the trigger.
- Admin-only APIs reject a normal user.

## Manual actions still blocking security verification

1. Apply `supabase/setup.sql` in the SQL Editor.
2. Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.
3. Configure Supabase Auth Site URL and redirect URLs.
4. Re-run `npm run check:supabase`, then execute the matrix above.

No claim of verified RLS, activation or storage security is made until those actions are completed.
