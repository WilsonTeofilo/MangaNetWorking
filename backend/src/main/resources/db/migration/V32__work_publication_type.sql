ALTER TABLE works ADD COLUMN publication_type VARCHAR(20) NOT NULL DEFAULT 'SERIALIZED';
CREATE INDEX idx_works_publication_type ON works (publication_type);
