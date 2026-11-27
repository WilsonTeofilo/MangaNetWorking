package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityConfig;
import com.manganetworking.service.VipSubscriptionApplicationService;
import com.manganetworking.service.session.SessionService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Garante que a estrutura VIP pré-pago via PIX (Cofre Único) respeita:
 * 1) Feature flag platform.monetization.vip-enabled=false -> 410 Gone
 * 2) Autorização server-side (anônimo -> 401; não-owner em /api/owner/vip/** -> 403)
 */
@WebMvcTest(controllers = {VipSubscriptionController.class, OwnerVipController.class})
@Import(SecurityConfig.class)
@ActiveProfiles("prod")
@TestPropertySource(properties = "platform.monetization.vip-enabled=false")
@DisplayName("VIP PIX Pré-pago — Feature Flag 410 Gone & Autorização")
class VipSubscriptionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private VipSubscriptionApplicationService vipService;

    @MockitoBean
    private SessionService sessionService;

    @Test
    @DisplayName("Anônimo em /api/vip/pix/status → 401 Unauthorized")
    void anonymous_status_isUnauthorized() throws Exception {
        mockMvc.perform(get("/api/vip/pix/status"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(username = "00000000-0000-0000-0000-000000000001", roles = "READER")
    @DisplayName("Autenticado em /api/vip/pix/status com vip-enabled=false → 410 Gone")
    void authenticated_status_whenDisabled_returns410() throws Exception {
        mockMvc.perform(get("/api/vip/pix/status"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.error").value("FEATURE_DISABLED"));
    }

    @Test
    @WithMockUser(username = "00000000-0000-0000-0000-000000000001", roles = "READER")
    @DisplayName("Autenticado em /api/vip/pix/create-pending com vip-enabled=false → 410 Gone")
    void authenticated_createPending_whenDisabled_returns410() throws Exception {
        mockMvc.perform(post("/api/vip/pix/create-pending")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"durationMonths\": 1}"))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.error").value("FEATURE_DISABLED"));
    }

    @Test
    @WithMockUser(username = "00000000-0000-0000-0000-000000000001", roles = "CREATOR")
    @DisplayName("CREATOR em /api/owner/vip/activate/{id} → 403 Forbidden")
    void creator_activate_isForbidden() throws Exception {
        mockMvc.perform(post("/api/owner/vip/activate/" + UUID.randomUUID()))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "00000000-0000-0000-0000-000000000099", roles = "OWNER")
    @DisplayName("OWNER em /api/owner/vip/activate/{id} com vip-enabled=false → 410 Gone")
    void owner_activate_whenDisabled_returns410() throws Exception {
        mockMvc.perform(post("/api/owner/vip/activate/" + UUID.randomUUID()))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.error").value("FEATURE_DISABLED"));
    }
}
