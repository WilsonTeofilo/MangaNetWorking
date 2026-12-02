package com.manganetworking.service.work;

import com.manganetworking.domain.enums.ChapterType;

/** Regras editoriais para capítulos de light novel em texto simples. */
public final class ProseEditorialPolicy {

    public static final int MIN_VISIBLE_CHARACTERS = 1_000;
    public static final int SHORT_CHAPTER_WARNING_THRESHOLD = 3_000;
    public static final int RECOMMENDED_MIN_CHARACTERS = 6_000;
    public static final int RECOMMENDED_MAX_CHARACTERS = 18_000;
    public static final int MAX_VISIBLE_CHARACTERS = 30_000;
    /** Mínimo para prólogo, conteúdo especial, interlúdio, epílogo e posfácio. */
    public static final int SPECIAL_MIN_VISIBLE_CHARACTERS = 300;
    /** Limite defensivo aplicado ao payload antes da remoção de marcação. */
    public static final int MAX_RAW_CHARACTERS = 2_000_000;

    private ProseEditorialPolicy() {}

    /**
     * Remove marcação HTML/XSS, normaliza quebras e Unicode NFC, preservando espaços e pontuação da prosa.
     */
    public static String normalizePlainText(String rawContent) {
        if (rawContent == null) return null;
        if (rawContent.length() > MAX_RAW_CHARACTERS) {
            throw new IllegalArgumentException("O texto enviado excede o limite técnico de processamento.");
        }
        return ProseTextSanitizer.normalizePlainText(rawContent);
    }

    /** Conta pontos de código Unicode, sem contar pares surrogate como dois caracteres. */
    public static int visibleCharacterCount(String normalizedPlainText) {
        return ProseTextSanitizer.visibleCharacterCount(normalizedPlainText);
    }

    public static void validateDraftChapter(String normalizedPlainText) {
        if (normalizedPlainText == null || normalizedPlainText.isBlank()) {
            throw new IllegalArgumentException("Capítulos em prosa precisam de texto não vazio.");
        }
        int count = visibleCharacterCount(normalizedPlainText);
        if (count > MAX_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException("Capítulos de light novel podem ter no máximo "
                    + MAX_VISIBLE_CHARACTERS + " caracteres visíveis.");
        }
    }

    public static void validateRegularChapter(String normalizedPlainText) {
        int count = visibleCharacterCount(normalizedPlainText);
        if (count < MIN_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException("Capítulos regulares de light novel precisam ter pelo menos "
                    + MIN_VISIBLE_CHARACTERS + " caracteres visíveis.");
        }
        if (count > MAX_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException("Capítulos regulares de light novel podem ter no máximo "
                    + MAX_VISIBLE_CHARACTERS + " caracteres visíveis.");
        }
    }

    /** Valida capítulo do tipo PROLOGUE, SPECIAL, INTERLUDE, EPILOGUE ou AFTERWORD (300 a 30.000 caracteres). */
    public static void validateSpecialOrPrologueChapter(String normalizedPlainText, ChapterType chapterType) {
        if (chapterType == ChapterType.DEBUT || chapterType == ChapterType.ONESHOT_CHAPTER) {
            throw new IllegalArgumentException("Tipo " + chapterType.name() + " é exclusivo de capítulos de mangá (IMAGE_PAGES).");
        }
        if (chapterType == ChapterType.FRONTISPIECE) {
            throw new IllegalArgumentException("Frontispício deve ser publicado em formato de blocos com ao menos uma ilustração.");
        }
        if (chapterType == ChapterType.REGULAR) {
            validateRegularChapter(normalizedPlainText);
            return;
        }
        int count = visibleCharacterCount(normalizedPlainText);
        if (count < SPECIAL_MIN_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException(capitalize(chapterType.name().toLowerCase()) + " precisa ter pelo menos "
                    + SPECIAL_MIN_VISIBLE_CHARACTERS + " caracteres visíveis.");
        }
        if (count > MAX_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException(capitalize(chapterType.name().toLowerCase()) + " pode ter no máximo "
                    + MAX_VISIBLE_CHARACTERS + " caracteres visíveis.");
        }
    }

    private static String capitalize(String s) {
        if (s == null || s.isEmpty()) return s;
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    public static boolean isShortChapter(String normalizedPlainText) {
        return visibleCharacterCount(normalizedPlainText) < SHORT_CHAPTER_WARNING_THRESHOLD;
    }
}
