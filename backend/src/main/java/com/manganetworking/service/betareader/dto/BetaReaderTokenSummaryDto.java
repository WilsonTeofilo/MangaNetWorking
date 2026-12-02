package com.manganetworking.service.betareader.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record BetaReaderTokenSummaryDto(
        UUID tokenId,
        int chapterNumber,
        String chapterTitle,
        LocalDateTime expiresAt,
        boolean expired
) {}
