package com.manganetworking.service.work;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.service.work.dto.ChapterBlockDto;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class ChapterBlocksPolicyTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private String container(ChapterBlockDto... blocks) {
        try {
            return MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(1, List.of(blocks)));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    @Test
    @DisplayName("Valida capítulo com blocos de texto e ilustração dentro dos limites")
    void validChapterWithTextAndIllustration() {
        String text = "x".repeat(6_000);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));
        ChapterBlockDto.IllustrationBlock ib = new ChapterBlockDto.IllustrationBlock("illustration",
                new ChapterBlockDto.IllustrationBlock.IllustrationContent("file-1", "Alt", 50, 50));

        String json = container(tb, ib);
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertEquals(6_000, ChapterBlocksPolicy.totalVisibleCharacters(json));
    }

    @Test
    @DisplayName("Rejeita capítulo sem blocos de texto")
    void rejectsChapterWithoutTextBlock() {
        ChapterBlockDto.IllustrationBlock ib = new ChapterBlockDto.IllustrationBlock("illustration",
                new ChapterBlockDto.IllustrationBlock.IllustrationContent("file-1", "Alt", 50, 50));

        String json = container(ib);
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("pelo menos um bloco de texto"));
    }

    @Test
    @DisplayName("Rejeita capítulo com total abaixo de 1.000 caracteres")
    void rejectsChapterBelowMinimum() {
        String text = "x".repeat(999);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));

        String json = container(tb);
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("pelo menos 1000"));
    }

    @Test
    @DisplayName("Rejeita capítulo com total acima de 30.000 caracteres")
    void rejectsChapterAboveMaximum() {
        String text = "x".repeat(30_001);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));

        String json = container(tb);
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        // Mensagem de bloco individual: "Bloco de texto #1 excede 30.000 caracteres visíveis."
        assertTrue(ex.getMessage().contains("30.000"));
    }

    @Test
    @DisplayName("Rejeita mais de 6 ilustrações intercaladas")
    void rejectsTooManyIllustrations() {
        var blocks = new ArrayList<ChapterBlockDto>();
        blocks.add(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("x".repeat(6_000))));
        for (int i = 0; i < 7; i++) {
            blocks.add(new ChapterBlockDto.IllustrationBlock("illustration",
                    new ChapterBlockDto.IllustrationBlock.IllustrationContent("file-" + i, "Alt", 50, 50)));
        }

        String json;
        try {
            json = MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(1, blocks));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("limite de 6 ilustrações"));
    }

    @Test
    @DisplayName("Aceita exatamente 6 ilustrações")
    void acceptsSixIllustrations() {
        var blocks = new ArrayList<ChapterBlockDto>();
        blocks.add(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("x".repeat(6_000))));
        for (int i = 0; i < 6; i++) {
            blocks.add(new ChapterBlockDto.IllustrationBlock("illustration",
                    new ChapterBlockDto.IllustrationBlock.IllustrationContent("file-" + i, "Alt", 50, 50)));
        }

        String json;
        try {
            json = MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(1, blocks));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(json));
    }

    @Test
    @DisplayName("Separadores não contam para limites e vão para texto plano")
    void separatorsNotCountedInLimits() {
        String text = "x".repeat(6_000);
        ChapterBlockDto.TextBlock tb1 = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));
        ChapterBlockDto.SeparatorBlock sep = new ChapterBlockDto.SeparatorBlock("separator",
                new ChapterBlockDto.SeparatorBlock.SeparatorContent("scene"));
        ChapterBlockDto.TextBlock tb2 = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));

        String json = container(tb1, sep, tb2);
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertEquals(12_000, ChapterBlocksPolicy.totalVisibleCharacters(json));

        String plain = ChapterBlocksPolicy.blocksToPlainText(json);
        assertTrue(plain.contains("---\n\n"));
    }

    @Test
    @DisplayName("Detecta capítulo curto (aviso, não bloqueia)")
    void shortChapterWarning() {
        String text = "x".repeat(2_999);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));
        String json = container(tb);

        assertTrue(ChapterBlocksPolicy.isShortChapter(json));
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(json));
    }

    @Test
    @DisplayName("Rejeita versão de bloco não suportada")
    void rejectsUnsupportedVersion() {
        String text = "x".repeat(6_000);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));

        String json;
        try {
            json = MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(99, List.of(tb)));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("Versão de blocos não suportada"));
    }

    @Test
    @DisplayName("Rejeita JSON inválido/malformado")
    void rejectsInvalidJson() {
        assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter("{invalid}"));
    }

    @Test
    @DisplayName("Rejeita bloco de texto individual acima de 30.000")
    void rejectsSingleBlockTooLong() {
        String text = "x".repeat(30_001);
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text));
        String json = container(tb);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("Bloco de texto #1 excede"));
    }

    @Test
    @DisplayName("Migra texto simples legado para blocos v1")
    void migratesPlainTextToBlocks() {
        String legacy = "<b>Capítulo 1</b>\n\n" + "x".repeat(1_000);
        String blocksJson = ChapterBlocksPolicy.migratePlainTextToBlocks(legacy);

        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(blocksJson));
        String plain = ChapterBlocksPolicy.blocksToPlainText(blocksJson);
        assertTrue(plain.contains("Capítulo 1"));
        assertTrue(plain.contains("x"));
    }

    @Test
    @DisplayName("FRONTISPIECE aceita 1+ ilustração com 0 caracteres de texto e rejeita sem ilustração")
    void validatesFrontispieceChapter() {
        ChapterBlockDto.IllustrationBlock ib = new ChapterBlockDto.IllustrationBlock("illustration",
                new ChapterBlockDto.IllustrationBlock.IllustrationContent("file-front-1", "Frontispício", 100, 100));
        String validJson = container(ib);
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateFrontispieceChapter(validJson));
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateChapter(validJson, com.manganetworking.domain.enums.ChapterType.FRONTISPIECE));
        assertEquals(0, ChapterBlocksPolicy.totalVisibleCharacters(validJson));

        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("Apenas texto sem ilustração"));
        String noIllustrationJson = container(tb);
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateFrontispieceChapter(noIllustrationJson));
        assertTrue(ex.getMessage().contains("pelo menos 1 ilustração"));
    }

    @Test
    @DisplayName("INTERLUDE, EPILOGUE e AFTERWORD respeitam piso de 300 e teto de 30.000 caracteres")
    void validatesNewEditorialChapterTypes() {
        String belowMin = container(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("x".repeat(299))));
        String atMin = container(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("x".repeat(300))));

        for (com.manganetworking.domain.enums.ChapterType type : List.of(
                com.manganetworking.domain.enums.ChapterType.INTERLUDE,
                com.manganetworking.domain.enums.ChapterType.EPILOGUE,
                com.manganetworking.domain.enums.ChapterType.AFTERWORD)) {
            assertThrows(IllegalArgumentException.class,
                    () -> ChapterBlocksPolicy.validateSpecialOrPrologueChapter(belowMin, type));
            assertDoesNotThrow(() -> ChapterBlocksPolicy.validateSpecialOrPrologueChapter(atMin, type));
        }
    }

    @Test
    @DisplayName("PROLOGUE aceita 350 caracteres, mas os mesmos blocos como REGULAR são rejeitados (bloqueio de troca de tipo)")
    void prologueMinimumCannotBeBypassedBySwitchingTypeToRegular() {
        String text = "x".repeat(350);
        String json = container(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(text)));

        assertDoesNotThrow(() ->
                ChapterBlocksPolicy.validateChapter(json, com.manganetworking.domain.enums.ChapterType.PROLOGUE));
        assertDoesNotThrow(() ->
                ChapterBlocksPolicy.validateDraftChapter(json, com.manganetworking.domain.enums.ChapterType.REGULAR));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                ChapterBlocksPolicy.validateChapter(json, com.manganetworking.domain.enums.ChapterType.REGULAR));
        assertTrue(ex.getMessage().contains("pelo menos 1000"));
        assertTrue(ex.getMessage().contains("encontrados: 350"));

        String belowPrologueMinimum = container(new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("x".repeat(299))));
        IllegalArgumentException below = assertThrows(IllegalArgumentException.class, () ->
                ChapterBlocksPolicy.validateChapter(belowPrologueMinimum,
                        com.manganetworking.domain.enums.ChapterType.PROLOGUE));
        assertTrue(below.getMessage().contains("Prólogo precisa ter pelo menos 300"));
    }

    @Test
    @DisplayName("SystemBoxBlock sanitiza title/text contra XSS e soma text na contagem de caracteres")
    void validatesAndSanitizesSystemBoxBlock() throws Exception {
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("**Negrito** " + "a".repeat(900)));
        ChapterBlockDto.SystemBoxBlock box = new ChapterBlockDto.SystemBoxBlock("system_box",
                new ChapterBlockDto.SystemBoxBlock.SystemBoxContent(
                        "<script>alert(1)</script>Status",
                        "<b>Você</b> ganhou +10 XP! javascript:alert(2) " + "b".repeat(100)));

        String json = MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(2, List.of(tb, box)));
        assertDoesNotThrow(() -> ChapterBlocksPolicy.validateRegularChapter(json));

        String sanitizedJson = ChapterBlocksPolicy.sanitizeBlocksJson(json);
        assertFalse(sanitizedJson.contains("<script>"));
        assertFalse(sanitizedJson.contains("<b>"));
        assertFalse(sanitizedJson.contains("javascript:"));
        assertTrue(sanitizedJson.contains("Status"));
        assertTrue(sanitizedJson.contains("**Negrito**"));

        // 900 + 12 ("**Negrito** ") = 912 no TextBlock; SystemBox text contribui para passar de 1000
        assertTrue(ChapterBlocksPolicy.totalVisibleCharacters(sanitizedJson) >= 1_000);

        String plain = ChapterBlocksPolicy.blocksToPlainText(sanitizedJson);
        assertTrue(plain.contains("[Status]"));
        assertTrue(plain.contains("Você ganhou +10 XP!"));
    }

    @Test
    @DisplayName("SystemBoxBlock rejeita conteúdo que fica vazio após sanitização XSS")
    void rejectsSystemBoxBlankAfterSanitization() throws Exception {
        ChapterBlockDto.TextBlock tb = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent("a".repeat(1_000)));
        ChapterBlockDto.SystemBoxBlock box = new ChapterBlockDto.SystemBoxBlock("system_box",
                new ChapterBlockDto.SystemBoxBlock.SystemBoxContent(
                        "<script>alert(1)</script>",
                        "Texto válido"));

        String json = MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(2, List.of(tb, box)));
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> ChapterBlocksPolicy.validateRegularChapter(json));
        assertTrue(ex.getMessage().contains("título válido"));
    }
}