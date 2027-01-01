-- Add loan tracking and selected catalog metadata without changing existing books.
BEGIN;
ALTER TABLE public.books
 ADD COLUMN IF NOT EXISTS is_library boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS return_date date,
 ADD COLUMN IF NOT EXISTS description text,
 ADD COLUMN IF NOT EXISTS cover_source text,
 ADD COLUMN IF NOT EXISTS description_source text,
 ADD COLUMN IF NOT EXISTS hardcover_id text;
COMMIT;
-- Refresh the Data API schema cache after this migration.
