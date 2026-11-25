package com.manganetworking.domain.enums;

public enum ChapterType {
    /** Capítulo regular de light novel: 1.000–30.000 caracteres visíveis. */
    REGULAR,
    /** Prólogo (capítulo 0): opcional, único, posição inicial. Mínimo 300 caracteres. */
    PROLOGUE,
    /** Conteúdo especial (extra, side story, glossário, etc.): mínimo 300 caracteres. */
    SPECIAL,
    /** Abertura colorida / fichas ilustradas do volume. Exige ≥ 1 ilustração; 0 caracteres de texto permitidos. */
    FRONTISPIECE,
    /** Interlúdio: narrativa entre arcos. Piso de 300 caracteres visíveis. */
    INTERLUDE,
    /** Epílogo: encerramento do volume ou arco. Piso de 300 caracteres visíveis. */
    EPILOGUE,
    /** Posfácio / Atogaki: texto do autor após o volume. Piso de 300 caracteres visíveis. */
    AFTERWORD
}
