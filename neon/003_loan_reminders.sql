-- Shelf: private delivery ledger for automatic loan email reminders.
-- Run after 002_book_metadata.sql, using the production database owner.
BEGIN;
CREATE SCHEMA IF NOT EXISTS shelf_private;
REVOKE ALL ON SCHEMA shelf_private FROM PUBLIC, anonymous, authenticated;
CREATE TABLE IF NOT EXISTS shelf_private.loan_reminder_deliveries (
  user_id text NOT NULL,
  book_id text NOT NULL,
  due_date date NOT NULL,
  days_before smallint NOT NULL CHECK (days_before IN (0,2)),
  provider_id text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id, due_date, days_before),
  FOREIGN KEY (user_id, book_id) REFERENCES public.books (user_id, id) ON DELETE CASCADE
);
ALTER TABLE shelf_private.loan_reminder_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shelf_private.loan_reminder_deliveries FROM PUBLIC, anonymous, authenticated;
CREATE INDEX IF NOT EXISTS shelf_loan_due_idx ON public.books (user_id, return_date)
  WHERE is_library AND return_date IS NOT NULL;
COMMIT;
-- No browser/Data API access is needed for this ledger. Existing book data is unchanged.
