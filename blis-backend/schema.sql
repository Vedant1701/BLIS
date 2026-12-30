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

-- Phase 7. Existing profiles stay private. Existing case titles remain editable.
ALTER TABLE users ADD COLUMN IF NOT EXISTS enabled boolean NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS listing text NOT NULL DEFAULT 'Private'
    CHECK (listing IN ('Private','Pending','Approved','Rejected'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
ALTER TABLE activity ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Saved'
    CHECK (status IN ('Saved','Open','On hold','Closed'));
ALTER TABLE activity ADD COLUMN IF NOT EXISTS hearing date;
ALTER TABLE activity ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS consultations (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    citizen uuid NOT NULL REFERENCES users,
    advocate uuid NOT NULL REFERENCES users,
    display_name text NOT NULL,
    subject text NOT NULL,
    slot timestamptz,
    status text NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending','Accepted','Declined','Completed','Cancelled')),
    reply text NOT NULL DEFAULT '',
    notes text NOT NULL DEFAULT '',
    revision integer NOT NULL DEFAULT 1,
    updated timestamptz NOT NULL DEFAULT now(),
    CHECK (citizen <> advocate)
);
CREATE INDEX IF NOT EXISTS citizen_requests ON consultations(citizen, updated DESC);
CREATE INDEX IF NOT EXISTS advocate_requests ON consultations(advocate, updated DESC);
CREATE UNIQUE INDEX IF NOT EXISTS pending_request ON consultations
    (citizen,advocate,lower(subject),coalesce(slot,'infinity'::timestamptz))
    WHERE status='Pending';
CREATE UNIQUE INDEX IF NOT EXISTS advocate_schedule ON consultations(advocate,slot)
    WHERE status='Accepted';
CREATE UNIQUE INDEX IF NOT EXISTS citizen_schedule ON consultations(citizen,slot)
    WHERE status='Accepted';

CREATE TABLE IF NOT EXISTS catalogue (
    key text PRIMARY KEY,
    active boolean NOT NULL,
    revision integer NOT NULL DEFAULT 1,
    updated timestamptz
);
CREATE TABLE IF NOT EXISTS audit_events (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor uuid NOT NULL REFERENCES users,
    action text NOT NULL,
    target text NOT NULL,
    occurred timestamptz NOT NULL DEFAULT now()
);

-- Phase 8. Existing users and provisioned staff keep access. Directory review
-- remains independent from approval of a new advocate account.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS admission text NOT NULL DEFAULT 'Approved'
    CHECK (admission IN ('Pending','Approved','Rejected'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS enrollment text;
CREATE TABLE IF NOT EXISTS email_challenges (
    email text NOT NULL,
    purpose text NOT NULL,
    secret_hash text NOT NULL,
    expires_at timestamptz NOT NULL,
    tries integer NOT NULL DEFAULT 0,
    issued integer NOT NULL DEFAULT 1,
    window_end timestamptz NOT NULL DEFAULT now() + interval '15 minutes',
    PRIMARY KEY (email, purpose)
);

-- Phase 10. Save only the explicitly chosen reference, never the originating query.
CREATE TABLE IF NOT EXISTS reading_list (
    owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    act text NOT NULL,
    identifier text NOT NULL,
    revision text NOT NULL,
    saved_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, act, identifier)
);
