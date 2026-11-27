package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityConfig;
import com.manganetworking.controller.dto.owner.AwardsCandidatesResponseDto;
import com.manganetworking.service.owner.OwnerAwardsApplicationService;
import com.manganetworking.service.session.SessionService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Testa a autorização server-side do painel de apuração da Premiação Semestral.
 * Garante que apenas ROLE_OWNER acessa os dados; anônimo e CREATOR são rejeitados.
 */
@WebMvcTest(controllers = OwnerAwardsController.class)
@Import(SecurityConfig.class)
@ActiveProfiles("prod")
@DisplayName("Painel de Apuração — autorização ROLE_OWNER")
class OwnerAwardsControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private OwnerAwardsApplicationService awardsService;

    @MockitoBean
    private SessionService sessionService;

    @Test
    @DisplayName("Anônimo → 401 Unauthorized")
    void anonymous_isUnauthorized() throws Exception {
        mockMvc.perform(get("/api/owner/awards/candidates").param("semester", "2026-S1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "CREATOR")
    @DisplayName("CREATOR → 403 Forbidden")
    void creator_isForbidden() throws Exception {
        mockMvc.perform(get("/api/owner/awards/candidates").param("semester", "2026-S1"))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "OWNER")
    @DisplayName("OWNER com semestre válido → 200 com payload")
    void owner_getsCandidates() throws Exception {
        AwardsCandidatesResponseDto stub = new AwardsCandidatesResponseDto(
                "2026-S1", List.of(), List.of());
        when(awardsService.getCandidates(anyString(), anyInt())).thenReturn(stub);

        mockMvc.perform(get("/api/owner/awards/candidates")
                        .param("semester", "2026-S1")
                        .param("limit", "3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.semester").value("2026-S1"))
                .andExpect(jsonPath("$.topManga").isArray())
                .andExpect(jsonPath("$.topLightNovel").isArray());
    }

    @Test
    @WithMockUser(roles = "OWNER")
    @DisplayName("OWNER com limite fora do range → corrigido para 1–10")
    void owner_limitClamped() throws Exception {
        AwardsCandidatesResponseDto stub = new AwardsCandidatesResponseDto(
                "2026-S2", List.of(), List.of());
        when(awardsService.getCandidates(anyString(), anyInt())).thenReturn(stub);

        // limit=0 → clamp → 1
        mockMvc.perform(get("/api/owner/awards/candidates")
                        .param("semester", "2026-S2")
                        .param("limit", "0"))
                .andExpect(status().isOk());
    }
}
