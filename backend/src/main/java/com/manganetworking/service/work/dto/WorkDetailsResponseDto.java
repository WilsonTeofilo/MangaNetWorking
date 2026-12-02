package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.Genre;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkPublicationType;

import java.util.List;
import java.util.UUID;

public record WorkDetailsResponseDto(
        UUID id,
        String title,
        String slug,
        String originalTitle,
        String synopsis,
        String coverUrl,
        String bannerUrl,
        String status,
        WorkFormat format,
        WorkPublicationType publicationType,
        List<Genre> genres,
        int totalChapters,
        long totalViews,
        long totalLikes,
        long totalFavorites,
        AuthorSummaryDto author,
        List<ChapterSummaryDto> chapters,
        List<VolumeSummaryDto> volumes
) {
    public WorkDetailsResponseDto(
            UUID id,
            String title,
            String slug,
            String originalTitle,
            String synopsis,
            String coverUrl,
            String bannerUrl,
            String status,
            WorkFormat format,
            List<Genre> genres,
            int totalChapters,
            long totalViews,
            long totalLikes,
            long totalFavorites,
            AuthorSummaryDto author,
            List<ChapterSummaryDto> chapters,
            List<VolumeSummaryDto> volumes
    ) {
        this(id, title, slug, originalTitle, synopsis, coverUrl, bannerUrl, status, format,
                WorkPublicationType.SERIALIZED, genres, totalChapters, totalViews, totalLikes,
                totalFavorites, author, chapters, volumes);
    }

    public WorkDetailsResponseDto(
            UUID id,
            String title,
            String slug,
            String originalTitle,
            String synopsis,
            String coverUrl,
            String bannerUrl,
            String status,
            WorkFormat format,
            List<Genre> genres,
            int totalChapters,
            long totalViews,
            long totalLikes,
            long totalFavorites,
            AuthorSummaryDto author,
            List<ChapterSummaryDto> chapters
    ) {
        this(id, title, slug, originalTitle, synopsis, coverUrl, bannerUrl, status, format,
                WorkPublicationType.SERIALIZED, genres, totalChapters, totalViews, totalLikes,
                totalFavorites, author, chapters, List.of());
    }
}
