package com.manganetworking.controller;

import com.manganetworking.service.betareader.BetaReaderApplicationService;
import com.manganetworking.service.storage.FileStorageService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.Locale;

/** Entrega de imagens beta sem ampliar as permissões das rotas públicas de storage. */
@RestController
public class BetaReaderMediaController {
    private final BetaReaderApplicationService betaReaderService;
    private final FileStorageService storage;

    public BetaReaderMediaController(BetaReaderApplicationService betaReaderService, FileStorageService storage) {
        this.betaReaderService = betaReaderService;
        this.storage = storage;
    }

    @GetMapping("/api/beta-reader/{token}/files/{filename:.+}")
    public ResponseEntity<byte[]> readImage(@PathVariable String token, @PathVariable String filename) {
        betaReaderService.requireChapterFileAccess(token, filename);
        if (!storage.exists(filename)) return ResponseEntity.notFound().build();
        String extension = filename.substring(filename.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        MediaType type = switch (extension) {
            case "png" -> MediaType.IMAGE_PNG;
            case "webp" -> MediaType.parseMediaType("image/webp");
            default -> MediaType.IMAGE_JPEG;
        };
        return ResponseEntity.ok().contentType(type)
                .header("Cache-Control", "private, no-store")
                .header("Referrer-Policy", "no-referrer")
                .header("X-Content-Type-Options", "nosniff")
                .body(storage.loadFile(filename));
    }
}
