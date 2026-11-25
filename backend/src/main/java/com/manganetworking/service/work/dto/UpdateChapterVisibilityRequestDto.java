package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.ChapterVisibility;
import jakarta.validation.constraints.NotNull;

public record UpdateChapterVisibilityRequestDto(
        @NotNull(message = "A visibilidade do capítulo é obrigatória")
        ChapterVisibility visibility
) {}
