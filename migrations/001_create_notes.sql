-- The first migration: a table for the guestbook's notes.
CREATE TABLE notes (
	id bigserial PRIMARY KEY,
	body text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now()
);
