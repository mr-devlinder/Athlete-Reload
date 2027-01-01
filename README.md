# Athlete Reload

Athlete Reload is a readiness, training, and recovery journal for athletes. It connects scheduled events with pre-event check-ins, post-event checkouts, pain reporting, and recovery routines so the athlete gets a practical plan for the session in front of them.

It is designed to support better conversations with coaches, parents, athletic trainers, and healthcare professionals. It does not diagnose injuries or provide medical clearance.

## What It Does

- Event-based check-ins and checkouts
- Month, week, and list schedule views with recurring events and calendar export
- Canceling an event keeps it on the schedule, crossed out
- Tournament builder with individual games, turnaround visibility, and accumulated workload
- Rule-based preparation and recovery guidance based on the athlete's event, history, sport, and reported symptoms
- Body pain map with per-area reporting and a pain-issue tracker
- Daily hydration and nutrition context
- Recovery routines with timers, reps, pain-aware substitutions, completion feedback, saved favorites, and replay
- History, weekly reports, pattern detection, baseline context, and workload trends
- Print-ready pain summaries with an explicit confirmation and sharing audit trail
- A day-by-day pain trail for each body area, with one-tap logging and a printable report
- Trends for readiness, training, pain, sleep and fuel, with a filterable history
- Optional browser reminders for event check-ins, checkouts, and unsaved recovery plans while the app is open
- Account-owned Supabase data with row-level security

## Where Code Lives

| Folder | What goes in it |
| --- | --- |
| `src/app` | The app itself: `App.jsx`, the shell, `navigation`, `state`, `actions` (what happens when someone saves or taps), `effects`, `startup`, `legal` |
| `src/components` | What people see, one folder per area: `today`, `schedule`, `body`, `trends`, `check-in`, `account`, `onboarding`, `auth`, plus shared `ui` and `charts` |
| `src/domain` | Rules with no screen: readiness, recovery, nutrition, safety, and `voice`, the words |
| `src/data/sports.js` | Each sport's words, event types, kinds, usual length and the body parts it uses. Add a sport here |
| `src/repositories`, `src/lib` | Supabase and other services |
| `src/styles` | Styles, loaded per screen by `load.js` |

## Local Development

Requirements: Node.js 20+ and an npm-compatible shell.

```bash
npm install
npm run dev
```

Useful commands:

```bash
npm run lint
npm run build
npm run preview
```

## Environment

Create `.env.local` with the public Supabase configuration:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

Never put a Supabase service-role key or any other server secret in this frontend project.

No AI provider is used. Everything the app tells an athlete is written in `src/domain/voice`:

- Every message says something true about that athlete today, then something useful. If it can't, delete it.
- Safety messages (`safety.js`) are the only fixed ones.
- `voice.test.js` fails on words that sound like a machine, and writes `exampleDays.md`, what the app says on 20 example days. After changing any wording, run `npm test -- -u` and read it.

 `supabase/functions/generate-recommendation` only refuses requests from older cached copies of the app.

## Supabase

Database migrations live in `supabase/migrations`. The app stores user-owned data for events, check-ins, checkouts, pain reports and issues, daily wellness, saved routines, routine completions, sharing records, associations, profiles, privacy preferences, and tournaments.

Every user-owned table has row-level security. Policies are based on the stored row owner matching `auth.uid()`; being signed in alone is not enough to access another athlete's data.

When adding schema changes:

1. Add a SQL migration in `supabase/migrations`.
2. Apply it to the connected project.
3. Run Supabase security and performance advisors.
4. Verify the new table or column through the app and with a signed-in account.

## Dev and Production Projects

| | Supabase project ref |
| --- | --- |
| Dev (testing) | `jkkxevnmggwacuokoxqg` |
| Production | `oysoenfgjdpuygosmrzo` |

For local work, point `.env.local` at the dev project.

Before the first release, record the one migration production already has but never logged (it was run by hand):

```bash
npx supabase link --project-ref oysoenfgjdpuygosmrzo
npx supabase migration repair --status applied 20260730210000
```

## Branches and Deployment

Work flows `feature branch -> dev -> main`.

1. Branch from `dev`: `git switch dev`, `git pull`, `git switch -c my-change`.
2. Open a PR into `dev`. CI runs, and a non-draft PR that touches `supabase/` is applied to the dev Supabase project.
3. To release, open a PR from `dev` into `main`. Only `dev` can merge into `main`.
4. Merging into `main` applies migrations and edge functions to production, then publishes to GitHub Pages.

The workflows need these GitHub secrets:

| Environment | Secrets |
| --- | --- |
| `supabase-dev` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DEV_PROJECT_ID`, `SUPABASE_DEV_DB_PASSWORD` |
| `supabase-preview` | `SUPABASE_PREVIEW_DB_URL` (read-only) |
| `supabase-prod` | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD` |

## Health and Safety

Athlete Reload is an educational planning tool. It is not medical advice, diagnosis, treatment, or return-to-play clearance. Severe, worsening, unstable, numb, neurological, concussion-related, breathing, chest-pain, or other concerning symptoms should be reported to an appropriate adult, coach, athletic trainer, or qualified healthcare professional promptly.
