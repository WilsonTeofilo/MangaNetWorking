package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.betareader.BetaReaderApplicationService;
import com.manganetworking.service.betareader.dto.BetaReaderTokenResponseDto;
import com.manganetworking.service.betareader.dto.BetaReaderTokenSummaryDto;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
public class BetaReaderController {

    private final BetaReaderApplicationService betaReaderService;

    public BetaReaderController(BetaReaderApplicationService betaReaderService) {
        this.betaReaderService = betaReaderService;
    }

    @PostMapping("/api/works/{workId}/chapters/{chapterNumber}/beta-token")
    public ResponseEntity<BetaReaderTokenResponseDto> generateToken(
            @PathVariable UUID workId,
            @PathVariable int chapterNumber
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(betaReaderService.generateToken(creatorId, workId, chapterNumber));
    }

    @GetMapping("/api/works/{workId}/beta-tokens")
    public ResponseEntity<List<BetaReaderTokenSummaryDto>> listTokens(@PathVariable UUID workId) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(betaReaderService.listTokens(creatorId, workId));
    }

    @DeleteMapping("/api/works/{workId}/beta-tokens/{tokenId}")
    public ResponseEntity<Void> revokeToken(
            @PathVariable UUID workId,
            @PathVariable UUID tokenId
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        betaReaderService.revokeToken(creatorId, workId, tokenId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/beta-reader/{token}")
    public ResponseEntity<ChapterReadResponseDto> readChapterWithToken(@PathVariable String token) {
        return ResponseEntity.ok(betaReaderService.readChapterWithToken(token));
    }
}
