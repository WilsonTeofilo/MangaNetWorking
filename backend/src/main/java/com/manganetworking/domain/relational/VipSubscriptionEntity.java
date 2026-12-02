package com.manganetworking.domain.relational;

import com.manganetworking.domain.enums.VipSubscriptionStatus;
import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Registro de assinatura VIP pré-pago via PIX (Cofre Único).
 *
 * <p>O status flui: PENDING_PAYMENT → ACTIVE (ativado pelo Owner após confirmação do PIX)
 * → EXPIRED (rebaixado pelo scheduler) | CANCELLED (cancelado manualmente).</p>
 *
 * <p><strong>Importante:</strong> toda a funcionalidade VIP é controlada pela flag
 * {@code platform.monetization.vip-enabled}. Com a flag {@code false} os endpoints
 * retornam {@code 410 Gone} e esta entidade não é acessada pelos controllers.</p>
 */
@Entity
@Table(name = "vip_subscriptions")
public class VipSubscriptionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private VipSubscriptionStatus status = VipSubscriptionStatus.PENDING_PAYMENT;

    @Column(precision = 10, scale = 2)
    private BigDecimal amountBrl;

    @Column(nullable = false)
    private Integer durationMonths = 1;

    private LocalDateTime startsAt;

    @Column(nullable = false)
    private LocalDateTime expiresAt;

    /** UUID do usuário OWNER que confirmou o pagamento PIX. */
    @Column(name = "activated_by")
    private UUID activatedBy;

    private LocalDateTime activatedAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public VipSubscriptionEntity() {}

    // ─── Getters & Setters ───────────────────────────────────────────────────

    public UUID getId() { return id; }

    public UserEntity getUser() { return user; }
    public void setUser(UserEntity user) { this.user = user; }

    public VipSubscriptionStatus getStatus() { return status; }
    public void setStatus(VipSubscriptionStatus status) { this.status = status; }

    public BigDecimal getAmountBrl() { return amountBrl; }
    public void setAmountBrl(BigDecimal amountBrl) { this.amountBrl = amountBrl; }

    public Integer getDurationMonths() { return durationMonths; }
    public void setDurationMonths(Integer durationMonths) { this.durationMonths = durationMonths; }

    public LocalDateTime getStartsAt() { return startsAt; }
    public void setStartsAt(LocalDateTime startsAt) { this.startsAt = startsAt; }

    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime expiresAt) { this.expiresAt = expiresAt; }

    public UUID getActivatedBy() { return activatedBy; }
    public void setActivatedBy(UUID activatedBy) { this.activatedBy = activatedBy; }

    public LocalDateTime getActivatedAt() { return activatedAt; }
    public void setActivatedAt(LocalDateTime activatedAt) { this.activatedAt = activatedAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
}
