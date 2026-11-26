package com.manganetworking.service.work;

import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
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
    private final WorkAccessGuard workAccessGuard;

    public VolumeApplicationService(
            WorkRepository workRepository,
            VolumeRepository volumeRepository,
            ChapterRepository chapterRepository,
            WorkAccessGuard workAccessGuard
    ) {
        this.workRepository = workRepository;
        this.volumeRepository = volumeRepository;
        this.chapterRepository = chapterRepository;
        this.workAccessGuard = workAccessGuard;
    }

    @Transactional(readOnly = true)
    public List<VolumeSummaryDto> listVolumes(UUID workId, UUID currentUserId) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));

        workAccessGuard.assertWorkVisible(work, currentUserId);

        boolean privilegedViewer = workAccessGuard.isAuthorOrModerator(work, currentUserId);
        boolean workIsPublic = work.getStatus() != null && work.getStatus().isPublic();
        LocalDateTime now = LocalDateTime.now();

        return volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId).stream()
                .map(volume -> WorkChapterMapper.toVolumeSummaryDto(
                        volume, loadVolumeChapters(volume), privilegedViewer, workIsPublic, now))
                .toList();
    }

    @Transactional
    public VolumeSummaryDto createVolume(UUID creatorId, UUID workId, CreateVolumeRequestDto dto) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode criar volumes.");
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
        return WorkChapterMapper.toVolumeSummaryDto(saved, List.of(), true, true, LocalDateTime.now());
    }

    @Transactional
    public VolumeSummaryDto updateVolume(UUID creatorId, UUID workId, UUID volumeId, UpdateVolumeRequestDto dto) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode editar volumes.");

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
        List<ChapterEntity> effectiveChapters = volumeChapters != null
                ? volumeChapters
                : loadVolumeChapters(saved);
        return WorkChapterMapper.toVolumeSummaryDto(saved, effectiveChapters, true, true, LocalDateTime.now());
    }

    @Transactional
    public VolumeSummaryDto completeVolume(UUID creatorId, UUID workId, UUID volumeId) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode finalizar volumes.");

        VolumeEntity volume = volumeRepository.findByIdAndWorkId(volumeId, workId)
                .orElseThrow(() -> new ResourceNotFoundException("Volume não encontrado nesta obra: " + volumeId));

        List<ChapterEntity> volumeChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume.getId());
        VolumeQuotaPolicy.validateVolumeCompletion(work, volumeChapters);

        volume.setStatus(VolumeStatus.COMPLETED);
        VolumeEntity saved = volumeRepository.save(volume);
        return WorkChapterMapper.toVolumeSummaryDto(saved, volumeChapters, true, true, LocalDateTime.now());
    }

    @Transactional
    public ChapterSummaryDto moveChapterToVolume(UUID creatorId, UUID workId, UUID chapterId, UUID targetVolumeId) {
        WorkEntity work = workAccessGuard.requireOwnedWork(
                creatorId, workId, "Apenas o autor da obra pode mover capítulos.");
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
            return WorkChapterMapper.toChapterSummaryDto(chapter);
        }

        List<ChapterEntity> targetChapters = chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(targetVolume.getId());
        VolumeQuotaPolicy.validateChapterAddition(work, targetChapters, chapter.getBlocksJson(), chapter.getId());
        VolumeQuotaPolicy.validateMangaPageQuota(
                work, targetChapters, VolumeQuotaPolicy.countChapterPages(chapter), chapter.getId());

        chapter.setVolume(targetVolume);
        ChapterEntity saved = chapterRepository.save(chapter);
        return WorkChapterMapper.toChapterSummaryDto(saved);
    }

    private List<ChapterEntity> loadVolumeChapters(VolumeEntity volume) {
        return volume.getId() != null
                ? chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume.getId())
                : List.of();
    }
}
