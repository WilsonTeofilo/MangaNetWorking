package com.manganetworking.service.work;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class ProseTextSanitizerTest {

    @Test
    @DisplayName("Remove scripts, tags HTML e javascript: preservando texto e marcação inline segura")
    void sanitizesXssAndPreservesSafeMarkup() {
        String raw = "  <script>alert('xss')</script><b>Olá</b> **mundo** *itálico* javascript:alert(1)  ";
        String sanitized = ProseTextSanitizer.sanitize(raw);

        assertEquals("Olá **mundo** *itálico* alert(1)", sanitized);
        assertFalse(sanitized.contains("<script>"));
        assertFalse(sanitized.contains("<b>"));
        assertFalse(sanitized.toLowerCase().contains("javascript:"));
    }

    @Test
    @DisplayName("normalizePlainText retorna null para entrada null e sanitiza strings")
    void normalizePlainTextHandlesNull() {
        assertNull(ProseTextSanitizer.normalizePlainText(null));
        assertEquals("", ProseTextSanitizer.normalizePlainText("   <script>x</script>   "));
        assertEquals("Nota segura", ProseTextSanitizer.normalizePlainText("<i>Nota segura</i>"));
    }

    @Test
    @DisplayName("Normaliza Unicode NFC e quebras de linha CRLF antes de contar code points")
    void normalizesNfcAndCountsCodePoints() {
        String normalized = ProseTextSanitizer.sanitize("e\u0301\r\n😀");
        assertEquals("é\n😀", normalized);
        assertEquals(3, ProseTextSanitizer.visibleCharacterCount(normalized));
    }
}
