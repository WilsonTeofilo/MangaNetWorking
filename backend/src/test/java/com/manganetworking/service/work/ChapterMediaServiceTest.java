package com.manganetworking.service.work;

import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.service.storage.FileStorageService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import com.manganetworking.service.session.SessionService;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@DisplayName("ChapterMediaService — saneamento de arquivos órfãos no storage")
class ChapterMediaServiceTest {

    @Test
    void onlyUploaderCanBindPendingChapterMedia() {
        var repo = mock(ChapterFileRepository.class);
        var support = new ChapterMediaService(repo, mock(FileStorageService.class));
        var chapterId = UUID.randomUUID();
        var file = new ChapterFileEntity(null, "pending.jpg", ChapterFileEntity.PENDING_CHAPTER_UPLOAD);
        var uploaderId = UUID.randomUUID();
        file.setUploaderId(uploaderId);
        when(repo.findOneByFilename("pending.jpg")).thenReturn(Optional.of(file));
        try {
            authenticate(UUID.randomUUID());
            assertThrows(IllegalArgumentException.class, () ->
                    support.replaceChapterFiles(chapterId, List.of("pending.jpg")));
            assertNull(file.getChapterId());
            authenticate(uploaderId);
            support.replaceChapterFiles(chapterId, List.of("pending.jpg"));
            assertEquals(chapterId, file.getChapterId());
            assertEquals(0, file.getPosition());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private void authenticate(UUID userId) {
        var session = new SessionService.UserSession("session", userId, "author@example.invalid", "Autor",
                true, false, UUID.randomUUID(), "autor", Instant.now().plusSeconds(60));
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(session, null, List.of()));
    }

    @Test
    @DisplayName("replaceChapterFiles exclui apenas mídia retirada e preserva arquivos mantidos")
    void replaceChapterFilesDeletesOnlyUnreferencedOrphans() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterMediaService support = new ChapterMediaService(repo, storage);

        UUID chapterId = UUID.randomUUID();
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(
                new ChapterFileEntity(chapterId, "keep.jpg", 0),
                new ChapterFileEntity(chapterId, "orphan.jpg", 1)
        ));

        support.replaceChapterFiles(chapterId, List.of("/api/storage/keep.jpg", "/api/storage/new.jpg"));

        verify(storage).deleteFile("orphan.jpg");
        verify(storage, never()).deleteFile("keep.jpg");
        verify(storage, never()).deleteFile("new.jpg");
    }

    @Test
    @DisplayName("replaceChapterFiles tolera falha de I/O no deleteFile sem abortar a operação")
    void replaceChapterFilesToleratesStorageDeleteFailure() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterMediaService support = new ChapterMediaService(repo, storage);

        UUID chapterId = UUID.randomUUID();
        var file = new ChapterFileEntity(chapterId, "broken.jpg", 0);
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(file));
        doThrow(new RuntimeException("disk busy")).when(storage).deleteFile("broken.jpg");

        assertDoesNotThrow(() -> support.replaceChapterFiles(chapterId, List.of()));
        assertNull(file.getChapterId());
        verify(storage).deleteFile("broken.jpg");
    }

    @Test
    @DisplayName("removeChapterFiles remove arquivos não referenciados ao excluir capítulo")
    void removeChapterFilesDeletesUnreferencedFiles() {
        ChapterFileRepository repo = mock(ChapterFileRepository.class);
        FileStorageService storage = mock(FileStorageService.class);
        ChapterMediaService support = new ChapterMediaService(repo, storage);

        UUID chapterId = UUID.randomUUID();
        when(repo.findByChapterId(chapterId)).thenReturn(List.of(
                new ChapterFileEntity(chapterId, "p1.jpg", 0),
                new ChapterFileEntity(chapterId, "p2.jpg", 1)
        ));

        support.removeChapterFiles(chapterId);

        verify(storage).deleteFile("p1.jpg");
        verify(storage).deleteFile("p2.jpg");
    }

    @Test
    void rejectsReuseOfReservedFilename() {
        var repo = mock(ChapterFileRepository.class);
        var storage = mock(FileStorageService.class);
        var support = new ChapterMediaService(repo, storage);
        when(repo.existsByFilename("reserved.jpg")).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () ->
                support.replaceChapterFiles(UUID.randomUUID(), List.of("/api/storage/reserved.jpg")));
        verify(repo, never()).saveAll(anyList());
        verifyNoInteractions(storage);
    }
}
