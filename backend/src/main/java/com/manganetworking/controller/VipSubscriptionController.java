package com.manganetworking.controller;

import com.manganetworking.controller.dto.vip.CreateVipSubscriptionRequestDto;
import com.manganetworking.controller.dto.vip.VipStatusResponseDto;
import com.manganetworking.service.VipSubscriptionApplicationService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Endpoints de assinatura VIP pré-pago via PIX (Cofre Único).
 *
 * <p><strong>Todos os endpoints verificam a feature flag
 * {@code platform.monetization.vip-enabled} e retornam {@code 410 Gone}
 * enquanto a monetização estiver desativada.</strong></p>
 *
 * <p>A flag é controlada EXCLUSIVAMENTE por variável de ambiente no servidor
 * ({@code PLATFORM_MONETIZATION_VIP_ENABLED=true}). Nunca por botão na UI.</p>
 */
@RestController
@RequestMapping("/api/vip/pix")
public class VipSubscriptionController {

    @Value("${platform.monetization.vip-enabled:false}")
    private boolean vipEnabled;

    private final VipSubscriptionApplicationService vipService;

    public VipSubscriptionController(VipSubscriptionApplicationService vipService) {
        this.vipService = vipService;
    }

    // ─── Verificação helper ──────────────────────────────────────────────────

    private ResponseEntity<Map<String, String>> featureDisabled() {
        return ResponseEntity.status(HttpStatus.GONE)
                .body(Map.of(
                        "error", "FEATURE_DISABLED",
                        "message", "A assinatura VIP ainda não está disponível na plataforma."
                ));
    }

    // ─── Usuário autenticado: criar assinatura pendente ──────────────────────

    /**
     * POST /api/vip/pix/create-pending
     * Cria um registro de assinatura VIP com status PENDING_PAYMENT.
     * O usuário deve então pagar via PIX e aguardar confirmação manual pelo Owner.
     */
    @PostMapping("/create-pending")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> createPending(
            @Valid @RequestBody CreateVipSubscriptionRequestDto request,
            Authentication auth
    ) {
        if (!vipEnabled) return featureDisabled();
        UUID userId = UUID.fromString(auth.getName());
        VipStatusResponseDto response = vipService.createPending(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // ─── Usuário autenticado: consultar status da assinatura ─────────────────

    /**
     * GET /api/vip/pix/status
     * Retorna a assinatura VIP mais recente do usuário autenticado.
     */
    @GetMapping("/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getStatus(Authentication auth) {
        if (!vipEnabled) return featureDisabled();
        UUID userId = UUID.fromString(auth.getName());
        Optional<VipStatusResponseDto> status = vipService.getLatestStatus(userId);
        return status.<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

}
