package com.manganetworking.service;

import com.manganetworking.controller.dto.vip.CreateVipSubscriptionRequestDto;
import com.manganetworking.controller.dto.vip.VipStatusResponseDto;
import com.manganetworking.domain.enums.VipSubscriptionStatus;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.VipSubscriptionEntity;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.repository.jpa.VipSubscriptionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Serviço de assinaturas VIP por PIX pré-pago (Cofre Único).
 *
 * <p>Responsabilidades:</p>
 * <ul>
 *   <li>Criar registro PENDING_PAYMENT para o usuário confirmar o PIX</li>
 *   <li>Ativar a assinatura manualmente (apenas Owner)</li>
 *   <li>Expirar automaticamente assinaturas vencidas via scheduler</li>
 * </ul>
 *
 * <p><strong>Nota de segurança:</strong> este service não valida a flag
 * {@code platform.monetization.vip-enabled} — a validação é responsabilidade
 * exclusiva do {@link com.manganetworking.controller.VipSubscriptionController}.</p>
 */
@Service
public class VipSubscriptionApplicationService {

    private static final Logger log = LoggerFactory.getLogger(VipSubscriptionApplicationService.class);

    /** Preço fixo por mês de VIP (pode ser externalizado para configuração futura). */
    private static final BigDecimal PRICE_PER_MONTH = new BigDecimal("9.90");

    private final VipSubscriptionRepository vipRepo;
    private final UserRepository userRepo;

    public VipSubscriptionApplicationService(VipSubscriptionRepository vipRepo,
                                              UserRepository userRepo) {
        this.vipRepo = vipRepo;
        this.userRepo = userRepo;
    }

    // ─── Criação de assinatura pendente ─────────────────────────────────────

    @Transactional
    public VipStatusResponseDto createPending(UUID userId, CreateVipSubscriptionRequestDto request) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado: " + userId));

        int months = request.durationMonths();
        BigDecimal amount = PRICE_PER_MONTH.multiply(BigDecimal.valueOf(months));

        // Calcula a expiração a partir de agora (pois não sabemos quando o PIX será pago)
        LocalDateTime expiresAt = LocalDateTime.now().plusMonths(months);

        VipSubscriptionEntity sub = new VipSubscriptionEntity();
        sub.setUser(user);
        sub.setDurationMonths(months);
        sub.setAmountBrl(amount);
        sub.setExpiresAt(expiresAt);
        sub.setStatus(VipSubscriptionStatus.PENDING_PAYMENT);

        VipSubscriptionEntity saved = vipRepo.save(sub);
        return toStatusDto(saved);
    }

    // ─── Consulta de status ──────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Optional<VipStatusResponseDto> getLatestStatus(UUID userId) {
        return vipRepo.findTopByUserIdOrderByCreatedAtDesc(userId)
                .map(this::toStatusDto);
    }

    // ─── Ativação manual pelo Owner ──────────────────────────────────────────

    @Transactional
    public VipStatusResponseDto activate(UUID subscriptionId, UUID ownerUserId) {
        VipSubscriptionEntity sub = vipRepo.findById(subscriptionId)
                .orElseThrow(() -> new IllegalArgumentException(
                        "Assinatura não encontrada: " + subscriptionId));

        if (sub.getStatus() != VipSubscriptionStatus.PENDING_PAYMENT) {
            throw new IllegalStateException(
                    "Apenas assinaturas PENDING_PAYMENT podem ser ativadas. Status atual: " + sub.getStatus());
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiresAt = now.plusMonths(sub.getDurationMonths());

        sub.setStatus(VipSubscriptionStatus.ACTIVE);
        sub.setStartsAt(now);
        sub.setExpiresAt(expiresAt);
        sub.setActivatedBy(ownerUserId);
        sub.setActivatedAt(now);

        // Propaga VIP para o perfil do usuário
        UserEntity user = sub.getUser();
        user.setVip(true);
        user.setVipExpiresAt(expiresAt);
        userRepo.save(user);

        log.info("VIP ativado para user={} até {} por owner={}", user.getId(), expiresAt, ownerUserId);

        return toStatusDto(vipRepo.save(sub));
    }

    // ─── Scheduler: rebaixamento automático ─────────────────────────────────

    /**
     * Executa a cada hora para rebaixar usuários com VIP expirado.
     * Sobrecarga mínima: query indexada em (status, expires_at).
     */
    @Scheduled(cron = "0 0 * * * *")
    @Transactional
    public void expireVipSubscriptions() {
        List<VipSubscriptionEntity> expired = vipRepo.findExpiredActive(LocalDateTime.now());

        for (VipSubscriptionEntity sub : expired) {
            sub.setStatus(VipSubscriptionStatus.EXPIRED);
            vipRepo.save(sub);

            UserEntity user = sub.getUser();
            if (user != null) {
                user.setVip(false);
                user.setVipExpiresAt(null);
                userRepo.save(user);
                log.info("VIP expirado e rebaixado para user={}", user.getId());
            }
        }

        if (!expired.isEmpty()) {
            log.info("Rebaixamento VIP concluído: {} assinaturas expiradas.", expired.size());
        }
    }

    // ─── Mapper ─────────────────────────────────────────────────────────────

    private VipStatusResponseDto toStatusDto(VipSubscriptionEntity sub) {
        return new VipStatusResponseDto(
                sub.getId(),
                sub.getStatus().name(),
                sub.getAmountBrl(),
                sub.getDurationMonths(),
                sub.getStartsAt(),
                sub.getExpiresAt(),
                sub.getCreatedAt()
        );
    }
}
