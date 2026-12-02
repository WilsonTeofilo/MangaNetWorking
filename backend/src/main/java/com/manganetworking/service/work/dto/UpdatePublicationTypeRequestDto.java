package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.WorkPublicationType;
import jakarta.validation.constraints.NotNull;

public record UpdatePublicationTypeRequestDto(
    @NotNull(message = "O tipo de publicação é obrigatório.")
    WorkPublicationType publicationType
) {}
