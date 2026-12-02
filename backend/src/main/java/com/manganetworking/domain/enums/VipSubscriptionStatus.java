package com.manganetworking.domain.enums;

/** Estados possíveis de uma assinatura VIP pré-pago via PIX. */
public enum VipSubscriptionStatus {
    PENDING_PAYMENT,
    ACTIVE,
    EXPIRED,
    CANCELLED
}
