package com.manganetworking.service.betareader;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.BetaTokenExpiredException;
import com.manganetworking.config.exception.BetaTokenLimitExceededException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.BetaReaderTokenEntity;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.BetaReaderTokenRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.betareader.dto.BetaReaderTokenResponseDto;
import com.manganetworking.service.betareader.dto.BetaReaderTokenSummaryDto;
import com.manganetworking.service.work.WorkAccessGuard;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BetaReaderApplicationServiceTest {

    @Mock
    private BetaReaderTokenRepository betaReaderTokenRepository;

    @Mock
    private WorkRepository workRepository;

    @Mock
    private ChapterRepository chapterRepository;

    private BetaReaderApplicationService betaReaderService;

    private UUID creatorId;
    private UUID otherCreatorId;
    private UUID workId;
    private UUID chapterId;
    private WorkEntity work;
    private ChapterEntity chapter;

    @BeforeEach
    void setUp() {
        creatorId = UUID.randomUUID();
        otherCreatorId = UUID.randomUUID();
        workId = UUID.randomUUID();
        chapterId = UUID.randomUUID();

        CreatorEntity author = new CreatorEntity();
        author.setId(creatorId);
        author.setHandle("autor_ln");
        author.setMonetizationLevel(2);
        author.setMembershipPriceBrl(new BigDecimal("19.90"));

        work = new WorkEntity();
        work.setId(workId);
        work.setAuthor(author);
        work.setTitle("Crônicas do Éter");
        work.setStatus(WorkStatus.DRAFT);
        work.setFormat(WorkFormat.LIGHT_NOVEL);

        chapter = new ChapterEntity();
        chapter.setId(chapterId);
        chapter.setWork(work);
        chapter.setChapterNumber(3);
        chapter.setTitle("O Despertar");
        chapter.setFormat(ChapterFormat.PROSE);
        chapter.setChapterType(ChapterType.REGULAR);
        chapter.setContentText("Texto de rascunho para revisão.");
        chapter.setAuthorNoteTop("Nota de revisão");
        chapter.setLikes(42L);
        chapter.setViews(100L);
        chapter.setPublicReleaseAt(LocalDateTime.now().plusDays(7));

        betaReaderService = new BetaReaderApplicationService(
                betaReaderTokenRepository, new WorkAccessGuard(workRepository), chapterRepository);
    }

    @Test
    @DisplayName("Deve gerar token criptográfico com SHA-256 salvo no banco (nunca texto puro) e TTL de 48h")
    void shouldGenerateTokenStoringOnlySha256Hash() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 3)).thenReturn(Optional.of(chapter));
        when(betaReaderTokenRepository.countByChapterIdAndCreatorIdAndExpiresAtAfter(
                eq(chapterId), eq(creatorId), any(LocalDateTime.class))).thenReturn(0L);

        UUID savedId = UUID.randomUUID();
        when(betaReaderTokenRepository.save(any(BetaReaderTokenEntity.class))).thenAnswer(inv -> {
            BetaReaderTokenEntity entity = inv.getArgument(0);
            entity.setId(savedId);
            return entity;
        });

        LocalDateTime before = LocalDateTime.now();
        BetaReaderTokenResponseDto response = betaReaderService.generateToken(creatorId, workId, 3);

        ArgumentCaptor<BetaReaderTokenEntity> captor = ArgumentCaptor.forClass(BetaReaderTokenEntity.class);
        verify(betaReaderTokenRepository).save(captor.capture());
        BetaReaderTokenEntity persisted = captor.getValue();

        assertEquals(savedId, response.tokenId());
        assertEquals(3, response.chapterNumber());
        assertNotNull(response.readerUrl());
        assertTrue(response.readerUrl().startsWith("/read-beta/"));

        String rawToken = response.readerUrl().substring("/read-beta/".length());
        assertEquals(43, rawToken.length());
        assertNotEquals(rawToken, persisted.getTokenHash());
        assertEquals(64, persisted.getTokenHash().length());
        assertEquals(BetaReaderApplicationService.sha256Hex(rawToken), persisted.getTokenHash());
        assertEquals(creatorId, persisted.getCreatorId());
        assertEquals(chapter, persisted.getChapter());
        assertTrue(persisted.getExpiresAt().isAfter(before.plusHours(47)));
        assertTrue(persisted.getExpiresAt().isBefore(LocalDateTime.now().plusHours(49)));
    }

    @Test
    @DisplayName("Deve bloquear criação quando capítulo já possui 10 tokens ativos")
    void shouldRejectWhenActiveTokenLimitExceeded() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 3)).thenReturn(Optional.of(chapter));
        when(betaReaderTokenRepository.countByChapterIdAndCreatorIdAndExpiresAtAfter(
                eq(chapterId), eq(creatorId), any(LocalDateTime.class))).thenReturn(10L);

        assertThrows(BetaTokenLimitExceededException.class,
                () -> betaReaderService.generateToken(creatorId, workId, 3));

        verify(betaReaderTokenRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deve negar criação, listagem e revogação para outro criador (ownership check)")
    void shouldDenyNonOwnerCreator() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(AccessDeniedException.class,
                () -> betaReaderService.generateToken(otherCreatorId, workId, 3));
        assertThrows(AccessDeniedException.class,
                () -> betaReaderService.listTokens(otherCreatorId, workId));
        assertThrows(AccessDeniedException.class,
                () -> betaReaderService.revokeToken(otherCreatorId, workId, UUID.randomUUID()));
    }

    @Test
    @DisplayName("Deve listar apenas metadados dos tokens do criador")
    void shouldListTokenSummariesWithoutRawToken() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        BetaReaderTokenEntity active = new BetaReaderTokenEntity();
        active.setId(UUID.randomUUID());
        active.setChapter(chapter);
        active.setCreatorId(creatorId);
        active.setTokenHash("a".repeat(64));
        active.setExpiresAt(LocalDateTime.now().plusHours(12));

        when(betaReaderTokenRepository.findAllByWorkIdAndCreatorIdWithChapter(workId, creatorId))
                .thenReturn(List.of(active));

        List<BetaReaderTokenSummaryDto> result = betaReaderService.listTokens(creatorId, workId);

        assertEquals(1, result.size());
        assertEquals(active.getId(), result.get(0).tokenId());
        assertEquals(3, result.get(0).chapterNumber());
        assertEquals("O Despertar", result.get(0).chapterTitle());
        assertFalse(result.get(0).expired());
    }

    @Test
    @DisplayName("Deve revogar token pertencente à obra e criador")
    void shouldRevokeOwnedToken() {
        UUID tokenId = UUID.randomUUID();
        BetaReaderTokenEntity entity = new BetaReaderTokenEntity();
        entity.setId(tokenId);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(betaReaderTokenRepository.findByIdAndChapterWorkIdAndCreatorId(tokenId, workId, creatorId))
                .thenReturn(Optional.of(entity));

        betaReaderService.revokeToken(creatorId, workId, tokenId);

        verify(betaReaderTokenRepository).delete(entity);
    }

    @Test
    @DisplayName("Deve permitir leitura pública de capítulo em rascunho/acesso antecipado sem contar views")
    void shouldReadEarlyAccessDraftChapterWithoutSideEffects() {
        String rawToken = "abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE";
        BetaReaderTokenEntity tokenEntity = new BetaReaderTokenEntity();
        tokenEntity.setId(UUID.randomUUID());
        tokenEntity.setChapter(chapter);
        tokenEntity.setCreatorId(creatorId);
        tokenEntity.setTokenHash(BetaReaderApplicationService.sha256Hex(rawToken));
        tokenEntity.setExpiresAt(LocalDateTime.now().plusHours(24));

        when(betaReaderTokenRepository.findByTokenHash(BetaReaderApplicationService.sha256Hex(rawToken)))
                .thenReturn(Optional.of(tokenEntity));

        ChapterReadResponseDto dto = betaReaderService.readChapterWithToken(rawToken);

        assertFalse(dto.locked());
        assertFalse(dto.likedByMe());
        assertFalse(dto.supportEnabled());
        assertEquals(chapterId, dto.chapterId());
        assertEquals("Crônicas do Éter", dto.workTitle());
        assertEquals(3, dto.chapterNumber());
        assertEquals("O Despertar", dto.chapterTitle());
        assertEquals("Texto de rascunho para revisão.", dto.content());
        assertEquals("Nota de revisão", dto.authorNoteTop());
        assertEquals("@autor_ln", dto.authorHandle());
        assertEquals(100L, chapter.getViews());
        verifyNoInteractions(chapterRepository, workRepository);
    }

    @Test
    @DisplayName("Deve permitir leitura pública de capítulo PRIVATE via Beta Reader sem incrementar views")
    void shouldReadPrivateChapterWithBetaTokenWithoutIncrementingViews() {
        chapter.setVisibility(ChapterVisibility.PRIVATE);
        String rawToken = "abcdefghijklmnopqrstuvwxyz0123456789_-PRIVA";
        BetaReaderTokenEntity tokenEntity = new BetaReaderTokenEntity();
        tokenEntity.setId(UUID.randomUUID());
        tokenEntity.setChapter(chapter);
        tokenEntity.setCreatorId(creatorId);
        tokenEntity.setTokenHash(BetaReaderApplicationService.sha256Hex(rawToken));
        tokenEntity.setExpiresAt(LocalDateTime.now().plusHours(24));

        when(betaReaderTokenRepository.findByTokenHash(BetaReaderApplicationService.sha256Hex(rawToken)))
                .thenReturn(Optional.of(tokenEntity));

        ChapterReadResponseDto dto = betaReaderService.readChapterWithToken(rawToken);

        assertFalse(dto.locked());
        assertEquals(ChapterVisibility.PRIVATE, dto.visibility());
        assertEquals("Texto de rascunho para revisão.", dto.content());
        assertEquals(100L, chapter.getViews());
        verifyNoInteractions(chapterRepository, workRepository);
    }

    @Test
    @DisplayName("Token válido não contorna suspensão/LGPD, mas continua permitindo revisão de rascunho")
    void shouldEnforceWorkStatusForValidTokenRegardlessOfChapterVisibility() {
        String rawToken = "abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE";
        BetaReaderTokenEntity token = new BetaReaderTokenEntity();
        token.setChapter(chapter);
        token.setExpiresAt(LocalDateTime.now().plusHours(24));
        when(betaReaderTokenRepository.findByTokenHash(BetaReaderApplicationService.sha256Hex(rawToken)))
                .thenReturn(Optional.of(token));

        for (WorkStatus status : WorkStatus.values()) {
            work.setStatus(status);
            for (ChapterVisibility visibility : ChapterVisibility.values()) {
                chapter.setVisibility(visibility);
                if (status == WorkStatus.SUSPENDED || status == WorkStatus.ARCHIVED_LGPD) {
                    ResourceNotFoundException error = assertThrows(ResourceNotFoundException.class,
                            () -> betaReaderService.readChapterWithToken(rawToken), status + "/" + visibility);
                    assertEquals("Obra não encontrada.", error.getMessage());
                } else {
                    ChapterReadResponseDto response = betaReaderService.readChapterWithToken(rawToken);
                    assertEquals(chapterId, response.chapterId());
                    assertEquals(visibility, response.visibility());
                }
                assertEquals(100L, chapter.getViews());
            }
        }
        verify(betaReaderTokenRepository, never()).save(any());
        verify(betaReaderTokenRepository, never()).delete(any());
        verifyNoInteractions(chapterRepository, workRepository);
    }

    @Test
    @DisplayName("Após revogação, mesmo token antes válido não permite leitura")
    void shouldRejectPreviouslyValidRevokedToken() {
        String rawToken = "abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE";
        BetaReaderTokenEntity token = new BetaReaderTokenEntity();
        token.setId(UUID.randomUUID());
        token.setChapter(chapter);
        token.setExpiresAt(LocalDateTime.now().plusHours(24));
        String hash = BetaReaderApplicationService.sha256Hex(rawToken);
        java.util.concurrent.atomic.AtomicBoolean revoked = new java.util.concurrent.atomic.AtomicBoolean(false);
        when(betaReaderTokenRepository.findByTokenHash(hash))
                .thenAnswer(inv -> revoked.get() ? Optional.empty() : Optional.of(token));
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(betaReaderTokenRepository.findByIdAndChapterWorkIdAndCreatorId(token.getId(), workId, creatorId))
                .thenReturn(Optional.of(token));
        doAnswer(inv -> { revoked.set(true); return null; }).when(betaReaderTokenRepository).delete(token);

        assertEquals(chapterId, betaReaderService.readChapterWithToken(rawToken).chapterId());
        betaReaderService.revokeToken(creatorId, workId, token.getId());
        assertThrows(ResourceNotFoundException.class, () -> betaReaderService.readChapterWithToken(rawToken));
    }

    @Test
    @DisplayName("Deve lançar BetaTokenExpiredException (410) para token expirado")
    void shouldThrowGoneWhenTokenExpired() {
        String rawToken = "abcdefghijklmnopqrstuvwxyz0123456789_-ABCDE";
        BetaReaderTokenEntity expiredToken = new BetaReaderTokenEntity();
        expiredToken.setId(UUID.randomUUID());
        expiredToken.setChapter(chapter);
        expiredToken.setCreatorId(creatorId);
        expiredToken.setTokenHash(BetaReaderApplicationService.sha256Hex(rawToken));
        expiredToken.setExpiresAt(LocalDateTime.now().minusMinutes(1));

        when(betaReaderTokenRepository.findByTokenHash(BetaReaderApplicationService.sha256Hex(rawToken)))
                .thenReturn(Optional.of(expiredToken));

        assertThrows(BetaTokenExpiredException.class,
                () -> betaReaderService.readChapterWithToken(rawToken));
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException (404) para token inválido ou desconhecido")
    void shouldThrowNotFoundForInvalidOrUnknownToken() {
        assertThrows(ResourceNotFoundException.class, () -> betaReaderService.readChapterWithToken("curto"));
        assertThrows(ResourceNotFoundException.class, () -> betaReaderService.readChapterWithToken("token!invalido$com*caracteres#proibidos123456"));

        String unknown = "abcdefghijklmnopqrstuvwxyz0123456789_-ZZZZZ";
        when(betaReaderTokenRepository.findByTokenHash(BetaReaderApplicationService.sha256Hex(unknown)))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> betaReaderService.readChapterWithToken(unknown));
    }
}
