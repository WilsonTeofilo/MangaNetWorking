package com.manganetworking.service.storybible;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.exception.StoryBibleLimitExceededException;
import com.manganetworking.domain.enums.StoryBibleCategory;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.StoryBibleNoteEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.StoryBibleNoteRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.storybible.dto.CreateStoryBibleNoteRequestDto;
import com.manganetworking.service.storybible.dto.StoryBibleNoteDto;
import com.manganetworking.service.storybible.dto.UpdateStoryBibleNoteRequestDto;
import com.manganetworking.service.work.WorkAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StoryBibleApplicationServiceTest {

    @Mock
    private StoryBibleNoteRepository storyBibleNoteRepository;

    @Mock
    private WorkRepository workRepository;

    private StoryBibleApplicationService storyBibleService;

    private UUID creatorId;
    private UUID otherCreatorId;
    private UUID workId;
    private WorkEntity work;

    @BeforeEach
    void setUp() {
        creatorId = UUID.randomUUID();
        otherCreatorId = UUID.randomUUID();
        workId = UUID.randomUUID();

        CreatorEntity author = new CreatorEntity();
        author.setId(creatorId);
        author.setHandle("autor_ln");

        work = new WorkEntity();
        work.setId(workId);
        work.setAuthor(author);
        work.setTitle("Crônicas do Éter");

        storyBibleService = new StoryBibleApplicationService(
                storyBibleNoteRepository, new WorkAccessGuard(workRepository));
    }

    @Test
    @DisplayName("Deve criar nota sanitizando XSS em título e conteúdo")
    void shouldCreateNoteSanitizingXss() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(storyBibleNoteRepository.countByWorkIdAndCreatorId(workId, creatorId)).thenReturn(0L);
        when(storyBibleNoteRepository.save(any(StoryBibleNoteEntity.class))).thenAnswer(inv -> {
            StoryBibleNoteEntity entity = inv.getArgument(0);
            entity.setId(UUID.randomUUID());
            entity.setCreatedAt(LocalDateTime.now());
            entity.setUpdatedAt(LocalDateTime.now());
            return entity;
        });

        CreateStoryBibleNoteRequestDto dto = new CreateStoryBibleNoteRequestDto(
                "<b>Kael</b> <script>alert(1)</script>",
                "<img src=x onerror=alert(1)>Mago da torre javascript:void(0) <script>hack()</script>",
                StoryBibleCategory.CHARACTER
        );

        StoryBibleNoteDto result = storyBibleService.createNote(creatorId, workId, dto);

        assertEquals("Kael", result.title());
        assertEquals("Mago da torre void(0)", result.content());
        assertEquals(StoryBibleCategory.CHARACTER, result.category());
        assertFalse(result.title().contains("<"));
        assertFalse(result.content().contains("<script"));
        assertFalse(result.content().contains("javascript:"));
    }

    @Test
    @DisplayName("Deve rejeitar criação quando título ou conteúdo ficam vazios após sanitização XSS")
    void shouldRejectBlankAfterSanitization() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(storyBibleNoteRepository.countByWorkIdAndCreatorId(workId, creatorId)).thenReturn(0L);

        CreateStoryBibleNoteRequestDto xssOnlyTitle = new CreateStoryBibleNoteRequestDto(
                "<script>alert(1)</script>",
                "Conteúdo válido",
                StoryBibleCategory.OTHER
        );

        assertThrows(IllegalArgumentException.class,
                () -> storyBibleService.createNote(creatorId, workId, xssOnlyTitle));

        CreateStoryBibleNoteRequestDto xssOnlyContent = new CreateStoryBibleNoteRequestDto(
                "Título válido",
                "<script>alert(1)</script><p></p>",
                StoryBibleCategory.OTHER
        );

        assertThrows(IllegalArgumentException.class,
                () -> storyBibleService.createNote(creatorId, workId, xssOnlyContent));
    }

    @Test
    @DisplayName("Deve bloquear criação da 201ª nota com StoryBibleLimitExceededException (422)")
    void shouldBlockWhenLimit200Reached() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(storyBibleNoteRepository.countByWorkIdAndCreatorId(workId, creatorId)).thenReturn(200L);

        CreateStoryBibleNoteRequestDto dto = new CreateStoryBibleNoteRequestDto(
                "Nota 201",
                "Conteúdo excedente",
                StoryBibleCategory.WORLD
        );

        assertThrows(StoryBibleLimitExceededException.class,
                () -> storyBibleService.createNote(creatorId, workId, dto));

        verify(storyBibleNoteRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deve listar, atualizar e excluir notas do criador proprietário")
    void shouldListUpdateAndDeleteOwnedNotes() {
        UUID noteId = UUID.randomUUID();
        StoryBibleNoteEntity entity = new StoryBibleNoteEntity();
        entity.setId(noteId);
        entity.setWork(work);
        entity.setCreatorId(creatorId);
        entity.setTitle("Sistema de Mana");
        entity.setContent("Mana azul e vermelha.");
        entity.setCategory(StoryBibleCategory.MAGIC_SYSTEM);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(storyBibleNoteRepository.findByWorkIdAndCreatorIdOrderByUpdatedAtDesc(workId, creatorId))
                .thenReturn(List.of(entity));
        when(storyBibleNoteRepository.findByIdAndWorkIdAndCreatorId(noteId, workId, creatorId))
                .thenReturn(Optional.of(entity));
        when(storyBibleNoteRepository.save(any(StoryBibleNoteEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        List<StoryBibleNoteDto> listed = storyBibleService.listNotes(creatorId, workId);
        assertEquals(1, listed.size());
        assertEquals("Sistema de Mana", listed.get(0).title());

        StoryBibleNoteDto updated = storyBibleService.updateNote(
                creatorId, workId, noteId,
                new UpdateStoryBibleNoteRequestDto("Mana Rúnica <script>x</script>", "Nova descrição", StoryBibleCategory.TIMELINE)
        );
        assertEquals("Mana Rúnica", updated.title());
        assertEquals("Nova descrição", updated.content());
        assertEquals(StoryBibleCategory.TIMELINE, updated.category());

        storyBibleService.deleteNote(creatorId, workId, noteId);
        verify(storyBibleNoteRepository).delete(entity);
    }

    @Test
    @DisplayName("Deve impedir outro criador de acessar, criar, editar ou excluir Story Bible (ownership check)")
    void shouldDenyOtherCreator() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(AccessDeniedException.class,
                () -> storyBibleService.listNotes(otherCreatorId, workId));
        assertThrows(AccessDeniedException.class,
                () -> storyBibleService.createNote(otherCreatorId, workId,
                        new CreateStoryBibleNoteRequestDto("T", "C", StoryBibleCategory.OTHER)));
        assertThrows(AccessDeniedException.class,
                () -> storyBibleService.updateNote(otherCreatorId, workId, UUID.randomUUID(),
                        new UpdateStoryBibleNoteRequestDto("T", "C", StoryBibleCategory.OTHER)));
        assertThrows(AccessDeniedException.class,
                () -> storyBibleService.deleteNote(otherCreatorId, workId, UUID.randomUUID()));
    }

    @Test
    @DisplayName("Deve lançar ResourceNotFoundException ao editar ou excluir nota inexistente")
    void shouldThrowNotFoundWhenNoteMissing() {
        UUID missingNoteId = UUID.randomUUID();
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(storyBibleNoteRepository.findByIdAndWorkIdAndCreatorId(missingNoteId, workId, creatorId))
                .thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class,
                () -> storyBibleService.deleteNote(creatorId, workId, missingNoteId));
    }
}
