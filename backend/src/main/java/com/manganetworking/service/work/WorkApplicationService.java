package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.CreatorRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.feed.event.WorkFeedRemovalEvent;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.service.work.dto.*;
import com.manganetworking.util.SanitizationUtils;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class WorkApplicationService {



    private final WorkRepository workRepository;
    private final ChapterRepository chapterRepository;
    private final CreatorRepository creatorRepository;
    private final VolumeRepository volumeRepository;
    private final ApplicationEventPublisher eventPublisher;

    public WorkApplicationService(
            WorkRepository workRepository,
            ChapterRepository chapterRepository,
            CreatorRepository creatorRepository,
            VolumeRepository volumeRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
        this.creatorRepository = creatorRepository;
        this.volumeRepository = volumeRepository;
        this.eventPublisher = eventPublisher;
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

    @Transactional(readOnly = true)
    public WorkDetailsResponseDto getWorkBySlug(String slug, UUID currentUserId) {
        WorkEntity work = workRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + slug));

        assertWorkVisible(work);

        List<ChapterEntity> chapters = chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(work.getId());
        CreatorEntity author = work.getAuthor();
        LocalDateTime now = LocalDateTime.now();

        boolean privilegedViewer = isAuthorOrModerator(work, currentUserId);
        boolean workIsPublic = work.getStatus() != null && work.getStatus().isPublic();
        List<ChapterSummaryDto> chaptersDto = chapters.stream()
                .filter(chapter -> isChapterVisible(chapter, privilegedViewer, workIsPublic, now))
                .map(this::toChapterSummaryDto)
                .toList();

        List<VolumeEntity> volumes = volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(work.getId());
        Map<UUID, List<ChapterEntity>> chaptersByVolumeId = chapters.stream()
                .filter(cap -> cap.getVolume() != null && cap.getVolume().getId() != null)
                .collect(Collectors.groupingBy(cap -> cap.getVolume().getId()));

        boolean isManga = work.getFormat() == WorkFormat.MANGA;
        List<VolumeSummaryDto> volumesDto = volumes.stream()
                .map(volume -> {
                    List<ChapterEntity> volumeChapters = chaptersByVolumeId.getOrDefault(volume.getId(), List.of());
                    int illustrationCount = VolumeQuotaPolicy.countVolumeIllustrations(volumeChapters);
                    List<ChapterEntity> visibleVolumeChapterEntities = volumeChapters.stream()
                            .filter(chapter -> isChapterVisible(chapter, privilegedViewer, workIsPublic, now))
                            .sorted(Comparator.comparingInt(ChapterEntity::getChapterNumber))
                            .toList();
                    List<ChapterSummaryDto> visibleVolumeChapters = visibleVolumeChapterEntities.stream()
                            .map(this::toChapterSummaryDto)
                            .toList();
                    int pageCount = isManga
                            ? VolumeQuotaPolicy.countVolumePages(privilegedViewer ? volumeChapters : visibleVolumeChapterEntities)
                            : 0;
                    int minPagesToComplete = isManga ? VolumeQuotaPolicy.MIN_MANGA_PAGES_TO_COMPLETE : 0;
                    int maxPages = isManga ? VolumeQuotaPolicy.MAX_MANGA_PAGES_PER_VOLUME : 0;
                    return new VolumeSummaryDto(
                            volume.getId(),
                            volume.getVolumeNumber(),
                            volume.getTitle(),
                            volume.getCoverUrl(),
                            volume.getStatus(),
                            illustrationCount,
                            VolumeQuotaPolicy.MAX_ILLUSTRATIONS_PER_VOLUME,
                            visibleVolumeChapters,
                            pageCount,
                            minPagesToComplete,
                            maxPages
                    );
                })
                .toList();

        AuthorSummaryDto authorDto = null;
        if (author != null) {
            authorDto = new AuthorSummaryDto(
                    author.getId(),
                    author.getUser() != null ? author.getUser().getName() : author.getHandle(),
                    "@" + author.getHandle(),
                    author.getAvatarUrl(),
                    author.getMembershipPriceBrl(),
                    author.isMonetizationUnlocked()
            );
        }

        return new WorkDetailsResponseDto(
                work.getId(),
                work.getTitle(),
                work.getSlug(),
                work.getOriginalTitle(),
                work.getSynopsis(),
                work.getCoverUrl(),
                work.getBannerUrl(),
                work.getStatus() != null ? work.getStatus().name() : null,
                work.getFormat(),
                work.getPublicationType() != null ? work.getPublicationType() : WorkPublicationType.SERIALIZED,
                work.getGenres(),
                work.getTotalChapters(),
                work.getTotalViews(),
                work.getTotalLikes(),
                work.getTotalFavorites(),
                authorDto,
                chaptersDto,
                volumesDto
        );
    }

    @Transactional(readOnly = true)
    public List<CreatorWorkSummaryResponseDto> listCreatorWorks(UUID creatorId) {
        return workRepository.findAllByAuthorId(creatorId).stream()
                .map(work -> new CreatorWorkSummaryResponseDto(
                        work.getId(),
                        work.getTitle(),
                        work.getSlug(),
                        work.getSynopsis(),
                        work.getCoverUrl(),
                        work.getBannerUrl(),
                        work.getStatus() != null ? work.getStatus().name() : null,
                        work.getFormat() != null ? work.getFormat().name() : null,
                        work.getPublicationType() != null ? work.getPublicationType().name() : WorkPublicationType.SERIALIZED.name(),
                        work.getTotalChapters(),
                        work.getTotalViews(),
                        work.getTotalLikes(),
                        work.getTotalFavorites()))
                .sorted(Comparator.comparing(CreatorWorkSummaryResponseDto::title, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    @Transactional
    public void deleteWork(UUID creatorId, UUID workId) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra nao encontrada"));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor da obra pode remove-la.");
        }
        workRepository.delete(work);
        eventPublisher.publishEvent(new WorkFeedRemovalEvent(workId));
    }

    @Transactional
    public WorkDetailsResponseDto updateWork(UUID creatorId, UUID workId, UpdateWorkRequestDto dto) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada"));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor da obra pode alterá-la.");
        }

        work.setTitle(SanitizationUtils.stripAllHtml(dto.title().trim()));
        work.setSynopsis(SanitizationUtils.sanitizeText(dto.synopsis().trim()));
        work.setCoverUrl(WorkImageUrlPolicy.cover(dto.coverUrl()));
        work.setBannerUrl(dto.bannerUrl() != null && !dto.bannerUrl().isBlank()
                ? WorkImageUrlPolicy.banner(dto.bannerUrl())
                : null);
        if (dto.genres() != null && !dto.genres().isEmpty()) {
            work.setGenres(new ArrayList<>(dto.genres()));
        }
        if (dto.format() != null) {
            work.setFormat(dto.format());
        }
        if (dto.status() != null && !dto.status().isBlank()) {
            work.setStatus(parseAuthorEditableStatus(dto.status()));
        }

        WorkEntity saved = workRepository.save(work);
        publishFeedSync(saved.getId(), "atualizacao");
        return toDetailsDto(saved);
    }

    @Transactional
    public WorkDetailsResponseDto updatePublicationType(UUID creatorId, UUID workId, WorkPublicationType newType) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException("Apenas o autor da obra pode alterar o tipo de publicação.");
        }

        // Regra de negócio: somente permitido enquanto não há capítulos PUBLISHED
        long publishedChapters = chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED);
        if (publishedChapters > 0) {
            throw new IllegalStateException(
                    "Não é possível alterar o tipo de publicação após capítulos terem sido publicados.");
        }

        WorkPublicationType oldType = work.getPublicationType() != null
                ? work.getPublicationType() : WorkPublicationType.SERIALIZED;

        if (oldType == newType) {
            return toDetailsDto(work);
        }

        work.setPublicationType(newType);

        // Transição SERIALIZED → ONE_SHOT: remover Volume 1 vazio criado na obra
        if (newType == WorkPublicationType.ONE_SHOT && oldType == WorkPublicationType.SERIALIZED) {
            List<VolumeEntity> volumes = volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId);
            boolean allEmpty = volumes.stream().allMatch(v ->
                    chapterRepository.countByVolumeId(v.getId()) == 0);
            if (allEmpty) {
                volumeRepository.deleteAll(volumes);
            }
            // Se tiver capítulo PRIVATE sem volume atribuído, não bloqueia (capítulo beta)
        }

        // Transição ONE_SHOT → SERIALIZED: criar Volume 1 se não existir nenhum
        if (newType == WorkPublicationType.SERIALIZED && oldType == WorkPublicationType.ONE_SHOT) {
            boolean hasVolumes = !volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId).isEmpty();
            if (!hasVolumes) {
                VolumeEntity v1 = new VolumeEntity();
                v1.setWork(work);
                v1.setVolumeNumber(1);
                v1.setTitle("Volume 1");
                v1.setStatus(VolumeStatus.IN_PROGRESS);
                volumeRepository.save(v1);
            }
        }

        WorkEntity saved = workRepository.save(work);
        return toDetailsDto(saved);
    }

    @Transactional
    public WorkDetailsResponseDto createWork(UUID creatorId, CreateWorkRequestDto dto) {
        if (!dto.originalAuthorDeclaration()) {
            throw new IllegalArgumentException("É obrigatório declarar a autoria original da obra.");
        }

        CreatorEntity author = creatorRepository.findById(creatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Criador não encontrado: " + creatorId));

        String baseSlug = dto.title().trim().toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-+|-+$", "");

        if (baseSlug.isBlank()) {
            baseSlug = "obra-" + UUID.randomUUID().toString().substring(0, 8);
        }

        String finalSlug = baseSlug;
        if (workRepository.findBySlug(finalSlug).isPresent()) {
            finalSlug = baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6);
        }

        String safeTitle = SanitizationUtils.stripAllHtml(dto.title().trim());
        String safeSynopsis = SanitizationUtils.sanitizeText(dto.synopsis().trim());
        String safeOriginalTitle = dto.originalTitle() != null ? SanitizationUtils.stripAllHtml(dto.originalTitle().trim()) : null;

        WorkPublicationType publicationType = dto.publicationType() != null
                ? dto.publicationType()
                : WorkPublicationType.SERIALIZED;

        WorkEntity work = new WorkEntity();
        work.setAuthor(author);
        work.setTitle(safeTitle);
        work.setSlug(finalSlug);
        work.setOriginalTitle(safeOriginalTitle);
        work.setSynopsis(safeSynopsis);
        work.setCoverUrl(WorkImageUrlPolicy.cover(dto.coverUrl()));
        work.setBannerUrl(dto.bannerUrl() != null && !dto.bannerUrl().isBlank()
                ? WorkImageUrlPolicy.banner(dto.bannerUrl())
                : null);
        work.setGenres(dto.genres());
        work.setFormat(dto.format());
        work.setPublicationType(publicationType);
        work.setStatus(WorkStatus.DRAFT);

        WorkEntity saved = workRepository.save(work);

        List<VolumeSummaryDto> initialVolumes = List.of();
        if (publicationType == WorkPublicationType.SERIALIZED) {
            VolumeEntity initialVolume = new VolumeEntity();
            initialVolume.setWork(saved);
            initialVolume.setVolumeNumber(1);
            initialVolume.setTitle("Volume 1");
            initialVolume.setStatus(VolumeStatus.IN_PROGRESS);
            VolumeEntity savedVolume = volumeRepository.save(initialVolume);
            VolumeEntity effectiveVolume = savedVolume != null ? savedVolume : initialVolume;
            boolean isManga = saved.getFormat() == WorkFormat.MANGA;
            initialVolumes = List.of(new VolumeSummaryDto(
                    effectiveVolume.getId(),
                    effectiveVolume.getVolumeNumber(),
                    effectiveVolume.getTitle(),
                    effectiveVolume.getCoverUrl(),
                    effectiveVolume.getStatus(),
                    0,
                    VolumeQuotaPolicy.MAX_ILLUSTRATIONS_PER_VOLUME,
                    List.of(),
                    0,
                    isManga ? VolumeQuotaPolicy.MIN_MANGA_PAGES_TO_COMPLETE : 0,
                    isManga ? VolumeQuotaPolicy.MAX_MANGA_PAGES_PER_VOLUME : 0
            ));
        }

        publishFeedSync(saved.getId(), "cadastro");
        return toDetailsDto(saved, initialVolumes);
    }

    private WorkDetailsResponseDto toDetailsDto(WorkEntity work) {
        return toDetailsDto(work, List.of());
    }

    private WorkDetailsResponseDto toDetailsDto(WorkEntity work, List<VolumeSummaryDto> volumes) {
        AuthorSummaryDto authorDto = null;
        CreatorEntity author = work.getAuthor();
        if (author != null) {
            authorDto = new AuthorSummaryDto(
                    author.getId(),
                    author.getUser() != null ? author.getUser().getName() : author.getHandle(),
                    "@" + author.getHandle(),
                    author.getAvatarUrl(),
                    author.getMembershipPriceBrl(),
                    author.isMonetizationUnlocked()
            );
        }
        return new WorkDetailsResponseDto(
                work.getId(),
                work.getTitle(),
                work.getSlug(),
                work.getOriginalTitle(),
                work.getSynopsis(),
                work.getCoverUrl(),
                work.getBannerUrl(),
                work.getStatus() != null ? work.getStatus().name() : null,
                work.getFormat(),
                work.getPublicationType() != null ? work.getPublicationType() : WorkPublicationType.SERIALIZED,
                work.getGenres(),
                work.getTotalChapters(),
                work.getTotalViews(),
                work.getTotalLikes(),
                work.getTotalFavorites(),
                authorDto,
                List.of(),
                volumes
        );
    }

    private boolean isChapterVisible(
            ChapterEntity chapter,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        if (privilegedViewer) {
            return true;
        }
        if (!chapter.isPubliclyVisible()) {
            return false;
        }
        return workIsPublic
                || (chapter.getPublicReleaseAt() != null && !chapter.getPublicReleaseAt().isAfter(now));
    }

    private ChapterSummaryDto toChapterSummaryDto(ChapterEntity cap) {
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

    private WorkStatus parseAuthorEditableStatus(String value) {
        final WorkStatus status;
        try {
            status = WorkStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Estado editorial inválido.", exception);
        }

        if (!EnumSet.of(WorkStatus.DRAFT, WorkStatus.ONGOING, WorkStatus.COMPLETED).contains(status)) {
            throw new IllegalArgumentException("Este estado não pode ser alterado pelo autor.");
        }
        return status;
    }

    private void assertWorkVisible(WorkEntity work) {
        // 1. Obras removidas por LGPD são invisíveis para todos
        if (work != null && work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }

        // 2. Obras em DRAFT só são visíveis ao autor e moderadores
        if (work != null && work.getStatus() == WorkStatus.DRAFT) {
            SessionService.UserSession session = SecurityContextUtils.getCurrentSession().orElse(null);
            boolean isModerator = session != null && session.isModerator();
            UUID sessionCreatorId = session != null ? session.creatorId() : null;
            boolean isAuthor = sessionCreatorId != null && work.getAuthor() != null
                    && sessionCreatorId.equals(work.getAuthor().getId());
            if (!isAuthor && !isModerator) {
                throw new ResourceNotFoundException("Obra não encontrada.");
                // Lança 404 (não 403) para não revelar a existência da obra ao público
            }
            return;
        }

        // 3. Obras suspensas: autor e moderadores veem, o resto recebe 403
        if (work == null || work.getStatus() == WorkStatus.SUSPENDED) {
            SessionService.UserSession session = SecurityContextUtils.getCurrentSession().orElse(null);
            boolean isModerator = session != null && session.isModerator();
            UUID sessionCreatorId = session != null ? session.creatorId() : null;
            boolean isAuthor = sessionCreatorId != null && work != null && work.getAuthor() != null
                    && sessionCreatorId.equals(work.getAuthor().getId());
            if (!isAuthor && !isModerator) {
                throw new AccessDeniedException("Esta obra está suspensa cautelarmente e indisponível.");
            }
        }
        // 4. Qualquer outro status (ONGOING, HIATUS, COMPLETED) é público → passa
    }

    private void publishFeedSync(UUID workId, String context) {
        eventPublisher.publishEvent(new WorkFeedSyncEvent(workId, context));
    }
}
