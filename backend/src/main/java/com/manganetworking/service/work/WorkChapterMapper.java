package com.manganetworking.service.work;

import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.service.work.dto.AuthorSummaryDto;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
import com.manganetworking.service.work.dto.VolumeSummaryDto;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

/**
 * Mapeadores estáticos compartilhados entre os serviços de obra, volume e capítulo.
 */
public final class WorkChapterMapper {

    private WorkChapterMapper() {
    }

    public static AuthorSummaryDto toAuthorSummaryDto(CreatorEntity author) {
        if (author == null) {
            return null;
        }
        return new AuthorSummaryDto(
                author.getId(),
                author.getUser() != null ? author.getUser().getName() : author.getHandle(),
                "@" + author.getHandle(),
                author.getAvatarUrl(),
                author.getMembershipPriceBrl(),
                author.isMonetizationUnlocked()
        );
    }

    public static ChapterSummaryDto toChapterSummaryDto(ChapterEntity cap) {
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

    public static VolumeSummaryDto toVolumeSummaryDto(
            VolumeEntity volume,
            List<ChapterEntity> allChapters,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        List<ChapterEntity> safeChapters = allChapters != null ? allChapters : List.of();
        int illustrationCount = VolumeQuotaPolicy.countVolumeIllustrations(safeChapters);
        List<ChapterEntity> visibleChapterEntities = safeChapters.stream()
                .filter(chapter -> WorkAccessGuard.isChapterVisibleForViewer(
                        chapter, privilegedViewer, workIsPublic, now))
                .sorted(Comparator.comparingInt(ChapterEntity::getChapterNumber))
                .toList();
        List<ChapterSummaryDto> visibleChapters = visibleChapterEntities.stream()
                .map(WorkChapterMapper::toChapterSummaryDto)
                .toList();

        boolean isManga = volume.getWork() != null && volume.getWork().getFormat() == WorkFormat.MANGA;
        int pageCount = isManga
                ? VolumeQuotaPolicy.countVolumePages(privilegedViewer ? safeChapters : visibleChapterEntities)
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
}
