package com.manganetworking.service.betareader;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.BetaTokenExpiredException;
import com.manganetworking.config.exception.BetaTokenLimitExceededException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.BetaReaderTokenEntity;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.BetaReaderTokenRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.betareader.dto.BetaReaderTokenResponseDto;
import com.manganetworking.service.betareader.dto.BetaReaderTokenSummaryDto;
import com.manganetworking.service.work.ChapterApplicationService;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class BetaReaderApplicationService {

    private static final int MAX_ACTIVE_TOKENS_PER_CHAPTER = 10;
    private static final long TOKEN_TTL_HOURS = 48L;
    private static final int TOKEN_BYTE_LENGTH = 32;
    private static final Pattern VALID_TOKEN_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{32,128}$");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final BetaReaderTokenRepository betaReaderTokenRepository;
    private final WorkRepository workRepository;
    private final ChapterRepository chapterRepository;

    public BetaReaderApplicationService(
            BetaReaderTokenRepository betaReaderTokenRepository,
            WorkRepository workRepository,
            ChapterRepository chapterRepository
    ) {
        this.betaReaderTokenRepository = betaReaderTokenRepository;
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
    }

    @Transactional
    public BetaReaderTokenResponseDto generateToken(UUID creatorId, UUID workId, int chapterNumber) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode gerar links de Beta Reader.");

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, chapterNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado nesta obra."));

        LocalDateTime now = LocalDateTime.now();
        long activeCount = betaReaderTokenRepository.countByChapterIdAndCreatorIdAndExpiresAtAfter(
                chapter.getId(), creatorId, now);
        if (activeCount >= MAX_ACTIVE_TOKENS_PER_CHAPTER) {
            throw new BetaTokenLimitExceededException(
                    "Limite máximo de " + MAX_ACTIVE_TOKENS_PER_CHAPTER + " links ativos de Beta Reader por capítulo atingido.");
        }

        byte[] randomBytes = new byte[TOKEN_BYTE_LENGTH];
        SECURE_RANDOM.nextBytes(randomBytes);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
        String tokenHash = sha256Hex(rawToken);

        BetaReaderTokenEntity entity = new BetaReaderTokenEntity();
        entity.setChapter(chapter);
        entity.setCreatorId(creatorId);
        entity.setTokenHash(tokenHash);
        entity.setExpiresAt(now.plusHours(TOKEN_TTL_HOURS));

        BetaReaderTokenEntity saved = betaReaderTokenRepository.save(entity);
        return new BetaReaderTokenResponseDto(
                saved.getId(),
                chapterNumber,
                "/read-beta/" + rawToken,
                saved.getExpiresAt()
        );
    }

    @Transactional(readOnly = true)
    public List<BetaReaderTokenSummaryDto> listTokens(UUID creatorId, UUID workId) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode listar links de Beta Reader.");

        return betaReaderTokenRepository.findAllByWorkIdAndCreatorIdWithChapter(workId, creatorId).stream()
                .map(token -> new BetaReaderTokenSummaryDto(
                        token.getId(),
                        token.getChapter().getChapterNumber(),
                        token.getChapter().getTitle(),
                        token.getExpiresAt(),
                        token.isExpired()
                ))
                .toList();
    }

    @Transactional
    public void revokeToken(UUID creatorId, UUID workId, UUID tokenId) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode revogar links de Beta Reader.");

        BetaReaderTokenEntity token = betaReaderTokenRepository
                .findByIdAndChapterWorkIdAndCreatorId(tokenId, workId, creatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Link de Beta Reader não encontrado."));

        betaReaderTokenRepository.delete(token);
    }

    @Transactional(readOnly = true)
    public ChapterReadResponseDto readChapterWithToken(String rawToken) {
        if (rawToken == null || !VALID_TOKEN_PATTERN.matcher(rawToken).matches()) {
            throw new ResourceNotFoundException("Link de Beta Reader não encontrado.");
        }

        String tokenHash = sha256Hex(rawToken);
        BetaReaderTokenEntity tokenEntity = betaReaderTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ResourceNotFoundException("Link de Beta Reader não encontrado."));

        if (tokenEntity.isExpired()) {
            throw new BetaTokenExpiredException("Link de Beta Reader expirado.");
        }

        ChapterEntity chapter = tokenEntity.getChapter();
        WorkEntity work = chapter.getWork();
        if (work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }

        return ChapterApplicationService.buildChapterReadResponseDto(work, chapter, false, false);
    }

    private WorkEntity requireOwnedWork(UUID creatorId, UUID workId, String deniedMessage) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException(deniedMessage);
        }
        return work;
    }

    static String sha256Hex(String rawToken) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(rawToken.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Algoritmo SHA-256 indisponível na JVM.", e);
        }
    }
}
