package com.manganetworking.controller;

import com.manganetworking.controller.dto.owner.AwardsCandidatesResponseDto;
import com.manganetworking.service.owner.OwnerAwardsApplicationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Painel de apuração da Premiação Semestral — exclusivo para ROLE_OWNER.
 * Coberto por SecurityConfig: /api/owner/** já exige hasRole('OWNER').
 */
@RestController
@RequestMapping("/api/owner/awards")
@PreAuthorize("hasRole('OWNER')")
public class OwnerAwardsController {

    private final OwnerAwardsApplicationService awardsService;

    public OwnerAwardsController(OwnerAwardsApplicationService awardsService) {
        this.awardsService = awardsService;
    }

    /**
     * GET /api/owner/awards/candidates?semester=2026-S1&limit=3
     *
     * <p>Retorna o Top N de Mangás e Light Novels para o semestre indicado,
     * ordenados por visualizações e curtidas, com contagem de denúncias para
     * facilitar a auditoria anti-fraude pelo dono da plataforma.</p>
     *
     * @param semester Semestre no formato YYYY-S1 (jan–jun) ou YYYY-S2 (jul–dez)
     * @param limit    Quantidade de obras por formato (1–10, default: 3)
     */
    @GetMapping("/candidates")
    public ResponseEntity<AwardsCandidatesResponseDto> getCandidates(
            @RequestParam String semester,
            @RequestParam(defaultValue = "3") int limit
    ) {
        int safeLimit = Math.max(1, Math.min(limit, 10));
        return ResponseEntity.ok(awardsService.getCandidates(semester, safeLimit));
    }
}
