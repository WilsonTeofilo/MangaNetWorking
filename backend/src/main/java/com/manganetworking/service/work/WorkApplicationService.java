package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.ChapterType;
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
import com.manganetworking.repository.mongo.EngagementEventMongoRepository;
import com.manganetworking.service.feed.event.WorkFeedRemovalEvent;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.work.dto.*;
import com.manganetworking.util.SanitizationUtils;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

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
    private final WorkAccessGuard workAccessGuard;
    private final ChapterContentSupport chapterContentSupport;
    @PersistenceContext
    private EntityManager entityManager;
    private EngagementEventMongoRepository engagementEventRepository;

    @Autowired(required = false)
    void setEngagementEventRepository(EngagementEventMongoRepository engagementEventRepository) {
        this.engagementEventRepository = engagementEventRepository;
    }

    public WorkApplicationService(
            WorkRepository workRepository,
            ChapterRepository chapterRepository,
            CreatorRepository creatorRepository,
            VolumeRepository volumeRepository,
            ApplicationEventPublisher eventPublisher,
            WorkAccessGuard workAccessGuard,
            ChapterContentSupport chapterContentSupport
    ) {
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
        this.creatorRepository = creatorRepository;
        this.volumeRepository = volumeRepository;
        this.eventPublisher = eventPublisher;
        this.workAccessGuard = workAccessGuard;
        this.chapterContentSupport = chapterContentSupport;
    }

    @Transactional(readOnly = true)
    public WorkDetailsResponseDto getWorkBySlug(String slug, UUID currentUserId) {
        WorkEntity work = workRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + slug));

        workAccessGuard.assertWorkVisible(work, currentUserId);

        List<ChapterEntity> chapters = chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(work.getId());
        LocalDateTime now = LocalDateTime.now();

        boolean privilegedViewer = workAccessGuard.isAuthorOrModerator(work, currentUserId);
        boolean workIsPublic = work.getStatus() != null && work.getStatus().isPublic();
        List<ChapterSummaryDto> chaptersDto = chapters.stream()
                .filter(chapter -> workAccessGuard.isChapterVisible(chapter, privilegedViewer, workIsPublic, now))
                .map(WorkChapterMapper::toChapterSummaryDto)
                .toList();

        List<VolumeEntity> volumes = volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(work.getId());
        Map<UUID, List<ChapterEntity>> chaptersByVolumeId = chapters.stream()
                .filter(cap -> cap.getVolume() != null && cap.getVolume().getId() != null)
                .collect(Collectors.groupingBy(cap -> cap.getVolume().getId()));

        List<VolumeSummaryDto> volumesDto = volumes.stream()
                .map(volume -> WorkChapterMapper.toVolumeSummaryDto(
                        volume,
                        chaptersByVolumeId.getOrDefault(volume.getId(), List.of()),
                        privilegedViewer,
                        workIsPublic,
                        now))
                .toList();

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
                work.getGenres() == null ? List.of() : List.copyOf(work.getGenres()),
                work.getTotalChapters(),
                work.getTotalViews(),
                work.getTotalLikes(),
                work.getTotalFavorites(),
                WorkChapterMapper.toAuthorSummaryDto(work.getAuthor()),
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
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode remove-la.");
        List<ChapterEntity> chapters = chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(work.getId());
        if (chapters != null) {
            for (ChapterEntity chapter : chapters) {
                chapterContentSupport.removeChapterFiles(chapter.getId());
            }
        }
        if (entityManager != null) {
            // Limpa entidades gerenciadas antes do delete para o CASCADE SQL remover filhos sem TransientObjectException
            entityManager.flush();
            entityManager.clear();
            workRepository.deleteById(workId);
        } else {
            workRepository.delete(work);
        }
        purgeWorkAnalyticsAfterCommit(workId);
        eventPublisher.publishEvent(new WorkFeedRemovalEvent(workId));
    }

    private void purgeWorkAnalyticsAfterCommit(UUID workId) {
        if (engagementEventRepository == null) {
            return;
        }
        String workIdStr = workId.toString();
        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    engagementEventRepository.deleteByWorkId(workIdStr);
                }
            });
        } else {
            engagementEventRepository.deleteByWorkId(workIdStr);
        }
    }

    @Transactional
    public WorkDetailsResponseDto updateWork(UUID creatorId, UUID workId, UpdateWorkRequestDto dto) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode alterá-la.");

        if (work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new AccessDeniedException("Obras arquivadas por exclusão de conta não podem ser editadas.");
        }
        WorkStatus targetStatus = work.getStatus();
        if (dto.status() != null && !dto.status().isBlank()) {
            if (work.getStatus() == WorkStatus.SUSPENDED) {
                throw new AccessDeniedException("Apenas a moderação pode alterar o estado de uma obra suspensa.");
            }
            targetStatus = parseAuthorEditableStatus(dto.status());
        }

        if (dto.format() != null && dto.format() != work.getFormat()) {
            if (dto.format() == WorkFormat.LIGHT_NOVEL && work.getPublicationType() == WorkPublicationType.ONE_SHOT) {
                throw new IllegalArgumentException("Light Novels suportam apenas publicação seriada (SERIALIZED).");
            }
            if (chapterRepository.countByWorkId(workId) > 0) {
                throw new IllegalArgumentException("Não é possível alterar o formato da obra após adicionar capítulos.");
            }
            work.setFormat(dto.format());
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
        work.setStatus(targetStatus);

        WorkEntity saved = workRepository.save(work);
        publishFeedSync(saved.getId(), "atualizacao");
        return toDetailsDto(saved);
    }

    @Transactional
    public WorkDetailsResponseDto updatePublicationType(UUID creatorId, UUID workId, WorkPublicationType newType) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode alterar o tipo de publicação.");

        if (newType == null) {
            throw new IllegalArgumentException("O tipo de publicação é obrigatório.");
        }
        if (newType == WorkPublicationType.ONE_SHOT && work.getFormat() == WorkFormat.LIGHT_NOVEL) {
            throw new IllegalArgumentException("Light Novels suportam apenas publicação seriada (SERIALIZED).");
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

        // Transição SERIALIZED -> ONE_SHOT: validar capítulo PRIVATE único e remover volumes vazios
        if (newType == WorkPublicationType.ONE_SHOT && oldType == WorkPublicationType.SERIALIZED) {
            if (chapterRepository.countByWorkId(workId) > 1) {
                throw new IllegalStateException(
                        "Obras One-Shot aceitam no máximo um capítulo. Remova os extras antes de converter.");
            }
            List<ChapterEntity> existingChapters = chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId);
            if (existingChapters.size() > 1) {
                throw new IllegalStateException(
                        "Obras One-Shot aceitam no máximo um capítulo. Remova os extras antes de converter.");
            }
            if (existingChapters.size() == 1) {
                ChapterEntity singleChapter = existingChapters.get(0);
                if (singleChapter.getChapterNumber() == 0) {
                    throw new IllegalStateException(
                            "Prólogo (capítulo 0) precisa ser removido ou renumerado antes de converter para One-Shot.");
                }
                singleChapter.setVolume(null);
                singleChapter.setChapterType(ChapterType.ONESHOT_CHAPTER);
                chapterRepository.save(singleChapter);
            }

            List<VolumeEntity> volumes = volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId);
            boolean allEmpty = volumes.stream().allMatch(v ->
                    chapterRepository.countByVolumeId(v.getId()) == 0);
            if (allEmpty && !volumes.isEmpty()) {
                volumeRepository.deleteAll(volumes);
            }
        }

        work.setPublicationType(newType);

        // Transição ONE_SHOT -> SERIALIZED: criar Volume 1 se não existir nenhum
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
        publishFeedSync(saved.getId(), "alteracao de tipo de publicacao");
        return toDetailsDto(saved);
    }

    @Transactional
    public WorkDetailsResponseDto createWork(UUID creatorId, CreateWorkRequestDto dto) {
        if (!dto.originalAuthorDeclaration()) {
            throw new IllegalArgumentException("É obrigatório declarar a autoria original da obra.");
        }

        WorkPublicationType publicationType = dto.publicationType() != null
                ? dto.publicationType()
                : WorkPublicationType.SERIALIZED;
        if (dto.format() == WorkFormat.LIGHT_NOVEL && publicationType == WorkPublicationType.ONE_SHOT) {
            throw new IllegalArgumentException("Light Novels suportam apenas publicação seriada (SERIALIZED).");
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
            initialVolumes = List.of(WorkChapterMapper.toVolumeSummaryDto(
                    effectiveVolume, List.of(), true, true, LocalDateTime.now()));
        }

        publishFeedSync(saved.getId(), "cadastro");
        return toDetailsDto(saved, initialVolumes);
    }

    private WorkDetailsResponseDto toDetailsDto(WorkEntity work) {
        return toDetailsDto(work, List.of());
    }

    private WorkDetailsResponseDto toDetailsDto(WorkEntity work, List<VolumeSummaryDto> volumes) {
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
                work.getGenres() == null ? List.of() : List.copyOf(work.getGenres()),
                work.getTotalChapters(),
                work.getTotalViews(),
                work.getTotalLikes(),
                work.getTotalFavorites(),
                WorkChapterMapper.toAuthorSummaryDto(work.getAuthor()),
                List.of(),
                volumes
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

    private void publishFeedSync(UUID workId, String context) {
        eventPublisher.publishEvent(new WorkFeedSyncEvent(workId, context));
    }
}
