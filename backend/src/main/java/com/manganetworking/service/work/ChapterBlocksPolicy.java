package com.manganetworking.service.work;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.service.work.dto.ChapterBlockDto;

import java.util.ArrayList;
import java.util.List;

/**
 * Política editorial para capítulos de light novel em formato de blocos (versão 1+).
 * Valida estrutura, contagem de caracteres visíveis, limite de ilustrações e consistência.
 */
public final class ChapterBlocksPolicy {

    public static final int MAX_ILLUSTRATIONS_PER_CHAPTER = 6;
    public static final int MIN_VISIBLE_CHARACTERS_TOTAL = 1_000;
    public static final int MAX_VISIBLE_CHARACTERS_TOTAL = 30_000;
    public static final int SHORT_CHAPTER_WARNING_THRESHOLD = 3_000;
    public static final int RECOMMENDED_MIN_CHARACTERS = 6_000;
    public static final int RECOMMENDED_MAX_CHARACTERS = 18_000;
    /** Mínimo para prólogo, conteúdo especial, interlúdio, epílogo e posfácio. */
    public static final int SPECIAL_MIN_VISIBLE_CHARACTERS = 300;
    /** Limite defensivo aplicado ao JSON bruto antes do parse. */
    public static final int MAX_RAW_JSON_CHARS = 2_000_000;

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ChapterBlocksPolicy() {}

    /**
     * Valida a estrutura completa de blocos de um capítulo regular.
     * Lança IllegalArgumentException com mensagem clara se inválido.
     */
    public static void validateRegularChapter(String blocksJson) {
        validateChapter(blocksJson, ChapterType.REGULAR);
    }

    /**
     * Valida capítulo de abertura ilustrada (FRONTISPIECE):
     * exige ao menos 1 ilustração (máximo 6) e permite 0 caracteres de texto.
     */
    public static void validateFrontispieceChapter(String blocksJson) {
        validateChapter(blocksJson, ChapterType.FRONTISPIECE);
    }

    /**
     * Valida capítulo do tipo PROLOGUE, SPECIAL, INTERLUDE, EPILOGUE, AFTERWORD ou FRONTISPIECE.
     */
    public static void validateSpecialOrPrologueChapter(String blocksJson, ChapterType chapterType) {
        validateChapter(blocksJson, chapterType == null ? ChapterType.REGULAR : chapterType);
    }

    /**
     * Valida blocos conforme o tipo editorial do capítulo (regras completas de publicação).
     */
    public static void validateChapter(String blocksJson, ChapterType chapterType) {
        validateChapter(blocksJson, chapterType, true);
    }

    /**
     * Valida blocos para rascunho privado (PRIVATE): dispensa apenas mínimos editoriais de
     * caracteres e ilustração obrigatória de frontispício, mantendo sanitização, limites máximos,
     * cota de 6 ilustrações e exigência de ao menos 1 bloco não vazio.
     */
    public static void validateDraftChapter(String blocksJson, ChapterType chapterType) {
        validateChapter(blocksJson, chapterType, false);
    }

