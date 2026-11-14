## Summary

<!-- What does this change do, and why? -->

## Changes

<!-- Bullet the user-visible and technical changes. -->

-

## How it was verified

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] Manually checked the affected flow
- [ ] Database change tested against a configured Supabase project

## Database and security

- [ ] No secrets, `.env` files or private customer data are included
- [ ] RLS policies cover any new table or column
- [ ] Ownership is checked server-side (no client-supplied owner IDs)
- [ ] Public profile data only comes from `get_public_profile()`
- [ ] Migration added instead of editing an applied migration

## UI changes

<!-- Screenshots or a short recording, especially for the mobile public profile. -->

## Notes

<!-- Known limits, follow-ups, or anything reviewers should know. -->
