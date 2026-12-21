CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY,
    name text NOT NULL,
    email text UNIQUE NOT NULL,
    password_hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('citizen','advocate','admin')),
    dark boolean NOT NULL DEFAULT false,
    language text NOT NULL DEFAULT 'English',
    profile jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
    digest text PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS activity (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('Case','Draft document')),
    title text NOT NULL,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_activity ON activity(owner_id,id);
CREATE TABLE IF NOT EXISTS messages (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    question text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS user_messages ON messages(owner_id,id);
CREATE TABLE IF NOT EXISTS login_attempts (
    email text PRIMARY KEY, attempts int NOT NULL, until timestamptz NOT NULL
);

-- Phase 3. Preserve the original question and freeze the response seen at send time.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS research jsonb;
CREATE TABLE IF NOT EXISTS legal_sections (
    revision text NOT NULL,
    act text NOT NULL,
    section_no integer NOT NULL CHECK(section_no>0),
    pdf_page integer NOT NULL CHECK(pdf_page>0),
    keywords tsvector NOT NULL,
    PRIMARY KEY (revision, act, section_no)
);
CREATE INDEX IF NOT EXISTS legal_keywords ON legal_sections USING gin(keywords);
