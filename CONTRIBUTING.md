# Contributing to BAG ID

Thank you for helping improve BAG ID. This guide keeps contributions consistent with the
existing architecture and security model.

## Local setup

1. Install **Node.js 20.9+** (Node 22 LTS recommended) and npm.
2. `npm install`
3. `cp .env.example .env.local` and add your Supabase credentials.
4. Apply the SQL files in `supabase/migrations/` in filename order.
5. `ALLOW_DEMO_SEED=1 npm run seed` for fictional demo data (optional; never in production).
6. `npm run dev`

## Workflow

- `main` is the stable branch. Create a short-lived branch for your change:
  `feat/luggage-photos`, `fix/activation-expiry`, `docs/readme-setup`.
- Keep commits focused and write imperative messages
  (`Add activation expiry checks`, not `added stuff`).
- Before opening a pull request, run:

  ```bash
  npm run typecheck
  npm run lint
  npm run build
  ```

- Describe what changed, why, and how you verified it. Screenshots help for UI changes.

## Publishing changes

Nothing is synchronised automatically: a change reaches GitHub only after it is committed **and**
pushed. A local edit alone, or a commit that is never pushed, leaves GitHub behind.

```bash
git status                            # what changed
git add -A                            # stage intended files; local .env files are ignored
git diff --cached                     # review before committing
git commit -m "Imperative summary of the change"
git push origin main                  # publish to GitHub
git ls-remote origin refs/heads/main  # confirm this SHA equals `git rev-parse HEAD`
```

- `.env`, `.env.local` and `.env.staging.local` are gitignored and must never be committed.
- If `git push` is rejected, run `git fetch origin` and reconcile with `git pull --rebase`;
  never force push.
- If the push prompts for credentials, authenticate with `gh auth login` or a GitHub personal
  access token; HTTPS remotes do not read from the env files.

## Code conventions

- TypeScript strict mode. No `any` unless it is contained and commented.
- Server-side validation belongs in `lib/validation.ts` (zod); never trust client input.
- Reuse the primitives in `components/ui.tsx` and the design tokens in `tailwind.config.ts`.
- Keep customer-facing copy in `lib/i18n.ts` so translations stay possible.
- Public profile fields must come from `get_public_profile()`; never query private tables
  with the anon key.
- Secrets stay in `.env.local`. Only `NEXT_PUBLIC_*` values may reach the browser.

## Database changes

- Add a **new** timestamped migration under `supabase/migrations/`; never edit a migration
  that has already been applied.
- Enable RLS and add explicit policies for any new table.
- Revoke default `anon`/`authenticated` grants and grant the minimum required columns.
- Update `README.md` and `scripts/seed-demo.mjs` if the schema affects demo data.
- Test with two accounts: a customer must not read or edit another customer's records.

## Security

- Never commit `.env`, `.env.local`, service-role keys, API keys or exported customer data.
- Report a vulnerability privately to the maintainers instead of opening a public issue.
- Destructive actions need a confirmation and, where relevant, a server-side ownership check.

## License

By contributing, you agree that your contribution is licensed under the MIT License in
`LICENSE`.
