package com.manganetworking.controller;

import com.manganetworking.domain.enums.PixKeyType;
import com.manganetworking.service.auth.AuthApplicationService;
import com.manganetworking.service.creator.CreatorApplicationService;
import com.manganetworking.service.creator.CreatorFollowService;
import com.manganetworking.service.creator.dto.UpdateMembershipPriceRequestDto;
import com.manganetworking.service.creator.dto.UpdatePixKeyRequestDto;
import com.manganetworking.service.monetization.MonetizationService;
import com.manganetworking.service.monetization.PaymentGatewayPort;
import com.manganetworking.service.monetization.dto.DonationCheckoutRequestDto;
import com.manganetworking.service.monetization.dto.MembershipCheckoutRequestDto;
import com.manganetworking.service.session.SessionService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

@DisplayName("Monetização, PIX, Membros e VIP — desativados (410 Gone) por padrão via feature flag")
class MonetizationFeatureFlagTest {

    @Test
    void creatorMonetizationAndVipReturnGoneWhenFlagsDisabled() {
        MonetizationService monetizationService = mock(MonetizationService.class);
        PaymentGatewayPort paymentGatewayPort = mock(PaymentGatewayPort.class);
        MonetizationController monetizationController =
                new MonetizationController(monetizationService, paymentGatewayPort, false);

        assertThat(monetizationController.createDonationCheckout(
                new DonationCheckoutRequestDto(UUID.randomUUID(), null, null, BigDecimal.TEN, null, "idem-1"))
                .getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(monetizationController.createMembershipCheckout(
                new MembershipCheckoutRequestDto(UUID.randomUUID(), "idem-2"))
                .getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(monetizationController.getCreatorLedger(UUID.randomUUID())
                .getStatusCode()).isEqualTo(HttpStatus.GONE);

        CreatorApplicationService creatorService = mock(CreatorApplicationService.class);
        CreatorFollowService followService = mock(CreatorFollowService.class);
        SessionService sessionService = mock(SessionService.class);
        CreatorController creatorController =
                new CreatorController(creatorService, followService, sessionService, false);

        assertThat(creatorController.updatePixKey(
                new UpdatePixKeyRequestDto("a@b.com", PixKeyType.EMAIL, "123456"), new MockHttpServletRequest())
                .getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(creatorController.updateMembershipPrice(
                new UpdateMembershipPriceRequestDto(new BigDecimal("19.90")))
                .getStatusCode()).isEqualTo(HttpStatus.GONE);

        AuthApplicationService authService = mock(AuthApplicationService.class);
        MercadoPagoController mercadoPagoController =
                new MercadoPagoController(paymentGatewayPort, authService, false);

        assertThat(mercadoPagoController.getVipPrice().getStatusCode()).isEqualTo(HttpStatus.GONE);
        assertThat(mercadoPagoController.createVipCheckout(new MockHttpServletRequest()).getStatusCode())
                .isEqualTo(HttpStatus.GONE);

        verifyNoInteractions(monetizationService, paymentGatewayPort, creatorService);
    }
}
