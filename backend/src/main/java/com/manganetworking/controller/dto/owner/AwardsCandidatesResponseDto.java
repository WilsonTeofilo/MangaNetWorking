package com.manganetworking.controller.dto.owner;

import java.util.List;

/**
 * Resposta do endpoint de apuração de candidatos à Premiação Semestral.
 * Separado em duas listas: Top Mangás e Top Light Novels.
 */
public record AwardsCandidatesResponseDto(
        String semester,
        List<AwardsCandidateItemDto> topManga,
        List<AwardsCandidateItemDto> topLightNovel
) {}
