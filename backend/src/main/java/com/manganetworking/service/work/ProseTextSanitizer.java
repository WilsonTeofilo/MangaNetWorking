package com.manganetworking.service.work;

import java.text.Normalizer;
import java.util.regex.Pattern;

/**
 * Utilitário centralizado de sanitização e normalização de texto de prosa.
 * Reutilizado por {@link ChapterBlocksPolicy} e {@link ProseEditorialPolicy}
 * para eliminar duplicação de regex/Pattern e garantir consistência de XSS.
 */
public final class ProseTextSanitizer {

    private static final Pattern SCRIPT_TAG =
            Pattern.compile("<script.*?>.*?</script>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
    private static final Pattern HTML_TAG =
            Pattern.compile("<[^>]*>", Pattern.DOTALL);
    private static final Pattern JAVASCRIPT_SCHEME =
            Pattern.compile("(?i)javascript:");

    private ProseTextSanitizer() {}

    /**
     * Remove tags script/HTML, esquema javascript: e normaliza Unicode NFC + quebras de linha.
     * Nunca retorna null: entrada null vira string vazia.
     */
    public static String sanitize(String raw) {
        if (raw == null) return "";
        String withoutScripts = SCRIPT_TAG.matcher(raw).replaceAll("");
        String withoutMarkup  = HTML_TAG.matcher(withoutScripts).replaceAll("");
        String sanitized      = JAVASCRIPT_SCHEME.matcher(withoutMarkup).replaceAll("");
        return Normalizer.normalize(sanitized, Normalizer.Form.NFC)
                .replace("\r\n", "\n")
                .replace('\r', '\n')
                .strip();
    }

    /**
     * Sanitiza e normaliza texto plano. Retorna {@code null} se a entrada for null
     * (compatibilidade com campos opcionais como notas do autor).
     */
    public static String normalizePlainText(String raw) {
        if (raw == null) return null;
        return sanitize(raw);
    }

    /**
     * Conta o número de pontos de código Unicode visíveis no texto já normalizado.
     * Não conta pares surrogate como dois caracteres.
     */
    public static int visibleCharacterCount(String normalizedText) {
        return normalizedText == null ? 0 : normalizedText.codePointCount(0, normalizedText.length());
    }
}
