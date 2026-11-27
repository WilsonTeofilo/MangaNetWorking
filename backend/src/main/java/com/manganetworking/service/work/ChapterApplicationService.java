package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.properties.PlatformProperties;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.MembershipStatus;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterLikeRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.MembershipSubscriptionRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.notification.NotificationService;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
import com.manganetworking.service.work.dto.CreateChapterRequestDto;
import com.manganetworking.service.work.dto.UpdateChapterRequestDto;
import com.manganetworking.util.SanitizationUtils;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ChapterApplicationService {

    private final WorkRepository workRepository;
    private final ChapterRepository chapterRepository;
    private final MembershipSubscriptionRepository membershipRepository;
    private final ChapterLikeRepository chapterLikeRepository;
    private final VolumeRepository volumeRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final PlatformProperties properties;
    private final NotificationService notificationService;
    private final WorkAccessGuard workAccessGuard;
    private final ChapterContentSupport chapterContentSupport;

    public ChapterApplicationService(
            WorkRepository workRepository,
            ChapterRepository chapterRepository,
            MembershipSubscriptionRepository membershipRepository,
            ChapterLikeRepository chapterLikeRepository,
            VolumeRepository volumeRepository,
            ApplicationEventPublisher eventPublisher,
            PlatformProperties properties,
            NotificationService notificationService,
            WorkAccessGuard workAccessGuard,
            ChapterContentSupport chapterContentSupport
    ) {
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
        this.membershipRepository = membershipRepository;
        this.chapterLikeRepository = chapterLikeRepository;
        this.volumeRepository = volumeRepository;
        this.eventPublisher = eventPublisher;
        this.properties = properties;
        this.notificationService = notificationService;
        this.workAccessGuard = workAccessGuard;
        this.chapterContentSupport = chapterContentSupport;
    }

    @Transactional
    public ChapterSummaryDto createChapter(UUID creatorId, UUID workId, CreateChapterRequestDto dto) {
        ChapterFormat format = dto.format();
        ChapterType chapterType = dto.chapterType();
        ChapterVisibility visibility = dto.visibility() != null ? dto.visibility() : ChapterVisibility.PUBLISHED;
        List<String> pages = dto.pages() == null ? List.of() : dto.pages();

        validateChapterTypeAndNumber(dto.chapterNumber(), chapterType);
        ChapterContentSupport.PreparedChapterPayload payload = chapterContentSupport.prepareForCreation(
                dto, format, chapterType, visibility, pages);

        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor proprietário pode publicar capítulos nesta obra.");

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
            VolumeQuotaPolicy.validateChapterAddition(work, volumeChapters, payload.blocksJson(), null);
            if (format == ChapterFormat.IMAGE_PAGES) {
                VolumeQuotaPolicy.validateMangaPageQuota(work, volumeChapters, pages.size(), null);
            }
        }

        ChapterEntity chapter = new ChapterEntity();
        chapter.setWork(work);
        chapter.setVolume(targetVolume);
        chapter.setChapterNumber(dto.chapterNumber());
        chapter.setTitle(SanitizationUtils.stripAllHtml(dto.title().trim()));
        chapter.setCoverUrl(dto.coverUrl() != null ? WorkImageUrlPolicy.cover(dto.coverUrl()) : null);
        chapter.setPagesJson(payload.pagesJson());
        chapter.setFormat(format);
        chapter.setChapterType(chapterType);
        chapter.setVisibility(visibility);
        chapter.setContentText(payload.content());
        chapter.setBlocksJson(payload.blocksJson());
        chapter.setBlocksVersion(payload.blocksVersion());
        chapter.setAuthorNoteTop(chapterContentSupport.sanitizeAuthorNote(dto.authorNoteTop()));
        chapter.setAuthorNoteBottom(chapterContentSupport.sanitizeAuthorNote(dto.authorNoteBottom()));
        chapter.setPublicReleaseAt(dto.publicReleaseAt() != null ? dto.publicReleaseAt() : LocalDateTime.now());

        ChapterEntity saved = chapterRepository.save(chapter);
        chapterContentSupport.replaceChapterFiles(
                saved.getId(), chapterContentSupport.accessFiles(pages, payload.blocksJson()));

        WorkEntity updatedWork = syncWorkAfterChapterSave(work, visibility);
        if (visibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(updatedWork.getId(), "publicação de capítulo");
            notificationService.notifyNewChapter(saved);
        }

        return WorkChapterMapper.toChapterSummaryDto(saved);
    }

    @Transactional
    public ChapterSummaryDto updateChapter(UUID creatorId, UUID workId, Integer number, UpdateChapterRequestDto dto) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor pode editar capítulos desta obra.");

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, number)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + number + " não encontrado"));

        ChapterType chapterType = dto.chapterType() != null ? dto.chapterType() : chapter.getChapterType();
        ChapterFormat format = dto.format() != null ? dto.format() : chapter.getFormat();
        ChapterVisibility previousVisibility = chapter.getVisibility() != null
                ? chapter.getVisibility()
                : ChapterVisibility.PUBLISHED;
        ChapterVisibility targetVisibility = dto.visibility() != null ? dto.visibility() : previousVisibility;
        List<String> pages = dto.pages() != null ? dto.pages() : chapterContentSupport.readPages(chapter);

        validateChapterTypeAndNumber(number, chapterType);
        MangaEditorialPolicy.assertTypeAllowedForFormat(chapterType, format);
        if (chapterType == ChapterType.FRONTISPIECE && format != ChapterFormat.PROSE) {
            throw new IllegalArgumentException("Frontispício aceita apenas formato PROSE com blocos.");
        }
        assertChapterFormatMatchesWork(work, format);
        validateWorkPublicationTypeForChapter(work, chapterType, false);

        ChapterContentSupport.PreparedChapterPayload payload = chapterContentSupport.prepareForUpdate(
                dto, chapter, format, chapterType, previousVisibility, targetVisibility, pages);

        if (chapter.getVolume() != null && chapter.getVolume().getId() != null) {
            List<ChapterEntity> volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(chapter.getVolume().getId());
            VolumeQuotaPolicy.validateIllustrationQuota(work, volumeChapters, payload.blocksJson(), chapter.getId());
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
        chapter.setContentText(format == ChapterFormat.PROSE ? payload.content() : null);
        if (format == ChapterFormat.IMAGE_PAGES) {
            chapter.setPagesJson(payload.pagesJson());
        } else if (format == ChapterFormat.PROSE) {
            chapter.setBlocksJson(payload.blocksJson());
            chapter.setBlocksVersion(payload.blocksVersion());
        }
        if (dto.authorNoteTop() != null) {
            chapter.setAuthorNoteTop(chapterContentSupport.sanitizeAuthorNote(dto.authorNoteTop()));
        }
        if (dto.authorNoteBottom() != null) {
            chapter.setAuthorNoteBottom(chapterContentSupport.sanitizeAuthorNote(dto.authorNoteBottom()));
        }
        chapter.setPublicReleaseAt(dto.publicReleaseAt() != null ? dto.publicReleaseAt() : LocalDateTime.now());

        ChapterEntity saved = chapterRepository.save(chapter);
        chapterContentSupport.replaceChapterFiles(
                saved.getId(), chapterContentSupport.accessFiles(pages, payload.blocksJson()));

        boolean promotedToPublished = previousVisibility == ChapterVisibility.PRIVATE
                && targetVisibility == ChapterVisibility.PUBLISHED;
        syncWorkAfterChapterSave(work, targetVisibility);

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), promotedToPublished ? "publicação de capítulo" : "edição de capítulo");
        } else if (previousVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), "alteração de visibilidade de capítulo");
        }
        if (promotedToPublished) {
            notificationService.notifyNewChapter(saved);
        }

        return WorkChapterMapper.toChapterSummaryDto(saved);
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

        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor pode alterar a visibilidade de capítulos desta obra.");

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, chapterNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado"));

        ChapterVisibility previousVisibility = chapter.getVisibility() != null
                ? chapter.getVisibility()
                : ChapterVisibility.PUBLISHED;
        if (previousVisibility == targetVisibility) {
            return WorkChapterMapper.toChapterSummaryDto(chapter);
        }

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            validateChapterForPublication(work, chapter);
        }

        chapter.setVisibility(targetVisibility);
        ChapterEntity saved = chapterRepository.save(chapter);
        syncWorkAfterChapterSave(work, targetVisibility);

        if (targetVisibility == ChapterVisibility.PUBLISHED) {
            publishFeedSync(work.getId(), "publicação de capítulo");
            notificationService.notifyNewChapter(saved);
        } else {
            publishFeedSync(work.getId(), "alteração de visibilidade de capítulo");
        }

        return WorkChapterMapper.toChapterSummaryDto(saved);
    }

    @Transactional
    public void deleteChapter(UUID creatorId, UUID workId, Integer number) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor pode excluir capítulos desta obra.");

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(workId, number)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + number + " não encontrado"));

        long removedLikes = chapter.getLikes() == null ? 0L : chapter.getLikes();
        long removedViews = chapter.getViews() == null ? 0L : chapter.getViews();

        chapterContentSupport.removeChapterFiles(chapter.getId());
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

    @Transactional
    public ChapterReadResponseDto readChapter(String slug, Integer chapterNumber, UUID currentUserId) {
        WorkEntity work = workRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + slug));

        workAccessGuard.assertWorkVisible(work, currentUserId);

        ChapterEntity chapter = chapterRepository.findByWorkIdAndChapterNumber(work.getId(), chapterNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado na obra " + slug));

        CreatorEntity author = work.getAuthor();
        boolean isEarlyAccess = chapter.isEarlyAccessForMembers();
        boolean privilegedViewer = workAccessGuard.isAuthorOrModerator(work, currentUserId);

        if (!privilegedViewer && !chapter.isPubliclyVisible()) {
            throw new ResourceNotFoundException("Capítulo #" + chapterNumber + " não encontrado na obra " + slug);
        }

        if (isEarlyAccess && !privilegedViewer) {
            boolean isMember = currentUserId != null && author != null
                    && membershipRepository.existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                            currentUserId, author.getId(), MembershipStatus.ACTIVE, LocalDateTime.now());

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

    private WorkEntity syncWorkAfterChapterSave(WorkEntity work, ChapterVisibility visibility) {
        work.setTotalChapters((int) chapterRepository.countByWorkIdAndVisibility(work.getId(), ChapterVisibility.PUBLISHED));
        if (visibility == ChapterVisibility.PUBLISHED && work.getStatus() == WorkStatus.DRAFT) {
            work.setStatus(WorkStatus.ONGOING);
        }
        return workRepository.save(work);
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
                chapterContentSupport.validatePlainTextForPublication(chapter.getContentText(), chapterType);
            }
        } else if (format == ChapterFormat.IMAGE_PAGES) {
            List<String> pages = chapterContentSupport.readPages(chapter);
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
        boolean formatMatchesWork = work.getFormat() == WorkFormat.MANGA
                ? chapterFormat == ChapterFormat.IMAGE_PAGES
                : chapterFormat == ChapterFormat.PROSE;
        if (!formatMatchesWork) {
            throw new IllegalArgumentException("O formato do capítulo deve corresponder ao formato da obra.");
        }
    }

    private void validateChapterTypeAndNumber(Integer chapterNumber, ChapterType chapterType) {
        if (chapterType == ChapterType.PROLOGUE && chapterNumber != 0) {
            throw new IllegalArgumentException("Prólogo deve ser o capítulo 0.");
        }
        if (chapterType != ChapterType.PROLOGUE && chapterNumber == 0) {
            throw new IllegalArgumentException("O capítulo 0 é reservado para o prólogo.");
        }
    }

    private void publishFeedSync(UUID workId, String context) {
        eventPublisher.publishEvent(new WorkFeedSyncEvent(workId, context));
    }
}
