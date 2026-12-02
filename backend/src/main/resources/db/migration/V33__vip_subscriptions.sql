-- V33: Tabela de assinaturas VIP pré-pago via PIX (Cofre Único)
-- A funcionalidade permanece DESATIVADA por feature flag (platform.monetization.vip-enabled=false).
-- A ativação é feita EXCLUSIVAMENTE via variável de ambiente no servidor — nunca por UI.

CREATE TABLE vip_subscriptions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status          VARCHAR(30) NOT NULL DEFAULT 'PENDING_PAYMENT',
    amount_brl      NUMERIC(10, 2),
    duration_months INTEGER     NOT NULL DEFAULT 1,
    starts_at       TIMESTAMP,
    expires_at      TIMESTAMP   NOT NULL,
    activated_by    UUID        REFERENCES users(id),   -- owner que confirmou o PIX
    activated_at    TIMESTAMP,
    created_at      TIMESTAMP   NOT NULL DEFAULT NOW(),
    CONSTRAINT vip_status_check CHECK (status IN (
        'PENDING_PAYMENT', 'ACTIVE', 'EXPIRED', 'CANCELLED'
    ))
);

CREATE INDEX idx_vip_subscriptions_user    ON vip_subscriptions(user_id);
CREATE INDEX idx_vip_subscriptions_status  ON vip_subscriptions(status, expires_at);

COMMENT ON TABLE vip_subscriptions IS
    'Histórico de assinaturas VIP por PIX pré-pago. Ativação manual pelo owner após confirmação do pagamento.';
