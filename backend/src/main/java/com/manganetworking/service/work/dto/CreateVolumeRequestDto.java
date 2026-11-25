package com.manganetworking.service.work.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record CreateVolumeRequestDto(
        @Min(value = 1, message = "O número do volume deve ser maior ou igual a 1")
        Integer volumeNumber,

        @Size(max = 150, message = "O título do volume deve ter no máximo 150 caracteres")
        String title,

        @Size(max = 500, message = "A URL da capa deve ter no máximo 500 caracteres")
        String coverUrl
) {}
