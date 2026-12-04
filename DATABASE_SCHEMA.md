# BAG ID — Database Schema

Source of truth: `supabase/migrations/`. `supabase/setup.sql` is the concatenation of all migrations in order for a fresh project.

> The requested name `luggage_tags` maps to the existing `public.tags` table. The table was not renamed because the application, policies, functions and API already use `tags`; renaming would add churn without changing behaviour.

## Tables

### `profiles`

One row per authenticated user, created by the `handle_new_user` trigger on `auth.users`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | References `auth.users(id)` on delete cascade |
| `full_name` | text | Default `''` |
| `contact_email` | text | Optional contact address; falls back to auth email only when `show_email` is on |
| `phone` | text | Optional |
| `alt_contact` | text | Optional |
| `avatar_url` | text | Public storage URL |
| `preferred_language` | text | Default `en` |
| `is_admin` | boolean | Default false; server-only writes |
| `created_at`, `updated_at` | timestamptz | Updated-at trigger |

### `production_batches`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `batch_name` | text | Admin-supplied |
| `total_tags` | integer | `>= 0` |
| `code_generation` | integer | `>= 0`; starts at 0 and increments after each successful re-issue |
| `created_by` | uuid | `profiles(id)` on delete set null |
| `created_at` | timestamptz | |

### `tags`

One row per physical NFC tag.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `token` | text unique | 8–64 alphanumeric; generated 14 chars, ~81 bits |
| `nfc_uid` | text unique | Written by the production API |
| `owner_id` | uuid | `profiles(id)` on delete set null |
| `status` | `tag_status` | `unassigned`, `pending_activation`, `active`, `inactive`, `lost`, `revoked` |
| `batch_id` | uuid | `production_batches(id)` on delete set null |
| `activation_code_hash` | text | HMAC-SHA256 hash only; cleared after claim |
| `activation_expires_at` | timestamptz | Two years from generation |
| `activated_at` | timestamptz | |
| `created_at`, `updated_at` | timestamptz | |

Indexes: owner, status, batch, partial unique activation hash. A trigger makes `revoked` terminal.

### `luggage_profiles`

One row per tag (`tag_id` unique).

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `tag_id` | uuid unique | `tags(id)` on delete cascade |
| `owner_id` | uuid | `profiles(id)` on delete cascade |
| `luggage_name` | text | 1–80 chars |
| `luggage_type` | `luggage_type` | `suitcase`, `backpack`, `travel_bag`, `other` |
| `brand`, `colour`, `size`, `description`, `distinguishing_features` | text | Optional |
| `image_url` | text | Public `media` URL |
| `is_lost` | boolean | Lost state source of truth |
| `lost_message` | text | Shown while lost |
| `departure_city/country`, `destination_city/country` | text | Optional travel |
| `airline`, `flight_number` | text | Optional |
| `departure_date`, `return_date` | date | Checked ordered |
| `travel_notes` | text | Auto-hide uses return date |
| `created_at`, `updated_at` | timestamptz | |

### `privacy_settings`

One row per luggage profile.

Booleans: `show_owner_name`, `show_avatar`, `show_email`, `show_phone`, `show_alt_contact`, `show_luggage_details`, `show_travel_details`, `show_airline`, `show_flight_number`, `show_travel_dates`, `allow_contact_form`, `auto_hide_expired_travel`.

Defaults are private for email/phone/alt contact; owner name, avatar and luggage details default on.

### `contact_messages`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `luggage_profile_id` | uuid | `luggage_profiles(id)` on delete cascade |
| `sender_name` | text | 1–80 |
| `sender_email` | text | Validated email |
| `message` | text | 10–2000 |
| `sender_ip_hash` | text | Salted SHA-256, rate limiting only |
| `read_at` | timestamptz | Null = unread |
| `created_at` | timestamptz | |

### `production_logs`

Per-tag writer events: `tag_id`, `nfc_uid`, `status` (`pending`, `written`, `verified`, `failed`, `locked`), `error_message`, `written_at`, `verified_at`, `locked_at`, `created_at`.

## Functions and triggers

| Object | Security | Purpose |
|---|---|---|
| `handle_new_user()` | trigger | Creates a profile after auth signup |
| `set_updated_at()` | trigger | Maintains `updated_at` |
| `is_admin(uuid)` | security definer | Admin check used by RLS |
| `get_public_profile(text)` | security definer, anon + authenticated | Returns only published fields; inactive/revoked tags return status only |
| `submit_contact_message(...)` | security definer, service_role only | Validates, rate-limits and inserts finder messages |
| `activate_tag(...)` | security definer, service_role only | Locks and claims an unassigned tag, creates luggage/privacy rows, clears code |
| `prevent_revoked_tag_reactivation()` | trigger | Rejects any transition out of `revoked` |

## RLS and grants

- RLS enabled on all seven tables.
- `anon` has **no** table privileges. Public reads go through `get_public_profile`.
- Authenticated users select/update their own profile, tags, luggage and privacy rows; column grants exclude ownership/admin fields.
- Contact messages are selectable/updatable (read flag) only by the luggage owner.
- Production tables are admin-select only; writes use the service role.
- `activate_tag` and `submit_contact_message` are not executable by `anon` or `authenticated`.
- Storage: public read; authenticated insert/update/delete only under `${auth.uid()}/...`.

## Deletion behaviour

- Deleting `auth.users` cascades to `profiles`, which cascades to `luggage_profiles` and `contact_messages`.
- `tags.owner_id` is set null on profile deletion; the app revokes tags first.
- Storage objects are not deleted by Postgres. The app now deletes replaced/removed images and the user's storage folder before account deletion.

## Applying

Use `supabase/setup.sql` in the SQL Editor, or apply the four migrations in order. The project currently has none of these objects, so `npm run check:supabase` reports 404 until this is done.
