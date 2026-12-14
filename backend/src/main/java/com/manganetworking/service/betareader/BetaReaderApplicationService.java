package com.manganetworking.service.betareader;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.manganetworking.util.StorageFileNames;
import com.manganetworking.config.exception.BetaTokenExpiredException;
import com.manganetworking.config.exception.BetaTokenLimitExceededException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.BetaReaderTokenEntity;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.BetaReaderTokenRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.service.betareader.dto.BetaReaderTokenResponseDto;
import com.manganetworking.service.betareader.dto.BetaReaderTokenSummaryDto;
import com.manganetworking.service.work.ChapterApplicationService;
import com.manganetworking.service.work.WorkAccessGuard;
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
    private static final ObjectMapper MEDIA_JSON = new ObjectMapper();
    private static final Pattern IMAGE_FILENAME = Pattern.compile("[A-Za-z0-9][A-Za-z0-9_-]*\\.(?i:png|jpe?g|webp)");

    private final BetaReaderTokenRepository betaReaderTokenRepository;
    private final WorkAccessGuard workAccessGuard;
    private final ChapterRepository chapterRepository;

    public BetaReaderApplicationService(
            BetaReaderTokenRepository betaReaderTokenRepository,
            WorkAccessGuard workAccessGuard,
            ChapterRepository chapterRepository
    ) {
        this.betaReaderTokenRepository = betaReaderTokenRepository;
        this.workAccessGuard = workAccessGuard;
        this.chapterRepository = chapterRepository;
    }

    @Transactional
    public BetaReaderTokenResponseDto generateToken(UUID creatorId, UUID workId, int chapterNumber) {
        workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode gerar links de Beta Reader.");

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
        workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode listar links de Beta Reader.");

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
        workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode revogar links de Beta Reader.");

        BetaReaderTokenEntity token = betaReaderTokenRepository
                .findByIdAndChapterWorkIdAndCreatorId(tokenId, workId, creatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Link de Beta Reader não encontrado."));

        betaReaderTokenRepository.delete(token);
    }

    @Transactional(readOnly = true)
    public ChapterReadResponseDto readChapterWithToken(String rawToken) {
        ChapterEntity chapter = requireChapterWithToken(rawToken);
        ChapterReadResponseDto dto = ChapterApplicationService.buildChapterReadResponseDto(
                chapter.getWork(), chapter, false, false);
        return new ChapterReadResponseDto(dto.locked(), dto.chapterId(), dto.workTitle(), dto.chapterNumber(),
                dto.chapterTitle(), betaMediaJson(dto.pagesJson(), false, rawToken), dto.likes(), dto.likedByMe(),
                dto.authorHandle(), dto.authorId(), dto.supportEnabled(), dto.membershipPriceBrl(), dto.format(),
                dto.content(), betaMediaJson(dto.blocksJson(), true, rawToken), dto.chapterType(),
                dto.authorNoteTop(), dto.authorNoteBottom(), dto.visibility());
    }

    /** O token autoriza apenas referências atuais do próprio capítulo, nunca o storage inteiro. */
    @Transactional(readOnly = true)
    public void requireChapterFileAccess(String rawToken, String filename) {
        ChapterEntity chapter = requireChapterWithToken(rawToken);
        if (filename == null || !IMAGE_FILENAME.matcher(filename).matches()) {
            throw new ResourceNotFoundException("Imagem não encontrada.");
        }
        boolean page = mediaReferences(chapter.getPagesJson(), false).stream()
                .anyMatch(reference -> filename.equals(StorageFileNames.fromPageToken(reference.asText())));
        boolean illustration = mediaReferences(chapter.getBlocksJson(), true).stream()
                .anyMatch(reference -> filename.equals(StorageFileNames.fromPageToken(reference.asText())));
        if (!page && !illustration) throw new ResourceNotFoundException("Imagem não encontrada.");
    }

    private ChapterEntity requireChapterWithToken(String rawToken) {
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
        // O link autoriza revisão privada, mas nunca contorna moderação ou exclusão LGPD.
        if (work.getStatus() == WorkStatus.SUSPENDED || work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }

        return chapter;
    }

    private static JsonNode readMediaJson(String json) {
        try {
            return MEDIA_JSON.readTree(json);
        } catch (JsonProcessingException exception) {
            throw new ResourceNotFoundException("Conteúdo do capítulo indisponível.");
        }
    }

    private static List<JsonNode> mediaReferences(String json, boolean blocks) {
        if (json == null || json.isBlank()) return List.of();
        JsonNode root = readMediaJson(json);
        if (!blocks) {
            if (!root.isArray()) return List.of();
            List<JsonNode> pages = new java.util.ArrayList<>();
            root.forEach(pages::add);
            return pages;
        }
        List<JsonNode> illustrations = new java.util.ArrayList<>();
        for (JsonNode block : root.path("blocks")) {
            if ("illustration".equals(block.path("type").asText())) {
                illustrations.add(block.path("content").path("fileId"));
            }
        }
        return illustrations;
    }

    private static String betaMediaJson(String json, boolean blocks, String token) {
        if (json == null || json.isBlank()) return json;
        JsonNode root = readMediaJson(json);
        if (blocks) {
            for (JsonNode block : root.path("blocks")) {
                if ("illustration".equals(block.path("type").asText())
                        && block.path("content") instanceof ObjectNode content && content.hasNonNull("fileId")) {
                    content.put("fileId", betaMediaUrl(token, content.path("fileId").asText()));
                }
            }
        } else if (root instanceof ArrayNode pages) {
            for (int i = 0; i < pages.size(); i++) pages.set(i, MEDIA_JSON.getNodeFactory()
                    .textNode(betaMediaUrl(token, pages.get(i).asText())));
        }
        return root.toString();
    }

    private static String betaMediaUrl(String token, String reference) {
        String filename = StorageFileNames.fromPageToken(reference);
        if (filename == null || !IMAGE_FILENAME.matcher(filename).matches()) {
            throw new ResourceNotFoundException("Imagem não encontrada.");
        }
        return "/api/beta-reader/" + token + "/files/" + filename;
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
