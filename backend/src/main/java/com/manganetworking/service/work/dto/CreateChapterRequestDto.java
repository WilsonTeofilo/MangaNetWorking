package com.manganetworking.service.work.dto;

import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record CreateChapterRequestDto(
        @NotNull(message = "O número do capítulo é obrigatório")
        @Min(value = 0, message = "O número do capítulo deve ser maior ou igual a 0")
        Integer chapterNumber,

        @NotBlank(message = "O título do capítulo é obrigatório")
        String title,

        String coverUrl,

        List<String> pages,

        // Data de lançamento OPCIONAL: vazio = publica imediatamente (padrão do produto).
        LocalDateTime publicReleaseAt,

        ChapterFormat format,

        ChapterType chapterType,

        @Size(max = 2000000, message = "O texto enviado excede o limite técnico de processamento")
        String content,

        // JSON de blocos ordenados para light novel (versão 1+). Exclusivo com content/pages.
        String blocksJson,

        @Size(max = 2000, message = "A nota superior do autor excede 2.000 caracteres")
        String authorNoteTop,

        @Size(max = 2000, message = "A nota inferior do autor excede 2.000 caracteres")
        String authorNoteBottom,

        UUID volumeId,

        ChapterVisibility visibility
) {
    public CreateChapterRequestDto(Integer chapterNumber, String title, String coverUrl,
                                   List<String> pages, LocalDateTime publicReleaseAt) {
        this(chapterNumber, title, coverUrl, pages, publicReleaseAt, ChapterFormat.IMAGE_PAGES, ChapterType.REGULAR, null, null, null, null, null, ChapterVisibility.PUBLISHED);
    }

    public CreateChapterRequestDto(Integer chapterNumber, String title, String coverUrl,
                                   List<String> pages, LocalDateTime publicReleaseAt,
                                   ChapterFormat format, ChapterType chapterType,
                                   String content, String blocksJson) {
        this(chapterNumber, title, coverUrl, pages, publicReleaseAt, format, chapterType, content, blocksJson, null, null, null, ChapterVisibility.PUBLISHED);
    }

    public CreateChapterRequestDto(Integer chapterNumber, String title, String coverUrl,
                                   List<String> pages, LocalDateTime publicReleaseAt,
                                   ChapterFormat format, ChapterType chapterType,
                                   String content, String blocksJson,
                                   String authorNoteTop, String authorNoteBottom) {
        this(chapterNumber, title, coverUrl, pages, publicReleaseAt, format, chapterType, content, blocksJson, authorNoteTop, authorNoteBottom, null, ChapterVisibility.PUBLISHED);
    }

    public CreateChapterRequestDto(Integer chapterNumber, String title, String coverUrl,
                                   List<String> pages, LocalDateTime publicReleaseAt,
                                   ChapterFormat format, ChapterType chapterType,
                                   String content, String blocksJson,
                                   String authorNoteTop, String authorNoteBottom,
                                   UUID volumeId) {
        this(chapterNumber, title, coverUrl, pages, publicReleaseAt, format, chapterType, content, blocksJson, authorNoteTop, authorNoteBottom, volumeId, ChapterVisibility.PUBLISHED);
    }

    public CreateChapterRequestDto {
        if (format == null) format = ChapterFormat.IMAGE_PAGES;
        if (chapterType == null) chapterType = ChapterType.REGULAR;
    }
}
