-- Shelf / 001: initial schema for Neon Managed Better Auth + Data API.
-- Run once on your intended production database, AFTER enabling Auth and Data API.
-- This transaction intentionally fails rather than overwriting existing tables.
-- Existing browser data is imported separately by the app, never seeded here.

BEGIN;

CREATE TABLE public.books (
    user_id text NOT NULL DEFAULT auth.user_id(),
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    title text NOT NULL CHECK (length(btrim(title)) > 0),
    author text NOT NULL,
    format text NOT NULL CHECK (format IN ('Physical', 'Audiobook')),
    status text NOT NULL DEFAULT 'Want to read'
        CHECK (status IN ('Want to read', 'Reading', 'Finished')),
    total integer NOT NULL CHECK (total > 0),
    progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= total),
    google_id text,
    isbn text,
    image text,
    color text CHECK (color IS NULL OR color ~ '^#[0-9a-fA-F]{6}$'),
    added_on date,
    -- Preserves previously saved progress when there are no dated reading logs.
    baseline_date date,
    baseline_progress integer CHECK (baseline_progress >= 0),
    baseline_status text CHECK (baseline_status IN ('Want to read', 'Reading', 'Finished')),
    baseline_format text CHECK (baseline_format IN ('Physical', 'Audiobook')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE public.reading_updates (
    user_id text NOT NULL DEFAULT auth.user_id(),
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    book_id text NOT NULL,
    logged_on date NOT NULL,
    format text NOT NULL CHECK (format IN ('Physical', 'Audiobook')),
    -- Physical: absolute page number. Audiobook: absolute minutes listened.
    progress integer NOT NULL CHECK (progress >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id, book_id)
        REFERENCES public.books (user_id, id) ON DELETE CASCADE
);

CREATE INDEX reading_updates_user_date_idx
    ON public.reading_updates (user_id, logged_on DESC, created_at DESC);

CREATE INDEX reading_updates_book_date_idx
    ON public.reading_updates (user_id, book_id, logged_on DESC, created_at DESC);

CREATE TABLE public.notes (
    user_id text NOT NULL DEFAULT auth.user_id(),
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    book_id text,
    note_text text NOT NULL CHECK (length(btrim(note_text)) > 0),
    location text,
    noted_on date NOT NULL DEFAULT CURRENT_DATE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id, book_id)
        REFERENCES public.books (user_id, id) ON DELETE CASCADE
);

CREATE INDEX notes_book_idx ON public.notes (user_id, book_id, noted_on DESC);

CREATE TABLE public.vocabulary (
    user_id text NOT NULL DEFAULT auth.user_id(),
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    book_id text,
    word text NOT NULL CHECK (length(btrim(word)) > 0),
    definition text NOT NULL CHECK (length(btrim(definition)) > 0),
    context text,
    part_of_speech text,
    phonetic text,
    pronunciation_audio_url text,
    location text,
    added_on date NOT NULL DEFAULT CURRENT_DATE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id),
    FOREIGN KEY (user_id, book_id)
        REFERENCES public.books (user_id, id) ON DELETE CASCADE
);

CREATE INDEX vocabulary_book_idx ON public.vocabulary (user_id, book_id, added_on DESC);

CREATE TABLE public.lists (
    user_id text NOT NULL DEFAULT auth.user_id(),
    id text NOT NULL DEFAULT gen_random_uuid()::text,
    name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, id)
);

CREATE TABLE public.list_books (
    user_id text NOT NULL DEFAULT auth.user_id(),
    list_id text NOT NULL,
    book_id text NOT NULL,
    sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, list_id, book_id),
    FOREIGN KEY (user_id, list_id)
        REFERENCES public.lists (user_id, id) ON DELETE CASCADE,
    FOREIGN KEY (user_id, book_id)
        REFERENCES public.books (user_id, id) ON DELETE CASCADE
);

CREATE INDEX list_books_book_idx ON public.list_books (user_id, book_id);

CREATE TABLE public.user_settings (
    user_id text PRIMARY KEY DEFAULT auth.user_id(),
    theme text NOT NULL DEFAULT 'system'
        CHECK (theme IN ('system', 'light', 'dark')),
    accent_color text CHECK (accent_color IS NULL OR accent_color ~ '^#[0-9a-fA-F]{6}$'),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Text identifiers match the auth JWT subject and preserve existing app IDs.
-- Composite foreign keys prevent cross-account relationships.
-- Lock down every application table, including both collection tables.
DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY[
        'books', 'reading_updates', 'notes', 'vocabulary',
        'lists', 'list_books', 'user_settings'
    ]
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anonymous, authenticated', table_name);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', table_name);
        EXECUTE format(
            'CREATE POLICY shelf_owner_only ON public.%I FOR ALL TO authenticated
             USING (user_id = (SELECT auth.user_id()))
             WITH CHECK (user_id = (SELECT auth.user_id()))',
            table_name
        );
    END LOOP;
END;
$$;

COMMIT;

-- After success, refresh the Data API schema cache and run its security advisors.
-- Review that each table has RLS enabled and a shelf_owner_only policy.
