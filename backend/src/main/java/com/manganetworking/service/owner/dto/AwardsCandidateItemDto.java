package com.manganetworking.service.owner.dto;

import java.util.UUID;

/**
 * Item de candidato à Premiação Semestral.
 * Expõe métricas relevantes para auditoria anti-fraude pelo Owner.
 */
public record AwardsCandidateItemDto(
        UUID workId,
        String slug,
        String title,
        String authorHandle,
        long totalViews,
        long totalLikes,
        long totalFavorites,
        int totalChapters,
        long reportCount
) {}
