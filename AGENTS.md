# Git

- Branch from `dev` and open PRs into `dev`. Only `dev` merges into `main`.
- Name branches as a short kebab-case topic with no prefix, e.g. `checkin-pain-map`.

# Before committing

Run `npm run lint -- --deny-warnings`, `npm test` and `npm run build`.

# Supabase

- Add schema changes as a new file in `supabase/migrations/`; never edit an applied one.
- Don't change the production database or functions by hand: merging to `main` does it.
- Keep a PR with an unfinished migration as a draft, so it stays off the dev project.
