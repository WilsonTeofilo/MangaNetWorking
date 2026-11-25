package com.manganetworking.service.storybible.dto;

import com.manganetworking.domain.enums.StoryBibleCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CreateStoryBibleNoteRequestDto(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 10000) String content,
        @NotNull StoryBibleCategory category
) {}
