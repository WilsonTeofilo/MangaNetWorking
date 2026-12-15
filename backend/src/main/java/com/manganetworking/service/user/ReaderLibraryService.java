package com.manganetworking.service.user;

import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.repository.mongo.ReadingProgressMongoRepository;
import com.manganetworking.service.reading.ReadingProgressService;
import com.manganetworking.service.user.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class ReaderLibraryService {
    private final UserRepository userRepository;
    private final WorkRepository workRepository;
    private final ReadingProgressMongoRepository progressRepository;
    private final ReadingProgressService readingProgressService;

    public ReaderLibraryService(
            UserRepository userRepository,
            WorkRepository workRepository,
            ReadingProgressMongoRepository progressRepository,
            ReadingProgressService readingProgressService
    ) {
        this.userRepository = userRepository;
        this.workRepository = workRepository;
        this.progressRepository = progressRepository;
        this.readingProgressService = readingProgressService;
    }

    @Transactional
    public ToggleFavoriteResponseDto toggleLikeWork(UUID currentUserId, UUID workId) {
        UserEntity user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));

        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada com ID: " + workId));

        boolean alreadyFavorite = user.getLikedWorks().contains(work);
        if (alreadyFavorite) {
            user.getLikedWorks().remove(work);
            workRepository.decrementTotalFavorites(workId);
        } else {
            user.getLikedWorks().add(work);
            workRepository.incrementTotalFavorites(workId);
        }

        // A biblioteca é a fonte da verdade do favorito. O contador agregado é
        // atualizado atomicamente para não perder cliques concorrentes.
        userRepository.save(user);

        Long totalFavorites = workRepository.findTotalFavorites(workId);
        return new ToggleFavoriteResponseDto(!alreadyFavorite, totalFavorites == null ? 0L : totalFavorites);
    }

    /**
     * Biblioteca do leitor: as obras favoritadas, com o resumo que o card precisa.
     * A identidade vem sempre da sessão; nenhum id de usuário é aceito do cliente.
     */
    @Transactional(readOnly = true)
    public List<LibraryWorkDto> getLibrary(UUID currentUserId) {
        UserEntity user = userRepository.findById(currentUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado: " + currentUserId));

        return user.getLikedWorks().stream()
                .filter(work -> work != null && work.getId() != null)
                .map(work -> new LibraryWorkDto(
                        work.getId(),
                        work.getTitle(),
                        work.getSlug(),
                        work.getCoverUrl(),
                        work.getAuthor() != null && work.getAuthor().getUser() != null
                                ? work.getAuthor().getUser().getName()
                                : "",
                        work.getAuthor() != null ? work.getAuthor().getHandle() : "",
                        work.getTotalChapters() == null ? 0 : work.getTotalChapters(),
                        work.getStatus() != null ? work.getStatus().name() : null,
                        work.getFormat() == null ? "MANGA" : work.getFormat().name()
                ))
                .sorted(Comparator.comparing(LibraryWorkDto::title, String.CASE_INSENSITIVE_ORDER))
                .toList();
    }

    public List<ReadingProgressResponseDto> getReadingHistory(String currentUserId) {
        return progressRepository.findAllByUserIdOrderByUpdatedAtDesc(currentUserId).stream()
                .map(ReadingProgressResponseDto::from)
                .toList();
    }

    public TrackPageResponseDto trackPage(String currentUserId, TrackPageRequestDto dto) {
        ReadingProgressService.ReadingProgressResult result = readingProgressService.trackPageRead(
                currentUserId,
                dto.workId(),
                dto.chapterId(),
                dto.page(),
                dto.totalPages()
        );

        return new TrackPageResponseDto(result.progress().getPage(), result.triggerAd());
    }

}
