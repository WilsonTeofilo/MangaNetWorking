package com.manganetworking.domain.enums;

public enum ChapterType {
    /** Capítulo regular de light novel (1.000–30.000 caracteres) ou mangá (14–45 páginas). */
    REGULAR,
    /** Capítulo 1 de estreia em mangá: 20–70 páginas. Exclusivo de IMAGE_PAGES. */
    DEBUT,
    /** Prólogo (capítulo 0): opcional, único, posição inicial. Mínimo 300 caracteres (prosa) ou 6–30 páginas (mangá). */
    PROLOGUE,
    /** Conteúdo especial (extra, side story, glossário, etc.): mínimo 300 caracteres (prosa) ou 4–45 páginas (mangá). */
    SPECIAL,
    /** Capítulo único de obra One-Shot: 15–100 páginas. Exclusivo de IMAGE_PAGES e obras ONE_SHOT. */
    ONESHOT_CHAPTER,
    /** Abertura colorida / fichas ilustradas do volume. Exige ≥ 1 ilustração; 0 caracteres de texto permitidos. */
    FRONTISPIECE,
    /** Interlúdio: narrativa entre arcos. Piso de 300 caracteres visíveis. */
    INTERLUDE,
    /** Epílogo: encerramento do volume ou arco. Piso de 300 caracteres visíveis. */
    EPILOGUE,
    /** Posfácio / Atogaki: texto do autor após o volume. Piso de 300 caracteres visíveis. */
    AFTERWORD
}
