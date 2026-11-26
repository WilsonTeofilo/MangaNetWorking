package com.manganetworking.service.work;

import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;

import java.util.EnumSet;
import java.util.Set;

/**
 * Regras editoriais de contagem de páginas e compatibilidade de tipos para capítulos de mangá ({@link ChapterFormat#IMAGE_PAGES}).
 */
public final class MangaEditorialPolicy {

    public static final int PRIVATE_MIN_PAGES = 1;

    public static final int REGULAR_MIN_PAGES = 14;
    public static final int REGULAR_MAX_PAGES = 45;

    public static final int DEBUT_MIN_PAGES = 20;
    public static final int DEBUT_MAX_PAGES = 70;

    public static final int PROLOGUE_MIN_PAGES = 6;
    public static final int PROLOGUE_MAX_PAGES = 30;

    public static final int SPECIAL_MIN_PAGES = 4;
    public static final int SPECIAL_MAX_PAGES = 45;

    public static final int ONESHOT_MIN_PAGES = 15;
    public static final int ONESHOT_MAX_PAGES = 100;

    private static final Set<ChapterType> IMAGE_PAGES_ONLY_TYPES = EnumSet.of(
            ChapterType.DEBUT,
            ChapterType.ONESHOT_CHAPTER
    );

    private static final Set<ChapterType> PROSE_ONLY_TYPES = EnumSet.of(
            ChapterType.FRONTISPIECE,
            ChapterType.INTERLUDE,
            ChapterType.EPILOGUE,
            ChapterType.AFTERWORD
    );

    private MangaEditorialPolicy() {}

    public record PageLimits(int minPublished, int maxPages) {}

    /**
     * Garante compatibilidade entre o {@link ChapterType} e o {@link ChapterFormat}.
     */
    public static void assertTypeAllowedForFormat(ChapterType chapterType, ChapterFormat format) {
        if (chapterType == null || format == null) {
            return;
        }
        if (format == ChapterFormat.PROSE && IMAGE_PAGES_ONLY_TYPES.contains(chapterType)) {
            throw new IllegalArgumentException(
                    "Tipo " + chapterType.name() + " é exclusivo de capítulos de mangá (IMAGE_PAGES)."
            );
        }
        if (format == ChapterFormat.IMAGE_PAGES && PROSE_ONLY_TYPES.contains(chapterType)) {
            throw new IllegalArgumentException(
                    "Tipo " + chapterType.name() + " é exclusivo de capítulos em prosa (PROSE)."
            );
        }
    }

    /**
     * Retorna os limites editoriais (mínimo em PUBLISHED e máximo) para um tipo de capítulo de mangá.
     */
    public static PageLimits limitsFor(ChapterType chapterType) {
        if (chapterType == null) {
            throw new IllegalArgumentException("Tipo de capítulo é obrigatório.");
        }
        return switch (chapterType) {
            case REGULAR -> new PageLimits(REGULAR_MIN_PAGES, REGULAR_MAX_PAGES);
            case DEBUT -> new PageLimits(DEBUT_MIN_PAGES, DEBUT_MAX_PAGES);
            case PROLOGUE -> new PageLimits(PROLOGUE_MIN_PAGES, PROLOGUE_MAX_PAGES);
            case SPECIAL -> new PageLimits(SPECIAL_MIN_PAGES, SPECIAL_MAX_PAGES);
            case ONESHOT_CHAPTER -> new PageLimits(ONESHOT_MIN_PAGES, ONESHOT_MAX_PAGES);
            case FRONTISPIECE, INTERLUDE, EPILOGUE, AFTERWORD -> throw new IllegalArgumentException(
                    "Tipo " + chapterType.name() + " é exclusivo de capítulos em prosa (PROSE)."
            );
        };
    }

    /**
     * Valida a quantidade de páginas de um capítulo de mangá ({@link ChapterFormat#IMAGE_PAGES})
     * respeitando a matriz editorial por {@link ChapterType} e a flexibilização para {@link ChapterVisibility#PRIVATE}.
     */
    public static void validatePages(int pageCount, ChapterType chapterType, ChapterVisibility visibility) {
        assertTypeAllowedForFormat(chapterType, ChapterFormat.IMAGE_PAGES);
        PageLimits limits = limitsFor(chapterType);
        boolean isPrivate = visibility == ChapterVisibility.PRIVATE;
        int effectiveMin = isPrivate ? PRIVATE_MIN_PAGES : limits.minPublished();

        if (pageCount < effectiveMin) {
            if (isPrivate) {
                throw new IllegalArgumentException(
                        "Capítulos privados de mangá precisam ter pelo menos " + PRIVATE_MIN_PAGES + " página."
                );
            }
            throw new IllegalArgumentException(
                    "Capítulos do tipo " + chapterType.name() + " precisam ter pelo menos "
                            + limits.minPublished() + " páginas para publicação (enviadas: " + pageCount + ")."
            );
        }

        if (pageCount > limits.maxPages()) {
            throw new IllegalArgumentException(
                    "Capítulos do tipo " + chapterType.name() + " podem ter no máximo "
                            + limits.maxPages() + " páginas (enviadas: " + pageCount + ")."
            );
        }
    }
}
