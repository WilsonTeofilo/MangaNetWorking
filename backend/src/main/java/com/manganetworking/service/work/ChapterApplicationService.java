package com.manganetworking.service.work;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.properties.PlatformProperties;
import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.MembershipStatus;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.repository.jpa.ChapterLikeRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.MembershipSubscriptionRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.notification.NotificationService;
import com.manganetworking.service.work.dto.*;
import com.manganetworking.util.SanitizationUtils;
import com.manganetworking.util.StorageFileNames;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
public class ChapterApplicationService {

    private static final Logger log = LoggerFactory.getLogger(ChapterApplicationService.class);

    private final WorkRepository workRepository;
    private final ChapterRepository chapterRepository;
    private final ChapterFileRepository chapterFileRepository;
    private final MembershipSubscriptionRepository membershipRepository;
    private final ChapterLikeRepository chapterLikeRepository;
    private final VolumeRepository volumeRepository;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;
    private final PlatformProperties properties;
    private final NotificationService notificationService;

    public ChapterApplicationService(
            WorkRepository workRepository,
            ChapterRepository chapterRepository,
            ChapterFileRepository chapterFileRepository,
            MembershipSubscriptionRepository membershipRepository,
            ChapterLikeRepository chapterLikeRepository,
            VolumeRepository volumeRepository,
            ObjectMapper objectMapper,
            ApplicationEventPublisher eventPublisher,
            PlatformProperties properties,
            NotificationService notificationService
    ) {
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
        this.chapterFileRepository = chapterFileRepository;
        this.membershipRepository = membershipRepository;
        this.chapterLikeRepository = chapterLikeRepository;
        this.volumeRepository = volumeRepository;
        this.objectMapper = objectMapper;
        this.eventPublisher = eventPublisher;
        this.properties = properties;
        this.notificationService = notificationService;
    }

    private boolean isAuthorOrModerator(WorkEntity work, UUID currentUserId) {
        if (currentUserId == null || work == null) {
            return false;
        }
        if (work.getAuthor() != null
                && work.getAuthor().getUser() != null
                && currentUserId.equals(work.getAuthor().getUser().getId())) {
            return true;
        }
        return SecurityContextUtils.getCurrentSession()
                .map(session -> session.isModerator())
                .orElse(false);
    }

