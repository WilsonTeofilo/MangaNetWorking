package com.manganetworking.service;

import com.manganetworking.config.properties.PlatformProperties;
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
 *   <li>Criar registro PENDING_PAYMENT (cancelando pendentes anteriores para evitar acúmulo)</li>
 *   <li>Ativar a assinatura manualmente com lock pessimista (estendendo se já ativo)</li>
 *   <li>Expirar automaticamente assinaturas vencidas via scheduler</li>
 * </ul>
 */
@Service
public class VipSubscriptionApplicationService {

    private static final Logger log = LoggerFactory.getLogger(VipSubscriptionApplicationService.class);

    private final VipSubscriptionRepository vipRepo;
    private final UserRepository userRepo;
    private final PlatformProperties properties;

    public VipSubscriptionApplicationService(VipSubscriptionRepository vipRepo,
                                             UserRepository userRepo,
                                             PlatformProperties properties) {
        this.vipRepo = vipRepo;
        this.userRepo = userRepo;
        this.properties = properties;
    }

    @Transactional
    public VipStatusResponseDto createPending(UUID userId, CreateVipSubscriptionRequestDto request) {
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Usuário não encontrado."));

        // Cancela pedidos pendentes anteriores para evitar spam/acúmulo na tabela
        List<VipSubscriptionEntity> pending = vipRepo.findAllByUserIdAndStatus(
                userId, VipSubscriptionStatus.PENDING_PAYMENT);
        for (VipSubscriptionEntity old : pending) {
            old.setStatus(VipSubscriptionStatus.CANCELLED);
        }
        if (!pending.isEmpty()) {
            vipRepo.saveAll(pending);
        }

        int months = request.durationMonths();
        BigDecimal pricePerMonth = properties != null && properties.getVipPrice() != null
                ? properties.getVipPrice()
                : new BigDecimal("23.00");
        BigDecimal amount = pricePerMonth.multiply(BigDecimal.valueOf(months));
        LocalDateTime expiresAt = LocalDateTime.now().plusMonths(months);

        VipSubscriptionEntity sub = new VipSubscriptionEntity();
        sub.setUser(user);
        sub.setDurationMonths(months);
        sub.setAmountBrl(amount);
        sub.setExpiresAt(expiresAt);
        sub.setStatus(VipSubscriptionStatus.PENDING_PAYMENT);

        return toStatusDto(vipRepo.save(sub));
    }

    @Transactional(readOnly = true)
    public Optional<VipStatusResponseDto> getLatestStatus(UUID userId) {
        return vipRepo.findTopByUserIdOrderByCreatedAtDesc(userId)
                .map(this::toStatusDto);
    }

    @Transactional
    public VipStatusResponseDto activate(UUID subscriptionId, UUID ownerUserId) {
        VipSubscriptionEntity sub = vipRepo.findByIdForUpdate(subscriptionId)
                .orElseThrow(() -> new IllegalArgumentException("Assinatura não encontrada."));

        if (sub.getStatus() != VipSubscriptionStatus.PENDING_PAYMENT) {
            throw new IllegalStateException(
                    "Apenas assinaturas PENDING_PAYMENT podem ser ativadas. Status atual: " + sub.getStatus());
        }

        UserEntity user = sub.getUser();
        LocalDateTime now = LocalDateTime.now();
        // Se o usuário já possui VIP ativo, estende a partir do vencimento atual
        LocalDateTime baseStart = (user.isVipActive() && user.getVipExpiresAt() != null)
                ? user.getVipExpiresAt()
                : now;
        LocalDateTime expiresAt = baseStart.plusMonths(sub.getDurationMonths());

        sub.setStatus(VipSubscriptionStatus.ACTIVE);
        sub.setStartsAt(now);
        sub.setExpiresAt(expiresAt);
        sub.setActivatedBy(ownerUserId);
        sub.setActivatedAt(now);

        user.setVip(true);
        user.setVipExpiresAt(expiresAt);
        userRepo.save(user);

        log.info("VIP ativado para user={} até {} por owner={}", user.getId(), expiresAt, ownerUserId);
        return toStatusDto(vipRepo.save(sub));
    }

    @Scheduled(cron = "0 0 * * * *")
    @Transactional
    public void expireVipSubscriptions() {
        List<VipSubscriptionEntity> expired = vipRepo.findExpiredActive(LocalDateTime.now());
        for (VipSubscriptionEntity sub : expired) {
            sub.setStatus(VipSubscriptionStatus.EXPIRED);
            UserEntity user = sub.getUser();
            if (user != null) {
                user.setVip(false);
                user.setVipExpiresAt(null);
                userRepo.save(user);
            }
        }
        if (!expired.isEmpty()) {
            vipRepo.saveAll(expired);
            log.info("Rebaixamento VIP concluído: {} assinaturas expiradas.", expired.size());
        }
    }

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
