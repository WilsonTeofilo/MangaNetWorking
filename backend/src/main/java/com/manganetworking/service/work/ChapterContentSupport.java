package com.manganetworking.service.work;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.service.storage.FileStorageService;
import com.manganetworking.service.work.dto.ChapterBlockDto;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import com.manganetworking.service.work.dto.CreateChapterRequestDto;
import com.manganetworking.service.work.dto.UpdateChapterRequestDto;
import com.manganetworking.util.StorageFileNames;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Suporte para validação, sanitização, serialização e vínculo de arquivos de capítulos.
 */
@Component
public class ChapterContentSupport {

    private static final Logger log = LoggerFactory.getLogger(ChapterContentSupport.class);

    public record PreparedChapterPayload(
            String content,
            String blocksJson,
            Integer blocksVersion,
            String pagesJson
    ) {}

    private final ChapterFileRepository chapterFileRepository;
    private final FileStorageService fileStorageService;
    private final ObjectMapper objectMapper;

    public ChapterContentSupport(
            ChapterFileRepository chapterFileRepository,
            FileStorageService fileStorageService,
            ObjectMapper objectMapper
    ) {
        this.chapterFileRepository = chapterFileRepository;
        this.fileStorageService = fileStorageService;
        this.objectMapper = objectMapper;
    }

    public PreparedChapterPayload prepareForCreation(
            CreateChapterRequestDto dto,
            ChapterFormat format,
            ChapterType chapterType,
            ChapterVisibility visibility,
            List<String> pages
    ) {
        MangaEditorialPolicy.assertTypeAllowedForFormat(chapterType, format);
        if (chapterType == ChapterType.FRONTISPIECE && format != ChapterFormat.PROSE) {
            throw new IllegalArgumentException("Frontispício aceita apenas formato PROSE com blocos.");
        }

        boolean hasBlocks = dto.blocksJson() != null && !dto.blocksJson().isBlank();
        boolean hasLegacyProse = dto.content() != null && !dto.content().isBlank();
        if (hasBlocks && (hasLegacyProse || !pages.isEmpty())) {
            throw new IllegalArgumentException("Blocos (blocksJson) são exclusivos com content/pages.");
        }

        if (format == ChapterFormat.PROSE) {
            if (hasBlocks) {
                return prepareBlocksPayload(dto.blocksJson(), chapterType, visibility);
            }
            if (chapterType == ChapterType.FRONTISPIECE) {
                throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
            }
            if (dto.content() != null && dto.content().length() > ProseEditorialPolicy.MAX_RAW_CHARACTERS) {
                throw new IllegalArgumentException("O texto enviado excede o limite técnico de processamento.");
            }
            String content = dto.content() == null ? null : ProseEditorialPolicy.normalizePlainText(dto.content());
            if (content == null || content.isBlank() || !pages.isEmpty()) {
                throw new IllegalArgumentException("Capítulos em prosa precisam de texto e não aceitam páginas de imagem.");
            }
            if (visibility == ChapterVisibility.PUBLISHED) {
                validatePlainTextForPublication(content, chapterType);
            } else {
                ProseEditorialPolicy.validateDraftChapter(content);
            }
            return new PreparedChapterPayload(content, null, null, null);
        }

        if (format == ChapterFormat.IMAGE_PAGES) {
            if (hasLegacyProse) {
                throw new IllegalArgumentException("Capítulos de mangá precisam conter páginas e não aceitam texto de prosa.");
            }
            MangaEditorialPolicy.validatePages(pages.size(), chapterType, visibility);
            return new PreparedChapterPayload(null, null, null, writePagesJson(pages));
        }

        return new PreparedChapterPayload(null, null, null, null);
    }

