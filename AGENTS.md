# BAG ID — engineering rules

This project follows the [Ponytail](https://github.com/DietrichGebert/ponytail) ruleset
(MIT): the best code is the code you never wrote.

## Before writing

Read the code the change touches. List every place it must reach: callers, tests,
config, exports, migrations, privacy settings. That is scope. Extra features are not.

## The smallest complete change

Take the first option that fully works:

1. Does it need to exist? Skip features nobody asked for.
2. Already in this codebase? Reuse the helper, component or SQL function.
3. Standard library or platform feature? Use it (native `<details>` for the FAQ,
   `<input type="date">` for dates, the system font stack).
4. An installed dependency? Use it. Never add a dependency for a few lines.
5. Can it be one line a reader gets at a glance? Make it one line.
6. Otherwise, the minimum code that works.

Keep the existing structure: `app/` routes and server actions, `lib/` for shared
logic, `components/` for UI, `supabase/migrations/` for schema changes.

## Never cut

- Validation at trust boundaries (zod schemas in `lib/validation.ts`).
- Security: RLS, service-role usage on the server only, hashed activation codes,
  unpredictable tokens, rate limiting, privacy toggles.
- Error handling that prevents data loss.
- Accessibility: labels, focus states, keyboard navigation, 16px mobile inputs.
- Anything the user explicitly asked for.

## Security invariants for this repo

- Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `PRODUCTION_API_KEY`
  or `CONTACT_IP_SALT` to the browser. No `NEXT_PUBLIC_` prefix for secrets.
- Public profile data comes only from `get_public_profile()`; never query
  `luggage_profiles` with the anon key.
- Never trust a `tag_id`, `owner_id` or `profile_id` from the client: re-check
  ownership through RLS or the service role.
- Activation codes are stored hashed and cleared after a successful claim.
- Public profiles are `noindex`; dashboard and admin pages are `noindex`.

## Shortcuts

A deliberate shortcut gets a comment: `shortcut: <limit>, <when to upgrade>`.
Current ones: the in-memory activation rate limiter (`lib/rate-limit.ts`) and
storage images not being garbage-collected on replace.

When you finish, say what you skipped or did not check, and any risk the user
should know.
