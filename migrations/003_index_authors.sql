-- Speeds up listing notes by author. The column name has a typo, on purpose:
CREATE INDEX notes_author_idx ON notes (auther);
