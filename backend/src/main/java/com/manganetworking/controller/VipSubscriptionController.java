package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.controller.dto.vip.CreateVipSubscriptionRequestDto;
import com.manganetworking.controller.dto.vip.VipStatusResponseDto;
import com.manganetworking.service.VipSubscriptionApplicationService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/**
 * Endpoints de assinatura VIP pré-pago via PIX (Cofre Único).
 * Controlado exclusivamente pela flag de servidor {@code platform.monetization.vip-enabled}.
 */
@RestController
@RequestMapping("/api/vip/pix")
public class VipSubscriptionController {

    private final VipSubscriptionApplicationService vipService;
    private final boolean vipEnabled;

    public VipSubscriptionController(
            VipSubscriptionApplicationService vipService,
            @Value("${platform.monetization.vip-enabled:false}") boolean vipEnabled
    ) {
        this.vipService = vipService;
        this.vipEnabled = vipEnabled;
    }

    @PostMapping("/create-pending")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<VipStatusResponseDto> createPending(
            @Valid @RequestBody CreateVipSubscriptionRequestDto request
    ) {
        ensureVipEnabled();
        UUID userId = SecurityContextUtils.requireCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(vipService.createPending(userId, request));
    }

    @GetMapping("/status")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<VipStatusResponseDto> getStatus() {
        ensureVipEnabled();
        UUID userId = SecurityContextUtils.requireCurrentUserId();
        return vipService.getLatestStatus(userId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    private void ensureVipEnabled() {
        if (!vipEnabled) {
            throw new ResponseStatusException(
                    HttpStatus.GONE,
                    "A assinatura VIP ainda não está disponível na plataforma.");
        }
    }
}
