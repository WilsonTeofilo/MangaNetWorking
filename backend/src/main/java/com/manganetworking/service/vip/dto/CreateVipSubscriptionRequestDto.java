package com.manganetworking.service.vip.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * Requisição para criação de assinatura VIP pré-pago pendente.
 */
public record CreateVipSubscriptionRequestDto(
        @Min(1) @Max(12) int durationMonths
) {}
