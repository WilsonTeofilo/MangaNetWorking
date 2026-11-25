package com.manganetworking.service.storybible.dto;

import com.manganetworking.domain.enums.StoryBibleCategory;

import java.time.LocalDateTime;
import java.util.UUID;

public record StoryBibleNoteDto(
        UUID id,
        String title,
        String content,
        StoryBibleCategory category,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
