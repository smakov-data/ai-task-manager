# AI Task Manager

AI Task Manager is a small Expo app for managing personal tasks with Supabase Auth and Postgres.
It can extract structured tasks from natural-language notes, but always requires human review before saving.
Security is enforced by Postgres Row Level Security; the Anthropic key exists only in a Supabase Edge Function.

> Screenshot or GIF placeholder: add the final mobile demo preview here.

## Quick review path

The primary review path is the **[demo video — add final link]**. It should show sign-in, task CRUD, AI extraction, editing, exclusion, confirmed batch saving, and one handled failure without requiring the reviewer to configure a backend.

For an optional hands-on review, the repository owner must replace the public demo placeholders in `.env.example` before submission. Supabase project URLs and anon keys are public client configuration; RLS, not key secrecy, protects user data.

Demo account placeholders:

```text
Email: TEST_ACCOUNT_EMAIL
Password: TEST_ACCOUNT_PASSWORD
```

Then run:

```sh
cp .env.example .env
npm install
npx expo login
npx expo start
```

A free [Expo account](https://expo.dev/signup) is required. Sign in with the same account in the Expo Go mobile app, scan the QR code, and follow the demo video flow.

## Own deployment

Prerequisites: Node.js, npm, a free Expo account, the Supabase CLI, a Supabase project, and an Anthropic API key.

```sh
npm install
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push --remote
supabase secrets set ANTHROPIC_API_KEY=YOUR_KEY AI_MODEL=claude-haiku-5-5
supabase functions deploy extract-tasks
cp .env.example .env
npx expo login
npx expo start
```

Set these public values in `.env` after copying the example:

```text
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

In Supabase Auth settings, enable the Email provider. Disable email confirmation for the shortest local test, or confirm the signup email before signing in. Edge Function JWT verification must remain enabled; do not deploy with `--no-verify-jwt`.

## Architecture

```mermaid
flowchart LR
  App[Expo mobile app] --> Auth[Supabase Auth]
  App --> DB[Supabase Postgres + RLS]
  App --> Fn[Supabase Edge Function]
  Fn --> DB
  Fn --> AI[Anthropic Messages API]
```

- The mobile app authenticates with Supabase and stores the session in AsyncStorage.
- RLS is the data security boundary: every task and AI rate-limit row is scoped to `auth.uid()`.
- The Edge Function uses the caller's JWT and anon client, never a privileged database key.
- The Anthropic key remains server-side. The app sends notes, the local date, and the device timezone to the function.
- AI output is untrusted. The function forces structured tool output, validates it with Zod, retries invalid output once, and returns at most 20 tasks.
- Extracted tasks stay in client memory for editing or exclusion. The database receives one batch insert only after explicit confirmation.

## Security and reliability

- `tasks` has separate authenticated select, insert, update, and delete RLS policies. Users cannot read or mutate another user's tasks.
- `ai_requests` permits only selecting and inserting the current user's rows. It has no client update or delete policy.
- Anonymous database access is revoked. The mobile client never sends `user_id`; Postgres fills it from `auth.uid()`.
- AI requests are limited to 10 per authenticated user per rolling hour.
- Task notes are limited to 3,000 characters, extraction results to 20 tasks, titles to 200 characters, and descriptions to 2,000 characters.
- The function logs error diagnostics only; it never logs task notes, API keys, or tokens.
- `.env` and Supabase local state are ignored. Only public URL/anon-key placeholders belong in the repository.
- Loading, empty, retry, authentication, network, invalid-AI-response, rate-limit, and save-failure states are visible in the UI. Submit controls are disabled while their request is running.

Run the client reliability simulations:

```sh
npm test
```

These tests cover React Native response-like error bodies, exact `INVALID_LLM_RESPONSE`, `LLM_UNAVAILABLE`, and `RATE_LIMITED` mapping, missing response bodies for offline/network failures, and rejection of a garbage successful AI payload.

## RLS isolation test

Apply the migration and start local Supabase, then run:

```sh
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres \
  -v ON_ERROR_STOP=1 \
  -f supabase/tests/rls_isolation.sql
```

The transaction creates two temporary user contexts and proves user B cannot select, update, delete, or forge ownership of user A's task. It must print five `PASS` notices followed by:

```text
PASS: all task RLS isolation checks completed
```

The same script can be pasted into the hosted SQL Editor on a non-production project. All test data is rolled back.

## Verification checklist

- T01–T04: sign up, sign in, restart the app to restore the session, then sign out.
- T05–T08: create, edit, complete, and delete a task.
- T09–T12: extract several tasks, edit one, exclude one, and save the confirmed batch.
- T13–T15: run `npm test`, then verify invalid-AI, unavailable-AI, and airplane-mode messages on a phone.
- T16: run the RLS isolation script and confirm every `PASS` line.
- T17: scan the working tree and full Git history for private keys before publishing.
- T18: from a clean clone, run `npm ci`, `npm test`, `npm run typecheck`, and `npx expo start`.

## How AI was used

- Codex implemented the Expo app, SQL migration and isolation test, Edge Function, reliability tests, and documentation from the supplied specification.
- ChatGPT/Claude were used by the project owner to develop and review the specification and expected extraction behavior.
- Verified by hand: authentication and session restoration, task CRUD, RLS isolation, the live Anthropic extraction example, AI review/edit/exclusion, batch saving, date handling, and Expo Go behavior.
- Verified automatically: strict TypeScript, Expo dependency compatibility, Android/iOS bundling, Deno type checking, client failure simulations, secret-pattern scanning, and clean-install commands.

## Trade-offs and known limitations

- The app uses one LLM provider and one server-configured model. There is no provider fallback.
- The rate limiter uses database rows and a count-before-insert flow. It is intentionally simple, but simultaneous requests can race at the threshold.
- Extracted review data is kept only in memory and is lost if the app process is terminated before saving.
- Tasks are sorted on the client because the required status/deadline/null/newest ordering is clearer at this assessment scale.
- There is no offline synchronization. Existing task data is not cached for offline use; network failures remain visible and retryable.
- Anon keys are public by design. A production project should still configure appropriate Auth rate limits and review Supabase project settings.
- SDK 58 is the stable Expo Go-compatible SDK selected by the official project generator at implementation time.
- `npm audit` reports three moderate `minimatch` advisories through Expo's fingerprint tooling. The offered forced fix downgrades Expo to SDK 52, so it is not applied; recheck after an SDK 58-compatible upstream fix is released.
- The demo video URL, public demo backend values, screenshot/GIF, and test-account placeholders must be filled by the repository owner before submission.
