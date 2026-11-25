package com.manganetworking.service.storybible.dto;

import com.manganetworking.domain.enums.StoryBibleCategory;
import jakarta.validation.constraints.Size;

public record UpdateStoryBibleNoteRequestDto(
        @Size(min = 1, max = 150) String title,
        @Size(min = 1, max = 10000) String content,
        StoryBibleCategory category
) {}
