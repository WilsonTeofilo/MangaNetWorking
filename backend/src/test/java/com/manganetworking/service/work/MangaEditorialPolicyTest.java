package com.manganetworking.service.work;

import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.*;

class MangaEditorialPolicyTest {

    @ParameterizedTest
    @CsvSource({
            "REGULAR, 14, 45",
            "DEBUT, 20, 70",
            "PROLOGUE, 6, 30",
            "SPECIAL, 4, 45",
            "ONESHOT_CHAPTER, 15, 100"
    })
    @DisplayName("PUBLISHED: aceita exatamente os limites mínimo e máximo de cada ChapterType e rejeita fora da faixa")
    void enforcesPublishedLimitsForAllMangaChapterTypes(ChapterType type, int min, int max) {
        assertDoesNotThrow(() -> MangaEditorialPolicy.validatePages(min, type, ChapterVisibility.PUBLISHED));
        assertDoesNotThrow(() -> MangaEditorialPolicy.validatePages(max, type, ChapterVisibility.PUBLISHED));

        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.validatePages(min - 1, type, ChapterVisibility.PUBLISHED));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.validatePages(max + 1, type, ChapterVisibility.PUBLISHED));
    }

    @ParameterizedTest
    @CsvSource({
            "REGULAR, 45",
            "DEBUT, 70",
            "PROLOGUE, 30",
            "SPECIAL, 45",
            "ONESHOT_CHAPTER, 100"
    })
    @DisplayName("PRIVATE (Beta Reader): flexibiliza mínimo para 1 página, mas mantém o teto máximo do tipo")
    void enforcesPrivateMinimumOneAndKeepsMaxForAllTypes(ChapterType type, int max) {
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.validatePages(0, type, ChapterVisibility.PRIVATE));
        assertDoesNotThrow(() -> MangaEditorialPolicy.validatePages(1, type, ChapterVisibility.PRIVATE));
        assertDoesNotThrow(() -> MangaEditorialPolicy.validatePages(max, type, ChapterVisibility.PRIVATE));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.validatePages(max + 1, type, ChapterVisibility.PRIVATE));
    }

    @Test
    @DisplayName("Rejeita tipos exclusivos de mangá em PROSE e tipos exclusivos de prosa em IMAGE_PAGES")
    void rejectsIncompatibleTypesBetweenFormats() {
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.DEBUT, ChapterFormat.PROSE));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.ONESHOT_CHAPTER, ChapterFormat.PROSE));

        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.FRONTISPIECE, ChapterFormat.IMAGE_PAGES));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.INTERLUDE, ChapterFormat.IMAGE_PAGES));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.EPILOGUE, ChapterFormat.IMAGE_PAGES));
        assertThrows(IllegalArgumentException.class,
                () -> MangaEditorialPolicy.assertTypeAllowedForFormat(ChapterType.AFTERWORD, ChapterFormat.IMAGE_PAGES));
    }
}
