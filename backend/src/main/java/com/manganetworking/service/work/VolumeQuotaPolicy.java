package com.manganetworking.service.work;

import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

/**
 * Política de cotas editoriais por volume (máximo de 100 capítulos e 18 ilustrações em Light Novel).
 */
public final class VolumeQuotaPolicy {

    public static final int MAX_ILLUSTRATIONS_PER_VOLUME = 18;
    public static final int MAX_CHAPTERS_PER_VOLUME = 100;

    private VolumeQuotaPolicy() {}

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
}