    public PreparedChapterPayload prepareForUpdate(
            UpdateChapterRequestDto dto,
            ChapterEntity chapter,
            ChapterFormat format,
            ChapterType chapterType,
            ChapterVisibility previousVisibility,
            ChapterVisibility targetVisibility,
            List<String> pages
    ) {
        boolean hasBlocks = dto.blocksJson() != null && !dto.blocksJson().isBlank();
        boolean hasLegacyProse = dto.content() != null && !dto.content().isBlank();
        if (hasBlocks && (hasLegacyProse || (dto.pages() != null && !dto.pages().isEmpty()))) {
            throw new IllegalArgumentException("Blocos (blocksJson) são exclusivos com content/pages.");
        }

        if (format == ChapterFormat.PROSE) {
            if (hasBlocks) {
                return prepareBlocksPayload(dto.blocksJson(), chapterType, targetVisibility);
            }
            if (chapterType == ChapterType.FRONTISPIECE) {
                if (dto.content() != null) {
                    throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
                }
                if (chapter.getBlocksJson() == null || chapter.getBlocksJson().isBlank()) {
                    throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
                }
                if (targetVisibility == ChapterVisibility.PUBLISHED) {
                    ChapterBlocksPolicy.validateFrontispieceChapter(chapter.getBlocksJson());
                } else {
                    ChapterBlocksPolicy.validateDraftChapter(chapter.getBlocksJson(), chapterType);
                }
                return new PreparedChapterPayload(
                        chapter.getContentText(), chapter.getBlocksJson(), chapter.getBlocksVersion(), null);
            }
            if (dto.content() == null && chapter.getBlocksJson() != null && !chapter.getBlocksJson().isBlank()) {
                if (targetVisibility == ChapterVisibility.PUBLISHED) {
                    ChapterBlocksPolicy.validateChapter(chapter.getBlocksJson(), chapterType);
                }
                return new PreparedChapterPayload(
                        chapter.getContentText(), chapter.getBlocksJson(), chapter.getBlocksVersion(), null);
            }

            if (dto.content() != null && dto.content().length() > ProseEditorialPolicy.MAX_RAW_CHARACTERS) {
                throw new IllegalArgumentException("O texto enviado excede o limite técnico de processamento.");
            }
            String content = dto.content() != null
                    ? ProseEditorialPolicy.normalizePlainText(dto.content())
                    : chapter.getContentText();
            if (content == null || content.isBlank()) {
                throw new IllegalArgumentException("Capítulos em prosa precisam de texto.");
            }
            if (targetVisibility == ChapterVisibility.PUBLISHED) {
                if (dto.content() != null
                        || previousVisibility == ChapterVisibility.PRIVATE
                        || chapterType != chapter.getChapterType()) {
                    validatePlainTextForPublication(content, chapterType);
                }
            } else if (dto.content() != null) {
                ProseEditorialPolicy.validateDraftChapter(content);
            }
            String blocksJson = null;
            Integer blocksVersion = null;
            if (chapter.getBlocksJson() != null && dto.blocksJson() == null) {
                blocksJson = chapter.getBlocksJson();
                blocksVersion = chapter.getBlocksVersion();
            }
            return new PreparedChapterPayload(content, blocksJson, blocksVersion, null);
        }

        if (format == ChapterFormat.IMAGE_PAGES) {
            MangaEditorialPolicy.validatePages(pages.size(), chapterType, targetVisibility);
            return new PreparedChapterPayload(null, null, null, writePagesJson(pages));
        }

        return new PreparedChapterPayload(null, null, null, null);
    }

    private PreparedChapterPayload prepareBlocksPayload(
            String rawBlocksJson,
            ChapterType chapterType,
            ChapterVisibility visibility
    ) {
        if (rawBlocksJson.length() > ChapterBlocksPolicy.MAX_RAW_JSON_CHARS) {
            throw new IllegalArgumentException("O JSON de blocos excede o limite técnico de processamento.");
        }
        if (visibility == ChapterVisibility.PUBLISHED) {
            ChapterBlocksPolicy.validateChapter(rawBlocksJson, chapterType);
        } else {
            ChapterBlocksPolicy.validateDraftChapter(rawBlocksJson, chapterType);
        }
        String sanitizedBlocksJson = ChapterBlocksPolicy.sanitizeBlocksJson(rawBlocksJson);
        String content = ChapterBlocksPolicy.blocksToPlainText(sanitizedBlocksJson);
        return new PreparedChapterPayload(content, sanitizedBlocksJson, ChapterBlockDto.CURRENT_VERSION, null);
    }

    public void validatePlainTextForPublication(String content, ChapterType chapterType) {
        if (chapterType == ChapterType.REGULAR) {
            ProseEditorialPolicy.validateRegularChapter(content);
        } else {
            ProseEditorialPolicy.validateSpecialOrPrologueChapter(content, chapterType);
        }
    }

    public String sanitizeAuthorNote(String raw) {
        if (raw == null) {
            return null;
        }
        String sanitized = ProseTextSanitizer.normalizePlainText(raw);
        if (sanitized == null || sanitized.isBlank()) {
            return null;
        }
        if (ProseTextSanitizer.visibleCharacterCount(sanitized) > 2_000) {
            throw new IllegalArgumentException("Nota do autor excede o limite de 2.000 caracteres.");
        }
        return sanitized;
    }

    public String writePagesJson(List<String> pages) {
        try {
            return objectMapper.writeValueAsString(pages);
        } catch (JsonProcessingException e) {
            log.error("[CHAPTER] Falha ao serializar paginas: {}", e.getMessage());
            throw new IllegalArgumentException("Não foi possível processar as páginas do capítulo.");
        }
    }

