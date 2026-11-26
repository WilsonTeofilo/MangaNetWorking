package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.VolumeStatus;

import java.util.List;
import java.util.UUID;

public record VolumeSummaryDto(
        UUID id,
        int volumeNumber,
        String title,
        String coverUrl,
        VolumeStatus status,
        int illustrationCount,
        int maxIllustrations,
        List<ChapterSummaryDto> chapters,
        int pageCount,
        int minPagesToComplete,
        int maxPages
) {
    public VolumeSummaryDto(
            UUID id,
            int volumeNumber,
            String title,
            String coverUrl,
            VolumeStatus status,
            int illustrationCount,
            int maxIllustrations,
            List<ChapterSummaryDto> chapters
    ) {
        this(id, volumeNumber, title, coverUrl, status, illustrationCount, maxIllustrations, chapters, 0, 0, 0);
    }
}
