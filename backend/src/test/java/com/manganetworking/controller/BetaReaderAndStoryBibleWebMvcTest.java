package com.manganetworking.controller;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.BetaTokenExpiredException;
import com.manganetworking.config.exception.BetaTokenLimitExceededException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.exception.StoryBibleLimitExceededException;
import com.manganetworking.config.security.SecurityConfig;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.StoryBibleCategory;
import com.manganetworking.service.betareader.BetaReaderApplicationService;
import com.manganetworking.service.betareader.dto.BetaReaderTokenResponseDto;
import com.manganetworking.service.betareader.dto.BetaReaderTokenSummaryDto;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.service.storybible.StoryBibleApplicationService;
import com.manganetworking.service.storybible.dto.CreateStoryBibleNoteRequestDto;
import com.manganetworking.service.storybible.dto.StoryBibleNoteDto;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {BetaReaderController.class, StoryBibleController.class})
@Import(SecurityConfig.class)
@DisplayName("Beta Reader & Story Bible — RBAC, SecurityConfig e contratos HTTP")
class BetaReaderAndStoryBibleWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private BetaReaderApplicationService betaReaderService;

    @MockitoBean
    private StoryBibleApplicationService storyBibleService;

    @MockitoBean
    private SessionService sessionService;

    private static Authentication creatorAuth(UUID creatorId) {
        UUID userId = UUID.randomUUID();
        SessionService.UserSession session = new SessionService.UserSession(
                "sess-" + userId, userId, "criador@mn.dev", "Criador Teste",
                true, false, false, creatorId, "criador-teste", Instant.now().plusSeconds(3600)
        );
        return new UsernamePasswordAuthenticationToken(
                session, null,
                List.of(new SimpleGrantedAuthority("ROLE_CREATOR"), new SimpleGrantedAuthority("ROLE_READER")));
    }

    @Test
    @DisplayName("GET /story-bible e GET /beta-tokens exigem autenticação (401 para anônimo)")
    void anonymousBlockedFromPrivateCreatorEndpoints() throws Exception {
        UUID workId = UUID.randomUUID();

        mockMvc.perform(get("/api/works/{workId}/story-bible", workId))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/works/{workId}/beta-tokens", workId))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/works/{workId}/chapters/1/beta-token", workId))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(delete("/api/works/{workId}/beta-tokens/{tokenId}", workId, UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Leitor comum (ROLE_READER) recebe 403 em story-bible e beta-tokens")
    @WithMockUser(roles = "READER")
    void readerForbiddenOnCreatorEndpoints() throws Exception {
        UUID workId = UUID.randomUUID();

        mockMvc.perform(get("/api/works/{workId}/story-bible", workId))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/works/{workId}/story-bible", workId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Nota\",\"content\":\"Conteúdo\",\"category\":\"OTHER\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/works/{workId}/beta-tokens", workId))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/works/{workId}/chapters/1/beta-token", workId))
                .andExpect(status().isForbidden());

        mockMvc.perform(delete("/api/works/{workId}/beta-tokens/{tokenId}", workId, UUID.randomUUID()))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("GET /api/beta-reader/{token} é público e retorna 200, 410 ou 404")
    void publicBetaReaderEndpointReturns200Or410Or404() throws Exception {
        String validToken = "abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE";
        ChapterReadResponseDto readDto = new ChapterReadResponseDto(
                false, UUID.randomUUID(), "Obra Beta", 1, "Cap 1", null,
                0L, false, "@autor", UUID.randomUUID(), false, null,
                ChapterFormat.PROSE, "Texto", null, ChapterType.REGULAR, null, null
        );
        when(betaReaderService.readChapterWithToken(validToken)).thenReturn(readDto);

        mockMvc.perform(get("/api/beta-reader/{token}", validToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.workTitle").value("Obra Beta"));

        String expiredToken = "expiredToken0123456789012345678901234567890";
        when(betaReaderService.readChapterWithToken(expiredToken))
                .thenThrow(new BetaTokenExpiredException("Link de Beta Reader expirado."));

        mockMvc.perform(get("/api/beta-reader/{token}", expiredToken))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.status").value(410));

        String invalidToken = "invalidToken0123456789012345678901234567890";
        when(betaReaderService.readChapterWithToken(invalidToken))
                .thenThrow(new ResourceNotFoundException("Link de Beta Reader não encontrado."));

        mockMvc.perform(get("/api/beta-reader/{token}", invalidToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    @DisplayName("Criador gera, lista e revoga beta tokens; >10 retorna 422")
    void creatorBetaTokenCrudAndQuota() throws Exception {
        UUID creatorId = UUID.randomUUID();
        UUID workId = UUID.randomUUID();
        UUID tokenId = UUID.randomUUID();

        when(betaReaderService.generateToken(creatorId, workId, 1))
                .thenReturn(new BetaReaderTokenResponseDto(
                        tokenId, 1, "/read-beta/tok123", LocalDateTime.now().plusHours(48)));

        mockMvc.perform(post("/api/works/{workId}/chapters/1/beta-token", workId)
                        .with(authentication(creatorAuth(creatorId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.readerUrl").value("/read-beta/tok123"));

        when(betaReaderService.generateToken(creatorId, workId, 2))
                .thenThrow(new BetaTokenLimitExceededException("Limite de 10 tokens atingido."));

        mockMvc.perform(post("/api/works/{workId}/chapters/2/beta-token", workId)
                        .with(authentication(creatorAuth(creatorId))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422));

        when(betaReaderService.listTokens(creatorId, workId))
                .thenReturn(List.of(new BetaReaderTokenSummaryDto(tokenId, 1, "Cap 1", LocalDateTime.now().plusHours(48), false)));

        mockMvc.perform(get("/api/works/{workId}/beta-tokens", workId)
                        .with(authentication(creatorAuth(creatorId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tokenId").value(tokenId.toString()));

        mockMvc.perform(delete("/api/works/{workId}/beta-tokens/{tokenId}", workId, tokenId)
                        .with(authentication(creatorAuth(creatorId))))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("Criador executa CRUD na Story Bible; 201ª nota retorna 422 e outro criador recebe 403")
    void creatorStoryBibleCrudQuotaAndOwnership() throws Exception {
        UUID creatorA = UUID.randomUUID();
        UUID creatorB = UUID.randomUUID();
        UUID workId = UUID.randomUUID();
        UUID noteId = UUID.randomUUID();

        StoryBibleNoteDto noteDto = new StoryBibleNoteDto(
                noteId, "Éter", "Energia primordial", StoryBibleCategory.MAGIC_SYSTEM,
                LocalDateTime.now(), LocalDateTime.now()
        );
        when(storyBibleService.listNotes(creatorA, workId)).thenReturn(List.of(noteDto));
        when(storyBibleService.createNote(eq(creatorA), eq(workId), any(CreateStoryBibleNoteRequestDto.class)))
                .thenReturn(noteDto);
        when(storyBibleService.updateNote(eq(creatorA), eq(workId), eq(noteId), any()))
                .thenReturn(noteDto);

        mockMvc.perform(get("/api/works/{workId}/story-bible", workId)
                        .with(authentication(creatorAuth(creatorA))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Éter"));

        mockMvc.perform(post("/api/works/{workId}/story-bible", workId)
                        .with(authentication(creatorAuth(creatorA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Éter\",\"content\":\"Energia primordial\",\"category\":\"MAGIC_SYSTEM\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(noteId.toString()));

        mockMvc.perform(put("/api/works/{workId}/story-bible/{noteId}", workId, noteId)
                        .with(authentication(creatorAuth(creatorA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Éter Atualizado\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/works/{workId}/story-bible/{noteId}", workId, noteId)
                        .with(authentication(creatorAuth(creatorA))))
                .andExpect(status().isNoContent());

        when(storyBibleService.createNote(eq(creatorA), eq(workId), any()))
                .thenThrow(new StoryBibleLimitExceededException("Limite máximo de 200 notas."));

        mockMvc.perform(post("/api/works/{workId}/story-bible", workId)
                        .with(authentication(creatorAuth(creatorA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Nota 201\",\"content\":\"Excedeu\",\"category\":\"OTHER\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.status").value(422));

        doThrow(new AccessDeniedException("Apenas o autor da obra pode acessar a Story Bible."))
                .when(storyBibleService).listNotes(creatorB, workId);

        mockMvc.perform(get("/api/works/{workId}/story-bible", workId)
                        .with(authentication(creatorAuth(creatorB))))
                .andExpect(status().isForbidden());
    }
}
