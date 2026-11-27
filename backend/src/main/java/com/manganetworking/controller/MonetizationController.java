package com.manganetworking.controller;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.monetization.MonetizationService;
import com.manganetworking.service.monetization.PaymentGatewayPort;
import com.manganetworking.service.monetization.dto.LedgerEntryResponseDto;
import com.manganetworking.service.monetization.dto.DonationCheckoutRequestDto;
import com.manganetworking.service.monetization.dto.MembershipCheckoutRequestDto;
import com.manganetworking.service.monetization.dto.CheckoutResponseDto;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/monetization")
public class MonetizationController {

    private final MonetizationService monetizationService;
    private final PaymentGatewayPort paymentGatewayPort;
    private final boolean creatorMonetizationEnabled;

    public MonetizationController(
            MonetizationService monetizationService,
            PaymentGatewayPort paymentGatewayPort,
            @Value("${platform.monetization.creator-enabled:false}") boolean creatorMonetizationEnabled
    ) {
        this.monetizationService = monetizationService;
        this.paymentGatewayPort = paymentGatewayPort;
        this.creatorMonetizationEnabled = creatorMonetizationEnabled;
    }

    @PostMapping("/donations/checkout")
    public ResponseEntity<CheckoutResponseDto> createDonationCheckout(@Valid @RequestBody DonationCheckoutRequestDto dto) {
        if (!creatorMonetizationEnabled) {
            return ResponseEntity.status(HttpStatus.GONE).build();
        }
        UUID payerUserId = SecurityContextUtils.requireCurrentUserId();
        return ResponseEntity.ok(paymentGatewayPort.createDonationCheckoutPreference(payerUserId, dto.creatorId(),
                dto.workId(), dto.chapterId(), dto.amountBrl(), dto.message(), dto.idempotencyKey()));
    }

    @PostMapping("/membership/checkout")
    public ResponseEntity<CheckoutResponseDto> createMembershipCheckout(@Valid @RequestBody MembershipCheckoutRequestDto dto) {
        if (!creatorMonetizationEnabled) {
            return ResponseEntity.status(HttpStatus.GONE).build();
        }
        UUID payerUserId = SecurityContextUtils.requireCurrentUserId();
        return ResponseEntity.ok(paymentGatewayPort.createMembershipCheckoutPreference(payerUserId,
                dto.creatorId(), dto.idempotencyKey()));
    }

    @PostMapping("/donate")
    public ResponseEntity<Void> createDonation() {
        return ResponseEntity.status(org.springframework.http.HttpStatus.GONE).build();
    }

    @PostMapping("/membership/subscribe")
    public ResponseEntity<Void> subscribeMembership() {
        return ResponseEntity.status(org.springframework.http.HttpStatus.GONE).build();
    }

    @PostMapping("/vip/subscribe")
    public ResponseEntity<Map<String, Object>> subscribeVip() {
        return ResponseEntity.status(org.springframework.http.HttpStatus.GONE).build();
    }

    @GetMapping("/ledger/{creatorId}")
    public ResponseEntity<List<LedgerEntryResponseDto>> getCreatorLedger(@PathVariable UUID creatorId) {
        if (!creatorMonetizationEnabled) {
            return ResponseEntity.status(HttpStatus.GONE).build();
        }
        // Extrato financeiro é dado privado do autor. A identidade do criador vem da SESSÃO (não do
        // path) e precisa coincidir com o criador consultado — antes, qualquer sessão autenticada lia
        // o extrato de qualquer criador, e a entidade serializada expunha CPF/chave PIX decifrados.
        UUID currentCreatorId = SecurityContextUtils.resolveCurrentCreatorId(null);
        if (currentCreatorId == null || !currentCreatorId.equals(creatorId)) {
            throw new AccessDeniedException(
                    "Você só pode consultar o extrato financeiro da sua própria conta de autor.");
        }

        return ResponseEntity.ok(monetizationService.getCreatorLedger(creatorId));
    }
}
