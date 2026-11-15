# BAG ID — Supabase Setup

**Project:** `https://specrotehblwkvhagsrq.supabase.co`  
**Client key:** publishable key (already in `.env.local`, safe for the browser)  
**Status:** project reachable; **schema and storage bucket not created yet**.

The publishable key can read/write through the API under RLS, but it **cannot execute DDL**. Creating tables requires the SQL Editor, a database password, or a Supabase access token. None of those were provided, so the schema below has been prepared but **not applied**.

---

## What is already configured

- `.env.local` (gitignored) contains the project URL, publishable key, local site URL and a random contact-IP salt.
- `lib/env.ts`, `middleware.ts`, `lib/supabase/server.ts` and `lib/supabase/public.ts` read `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (with legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` fallback).
- `supabase/setup.sql` is the complete one-shot schema: seven tables, enums, indexes, triggers, functions, RLS, grants and the public `media` bucket.
- `npm run check:supabase` performs a read-only readiness check using only the publishable key.

Current check output:

```
OK   Auth service: HTTP 200
FAIL profiles table: HTTP 404 — table not found
FAIL tags table: HTTP 404 — table not found
FAIL media bucket: HTTP 400 — Bucket not found
```

## Verified in this pass

| Check | Result |
|---|---|
| Auth service with publishable key | HTTP 200 |
| App login page | HTTP 200, no “Supabase is not configured” banner |
| Protected routes signed out | 307 to `/login?next=…` |
| Public invalid token | 404 |
| Admin export anonymous | 403 |
| Production API anonymous | 401 |
| `npx tsc --noEmit` | Pass |
| `npm run lint` | Pass |
| `npm run build` | Pass |
| `npm run test:logic` | Pass |

Database-backed flows are **not tested** because the tables do not exist.

---

## 1. Apply the schema (one exact action)

1. Open: <https://supabase.com/dashboard/project/specrotehblwkvhagsrq/sql/new>
2. Open `supabase/setup.sql` from this repository.
3. Copy the entire file into the SQL Editor and click **Run**.

This creates:

- `profiles`, `production_batches`, `tags`, `luggage_profiles`, `privacy_settings`, `contact_messages`, `production_logs`
- `tag_status` and `luggage_type` enums
- foreign keys, checks, indexes and updated-at triggers
- `handle_new_user`, `is_admin`, `get_public_profile`, `submit_contact_message`, `activate_tag`
- RLS policies, column grants, function grants, the `media` bucket and storage policies
- the terminal-revocation trigger from `20261115000100_hardening.sql`

**Completion check:**

```bash
npm run check:supabase
```

Expected: all four lines `OK`, exit code 0.

If the SQL Editor is not available, the equivalent command is:

```bash
psql "$DATABASE_URL" -f supabase/setup.sql
```

`DATABASE_URL` requires the database password. Do not paste it into a tracked file.

---

## 2. Add the server-only key

The application still needs `SUPABASE_SERVICE_ROLE_KEY` for operations RLS cannot express: tag activation, finder contact insertion, admin tools and account deletion. It is **not** optional for a functional product.

1. Supabase Dashboard → **Project Settings → API Keys**.
2. Copy the **secret/service_role** key. Never use it in client code and never prefix it with `NEXT_PUBLIC_`.
3. Add to `.env.local`:

```dotenv
SUPABASE_SERVICE_ROLE_KEY=<server-only secret>
```

4. Restart `npm run dev`.

Without it, those features return a configuration error; public pages and normal profile edits can still use the publishable key.

---

## 3. Authentication URLs

Supabase Dashboard → **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:**
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/confirm`
  - production equivalents, e.g. `https://bagid.sk/auth/callback`

Email/password signup is enabled and **email confirmation is required** (`mailer_autoconfirm: false`). Use a real inbox for the test accounts, or temporarily disable confirmation in Auth settings while testing locally, then re-enable it before production.

For production, set:

```dotenv
NEXT_PUBLIC_SITE_URL=https://your-production-domain
```

and add the same origin to Supabase redirect URLs. The fallback is `http://localhost:3000`, which is wrong for production.

---

## 4. Create the first admin

Sign up normally, then run this in the SQL Editor with the new user's UUID:

```sql
update public.profiles
set is_admin = true
where id = '<auth-user-uuid>';
```

Find the UUID under **Authentication → Users**, or:

```sql
select id, full_name, contact_email from public.profiles;
```

There is no self-service admin promotion, by design.

---

## 5. Run and test

```bash
# Node 20.9+ required; this machine's portable Node is used below
export PATH="$PWD/.tools/node:$PATH"

npm run check:supabase
npm run dev
```

Open <http://localhost:3000>. Then test:

1. Register → confirm email → log in.
2. Admin → generate a small batch (e.g. 2 tags) and download the CSV.
3. User → activate one tag with its code.
4. Open `/b/<token>`; edit the profile; verify the public page updates.
5. Toggle lost mode; verify the public notice.
6. Submit a contact message; verify it in the dashboard inbox.
7. Log in as a second user; attempt to open the first user's tag editor and message IDs.
8. Revoke a tag; verify its public page is neutral and a crafted reactivation fails.

---

## What is blocked by manual action

| Action | Why blocked | Exact permission needed |
|---|---|---|
| Create tables/bucket | Publishable key cannot DDL | SQL Editor access **or** database password/access token |
| Activation/contact/admin | Service-role key absent | Secret key from Project Settings → API |
| Email confirmation | Mailer not configured for a test inbox | Access to the account inbox, or Auth settings |
| Production deployment | No domain/env configured yet | Hosting project + production URL |

No successful database operation is claimed until `npm run check:supabase` passes and the flows above are executed.
