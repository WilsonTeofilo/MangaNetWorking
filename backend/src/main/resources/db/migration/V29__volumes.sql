CREATE TABLE volumes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE,
    volume_number INT NOT NULL,
    title VARCHAR(150),
    cover_url VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_volumes_work_number UNIQUE (work_id, volume_number)
);

CREATE INDEX idx_volumes_work_id ON volumes(work_id);

ALTER TABLE chapters ADD COLUMN volume_id UUID REFERENCES volumes(id);

INSERT INTO volumes (id, work_id, volume_number, title, status, created_at, updated_at)
SELECT gen_random_uuid(), w.id, 1, 'Volume 1', 'IN_PROGRESS', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM works w
WHERE NOT EXISTS (
    SELECT 1 FROM volumes v WHERE v.work_id = w.id AND v.volume_number = 1
);

UPDATE chapters c
SET volume_id = (
    SELECT v.id
    FROM volumes v
    WHERE v.work_id = c.work_id AND v.volume_number = 1
    LIMIT 1
)
WHERE c.volume_id IS NULL;

ALTER TABLE chapters ALTER COLUMN volume_id SET NOT NULL;

CREATE INDEX idx_chapters_volume_id ON chapters(volume_id);