    @Transactional
    public ChapterSummaryDto createChapter(UUID creatorId, UUID workId, CreateChapterRequestDto dto) {
        ChapterFormat format = dto.format();
        ChapterType chapterType = dto.chapterType();
        ChapterVisibility visibility = dto.visibility() != null ? dto.visibility() : ChapterVisibility.PUBLISHED;
        List<String> pages = dto.pages() == null ? List.of() : dto.pages();

        boolean hasBlocks = dto.blocksJson() != null && !dto.blocksJson().isBlank();
        boolean hasLegacyProse = dto.content() != null && !dto.content().isBlank();

        validateChapterTypeAndNumber(dto.chapterNumber(), chapterType);
        MangaEditorialPolicy.assertTypeAllowedForFormat(chapterType, format);

        if (chapterType == ChapterType.FRONTISPIECE && format != ChapterFormat.PROSE) {
            throw new IllegalArgumentException("Frontispício aceita apenas formato PROSE com blocos.");
        }

        if (hasBlocks && (hasLegacyProse || !pages.isEmpty())) {
            throw new IllegalArgumentException("Blocos (blocksJson) são exclusivos com content/pages.");
        }

        String content = null;
        String blocksJson = null;

        if (format == ChapterFormat.PROSE) {
            if (hasBlocks) {
                if (dto.blocksJson().length() > ChapterBlocksPolicy.MAX_RAW_JSON_CHARS) {
                    throw new IllegalArgumentException("O JSON de blocos excede o limite técnico de processamento.");
                }
                if (visibility == ChapterVisibility.PUBLISHED) {
                    ChapterBlocksPolicy.validateChapter(dto.blocksJson(), chapterType);
                } else {
                    ChapterBlocksPolicy.validateDraftChapter(dto.blocksJson(), chapterType);
                }
                blocksJson = ChapterBlocksPolicy.sanitizeBlocksJson(dto.blocksJson());
                content = ChapterBlocksPolicy.blocksToPlainText(blocksJson);
            } else {
                if (chapterType == ChapterType.FRONTISPIECE) {
                    throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
                }
                if (dto.content() != null && dto.content().length() > ProseEditorialPolicy.MAX_RAW_CHARACTERS) {
                    throw new IllegalArgumentException("O texto enviado excede o limite técnico de processamento.");
                }
                content = dto.content() == null ? null : ProseEditorialPolicy.normalizePlainText(dto.content());
                if (content == null || content.isBlank() || !pages.isEmpty()) {
                    throw new IllegalArgumentException("Capítulos em prosa precisam de texto e não aceitam páginas de imagem.");
                }
                if (visibility == ChapterVisibility.PUBLISHED) {
                    validatePlainTextForPublication(content, chapterType);
                } else {
                    ProseEditorialPolicy.validateDraftChapter(content);
                }
            }
        }

        if (format == ChapterFormat.IMAGE_PAGES) {
            if (content != null && !content.isBlank()) {
                throw new IllegalArgumentException("Capítulos de mangá precisam conter páginas e não aceitam texto de prosa.");
            }
            MangaEditorialPolicy.validatePages(pages.size(), chapterType, visibility);
        }

        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));

        if (!work.getAuthor().getId().equals(creatorId)) {
            throw new AccessDeniedException("Apenas o autor proprietário pode publicar capítulos nesta obra.");
        }

        assertChapterFormatMatchesWork(work, format);
        validateWorkPublicationTypeForChapter(work, chapterType, true);

        if (chapterRepository.findByWorkIdAndChapterNumber(workId, dto.chapterNumber()).isPresent()) {
            throw new IllegalArgumentException("Capítulo #" + dto.chapterNumber() + " já está cadastrado nesta obra.");
        }

        VolumeEntity targetVolume = resolveTargetVolumeForNewChapter(work, dto.volumeId());
        if (targetVolume != null) {
            List<ChapterEntity> volumeChapters = targetVolume.getId() != null
                    ? chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(targetVolume.getId())
                    : List.of();
            VolumeQuotaPolicy.validateChapterAddition(work, volumeChapters, blocksJson, null);
            if (format == ChapterFormat.IMAGE_PAGES) {
                VolumeQuotaPolicy.validateMangaPageQuota(work, volumeChapters, pages.size(), null);
            }
        }

        String pagesJson = null;
        if (format == ChapterFormat.IMAGE_PAGES) {
            pagesJson = writePagesJson(pages);
        }

        String safeTitle = SanitizationUtils.stripAllHtml(dto.title().trim());

        ChapterEntity chapter = new ChapterEntity();
        chapter.setWork(work);
        chapter.setVolume(targetVolume);
        chapter.setChapterNumber(dto.chapterNumber());
        chapter.setTitle(safeTitle);
        chapter.setCoverUrl(dto.coverUrl() != null ? WorkImageUrlPolicy.cover(dto.coverUrl()) : null);
        chapter.setPagesJson(pagesJson);
        chapter.setFormat(format);
        chapter.setChapterType(chapterType);
        chapter.setVisibility(visibility);
        chapter.setContentText(content);
        chapter.setBlocksJson(blocksJson);
        chapter.setBlocksVersion(hasBlocks ? ChapterBlockDto.CURRENT_VERSION : null);
        chapter.setAuthorNoteTop(sanitizeAuthorNote(dto.authorNoteTop()));
        chapter.setAuthorNoteBottom(sanitizeAuthorNote(dto.authorNoteBottom()));
        chapter.setPublicReleaseAt(dto.publicReleaseAt() != null ? dto.publicReleaseAt() : LocalDateTime.now());

        ChapterEntity saved = chapterRepository.save(chapter);
        replaceChapterFiles(saved.getId(), accessFiles(pages, blocksJson));

        work.setTotalChapters((int) chapterRepository.countByWorkIdAndVisibility(work.getId(), ChapterVisibility.PUBLISHED));
        if (visibility == ChapterVisibility.PUBLISHED && work.getStatus() == WorkStatus.DRAFT) {
            work.setStatus(WorkStatus.ONGOING);
        }
        WorkEntity updatedWork = workRepository.save(work);

        if (visibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(updatedWork.getId(), "publicação de capítulo");
            notificationService.notifyNewChapter(saved);
        }

        return toSummaryDto(saved);
    }

    @Transactional
    public ChapterSummaryDto updateChapter(UUID creatorId, UUID workId, Integer number, UpdateChapterRequestDto dto) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor pode editar capítulos desta obra.");
        }

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, number)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + number + " não encontrado"));

        ChapterType chapterType = dto.chapterType() != null ? dto.chapterType() : chapter.getChapterType();
        ChapterFormat format = dto.format() != null ? dto.format() : chapter.getFormat();
        ChapterVisibility previousVisibility = chapter.getVisibility() != null ? chapter.getVisibility() : ChapterVisibility.PUBLISHED;
        ChapterVisibility targetVisibility = dto.visibility() != null ? dto.visibility() : previousVisibility;
        List<String> pages = dto.pages() != null ? dto.pages() : readPages(chapter);

        validateChapterTypeAndNumber(number, chapterType);
        MangaEditorialPolicy.assertTypeAllowedForFormat(chapterType, format);
        if (chapterType == ChapterType.FRONTISPIECE && format != ChapterFormat.PROSE) {
            throw new IllegalArgumentException("Frontispício aceita apenas formato PROSE com blocos.");
        }
        assertChapterFormatMatchesWork(work, format);
        validateWorkPublicationTypeForChapter(work, chapterType, false);

        boolean hasBlocks = dto.blocksJson() != null && !dto.blocksJson().isBlank();
        boolean hasLegacyProse = dto.content() != null && !dto.content().isBlank();

        if (hasBlocks && (hasLegacyProse || (dto.pages() != null && !dto.pages().isEmpty()))) {
            throw new IllegalArgumentException("Blocos (blocksJson) são exclusivos com content/pages.");
        }

        String content = null;
        String blocksJson = null;
        Integer blocksVersion = null;

        if (format == ChapterFormat.PROSE) {
            if (hasBlocks) {
                if (dto.blocksJson().length() > ChapterBlocksPolicy.MAX_RAW_JSON_CHARS) {
                    throw new IllegalArgumentException("O JSON de blocos excede o limite técnico de processamento.");
                }
                if (targetVisibility == ChapterVisibility.PUBLISHED) {
                    ChapterBlocksPolicy.validateChapter(dto.blocksJson(), chapterType);
                } else {
                    ChapterBlocksPolicy.validateDraftChapter(dto.blocksJson(), chapterType);
                }
                blocksJson = ChapterBlocksPolicy.sanitizeBlocksJson(dto.blocksJson());
                blocksVersion = ChapterBlockDto.CURRENT_VERSION;
                content = ChapterBlocksPolicy.blocksToPlainText(blocksJson);
            } else {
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
                    blocksJson = chapter.getBlocksJson();
                    blocksVersion = chapter.getBlocksVersion();
                    content = chapter.getContentText();
                } else if (dto.content() == null && chapter.getBlocksJson() != null && !chapter.getBlocksJson().isBlank()) {
                    if (targetVisibility == ChapterVisibility.PUBLISHED) {
                        ChapterBlocksPolicy.validateChapter(chapter.getBlocksJson(), chapterType);
                    }
                    blocksJson = chapter.getBlocksJson();
                    blocksVersion = chapter.getBlocksVersion();
                    content = chapter.getContentText();
                } else {
                    if (dto.content() != null && dto.content().length() > ProseEditorialPolicy.MAX_RAW_CHARACTERS) {
                        throw new IllegalArgumentException("O texto enviado excede o limite técnico de processamento.");
                    }
                    content = dto.content() != null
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
                    if (chapter.getBlocksJson() != null && dto.blocksJson() == null) {
                        blocksJson = chapter.getBlocksJson();
                        blocksVersion = chapter.getBlocksVersion();
                    }
                }
            }
        }

        if (format == ChapterFormat.IMAGE_PAGES) {
            MangaEditorialPolicy.validatePages(pages.size(), chapterType, targetVisibility);
        }

        if (chapter.getVolume() != null && chapter.getVolume().getId() != null) {
            List<ChapterEntity> volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(chapter.getVolume().getId());
            VolumeQuotaPolicy.validateIllustrationQuota(work, volumeChapters, blocksJson, chapter.getId());
            if (format == ChapterFormat.IMAGE_PAGES) {
                VolumeQuotaPolicy.validateMangaPageQuota(work, volumeChapters, pages.size(), chapter.getId());
            }
        }

        chapter.setTitle(SanitizationUtils.stripAllHtml(dto.title().trim()));
        if (dto.coverUrl() != null) {
            chapter.setCoverUrl(WorkImageUrlPolicy.cover(dto.coverUrl()));
        }
        chapter.setFormat(format);
        chapter.setChapterType(chapterType);
        chapter.setVisibility(targetVisibility);
        chapter.setContentText(format == ChapterFormat.PROSE ? content : null);
        if (format == ChapterFormat.IMAGE_PAGES) {
            chapter.setPagesJson(writePagesJson(pages));
        } else if (format == ChapterFormat.PROSE) {
            chapter.setBlocksJson(blocksJson);
            chapter.setBlocksVersion(blocksVersion);
        }
        if (dto.authorNoteTop() != null) {
            chapter.setAuthorNoteTop(sanitizeAuthorNote(dto.authorNoteTop()));
        }
        if (dto.authorNoteBottom() != null) {
            chapter.setAuthorNoteBottom(sanitizeAuthorNote(dto.authorNoteBottom()));
        }
        chapter.setPublicReleaseAt(dto.publicReleaseAt() != null ? dto.publicReleaseAt() : LocalDateTime.now());

        ChapterEntity saved = chapterRepository.save(chapter);
        replaceChapterFiles(saved.getId(), accessFiles(pages, blocksJson));

        boolean promotedToPublished = previousVisibility == ChapterVisibility.PRIVATE
                && targetVisibility == ChapterVisibility.PUBLISHED;
        work.setTotalChapters((int) chapterRepository.countByWorkIdAndVisibility(work.getId(), ChapterVisibility.PUBLISHED));
        if (targetVisibility == ChapterVisibility.PUBLISHED && work.getStatus() == WorkStatus.DRAFT) {
            work.setStatus(WorkStatus.ONGOING);
        }
        workRepository.save(work);

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), promotedToPublished ? "publicação de capítulo" : "edição de capítulo");
        } else if (previousVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), "alteração de visibilidade de capítulo");
        }
        if (promotedToPublished) {
            notificationService.notifyNewChapter(saved);
        }

        return toSummaryDto(saved);
    }

    @Transactional
    public ChapterSummaryDto updateChapterVisibility(
            UUID creatorId,
            UUID workId,
            Integer chapterNumber,
            ChapterVisibility targetVisibility
    ) {
        if (targetVisibility == null) {
            throw new IllegalArgumentException("A visibilidade do capítulo é obrigatória.");
        }

        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor pode alterar a visibilidade de capítulos desta obra.");
        }

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, chapterNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado"));

        ChapterVisibility previousVisibility = chapter.getVisibility() != null
                ? chapter.getVisibility()
                : ChapterVisibility.PUBLISHED;
        if (previousVisibility == targetVisibility) {
            return toSummaryDto(chapter);
        }

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            validateChapterForPublication(work, chapter);
        }

        chapter.setVisibility(targetVisibility);
        ChapterEntity saved = chapterRepository.save(chapter);

        work.setTotalChapters((int) chapterRepository.countByWorkIdAndVisibility(work.getId(), ChapterVisibility.PUBLISHED));
        if (targetVisibility == ChapterVisibility.PUBLISHED && work.getStatus() == WorkStatus.DRAFT) {
            work.setStatus(WorkStatus.ONGOING);
        }
        workRepository.save(work);

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), "publicação de capítulo");
            notificationService.notifyNewChapter(saved);
        } else {
            publishFeedSync(work.getId(), "alteração de visibilidade de capítulo");
        }

        return toSummaryDto(saved);
    }

    @Transactional
    public void deleteChapter(UUID creatorId, UUID workId, Integer number) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor pode excluir capítulos desta obra.");
        }

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, number)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + number + " não encontrado"));

        long removedLikes = chapter.getLikes() == null ? 0L : chapter.getLikes();
        long removedViews = chapter.getViews() == null ? 0L : chapter.getViews();

        chapterRepository.delete(chapter);
        chapterRepository.flush();

        work.setTotalChapters((int) chapterRepository.countByWorkIdAndVisibility(work.getId(), ChapterVisibility.PUBLISHED));
        workRepository.saveAndFlush(work);

        if (removedLikes > 0) {
            workRepository.decrementTotalLikesBy(work.getId(), removedLikes);
        }
        if (removedViews > 0) {
            workRepository.decrementTotalViewsBy(work.getId(), removedViews);
        }

        publishFeedSync(work.getId(), "exclusão de capítulo");
    }


    /** Status de assinatura ativa de membro. Deve coincidir com MembershipSubscriptionEntity.status. */
    // MembershipStatus enum utilizado

    @Transactional
    public ChapterReadResponseDto readChapter(String slug, Integer chapterNumber, UUID currentUserId) {
        WorkEntity work = workRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + slug));

        assertWorkAccessible(work, currentUserId);

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(work.getId(), chapterNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado na obra " + slug));

        CreatorEntity author = work.getAuthor();
        boolean isEarlyAccess = chapter.isEarlyAccessForMembers();

        boolean privilegedViewer = isAuthorOrModerator(work, currentUserId);

        if (!privilegedViewer && !chapter.isPubliclyVisible()) {
            throw new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado na obra " + slug);
        }

        if (isEarlyAccess && !privilegedViewer) {
            boolean isMember = false;
            if (currentUserId != null && author != null) {
                isMember = membershipRepository.existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                        currentUserId, author.getId(), MembershipStatus.ACTIVE, LocalDateTime.now()
                );
            }

            if (!isMember) {
                throw new AccessDeniedException(
                        "Capítulo em Acesso Antecipado exclusivo para membros oficiais do autor @" +
                                (author != null ? author.getHandle() : "")
                );
            }
        }

        if (!privilegedViewer && chapter.getPublicReleaseAt() != null
                && chapter.getPublicReleaseAt().isAfter(LocalDateTime.now())) {
            throw new ResourceNotFoundException("Capítulo #" + chapterNumber + " ainda não foi liberado.");
        }

        boolean likedByMe = currentUserId != null
                && chapterLikeRepository.existsByUser_IdAndChapter_Id(currentUserId, chapter.getId());

        String accessToken = properties != null && properties.getMercadopago() != null
                ? properties.getMercadopago().getAccessToken()
                : null;
        boolean paymentsConfigured = accessToken != null && !accessToken.isBlank();
        boolean supportEnabled = author != null && author.isMonetizationUnlocked() && paymentsConfigured;

        return buildChapterReadResponseDto(work, chapter, likedByMe, supportEnabled);
    }

    /**
     * Monta o {@link ChapterReadResponseDto} de leitura de capítulo sem efeitos colaterais.
     * Reutilizado pelo módulo isolado de Beta Reader para evitar duplicação.
     */
    public static ChapterReadResponseDto buildChapterReadResponseDto(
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

    private ChapterSummaryDto toSummaryDto(ChapterEntity cap) {
        return new ChapterSummaryDto(
                cap.getId(),
                cap.getChapterNumber(),
                cap.getTitle(),
                cap.getCoverUrl(),
                cap.getPublicReleaseAt(),
                cap.isEarlyAccessForMembers(),
                cap.getViews() != null ? cap.getViews() : 0L,
                cap.getLikes() != null ? cap.getLikes() : 0L,
                cap.getFormat(),
                cap.getChapterType(),
                cap.getVolume() != null ? cap.getVolume().getId() : null,
                cap.getVisibility() != null ? cap.getVisibility() : ChapterVisibility.PUBLISHED
        );
    }

    private void validatePlainTextForPublication(String content, ChapterType chapterType) {
        if (chapterType == ChapterType.REGULAR) {
            ProseEditorialPolicy.validateRegularChapter(content);
        } else {
            ProseEditorialPolicy.validateSpecialOrPrologueChapter(content, chapterType);
        }
    }

    private void validateChapterForPublication(WorkEntity work, ChapterEntity chapter) {
        ChapterFormat format = chapter.getFormat();
        ChapterType chapterType = chapter.getChapterType();
        validateChapterTypeAndNumber(chapter.getChapterNumber(), chapterType);
        MangaEditorialPolicy.assertTypeAllowedForFormat(chapterType, format);
        if (chapterType == ChapterType.FRONTISPIECE && format != ChapterFormat.PROSE) {
            throw new IllegalArgumentException("Frontispício aceita apenas formato PROSE com blocos.");
        }
        assertChapterFormatMatchesWork(work, format);
        validateWorkPublicationTypeForChapter(work, chapterType, false);

        if (format == ChapterFormat.PROSE) {
            if (chapter.getBlocksJson() != null && !chapter.getBlocksJson().isBlank()) {
                ChapterBlocksPolicy.validateChapter(chapter.getBlocksJson(), chapterType);
            } else {
                if (chapterType == ChapterType.FRONTISPIECE) {
                    throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
                }
                if (chapter.getContentText() == null || chapter.getContentText().isBlank()) {
                    throw new IllegalArgumentException("Capítulos em prosa precisam de texto.");
                }
                validatePlainTextForPublication(chapter.getContentText(), chapterType);
            }
        } else if (format == ChapterFormat.IMAGE_PAGES) {
            List<String> pages = readPages(chapter);
            MangaEditorialPolicy.validatePages(pages.size(), chapterType, ChapterVisibility.PUBLISHED);
        }

        if (chapter.getVolume() != null && chapter.getVolume().getId() != null) {
            List<ChapterEntity> volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(chapter.getVolume().getId());
            VolumeQuotaPolicy.validateIllustrationQuota(work, volumeChapters, chapter.getBlocksJson(), chapter.getId());
        }
    }

    private VolumeEntity resolveTargetVolumeForNewChapter(WorkEntity work, UUID requestedVolumeId) {
        if (work.getPublicationType() == WorkPublicationType.ONE_SHOT) {
            if (requestedVolumeId != null) {
                throw new IllegalArgumentException("Obras One-Shot não utilizam volumes.");
            }
            return null;
        }
        if (requestedVolumeId != null) {
            return volumeRepository.findByIdAndWorkId(requestedVolumeId, work.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Volume não encontrado nesta obra: " + requestedVolumeId));
        }

        return volumeRepository.findFirstByWorkIdAndStatusOrderByVolumeNumberDesc(work.getId(), VolumeStatus.IN_PROGRESS)
                .or(() -> volumeRepository.findByWorkIdAndVolumeNumber(work.getId(), 1))
                .or(() -> volumeRepository.findFirstByWorkIdOrderByVolumeNumberAsc(work.getId()))
                .orElseGet(() -> {
                    VolumeEntity fallback = new VolumeEntity();
                    fallback.setWork(work);
                    fallback.setVolumeNumber(1);
                    fallback.setTitle("Volume 1");
                    fallback.setStatus(VolumeStatus.IN_PROGRESS);
                    VolumeEntity saved = volumeRepository.save(fallback);
                    return saved != null ? saved : fallback;
                });
    }

    private void validateWorkPublicationTypeForChapter(WorkEntity work, ChapterType chapterType, boolean isCreation) {
        WorkPublicationType publicationType = work.getPublicationType() != null
                ? work.getPublicationType()
                : WorkPublicationType.SERIALIZED;
        if (publicationType == WorkPublicationType.ONE_SHOT) {
            if (chapterType != ChapterType.ONESHOT_CHAPTER) {
                throw new IllegalArgumentException("Obras One-Shot aceitam apenas capítulos do tipo ONESHOT_CHAPTER.");
            }
            if (isCreation && chapterRepository.countByWorkId(work.getId()) > 0) {
                throw new IllegalArgumentException("Obras One-Shot aceitam apenas um capítulo único.");
            }
        } else if (chapterType == ChapterType.ONESHOT_CHAPTER) {
            throw new IllegalArgumentException("Tipo ONESHOT_CHAPTER é exclusivo de obras One-Shot.");
        }
    }

    private void assertChapterFormatMatchesWork(WorkEntity work, ChapterFormat chapterFormat) {
        boolean formatMatchesWork = work.getFormat() == com.manganetworking.domain.enums.WorkFormat.MANGA
                ? chapterFormat == ChapterFormat.IMAGE_PAGES
                : chapterFormat == ChapterFormat.PROSE;
        if (!formatMatchesWork) {
            throw new IllegalArgumentException("O formato do capítulo deve corresponder ao formato da obra.");
        }
    }

    private String sanitizeAuthorNote(String raw) {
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

    private void validateChapterTypeAndNumber(Integer chapterNumber, ChapterType chapterType) {
        if (chapterType == ChapterType.PROLOGUE && chapterNumber != 0) {
            throw new IllegalArgumentException("Prólogo deve ser o capítulo 0.");
        }
        if (chapterType != ChapterType.PROLOGUE && chapterNumber == 0) {
            throw new IllegalArgumentException("O capítulo 0 é reservado para o prólogo.");
        }
    }

    private String writePagesJson(List<String> pages) {
        try {
            return objectMapper.writeValueAsString(pages);
        } catch (JsonProcessingException e) {
            log.error("[CHAPTER] Falha ao serializar paginas: {}", e.getMessage());
            throw new IllegalArgumentException("Não foi possível processar as páginas do capítulo.");
        }
    }

    private List<String> readPages(ChapterEntity chapter) {
        if (chapter.getPagesJson() == null || chapter.getPagesJson().isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(chapter.getPagesJson(), new TypeReference<List<String>>() {});
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }

    private List<String> accessFiles(List<String> pages, String blocksJson) {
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

    private void registerChapterFiles(UUID chapterId, List<String> pages) {
        if (chapterId == null || pages == null || pages.isEmpty()) {
            return;
        }

        List<ChapterFileEntity> files = new ArrayList<>(pages.size());
        Set<String> registered = new HashSet<>(pages.size());
        for (int i = 0; i < pages.size(); i++) {
            String filename = StorageFileNames.fromPageToken(pages.get(i));
            if (filename != null && registered.add(filename)) {
                files.add(new ChapterFileEntity(chapterId, filename, i));
            }
        }

        if (!files.isEmpty()) {
            chapterFileRepository.saveAll(files);
        }
    }

    private void replaceChapterFiles(UUID chapterId, List<String> pages) {
        if (chapterId == null) {
            return;
        }
        chapterFileRepository.deleteByChapterId(chapterId);
        chapterFileRepository.flush();
        registerChapterFiles(chapterId, pages);
    }

    private void publishFeedSync(UUID workId, String context) {
        eventPublisher.publishEvent(new WorkFeedSyncEvent(workId, context));
    }

    /**
     * Garante que a obra esteja acessível ao público antes de expor qualquer
     * capítulo via GET. Obras suspensas por moderação só são visíveis para o
     * próprio autor ou para moderadores; obras arquivadas por LGPD são
     * invisíveis para todos.
     */
    private void assertWorkAccessible(WorkEntity work, UUID currentUserId) {
        if (work == null || work.getStatus() == null) {
            return;
        }
        if (work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }
        if (work.getStatus() == WorkStatus.SUSPENDED) {
            if (!isAuthorOrModerator(work, currentUserId)) {
                throw new AccessDeniedException("Esta obra está suspensa cautelarmente e indisponível.");
            }
        }
    }
}
