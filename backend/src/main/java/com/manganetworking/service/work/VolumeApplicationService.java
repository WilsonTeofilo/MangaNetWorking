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
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.service.work.dto.*;
import com.manganetworking.util.SanitizationUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class VolumeApplicationService {

    private final WorkRepository workRepository;
    private final VolumeRepository volumeRepository;
    private final ChapterRepository chapterRepository;

    public VolumeApplicationService(
            WorkRepository workRepository,
            VolumeRepository volumeRepository,
            ChapterRepository chapterRepository
    ) {
        this.workRepository = workRepository;
        this.volumeRepository = volumeRepository;
        this.chapterRepository = chapterRepository;
    }

    @Transactional(readOnly = true)
    public List<VolumeSummaryDto> listVolumes(UUID workId, UUID currentUserId) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));

        assertWorkVisible(work, currentUserId);

        boolean privilegedViewer = isAuthorOrModerator(work, currentUserId);
        boolean workIsPublic = work.getStatus() != null && work.getStatus().isPublic();
        LocalDateTime now = LocalDateTime.now();

        return volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId).stream()
                .map(volume -> toVolumeSummaryDto(volume, privilegedViewer, workIsPublic, now))
                .toList();
    }

    @Transactional
    public VolumeSummaryDto createVolume(UUID creatorId, UUID workId, CreateVolumeRequestDto dto) {
        WorkEntity work = requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode criar volumes.");
        if (work.getPublicationType() == WorkPublicationType.ONE_SHOT) {
            throw new IllegalArgumentException("Obras One-Shot não utilizam volumes.");
        }

        List<VolumeEntity> existingVolumes = volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId);
        int volumeNumber = dto.volumeNumber() != null
                ? dto.volumeNumber()
                : existingVolumes.stream()
                        .mapToInt(VolumeEntity::getVolumeNumber)
                        .max()
                        .orElse(0) + 1;

        if (volumeRepository.findByWorkIdAndVolumeNumber(workId, volumeNumber).isPresent()) {
            throw new IllegalArgumentException("Volume #" + volumeNumber + " já está cadastrado nesta obra.");
        }

        String title = (dto.title() != null && !dto.title().isBlank())
                ? SanitizationUtils.stripAllHtml(dto.title().trim())
                : "Volume " + volumeNumber;

        String coverUrl = (dto.coverUrl() != null && !dto.coverUrl().isBlank())
                ? WorkImageUrlPolicy.cover(dto.coverUrl())
                : null;

        VolumeEntity volume = new VolumeEntity();
        volume.setWork(work);
        volume.setVolumeNumber(volumeNumber);
        volume.setTitle(title);
        volume.setCoverUrl(coverUrl);
        volume.setStatus(VolumeStatus.IN_PROGRESS);

        VolumeEntity saved = volumeRepository.save(volume);
        return toVolumeSummaryDto(saved, List.of(), true, true, LocalDateTime.now());
    }

    @Transactional
    public VolumeSummaryDto updateVolume(UUID creatorId, UUID workId, UUID volumeId, UpdateVolumeRequestDto dto) {
        WorkEntity work = requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode editar volumes.");

        VolumeEntity volume = volumeRepository.findByIdAndWorkId(volumeId, workId)
                .orElseThrow(() -> new ResourceNotFoundException("Volume não encontrado nesta obra: " + volumeId));

        List<ChapterEntity> volumeChapters = null;
        if (dto.status() == VolumeStatus.COMPLETED) {
            volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume.getId());
            VolumeQuotaPolicy.validateVolumeCompletion(work, volumeChapters);
        }

        if (dto.title() != null) {
            volume.setTitle(dto.title().isBlank() ? null : SanitizationUtils.stripAllHtml(dto.title().trim()));
        }
        if (dto.coverUrl() != null) {
            volume.setCoverUrl(dto.coverUrl().isBlank() ? null : WorkImageUrlPolicy.cover(dto.coverUrl()));
        }
        if (dto.status() != null) {
            volume.setStatus(dto.status());
        }

        VolumeEntity saved = volumeRepository.save(volume);
        return volumeChapters != null
                ? toVolumeSummaryDto(saved, volumeChapters, true, true, LocalDateTime.now())
                : toVolumeSummaryDto(saved, true, true, LocalDateTime.now());
    }

    @Transactional
    public VolumeSummaryDto completeVolume(UUID creatorId, UUID workId, UUID volumeId) {
        WorkEntity work = requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode finalizar volumes.");

        VolumeEntity volume = volumeRepository.findByIdAndWorkId(volumeId, workId)
                .orElseThrow(() -> new ResourceNotFoundException("Volume não encontrado nesta obra: " + volumeId));

        List<ChapterEntity> volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume.getId());
        VolumeQuotaPolicy.validateVolumeCompletion(work, volumeChapters);

        volume.setStatus(VolumeStatus.COMPLETED);
        VolumeEntity saved = volumeRepository.save(volume);
        return toVolumeSummaryDto(saved, volumeChapters, true, true, LocalDateTime.now());
    }

    @Transactional
    public ChapterSummaryDto moveChapterToVolume(UUID creatorId, UUID workId, UUID chapterId, UUID targetVolumeId) {
        WorkEntity work = requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode mover capítulos.");
        if (work.getPublicationType() == WorkPublicationType.ONE_SHOT) {
            throw new IllegalArgumentException("Obras One-Shot não utilizam volumes.");
        }

        ChapterEntity chapter = chapterRepository.findById(chapterId)
                .orElseThrow(() -> new ResourceNotFoundException("Capítulo não encontrado: " + chapterId));

        if (chapter.getWork() == null || !workId.equals(chapter.getWork().getId())) {
            throw new ResourceNotFoundException("Capítulo não pertence a esta obra: " + chapterId);
        }

        VolumeEntity targetVolume = volumeRepository.findByIdAndWorkId(targetVolumeId, workId)
                .orElseThrow(() -> new ResourceNotFoundException("Volume de destino não encontrado nesta obra: " + targetVolumeId));

        if (chapter.getVolume() != null && targetVolume.getId().equals(chapter.getVolume().getId())) {
            return toChapterSummaryDto(chapter);
        }

        List<ChapterEntity> targetChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(targetVolume.getId());
        VolumeQuotaPolicy.validateChapterAddition(work, targetChapters, chapter.getBlocksJson(), chapter.getId());
        VolumeQuotaPolicy.validateMangaPageQuota(
                work, targetChapters, VolumeQuotaPolicy.countChapterPages(chapter), chapter.getId());

        chapter.setVolume(targetVolume);
        ChapterEntity saved = chapterRepository.save(chapter);
        return toChapterSummaryDto(saved);
    }

    private WorkEntity requireOwnedWork(UUID creatorId, UUID workId, String deniedMessage) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException(deniedMessage);
        }
        return work;
    }

    private VolumeSummaryDto toVolumeSummaryDto(
            VolumeEntity volume,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        List<ChapterEntity> allChapters = volume.getId() != null
                ? chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume.getId())
                : List.of();
        return toVolumeSummaryDto(volume, allChapters, privilegedViewer, workIsPublic, now);
    }

    private VolumeSummaryDto toVolumeSummaryDto(
            VolumeEntity volume,
            List<ChapterEntity> allChapters,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        int illustrationCount = VolumeQuotaPolicy.countVolumeIllustrations(allChapters);
        List<ChapterEntity> visibleChapterEntities = allChapters.stream()
                .filter(chapter -> privilegedViewer
                        || (chapter.isPubliclyVisible()
                            && (workIsPublic
                                || (chapter.getPublicReleaseAt() != null
                                    && !chapter.getPublicReleaseAt().isAfter(now)))))
                .toList();
        List<ChapterSummaryDto> visibleChapters = visibleChapterEntities.stream()
                .map(this::toChapterSummaryDto)
                .toList();

        boolean isManga = volume.getWork() != null && volume.getWork().getFormat() == WorkFormat.MANGA;
        int pageCount = isManga
                ? VolumeQuotaPolicy.countVolumePages(privilegedViewer ? allChapters : visibleChapterEntities)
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
                visibleChapters,
                pageCount,
                minPagesToComplete,
                maxPages
        );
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
                .map(SessionService.UserSession::isModerator)
                .orElse(false);
    }

    private void assertWorkVisible(WorkEntity work, UUID currentUserId) {
        if (work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }
        if (work.getStatus() == WorkStatus.DRAFT) {
            SessionService.UserSession session = SecurityContextUtils.getCurrentSession().orElse(null);
            boolean isModerator = session != null && session.isModerator();
            UUID sessionCreatorId = session != null ? session.creatorId() : null;
            boolean isAuthor = sessionCreatorId != null && work.getAuthor() != null
                    && sessionCreatorId.equals(work.getAuthor().getId());
            if (!isAuthor && !isModerator && !isAuthorOrModerator(work, currentUserId)) {
                throw new ResourceNotFoundException("Obra não encontrada.");
            }
            return;
        }
        if (work.getStatus() == WorkStatus.SUSPENDED) {
            SessionService.UserSession session = SecurityContextUtils.getCurrentSession().orElse(null);
            boolean isModerator = session != null && session.isModerator();
            UUID sessionCreatorId = session != null ? session.creatorId() : null;
            boolean isAuthor = sessionCreatorId != null && work.getAuthor() != null
                    && sessionCreatorId.equals(work.getAuthor().getId());
            if (!isAuthor && !isModerator && !isAuthorOrModerator(work, currentUserId)) {
                throw new AccessDeniedException("Esta obra está suspensa cautelarmente e indisponível.");
            }
        }
    }
}
