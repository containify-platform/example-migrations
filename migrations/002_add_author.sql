-- A later change: notes get an author. Existing rows get the default.
ALTER TABLE notes ADD COLUMN author text NOT NULL DEFAULT 'anonymous';
