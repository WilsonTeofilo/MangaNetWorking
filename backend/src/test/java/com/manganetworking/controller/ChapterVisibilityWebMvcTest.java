package com.manganetworking.controller;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.security.SecurityConfig;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.service.work.ChapterApplicationService;
import com.manganetworking.service.work.ChapterLikeService;
import com.manganetworking.service.work.CommentModerationService;
import com.manganetworking.service.work.WorkApplicationService;
import com.manganetworking.service.work.WorkCommentService;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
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

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = WorkController.class)
@Import(SecurityConfig.class)
@DisplayName("ChapterVisibility — RBAC, SecurityConfig e contratos HTTP")
class ChapterVisibilityWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private WorkApplicationService workService;

    @MockitoBean
    private ChapterApplicationService chapterService;

    @MockitoBean
    private WorkCommentService commentService;

    @MockitoBean
    private CommentModerationService commentModerationService;

    @MockitoBean
    private ChapterLikeService chapterLikeService;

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
    @DisplayName("PATCH /visibility exige autenticação (401 anônimo) e ROLE_CREATOR (403 leitor)")
    @WithMockUser(roles = "READER")
    void readerForbiddenOnVisibilityPatch() throws Exception {
        UUID workId = UUID.randomUUID();
        mockMvc.perform(patch("/api/works/{workId}/chapters/1/visibility", workId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visibility\":\"PUBLISHED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("PATCH /visibility retorna 401 para anônimo")
    void anonymousUnauthorizedOnVisibilityPatch() throws Exception {
        UUID workId = UUID.randomUUID();
        mockMvc.perform(patch("/api/works/{workId}/chapters/1/visibility", workId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visibility\":\"PUBLISHED\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Criador dono alterna visibilidade (200 OK), outro criador recebe 403 e falha editorial retorna 400")
    void creatorUpdatesVisibilityAndHandlesErrors() throws Exception {
        UUID ownerCreatorId = UUID.randomUUID();
        UUID otherCreatorId = UUID.randomUUID();
        UUID workId = UUID.randomUUID();
        UUID chapterId = UUID.randomUUID();

        ChapterSummaryDto publishedDto = new ChapterSummaryDto(
                chapterId, 1, "Cap 1", null, LocalDateTime.now(),
                false, 0L, 0L, ChapterFormat.PROSE, ChapterType.REGULAR, null, ChapterVisibility.PUBLISHED
        );

        when(chapterService.updateChapterVisibility(ownerCreatorId, workId, 1, ChapterVisibility.PUBLISHED))
                .thenReturn(publishedDto);

        mockMvc.perform(patch("/api/works/{workId}/chapters/1/visibility", workId)
                        .with(authentication(creatorAuth(ownerCreatorId)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visibility\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(chapterId.toString()))
                .andExpect(jsonPath("$.visibility").value("PUBLISHED"));

        when(chapterService.updateChapterVisibility(otherCreatorId, workId, 1, ChapterVisibility.PUBLISHED))
                .thenThrow(new AccessDeniedException("Apenas o autor pode alterar a visibilidade."));

        mockMvc.perform(patch("/api/works/{workId}/chapters/1/visibility", workId)
                        .with(authentication(creatorAuth(otherCreatorId)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visibility\":\"PUBLISHED\"}"))
                .andExpect(status().isForbidden());

        when(chapterService.updateChapterVisibility(ownerCreatorId, workId, 2, ChapterVisibility.PUBLISHED))
                .thenThrow(new IllegalArgumentException("Capítulos regulares precisam de pelo menos 1000 caracteres visíveis."));

        mockMvc.perform(patch("/api/works/{workId}/chapters/2/visibility", workId)
                        .with(authentication(creatorAuth(ownerCreatorId)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"visibility\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("GET /api/works/{slug}/chapters/{n} retorna 404 para leitor quando capítulo está PRIVATE")
    void getPrivateChapterReturns404ForReader() throws Exception {
        when(chapterService.readChapter("obra-teste", 2, null))
                .thenThrow(new ResourceNotFoundException("Capítulo #2 não encontrado na obra obra-teste"));

        mockMvc.perform(get("/api/works/obra-teste/chapters/2"))
                .andExpect(status().isNotFound());
    }
}
