ALTER TABLE chapters
    ADD COLUMN visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED';

CREATE INDEX idx_chapters_work_visibility ON chapters(work_id, visibility);
