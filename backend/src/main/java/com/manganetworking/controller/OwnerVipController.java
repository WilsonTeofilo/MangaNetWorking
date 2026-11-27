package com.manganetworking.controller;

import com.manganetworking.controller.dto.vip.VipStatusResponseDto;
import com.manganetworking.service.VipSubscriptionApplicationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Endpoints do Owner para gerenciamento de assinaturas VIP.
 * Coberto globalmente por SecurityConfig: /api/owner/** → hasRole('OWNER').
 */
@RestController
@RequestMapping("/api/owner/vip")
@PreAuthorize("hasRole('OWNER')")
public class OwnerVipController {

    @Value("${platform.monetization.vip-enabled:false}")
    private boolean vipEnabled;

    private final VipSubscriptionApplicationService vipService;

    public OwnerVipController(VipSubscriptionApplicationService vipService) {
        this.vipService = vipService;
    }

    /**
     * POST /api/owner/vip/activate/{subscriptionId}
     * Ativa manualmente uma assinatura PENDING_PAYMENT após confirmação do pagamento PIX.
     */
    @PostMapping("/activate/{subscriptionId}")
    public ResponseEntity<?> activate(
            @PathVariable UUID subscriptionId,
            Authentication auth
    ) {
        if (!vipEnabled) {
            return ResponseEntity.status(HttpStatus.GONE)
                    .body(Map.of(
                            "error", "FEATURE_DISABLED",
                            "message", "A assinatura VIP ainda não está disponível na plataforma."
                    ));
        }
        UUID ownerUserId = UUID.fromString(auth.getName());
        VipStatusResponseDto response = vipService.activate(subscriptionId, ownerUserId);
        return ResponseEntity.ok(response);
    }
}
