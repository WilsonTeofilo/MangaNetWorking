CREATE TABLE account_cleanup_pending (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
