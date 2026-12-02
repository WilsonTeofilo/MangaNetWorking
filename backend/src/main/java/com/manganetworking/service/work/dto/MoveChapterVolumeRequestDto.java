package com.manganetworking.service.work.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record MoveChapterVolumeRequestDto(
        @NotNull(message = "O volume de destino é obrigatório")
        UUID volumeId
) {}
