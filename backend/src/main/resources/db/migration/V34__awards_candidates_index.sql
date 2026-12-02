-- V34: Índice composto para o ranking semestral do OwnerAwardsApplicationService
CREATE INDEX IF NOT EXISTS idx_works_awards_candidates
    ON works (work_format, status, created_at, total_views DESC, total_likes DESC);
