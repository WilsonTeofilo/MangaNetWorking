package com.manganetworking.service.user;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.service.storage.ProfileAvatarUrlPolicy;
import com.manganetworking.service.user.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
public class UserProfileApplicationService {
    private final UserRepository userRepository;
    private final AccountIdentityService accountIdentityService;

    public UserProfileApplicationService(
            UserRepository userRepository,
            AccountIdentityService accountIdentityService
    ) {
        this.userRepository = userRepository;
        this.accountIdentityService = accountIdentityService;
    }

    @Transactional(readOnly = true)
    public ReaderProfileResponseDto getReaderProfile(UUID targetUserId, UUID currentUserId) {
        UserEntity user = userRepository.findById(targetUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado: " + targetUserId));

        boolean isSelf = currentUserId != null && currentUserId.equals(targetUserId);

        // Se o perfil for privado e não for o próprio dono acessando, bloqueia autoritativamente no servidor
        if (!isSelf && !user.isProfilePublic()) {
            throw new AccessDeniedException("Este perfil de leitor é privado pelo usuário.");
        }

        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("MMM. 'de' yyyy", Locale.forLanguageTag("pt-BR"));
        String memberSince = user.getCreatedAt().format(formatter);

        List<LikedWorkSummaryDto> likedWorks = user.getLikedWorks().stream()
                .map(work -> new LikedWorkSummaryDto(
                        work.getId(),
                        work.getTitle(),
                        work.getSlug(),
                        work.getCoverUrl(),
                        work.getAuthor() != null ? work.getAuthor().getHandle() : ""
                ))
                .toList();

        return new ReaderProfileResponseDto(
                user.getId(),
                user.getName(),
                user.getAvatarUrl(),
                user.isProfilePublic(),
                user.isCreator(),
                memberSince,
                user.getLikedWorks().size(),
                likedWorks
        );
    }

    @Transactional
    public void updateProfile(UUID currentUserId, UpdateProfileRequestDto dto) {
        UserEntity user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));

        if (dto.name() != null && !dto.name().isBlank()) {
            user.setName(com.manganetworking.util.SanitizationUtils.stripAllHtml(dto.name().trim()));
        }
        if (dto.avatarUrl() != null) {
            user.setAvatarUrl(ProfileAvatarUrlPolicy.validate(dto.avatarUrl()));
        }
        if (dto.username() != null && !dto.username().isBlank()) {
            accountIdentityService.claimUsername(currentUserId, dto.username());
        }
      if (dto.isProfilePublic() != null) {
        // Perfil de ESCRITOR e sempre publico: quem publica precisa ser encontrado
        // pelos leitores. A conta de leitor continua podendo ficar privada.
        if (Boolean.FALSE.equals(dto.isProfilePublic()) && user.isCreator()) {
          throw new IllegalArgumentException("Perfil de escritor é sempre público.");
        }
            user.setProfilePublic(dto.isProfilePublic());
        }

        // Salvar o perfil (foto, nome ou visibilidade) encerra o primeiro acesso.
      if (user.getProfileOnboardingCompletedAt() == null) {
        user.setProfileOnboardingCompletedAt(java.time.LocalDateTime.now());
      }
      userRepository.save(user);
    }

}
