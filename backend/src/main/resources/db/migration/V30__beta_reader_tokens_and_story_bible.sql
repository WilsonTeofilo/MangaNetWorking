CREATE TABLE beta_reader_tokens (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id      UUID        NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
    creator_id      UUID        NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    token_hash      VARCHAR(64) NOT NULL UNIQUE,
    expires_at      TIMESTAMP   NOT NULL,
    created_at      TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_beta_tokens_hash    ON beta_reader_tokens(token_hash);
CREATE INDEX idx_beta_tokens_chapter ON beta_reader_tokens(chapter_id);
CREATE INDEX idx_beta_tokens_creator ON beta_reader_tokens(creator_id);

CREATE TABLE story_bible_notes (
    id          UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id     UUID         NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    creator_id  UUID         NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    title       VARCHAR(150) NOT NULL,
    content     TEXT         NOT NULL,
    category    VARCHAR(50)  NOT NULL DEFAULT 'OTHER',
    created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_story_bible_work    ON story_bible_notes(work_id);
CREATE INDEX idx_story_bible_creator ON story_bible_notes(creator_id);
