package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.VolumeStatus;
import jakarta.validation.constraints.Size;

public record UpdateVolumeRequestDto(
        @Size(max = 150, message = "O título do volume deve ter no máximo 150 caracteres")
        String title,

        @Size(max = 500, message = "A URL da capa deve ter no máximo 500 caracteres")
        String coverUrl,

        VolumeStatus status
) {}
