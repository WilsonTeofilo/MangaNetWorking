package com.manganetworking.service.work;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.service.storage.FileStorageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.*;

@DisplayName("ChapterContentSupport — saneamento de arquivos órfãos no storage")
class ChapterContentSupportTest {

    @Test
    @DisplayName("replaceChapterFiles exclui apenas órfãos removidos e preserva arquivos mantidos ou compartilhados")
    void replaceChapterFilesDeletesOnlyUnreferencedOrphans() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterContentSupport support = new ChapterContentSupport(repo, storage, new ObjectMapper());

        UUID chapterId = UUID.randomUUID();
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(
                new ChapterFileEntity(chapterId, "keep.jpg", 0),
                new ChapterFileEntity(chapterId, "orphan.jpg", 1),
                new ChapterFileEntity(chapterId, "shared.jpg", 2)
        ));
        when(repo.existsByFilename("orphan.jpg")).thenReturn(false);
        when(repo.existsByFilename("shared.jpg")).thenReturn(true);

        support.replaceChapterFiles(chapterId, List.of("/api/storage/keep.jpg", "/api/storage/new.jpg"));

        verify(storage).deleteFile("orphan.jpg");
        verify(storage, never()).deleteFile("keep.jpg");
        verify(storage, never()).deleteFile("shared.jpg");
        verify(storage, never()).deleteFile("new.jpg");
    }

    @Test
    @DisplayName("replaceChapterFiles tolera falha de I/O no deleteFile sem abortar a operação")
    void replaceChapterFilesToleratesStorageDeleteFailure() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterContentSupport support = new ChapterContentSupport(repo, storage, new ObjectMapper());

        UUID chapterId = UUID.randomUUID();
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(
                new ChapterFileEntity(chapterId, "broken.jpg", 0)
        ));
        when(repo.existsByFilename("broken.jpg")).thenReturn(false);
        doThrow(new RuntimeException("disk busy")).when(storage).deleteFile("broken.jpg");

        assertDoesNotThrow(() -> support.replaceChapterFiles(chapterId, List.of()));
        verify(storage).deleteFile("broken.jpg");
    }

    @Test
    @DisplayName("removeChapterFiles remove arquivos não referenciados ao excluir capítulo")
    void removeChapterFilesDeletesUnreferencedFiles() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterContentSupport support = new ChapterContentSupport(repo, storage, new ObjectMapper());

        UUID chapterId = UUID.randomUUID();
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(
                new ChapterFileEntity(chapterId, "p1.jpg", 0),
                new ChapterFileEntity(chapterId, "p2.jpg", 1)
        ));
        when(repo.existsByFilename("p1.jpg")).thenReturn(false);
        when(repo.existsByFilename("p2.jpg")).thenReturn(false);

        support.removeChapterFiles(chapterId);

        verify(repo).deleteByChapterId(chapterId);
        verify(storage).deleteFile("p1.jpg");
        verify(storage).deleteFile("p2.jpg");
    }
}
