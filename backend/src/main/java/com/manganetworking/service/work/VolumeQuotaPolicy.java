package com.manganetworking.service.work;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Política de cotas editoriais por volume (Light Novel: 100 capítulos / 18 ilustrações; Mangá Tankōbon: 140–250 páginas).
 */
public final class VolumeQuotaPolicy {

    public static final int MAX_ILLUSTRATIONS_PER_VOLUME = 18;
    public static final int MAX_CHAPTERS_PER_VOLUME = 100;
    public static final int MIN_MANGA_PAGES_TO_COMPLETE = 140;
    public static final int MAX_MANGA_PAGES_PER_VOLUME = 250;

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private VolumeQuotaPolicy() {}

    public static int countChapterPages(ChapterEntity chapter) {
        if (chapter == null || chapter.getPagesJson() == null || chapter.getPagesJson().isBlank()) {
            return 0;
        }
        try {
            JsonNode root = OBJECT_MAPPER.readTree(chapter.getPagesJson());
            return root != null && root.isArray() ? root.size() : 0;
        } catch (JsonProcessingException e) {
            return 0;
        }
    }

    public static int countVolumePages(Collection<ChapterEntity> chapters) {
        if (chapters == null || chapters.isEmpty()) {
            return 0;
        }
        int total = 0;
        for (ChapterEntity chapter : chapters) {
            total += countChapterPages(chapter);
        }
        return total;
    }

    public static int countVolumeIllustrations(Collection<ChapterEntity> chapters) {
        if (chapters == null || chapters.isEmpty()) {
            return 0;
        }
        int total = 0;
        for (ChapterEntity chapter : chapters) {
            total += ChapterBlocksPolicy.countIllustrations(chapter.getBlocksJson());
        }
        return total;
    }

    public static void validateChapterAddition(
            WorkEntity work,
            List<ChapterEntity> targetVolumeChapters,
            String candidateBlocksJson,
            UUID excludedChapterId
    ) {
        int existingCount = targetVolumeChapters == null ? 0 : (int) targetVolumeChapters.stream()
                .filter(c -> excludedChapterId == null || !excludedChapterId.equals(c.getId()))
                .count();

        if (existingCount >= MAX_CHAPTERS_PER_VOLUME) {
            throw new IllegalArgumentException(
                    "O volume atingiu o limite técnico de " + MAX_CHAPTERS_PER_VOLUME + " capítulos.");
        }

        validateIllustrationQuota(work, targetVolumeChapters, candidateBlocksJson, excludedChapterId);
    }

    public static void validateIllustrationQuota(
            WorkEntity work,
            List<ChapterEntity> volumeChapters,
            String candidateBlocksJson,
            UUID excludedChapterId
    ) {
        if (work == null || work.getFormat() != WorkFormat.LIGHT_NOVEL) {
            return;
        }

        int existingIllustrations = 0;
        if (volumeChapters != null) {
            for (ChapterEntity chapter : volumeChapters) {
                if (excludedChapterId != null && excludedChapterId.equals(chapter.getId())) {
                    continue;
                }
                existingIllustrations += ChapterBlocksPolicy.countIllustrations(chapter.getBlocksJson());
            }
        }

        int candidateIllustrations = ChapterBlocksPolicy.countIllustrations(candidateBlocksJson);
        int total = existingIllustrations + candidateIllustrations;

        if (total > MAX_ILLUSTRATIONS_PER_VOLUME) {
            throw new IllegalArgumentException(
                    "O volume excede o limite de " + MAX_ILLUSTRATIONS_PER_VOLUME + " ilustrações.");
        }
    }

    public static void validateMangaPageQuota(
            WorkEntity work,
            List<ChapterEntity> volumeChapters,
            int candidatePageCount,
            UUID excludedChapterId
    ) {
        if (work == null || work.getFormat() != WorkFormat.MANGA) {
            return;
        }

        int existingPages = 0;
        if (volumeChapters != null) {
            for (ChapterEntity chapter : volumeChapters) {
                if (chapter == null || (excludedChapterId != null && excludedChapterId.equals(chapter.getId()))) {
                    continue;
                }
                existingPages += countChapterPages(chapter);
            }
        }

        int total = existingPages + Math.max(0, candidatePageCount);
        if (total > MAX_MANGA_PAGES_PER_VOLUME) {
            throw new IllegalArgumentException(
                    "O volume excede o limite de " + MAX_MANGA_PAGES_PER_VOLUME + " páginas (total: " + total + ").");
        }
    }

    public static void validateVolumeCompletion(WorkEntity work, List<ChapterEntity> volumeChapters) {
        if (work == null || work.getFormat() != WorkFormat.MANGA) {
            return;
        }

        int publishedPages = 0;
        if (volumeChapters != null) {
            for (ChapterEntity chapter : volumeChapters) {
                if (chapter != null && chapter.isPubliclyVisible()) {
                    publishedPages += countChapterPages(chapter);
                }
            }
        }

        if (publishedPages < MIN_MANGA_PAGES_TO_COMPLETE) {
            throw new IllegalArgumentException(
                    "Para finalizar um volume de mangá, são necessárias pelo menos "
                            + MIN_MANGA_PAGES_TO_COMPLETE + " páginas publicadas (atual: " + publishedPages + ").");
        }
    }
}
