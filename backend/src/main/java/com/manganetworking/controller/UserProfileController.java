package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.user.UserProfileApplicationService;
import com.manganetworking.service.user.AccountPrivacyService;
import com.manganetworking.service.user.PublicProfileService;
import com.manganetworking.service.user.ReaderLibraryService;
import com.manganetworking.service.user.dto.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/users")
public class UserProfileController {

    private final UserProfileApplicationService profileService;
    private final PublicProfileService publicProfileService;
    private final ReaderLibraryService libraryService;
    private final AccountPrivacyService privacyService;

    public UserProfileController(UserProfileApplicationService profileService,
                                 PublicProfileService publicProfileService,
                                 ReaderLibraryService libraryService, AccountPrivacyService privacyService) {
        this.profileService = profileService;
        this.publicProfileService = publicProfileService;
        this.libraryService = libraryService;
        this.privacyService = privacyService;
    }

    @GetMapping("/{userId}/profile")
    public ResponseEntity<ReaderProfileResponseDto> getReaderProfile(@PathVariable UUID userId) {
        UUID currentUserId = SecurityContextUtils.getCurrentSession()
                .map(session -> session.userId())
                .orElse(null);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(profileService.getReaderProfile(userId, currentUserId));
    }

    /**
     * Perfil público por username — a página pública que os demais visitam.
     * A privacidade é decidida no serviço: perfil privado devolve apenas o username.
     */
    @GetMapping("/{username}/public-profile")
    public ResponseEntity<PublicProfileResponseDto> getPublicProfile(@PathVariable String username) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(publicProfileService.getPublicProfile(username));
    }

    @PutMapping("/profile")
    public ResponseEntity<Map<String, String>> updateProfile(
            @Valid @RequestBody UpdateProfileRequestDto dto
    ) {
        profileService.updateProfile(SecurityContextUtils.requireCurrentUserId(), dto);
        return ResponseEntity.ok(Map.of("message", "Perfil atualizado com sucesso"));
    }

    @PostMapping("/library/{workId}/toggle")
    public ResponseEntity<ToggleFavoriteResponseDto> toggleLikeWork(@PathVariable UUID workId) {
        return ResponseEntity.ok(libraryService.toggleLikeWork(SecurityContextUtils.requireCurrentUserId(), workId));
    }

    /**
     * Biblioteca do leitor (obras favoritadas). A lista é a mesma que alimenta os corações
     * do catálogo: por isso a sessão é obrigatória e o cliente nunca informa o usuário.
     */
    @GetMapping("/me/library")
    public ResponseEntity<List<LibraryWorkDto>> getLibrary() {
        return ResponseEntity.ok(libraryService.getLibrary(SecurityContextUtils.requireCurrentUserId()));
    }

    @GetMapping("/reading-progress")
    public ResponseEntity<List<ReadingProgressResponseDto>> getReadingHistory() {
        // Identidade apenas pela sessão (a rota exige autenticação): sem fallback de header.
        return ResponseEntity.ok(libraryService.getReadingHistory(SecurityContextUtils.requireCurrentUserId().toString()));
    }

    @PostMapping("/reading-progress/track")
    public ResponseEntity<TrackPageResponseDto> trackPage(@Valid @RequestBody TrackPageRequestDto dto) {
        return ResponseEntity.ok(libraryService.trackPage(SecurityContextUtils.requireCurrentUserId().toString(), dto));
    }

    @GetMapping("/me/export")
    public ResponseEntity<UserDataExportDto> exportMyData(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(privacyService.exportUserData(
                SecurityContextUtils.requireCurrentUserId(), request.getRemoteAddr()));
    }

    @PostMapping("/me/consent")
    public ResponseEntity<Map<String, String>> acceptCurrentPrivacyPolicy(
            @Valid @RequestBody PrivacyConsentRequestDto dto, HttpServletRequest request) {
        privacyService.acceptCurrentPrivacyPolicy(SecurityContextUtils.requireCurrentUserId(), dto.version(),
                request.getRemoteAddr(), request.getHeader("User-Agent"));
        return ResponseEntity.ok(Map.of("status", "CONSENT_RECORDED", "version", dto.version()));
    }

    @DeleteMapping("/me")
    public ResponseEntity<Map<String, String>> deleteAccount(HttpServletRequest request) {
        privacyService.deleteUserAccountLgpd(SecurityContextUtils.requireCurrentUserId(), request.getRemoteAddr());
        return ResponseEntity.ok(Map.of(
                "message", "Conta anonimizada e sessões revogadas. A limpeza do histórico é processada em segundo plano."
        ));
    }
}
