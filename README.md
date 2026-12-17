# SWIS Practice Tests

Web version of the SWIS NEC 2023 study app's Test Taker mode. Instructors build
tests from the approved question bank and give students access with a test link
and password, or with a class code. Students sign in, take the tests they've been
given (optionally timed), and review results with NEC citations and explanations,
unless the test is set to show the score only. Students cannot build their own tests.

- **App:** Next.js (App Router) on Vercel
- **Data and logins:** Supabase project `swis-practice` (email + password auth)
- **Question bank:** `data/questions.json`, built from the desktop app's
  `shared_bank.json` (B78.2) by `npm run bank -- /path/to/shared_bank.json`.
  Loads all 1,406 approved questions: the 1,306 `scored` records plus the 100 S05
  reference-scored records (approved option corrections applied, mandatory study
  conditions shown above the question). The 6 instructor-key questions are not loaded.

## How answers stay hidden

Students can't read the `questions` table or keys directly. Everything goes through
database functions (`start_test`, `get_attempt`, `save_answer`, `submit_attempt`)
that return the answer and explanation only after a test is submitted. Each attempt
stores a snapshot of the exact question version, so later bank edits never change
past scores. Schema: `supabase/migrations/`.

## Roles

New sign-ups are `student`. Make someone an instructor or admin in the Supabase
SQL editor:

```sql
update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
```

(The first admin must be set this way; after that, only admins can change roles.)

## Local development

```bash
cp .env.example .env.local   # fill in the project URL and publishable key
npm install
npm run dev
```

## Classroom display

Each test has a **Show in class** page: one question at a time in large type for a
projector or a shared Zoom window. Answers stay hidden until revealed and hide again
on every move. Keys: arrows move, A answer, E explanation, F full screen.
