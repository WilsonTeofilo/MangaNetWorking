package com.manganetworking.controller.dto.vip;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Resposta do endpoint de status VIP do usuário autenticado.
 */
public record VipStatusResponseDto(
        UUID subscriptionId,
        String status,
        BigDecimal amountBrl,
        Integer durationMonths,
        LocalDateTime startsAt,
        LocalDateTime expiresAt,
        LocalDateTime createdAt
) {}
