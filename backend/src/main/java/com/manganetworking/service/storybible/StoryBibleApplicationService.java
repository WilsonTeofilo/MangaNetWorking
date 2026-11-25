package com.manganetworking.service.storybible;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.exception.StoryBibleLimitExceededException;
import com.manganetworking.domain.enums.StoryBibleCategory;
import com.manganetworking.domain.relational.StoryBibleNoteEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.StoryBibleNoteRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.storybible.dto.CreateStoryBibleNoteRequestDto;
import com.manganetworking.service.storybible.dto.StoryBibleNoteDto;
import com.manganetworking.service.storybible.dto.UpdateStoryBibleNoteRequestDto;
import com.manganetworking.service.work.ProseTextSanitizer;
import com.manganetworking.util.SanitizationUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class StoryBibleApplicationService {

    private static final long MAX_NOTES_PER_WORK = 200L;

    private final StoryBibleNoteRepository storyBibleNoteRepository;
    private final WorkRepository workRepository;

    public StoryBibleApplicationService(
            StoryBibleNoteRepository storyBibleNoteRepository,
            WorkRepository workRepository
    ) {
        this.storyBibleNoteRepository = storyBibleNoteRepository;
        this.workRepository = workRepository;
    }

    @Transactional(readOnly = true)
    public List<StoryBibleNoteDto> listNotes(UUID creatorId, UUID workId) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode acessar a Story Bible.");

        return storyBibleNoteRepository.findByWorkIdAndCreatorIdOrderByUpdatedAtDesc(workId, creatorId).stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public StoryBibleNoteDto createNote(UUID creatorId, UUID workId, CreateStoryBibleNoteRequestDto dto) {
        WorkEntity work = requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode criar notas na Story Bible.");

        if (storyBibleNoteRepository.countByWorkIdAndCreatorId(workId, creatorId) >= MAX_NOTES_PER_WORK) {
            throw new StoryBibleLimitExceededException(
                    "Limite máximo de " + MAX_NOTES_PER_WORK + " notas na Story Bible por obra atingido.");
        }

        String sanitizedTitle = sanitizeTitle(dto.title());
        String sanitizedContent = sanitizeContent(dto.content());

        StoryBibleNoteEntity note = new StoryBibleNoteEntity();
        note.setWork(work);
        note.setCreatorId(creatorId);
        note.setTitle(sanitizedTitle);
        note.setContent(sanitizedContent);
        note.setCategory(dto.category() != null ? dto.category() : StoryBibleCategory.OTHER);

        StoryBibleNoteEntity saved = storyBibleNoteRepository.save(note);
        return toDto(saved);
    }

    @Transactional
    public StoryBibleNoteDto updateNote(UUID creatorId, UUID workId, UUID noteId, UpdateStoryBibleNoteRequestDto dto) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode editar notas da Story Bible.");

        StoryBibleNoteEntity note = storyBibleNoteRepository.findByIdAndWorkIdAndCreatorId(noteId, workId, creatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Nota da Story Bible não encontrada."));

        if (dto.title() != null) {
            note.setTitle(sanitizeTitle(dto.title()));
        }
        if (dto.content() != null) {
            note.setContent(sanitizeContent(dto.content()));
        }
        if (dto.category() != null) {
            note.setCategory(dto.category());
        }

        StoryBibleNoteEntity saved = storyBibleNoteRepository.save(note);
        return toDto(saved);
    }

    @Transactional
    public void deleteNote(UUID creatorId, UUID workId, UUID noteId) {
        requireOwnedWork(creatorId, workId, "Apenas o autor da obra pode excluir notas da Story Bible.");

        StoryBibleNoteEntity note = storyBibleNoteRepository.findByIdAndWorkIdAndCreatorId(noteId, workId, creatorId)
                .orElseThrow(() -> new ResourceNotFoundException("Nota da Story Bible não encontrada."));

        storyBibleNoteRepository.delete(note);
    }

    private WorkEntity requireOwnedWork(UUID creatorId, UUID workId, String deniedMessage) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException(deniedMessage);
        }
        return work;
    }

    private String sanitizeTitle(String rawTitle) {
        String cleaned = SanitizationUtils.stripAllHtml(rawTitle);
        String stripped = cleaned != null ? cleaned.strip() : "";
        if (stripped.isEmpty()) {
            throw new IllegalArgumentException("O título da nota não pode ficar vazio após sanitização.");
        }
        return stripped;
    }

    private String sanitizeContent(String rawContent) {
        String sanitized = ProseTextSanitizer.sanitize(rawContent);
        if (sanitized.isEmpty()) {
            throw new IllegalArgumentException("O conteúdo da nota não pode ficar vazio após sanitização.");
        }
        return sanitized;
    }

    private StoryBibleNoteDto toDto(StoryBibleNoteEntity note) {
        return new StoryBibleNoteDto(
                note.getId(),
                note.getTitle(),
                note.getContent(),
                note.getCategory(),
                note.getCreatedAt(),
                note.getUpdatedAt()
        );
    }
}
