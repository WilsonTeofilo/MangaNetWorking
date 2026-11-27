package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.controller.dto.vip.VipStatusResponseDto;
import com.manganetworking.service.VipSubscriptionApplicationService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

/**
 * Endpoints do Owner para gerenciamento de assinaturas VIP.
 * Coberto globalmente por SecurityConfig: /api/owner/** → hasRole('OWNER').
 */
@RestController
@RequestMapping("/api/owner/vip")
@PreAuthorize("hasRole('OWNER')")
public class OwnerVipController {

    private final VipSubscriptionApplicationService vipService;
    private final boolean vipEnabled;

    public OwnerVipController(
            VipSubscriptionApplicationService vipService,
            @Value("${platform.monetization.vip-enabled:false}") boolean vipEnabled
    ) {
        this.vipService = vipService;
        this.vipEnabled = vipEnabled;
    }

    @PostMapping("/activate/{subscriptionId}")
    public ResponseEntity<VipStatusResponseDto> activate(@PathVariable UUID subscriptionId) {
        if (!vipEnabled) {
            throw new ResponseStatusException(
                    HttpStatus.GONE,
                    "A assinatura VIP ainda não está disponível na plataforma.");
        }
        UUID ownerUserId = SecurityContextUtils.requireCurrentUserId();
        return ResponseEntity.ok(vipService.activate(subscriptionId, ownerUserId));
    }
}