    public List<String> readPages(ChapterEntity chapter) {
        if (chapter.getPagesJson() == null || chapter.getPagesJson().isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(chapter.getPagesJson(), new TypeReference<List<String>>() {});
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }

    public List<String> accessFiles(List<String> pages, String blocksJson) {
        if (blocksJson == null || blocksJson.isBlank()) {
            return pages;
        }

        List<String> files = new ArrayList<>(pages);
        try {
            JsonNode root = objectMapper.readTree(blocksJson);
            for (JsonNode block : root.path("blocks")) {
                if (!"illustration".equals(block.path("type").asText())) {
                    continue;
                }
                String fileId = block.path("content").path("fileId").asText(null);
                if (fileId != null && !fileId.isBlank()) {
                    files.add(fileId);
                }
            }
        } catch (JsonProcessingException ignored) {
        }
        return files;
    }

    public void replaceChapterFiles(UUID chapterId, List<String> pages) {
        if (chapterId == null) {
            return;
        }
        Set<String> previousFiles = collectChapterFilenames(chapterId);
        chapterFileRepository.deleteByChapterId(chapterId);
        chapterFileRepository.flush();
        Set<String> nextFiles = registerChapterFiles(chapterId, pages);
        chapterFileRepository.flush();

        previousFiles.removeAll(nextFiles);
        deleteOrphanFilesAfterCommit(previousFiles);
    }

    public void removeChapterFiles(UUID chapterId) {
        if (chapterId == null) {
            return;
        }
        Set<String> previousFiles = collectChapterFilenames(chapterId);
        chapterFileRepository.deleteByChapterId(chapterId);
        chapterFileRepository.flush();
        deleteOrphanFilesAfterCommit(previousFiles);
    }

    private Set<String> collectChapterFilenames(UUID chapterId) {
        List<ChapterFileEntity> existing = chapterFileRepository.findByChapterId(chapterId);
        if (existing == null || existing.isEmpty()) {
            return new LinkedHashSet<>();
        }
        return existing.stream()
                .map(ChapterFileEntity::getFilename)
                .filter(name -> name != null && !name.isBlank())
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    private Set<String> registerChapterFiles(UUID chapterId, List<String> pages) {
        if (chapterId == null || pages == null || pages.isEmpty()) {
            return Set.of();
        }

        List<ChapterFileEntity> files = new ArrayList<>(pages.size());
        Set<String> registered = new HashSet<>(pages.size());
        for (int i = 0; i < pages.size(); i++) {
            String filename = StorageFileNames.fromPageToken(pages.get(i));
            if (filename != null
                    && registered.add(filename)
                    && !chapterFileRepository.existsByFilename(filename)) {
                files.add(new ChapterFileEntity(chapterId, filename, i));
            }
        }

        if (!files.isEmpty()) {
            chapterFileRepository.saveAll(files);
        }
        return registered;
    }

    private void deleteOrphanFilesAfterCommit(Collection<String> candidates) {
        if (candidates == null || candidates.isEmpty()) {
            return;
        }
        List<String> orphans = candidates.stream()
                .filter(name -> !chapterFileRepository.existsByFilename(name))
                .toList();
        if (orphans.isEmpty()) {
            return;
        }

        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    deleteSafely(orphans);
                }
            });
        } else {
            deleteSafely(orphans);
        }
    }

    private void deleteSafely(List<String> filenames) {
        for (String filename : filenames) {
            try {
                fileStorageService.deleteFile(filename);
            } catch (RuntimeException ex) {
                log.warn("[STORAGE] Falha ao remover arquivo órfão {}: {}", filename, ex.getMessage());
            }
        }
    }

    public static ChapterReadResponseDto buildReadResponseDto(
            WorkEntity work,
            ChapterEntity chapter,
            boolean likedByMe,
            boolean supportEnabled
    ) {
        CreatorEntity author = work.getAuthor();
        return new ChapterReadResponseDto(
                false,
                chapter.getId(),
                work.getTitle(),
                chapter.getChapterNumber(),
                chapter.getTitle(),
                chapter.getPagesJson(),
                chapter.getLikes() != null ? chapter.getLikes() : 0L,
                likedByMe,
                author != null ? "@" + author.getHandle() : "",
                author != null ? author.getId() : null,
                supportEnabled,
                author != null ? author.getMembershipPriceBrl() : null,
                chapter.getFormat(),
                chapter.getContentText(),
                chapter.getBlocksJson(),
                chapter.getChapterType(),
                chapter.getAuthorNoteTop(),
                chapter.getAuthorNoteBottom(),
                chapter.getVisibility() != null ? chapter.getVisibility() : ChapterVisibility.PUBLISHED
        );
    }

    public static void assertFormatMatchesWork(WorkEntity work, ChapterFormat chapterFormat) {
        boolean formatMatchesWork = work.getFormat() == WorkFormat.MANGA
                ? chapterFormat == ChapterFormat.IMAGE_PAGES
                : chapterFormat == ChapterFormat.PROSE;
        if (!formatMatchesWork) {
            throw new IllegalArgumentException("O formato do capítulo deve corresponder ao formato da obra.");
        }
    }

    public static void validateChapterTypeAndNumber(Integer chapterNumber, ChapterType chapterType) {
        if (chapterType == ChapterType.PROLOGUE && chapterNumber != 0) {
            throw new IllegalArgumentException("Prólogo deve ser o capítulo 0.");
        }
        if (chapterType != ChapterType.PROLOGUE && chapterNumber == 0) {
            throw new IllegalArgumentException("O capítulo 0 é reservado para o prólogo.");
        }
    }
}