    private static void validateChapter(String blocksJson, ChapterType chapterType, boolean enforceEditorialMinimums) {
        if (chapterType == ChapterType.DEBUT || chapterType == ChapterType.ONESHOT_CHAPTER) {
            throw new IllegalArgumentException("Tipo " + chapterType.name() + " é exclusivo de capítulos de mangá (IMAGE_PAGES).");
        }
        ChapterBlockDto.ChapterBlocksDto container = parseAndValidateContainer(blocksJson);
        List<ChapterBlockDto> blocks = container.blocks();

        int illustrationCount = 0;
        long totalVisibleChars = 0;
        boolean hasTextBlock = false;
        boolean hasNonEmptyBlock = false;

        for (int i = 0; i < blocks.size(); i++) {
            ChapterBlockDto block = blocks.get(i);
            if (block instanceof ChapterBlockDto.TextBlock tb) {
                hasTextBlock = true;
                String normalized = ProseTextSanitizer.sanitize(tb.content() != null ? tb.content().text() : null);
                int count = ProseTextSanitizer.visibleCharacterCount(normalized);
                if (count > MAX_VISIBLE_CHARACTERS_TOTAL) {
                    throw new IllegalArgumentException("Bloco de texto #" + (i + 1) + " excede 30.000 caracteres visíveis.");
                }
                if (!normalized.isBlank()) {
                    hasNonEmptyBlock = true;
                }
                totalVisibleChars += count;
            } else if (block instanceof ChapterBlockDto.SystemBoxBlock sb) {
                if (sb.content() == null) {
                    throw new IllegalArgumentException("Caixa de sistema #" + (i + 1) + " precisa de conteúdo.");
                }
                String safeTitle = ProseTextSanitizer.sanitize(sb.content().title());
                String safeText = ProseTextSanitizer.sanitize(sb.content().text());
                if (safeTitle.isBlank()) {
                    throw new IllegalArgumentException("Caixa de sistema #" + (i + 1) + " precisa de título válido.");
                }
                if (safeText.isBlank()) {
                    throw new IllegalArgumentException("Caixa de sistema #" + (i + 1) + " precisa de texto válido.");
                }
                int count = ProseTextSanitizer.visibleCharacterCount(safeText);
                if (count > 5_000) {
                    throw new IllegalArgumentException("Caixa de sistema #" + (i + 1) + " excede 5.000 caracteres visíveis.");
                }
                hasNonEmptyBlock = true;
                totalVisibleChars += count;
            } else if (block instanceof ChapterBlockDto.IllustrationBlock ib) {
                illustrationCount++;
                if (illustrationCount > MAX_ILLUSTRATIONS_PER_CHAPTER) {
                    throw new IllegalArgumentException("Capítulo excede o limite de " + MAX_ILLUSTRATIONS_PER_CHAPTER + " ilustrações intercaladas.");
                }
                if (ib.content() != null && ib.content().fileId() != null && !ib.content().fileId().isBlank()) {
                    hasNonEmptyBlock = true;
                }
            } else if (block instanceof ChapterBlockDto.SeparatorBlock) {
                // separadores não contam para limites
            } else {
                throw new IllegalArgumentException("Tipo de bloco desconhecido na posição " + (i + 1) + ".");
            }
        }

        if (!enforceEditorialMinimums) {
            if (!hasNonEmptyBlock) {
                throw new IllegalArgumentException("Rascunho privado precisa ter pelo menos um bloco não vazio.");
            }
            if (totalVisibleChars > MAX_VISIBLE_CHARACTERS_TOTAL) {
                throw new IllegalArgumentException("Rascunho de light novel pode ter no máximo "
                        + MAX_VISIBLE_CHARACTERS_TOTAL + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
            }
            return;
        }

        if (chapterType == ChapterType.FRONTISPIECE) {
            if (illustrationCount < 1) {
                throw new IllegalArgumentException("Frontispício precisa ter pelo menos 1 ilustração.");
            }
            if (totalVisibleChars > MAX_VISIBLE_CHARACTERS_TOTAL) {
                throw new IllegalArgumentException("Frontispício pode ter no máximo "
                        + MAX_VISIBLE_CHARACTERS_TOTAL + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
            }
            return;
        }

        if (chapterType == ChapterType.REGULAR) {
            if (!hasTextBlock) {
                throw new IllegalArgumentException("Capítulo regular precisa ter pelo menos um bloco de texto.");
            }
            if (totalVisibleChars < MIN_VISIBLE_CHARACTERS_TOTAL) {
                throw new IllegalArgumentException("Capítulos regulares de light novel precisam ter pelo menos "
                        + MIN_VISIBLE_CHARACTERS_TOTAL + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
            }
            if (totalVisibleChars > MAX_VISIBLE_CHARACTERS_TOTAL) {
                throw new IllegalArgumentException("Capítulos regulares de light novel podem ter no máximo "
                        + MAX_VISIBLE_CHARACTERS_TOTAL + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
            }
            return;
        }

        if (chapterType == ChapterType.PROLOGUE && !hasTextBlock) {
            throw new IllegalArgumentException("Prólogo precisa ter pelo menos um bloco de texto.");
        }

        if (totalVisibleChars < SPECIAL_MIN_VISIBLE_CHARACTERS) {
            throw new IllegalArgumentException(chapterTypeLabel(chapterType) + " precisa ter pelo menos "
                    + SPECIAL_MIN_VISIBLE_CHARACTERS + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
        }
        if (totalVisibleChars > MAX_VISIBLE_CHARACTERS_TOTAL) {
            throw new IllegalArgumentException(chapterTypeLabel(chapterType) + " pode ter no máximo "
                    + MAX_VISIBLE_CHARACTERS_TOTAL + " caracteres visíveis no total (encontrados: " + totalVisibleChars + ").");
        }
    }

    /** Nome editorial em português usado nas mensagens exibidas ao autor. */
    public static String chapterTypeLabel(ChapterType chapterType) {
        if (chapterType == null) {
            return "Conteúdo especial";
        }
        return switch (chapterType) {
            case REGULAR -> "Capítulo regular";
            case DEBUT -> "Capítulo de estreia";
            case PROLOGUE -> "Prólogo";
            case SPECIAL -> "Conteúdo especial";
            case ONESHOT_CHAPTER -> "One-Shot";
            case FRONTISPIECE -> "Frontispício";
            case INTERLUDE -> "Interlúdio";
            case EPILOGUE -> "Epílogo";
            case AFTERWORD -> "Posfácio";
        };
    }

    /**
     * Sanitiza todos os campos textuais dos blocos com {@link ProseTextSanitizer}
     * e retorna o JSON normalizado pronto para persistência.
     */
    public static String sanitizeBlocksJson(String blocksJson) {
        ChapterBlockDto.ChapterBlocksDto container = parseAndValidateContainer(blocksJson);
        List<ChapterBlockDto> sanitizedBlocks = new ArrayList<>(container.blocks().size());
        for (ChapterBlockDto block : container.blocks()) {
            if (block instanceof ChapterBlockDto.TextBlock tb) {
                String safeText = ProseTextSanitizer.sanitize(tb.content() != null ? tb.content().text() : null);
                sanitizedBlocks.add(new ChapterBlockDto.TextBlock(
                        "text",
                        new ChapterBlockDto.TextBlock.TextContent(safeText)
                ));
            } else if (block instanceof ChapterBlockDto.SystemBoxBlock sb) {
                String safeTitle = ProseTextSanitizer.sanitize(sb.content() != null ? sb.content().title() : null);
                String safeText = ProseTextSanitizer.sanitize(sb.content() != null ? sb.content().text() : null);
                sanitizedBlocks.add(new ChapterBlockDto.SystemBoxBlock(
                        "system_box",
                        new ChapterBlockDto.SystemBoxBlock.SystemBoxContent(safeTitle, safeText)
                ));
            } else if (block instanceof ChapterBlockDto.IllustrationBlock ib && ib.content() != null) {
                String safeAlt = ib.content().altText() != null
                        ? ProseTextSanitizer.sanitize(ib.content().altText())
                        : null;
                sanitizedBlocks.add(new ChapterBlockDto.IllustrationBlock(
                        "illustration",
                        new ChapterBlockDto.IllustrationBlock.IllustrationContent(
                                ib.content().fileId(),
                                safeAlt,
                                ib.content().width(),
                                ib.content().height()
                        )
                ));
            } else {
                sanitizedBlocks.add(block);
            }
        }
        try {
            return MAPPER.writeValueAsString(new ChapterBlockDto.ChapterBlocksDto(container.version(), sanitizedBlocks));
        } catch (Exception e) {
            throw new IllegalArgumentException("Falha ao serializar blocos sanitizados: " + e.getMessage());
        }
    }

    private static ChapterBlockDto.ChapterBlocksDto parseAndValidateContainer(String blocksJson) {
        if (blocksJson == null || blocksJson.isBlank()) {
            throw new IllegalArgumentException("Capítulo em blocos não pode ser vazio.");
        }
        if (blocksJson.length() > MAX_RAW_JSON_CHARS) {
            throw new IllegalArgumentException("O JSON de blocos excede o limite técnico de processamento.");
        }

        ChapterBlockDto.ChapterBlocksDto container;
        try {
            container = MAPPER.readValue(blocksJson, ChapterBlockDto.ChapterBlocksDto.class);
        } catch (Exception e) {
            throw new IllegalArgumentException("JSON de blocos inválido: " + e.getMessage());
        }

        if (container.version() < 1 || container.version() > ChapterBlockDto.CURRENT_VERSION) {
            throw new IllegalArgumentException("Versão de blocos não suportada: " + container.version() + ". Atual: " + ChapterBlockDto.CURRENT_VERSION);
        }

        List<ChapterBlockDto> blocks = container.blocks();
        if (blocks == null || blocks.isEmpty()) {
            throw new IllegalArgumentException("Capítulo precisa ter pelo menos um bloco.");
        }
        return container;
    }

    /** Verifica se o capítulo total é curto (aviso, não bloqueia). */
    public static boolean isShortChapter(String blocksJson) {
        return totalVisibleCharacters(blocksJson) < SHORT_CHAPTER_WARNING_THRESHOLD;
    }

    /**
     * Converte blocos versão 1+ para texto simples legível (fallback para leitores legados, busca, etc.).
     * Retorna texto plano com quebras duplas entre blocos.
     */
    public static String blocksToPlainText(String blocksJson) {
        if (blocksJson == null || blocksJson.isBlank()) return "";
        try {
            ChapterBlockDto.ChapterBlocksDto container = MAPPER.readValue(blocksJson, ChapterBlockDto.ChapterBlocksDto.class);
            StringBuilder sb = new StringBuilder();
            boolean first = true;
            for (ChapterBlockDto block : container.blocks()) {
                if (block instanceof ChapterBlockDto.TextBlock tb && tb.content() != null) {
                    if (!first) sb.append("\n\n");
                    sb.append(ProseTextSanitizer.sanitize(tb.content().text()));
                    first = false;
                } else if (block instanceof ChapterBlockDto.SystemBoxBlock box && box.content() != null) {
                    if (!first) sb.append("\n\n");
                    sb.append('[').append(ProseTextSanitizer.sanitize(box.content().title())).append("]\n");
                    sb.append(ProseTextSanitizer.sanitize(box.content().text()));
                    first = false;
                } else if (block instanceof ChapterBlockDto.SeparatorBlock) {
                    if (!first) sb.append("\n\n---\n\n");
                }
                // ilustrações não vão para texto plano
            }
            return sb.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** Extrai o total de caracteres visíveis dos blocos de texto e caixas de sistema. */
    public static int totalVisibleCharacters(String blocksJson) {
        if (blocksJson == null || blocksJson.isBlank()) return 0;
        try {
            ChapterBlockDto.ChapterBlocksDto container = MAPPER.readValue(blocksJson, ChapterBlockDto.ChapterBlocksDto.class);
            int total = 0;
            for (ChapterBlockDto block : container.blocks()) {
                if (block instanceof ChapterBlockDto.TextBlock tb && tb.content() != null) {
                    total += ProseTextSanitizer.visibleCharacterCount(ProseTextSanitizer.sanitize(tb.content().text()));
                } else if (block instanceof ChapterBlockDto.SystemBoxBlock sb && sb.content() != null) {
                    total += ProseTextSanitizer.visibleCharacterCount(ProseTextSanitizer.sanitize(sb.content().text()));
                }
            }
            return total;
        } catch (Exception e) {
            return 0;
        }
    }

    /** Conta pontos de código Unicode. */
    public static int visibleCharacterCount(String normalizedPlainText) {
        return ProseTextSanitizer.visibleCharacterCount(normalizedPlainText);
    }

    /** Conta quantos blocos de ilustração existem no JSON de blocos. */
    public static int countIllustrations(String blocksJson) {
        if (blocksJson == null || blocksJson.isBlank()) {
            return 0;
        }
        try {
            ChapterBlockDto.ChapterBlocksDto container = MAPPER.readValue(blocksJson, ChapterBlockDto.ChapterBlocksDto.class);
            if (container.blocks() == null) {
                return 0;
            }
            int count = 0;
            for (ChapterBlockDto block : container.blocks()) {
                if (block instanceof ChapterBlockDto.IllustrationBlock) {
                    count++;
                }
            }
            return count;
        } catch (Exception e) {
            return 0;
        }
    }

    /**
     * Migra texto simples legado (content_text) para estrutura de blocos v1.
     * Cria um único bloco de texto com o conteúdo normalizado.
     */
    public static String migratePlainTextToBlocks(String plainText) {
        String normalized = ProseEditorialPolicy.normalizePlainText(plainText);
        ChapterBlockDto.TextBlock block = new ChapterBlockDto.TextBlock("text",
                new ChapterBlockDto.TextBlock.TextContent(normalized));
        ChapterBlockDto.ChapterBlocksDto container = new ChapterBlockDto.ChapterBlocksDto(1, List.of(block));
        try {
            return MAPPER.writeValueAsString(container);
        } catch (Exception e) {
            throw new IllegalArgumentException("Falha ao migrar para blocos: " + e.getMessage());
        }
    }
}