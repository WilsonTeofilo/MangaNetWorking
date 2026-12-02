package com.manganetworking.service.betareader.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record BetaReaderTokenResponseDto(
        UUID tokenId,
        int chapterNumber,
        String readerUrl,
        LocalDateTime expiresAt
) {}
