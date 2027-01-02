# Shelf

Personal reading journal for physical books and audiobooks. The existing design, progress forms, activity heatmap and editable history, collections, notes, vocabulary and pronunciation are preserved.

## Deploy

1. In Neon, enable Managed Better Auth and Data API on the same branch/database. Run `neon/001_initial_schema.sql` once (skip if already completed). Refresh the Data API schema cache and check security advisors.
2. In Vercel, open the project > Settings > Environment Variables and add the following to Production (and Preview if desired):
   - `VITE_NEON_AUTH_URL`: exact HTTPS Auth URL from Neon Auth settings.
   - `VITE_NEON_DATA_API_URL`: exact HTTPS Data API URL from Neon Data API settings, including /rest/v1.
   - `GOOGLE_BOOKS_API_KEY`: your Google Books API key. It is server-only. Never prefix it with VITE_.
3. In Neon Auth, add your Vercel production origin and `https://shelf.abelrodrz.com` to trusted domains. Enable email/password authentication and configure email verification if desired.
4. Redeploy the latest main commit. The repository's Vercel config uses Vite and npm. If Vercel has old project overrides, set Framework Preset to Vite, build command to npm run build, output directory to dist.
5. Open the deployed site, create an account, and check your email if verification is required. Sign in and add a test book, then reload to verify the database sync. Test a second browser with the same credentials.

Google Books searches through a bounded Vercel function at /api/books. Restrict the Google API key to Books API and set a reasonable quota. The search endpoint requires a token accepted by the Neon Data API. Add a Vercel Firewall rate limit if available, and disable public signup in Neon Auth after creating your personal account if you do not want other accounts. Dictionary lookup and browser speech synthesis require no key.

## Existing data

New accounts begin empty. Export the library from the old site under Settings > Export. On the new app, sign in and import that JSON in Settings into an empty account. In a browser with previous local data, the sign-in screen also offers a legacy export. Import is explicit; no sample data is silently uploaded. Keep the exported file private.

The account's books, history, lists, notes, words and preferences use authenticated Data API calls with row-level security. The app writes changed rows only and shows save/retry status. There is no offline sync or cross-device conflict resolution; avoid simultaneous edits to the same book and reload on another device to see recent changes. If a save fails, retry or export before leaving the page.

## Local development

Copy .env.example to .env.local and fill in the URLs and key. Run npm install and npm run dev. For the Google Books Vercel function, use vercel dev with the same environment variables. Never commit actual keys or reading exports.

### Library loans and book metadata
Run `neon/002_book_metadata.sql` in the production database and refresh the Data API schema cache before deploying. Add `HARDCOVER_API_KEY` as a server-side Vercel environment variable (never use a `VITE_` prefix). Existing records are preserved. Custom pasted images are resized and saved in the book's image field.

### Automatic library loan email reminders

Shelf checks the configured account's library loans every morning and sends one email per book two days before its return date and again on the due date. The scheduled job uses Chicago calendar dates and runs at 13:00 UTC (7 AM CST / 8 AM CDT; Vercel Hobby can start later within the scheduled hour). It runs even when Shelf is closed.

One-time production setup:

1. In the Neon SQL Editor, on the same branch and database as Shelf, run `neon/003_loan_reminders.sql` (after migration 002). It creates a private delivery ledger to prevent duplicate reminders, and leaves existing books unchanged.
2. Create a free [Resend](https://resend.com/) account, verify a sending domain in Resend, and create a sending-only API key scoped to that domain.
3. In the Shelf project in Vercel, add these **server-only Production** environment variables. Do not add a `VITE_` prefix or commit their values.
   - `RESEND_API_KEY`: your sending-only Resend API key.
   - `SHELF_REMINDER_FROM`: a verified sender, e.g. `Shelf <reminders@rodrz.me>` if that domain is verified.
   - `SHELF_REMINDER_EMAIL`: the exact email of your Shelf login. Only this one account receives reminders.
   - `SHELF_DATABASE_URL`: a Neon PostgreSQL connection string for the production database owner (not the Data API URL). The server needs to read the chosen account's loans and write the private ledger. Keep this credential secret.
   - `CRON_SECRET`: a unique randomly generated secret (32+ characters). Vercel uses it to authenticate cron requests.
4. Redeploy, then check the production project's Cron Jobs dashboard for `/api/loan-reminders`. You can run it manually from there after setup to check today's eligible loans. A successful JSON response reports counts only; a failed job can be retried the same day.
5. To stop a loan's future reminders, edit its return date when it is renewed, or clear the return date/uncheck Library book when returned. Finished reading status alone does not mark a loan returned.

The schedule only sends on the two relevant calendar days, not on every day a book is overdue. If a provider or database outage prevents a send, the handler retries transient email errors but does not send a stale reminder on the next day. Resend's idempotency key and the private delivery ledger prevent repeat sends for the same loan, return date, and offset.
