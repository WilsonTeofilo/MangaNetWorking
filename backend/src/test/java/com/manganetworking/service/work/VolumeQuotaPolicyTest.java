package com.manganetworking.service.work;

import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.*;

class VolumeQuotaPolicyTest {

    private static WorkEntity mangaWork() {
        WorkEntity work = new WorkEntity();
        work.setId(UUID.randomUUID());
        work.setFormat(WorkFormat.MANGA);
        return work;
    }

    private static WorkEntity lightNovelWork() {
        WorkEntity work = new WorkEntity();
        work.setId(UUID.randomUUID());
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        return work;
    }

    private static ChapterEntity chapterWithPages(int pageCount, ChapterVisibility visibility) {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        chapter.setVisibility(visibility);
        String json = "[" + IntStream.range(0, pageCount)
                .mapToObj(i -> "\"https://cdn.example.com/p" + i + ".jpg\"")
                .reduce((a, b) -> a + "," + b)
                .orElse("") + "]";
        chapter.setPagesJson(json);
        return chapter;
    }

    @Test
    @DisplayName("Deve contar páginas do capítulo e do volume a partir de pagesJson")
    void shouldCountChapterAndVolumePages() {
        ChapterEntity c1 = chapterWithPages(20, ChapterVisibility.PUBLISHED);
        ChapterEntity c2 = chapterWithPages(15, ChapterVisibility.PRIVATE);
        ChapterEntity invalid = new ChapterEntity();
        invalid.setPagesJson("{invalid}");

        assertEquals(20, VolumeQuotaPolicy.countChapterPages(c1));
        assertEquals(15, VolumeQuotaPolicy.countChapterPages(c2));
        assertEquals(0, VolumeQuotaPolicy.countChapterPages(invalid));
        assertEquals(0, VolumeQuotaPolicy.countChapterPages(null));
        assertEquals(35, VolumeQuotaPolicy.countVolumePages(List.of(c1, c2, invalid)));
    }

    @Test
    @DisplayName("Deve permitir até 250 páginas no volume de mangá e bloquear acima de 250")
    void shouldEnforceMax250PagesOnCreateUpdateAndMove() {
        WorkEntity manga = mangaWork();
        ChapterEntity c1 = chapterWithPages(200, ChapterVisibility.PUBLISHED);
        ChapterEntity c2 = chapterWithPages(30, ChapterVisibility.PUBLISHED);

        assertDoesNotThrow(() ->
                VolumeQuotaPolicy.validateMangaPageQuota(manga, List.of(c1, c2), 20, null));

        IllegalArgumentException exCreate = assertThrows(IllegalArgumentException.class, () ->
                VolumeQuotaPolicy.validateMangaPageQuota(manga, List.of(c1, c2), 21, null));
        assertTrue(exCreate.getMessage().contains("250"));

        // Update/move: excluindo c2 (30 pgs), 200 + 50 = 250 -> permitido; 200 + 51 = 251 -> bloqueado
        assertDoesNotThrow(() ->
                VolumeQuotaPolicy.validateMangaPageQuota(manga, List.of(c1, c2), 50, c2.getId()));
        assertThrows(IllegalArgumentException.class, () ->
                VolumeQuotaPolicy.validateMangaPageQuota(manga, List.of(c1, c2), 51, c2.getId()));
    }

    @Test
    @DisplayName("Deve ignorar cota de páginas quando a obra é Light Novel")
    void shouldIgnorePageQuotaForLightNovel() {
        WorkEntity ln = lightNovelWork();
        ChapterEntity c1 = chapterWithPages(300, ChapterVisibility.PUBLISHED);

        assertDoesNotThrow(() ->
                VolumeQuotaPolicy.validateMangaPageQuota(ln, List.of(c1), 100, null));
        assertDoesNotThrow(() ->
                VolumeQuotaPolicy.validateVolumeCompletion(ln, List.of()));
    }

    @Test
    @DisplayName("Deve exigir pelo menos 140 páginas publicadas para finalizar volume de mangá, ignorando PRIVATE")
    void shouldRequire140PublishedPagesToCompleteMangaVolume() {
        WorkEntity manga = mangaWork();
        ChapterEntity published139 = chapterWithPages(139, ChapterVisibility.PUBLISHED);
        ChapterEntity private50 = chapterWithPages(50, ChapterVisibility.PRIVATE);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                VolumeQuotaPolicy.validateVolumeCompletion(manga, List.of(published139, private50)));
        assertTrue(ex.getMessage().contains("140"));
        assertTrue(ex.getMessage().contains("139"));

        ChapterEntity published1 = chapterWithPages(1, ChapterVisibility.PUBLISHED);
        assertDoesNotThrow(() ->
                VolumeQuotaPolicy.validateVolumeCompletion(manga, List.of(published139, published1, private50)));
    }
}
