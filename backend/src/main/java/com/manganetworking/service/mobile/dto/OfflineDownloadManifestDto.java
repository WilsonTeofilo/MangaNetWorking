package com.manganetworking.service.mobile.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record OfflineDownloadManifestDto(
        UUID chapterId,
        String workTitle,
        Integer chapterNumber,
        String chapterTitle,
        List<String> pages,
        String clientEncryptionKeyId,
        boolean requiresSecureWindow,
        Instant offlineLicenseExpiresAt,
        String notice
) {}
