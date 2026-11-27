package com.manganetworking.service.owner;

import com.manganetworking.controller.dto.owner.AwardsCandidatesResponseDto;
import com.manganetworking.controller.dto.owner.AwardsCandidateItemDto;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ReportRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Serviço de apuração de candidatos à Premiação Semestral.
 * Responsabilidade única: ranking das obras por formato dentro de um semestre.
 */
@Service
@Transactional(readOnly = true)
public class OwnerAwardsApplicationService {

    private final WorkRepository workRepository;
    private final ReportRepository reportRepository;

    public OwnerAwardsApplicationService(WorkRepository workRepository,
                                         ReportRepository reportRepository) {
        this.workRepository = workRepository;
        this.reportRepository = reportRepository;
    }

    /**
     * Retorna os candidatos top-N para cada formato, filtrados pelo semestre indicado.
     *
     * @param semester Ex: "2026-S1" (jan–jun) ou "2026-S2" (jul–dez)
     * @param limit    Quantidade de obras por formato (padrão: 3)
     */
    public AwardsCandidatesResponseDto getCandidates(String semester, int limit) {
        SemesterRange range = parseSemester(semester);

        List<WorkEntity> allWorks = workRepository.findAllWithAuthor();

        List<AwardsCandidateItemDto> topManga = rankByFormat(allWorks, WorkFormat.MANGA, range, limit);
        List<AwardsCandidateItemDto> topLightNovel = rankByFormat(allWorks, WorkFormat.LIGHT_NOVEL, range, limit);

        return new AwardsCandidatesResponseDto(semester, topManga, topLightNovel);
    }

    // ─── private helpers ────────────────────────────────────────────────────────

    private List<AwardsCandidateItemDto> rankByFormat(List<WorkEntity> works,
                                                       WorkFormat format,
                                                       SemesterRange range,
                                                       int limit) {
        return works.stream()
                .filter(w -> w.getFormat() == format)
                .filter(w -> isWithinSemester(w, range))
                .sorted(Comparator.comparingLong(WorkEntity::getTotalViews).reversed()
                        .thenComparingLong(WorkEntity::getTotalLikes).reversed())
                .limit(limit)
                .map(w -> toDto(w))
                .toList();
    }

    private AwardsCandidateItemDto toDto(WorkEntity w) {
        long reportCount = reportRepository.findAllByWorkIdOrderByCreatedAtDesc(w.getId()).size();
        String authorHandle = w.getAuthor() != null ? w.getAuthor().getHandle() : "desconhecido";

        return new AwardsCandidateItemDto(
                w.getId(),
                w.getSlug(),
                w.getTitle(),
                authorHandle,
                w.getTotalViews(),
                w.getTotalLikes(),
                w.getTotalFavorites(),
                w.getTotalChapters(),
                reportCount
        );
    }

    private boolean isWithinSemester(WorkEntity w, SemesterRange range) {
        LocalDateTime created = w.getCreatedAt();
        if (created == null) return false;
        return !created.isBefore(range.start()) && created.isBefore(range.end());
    }

    /**
     * Parseia "YYYY-S1" (jan–jun) ou "YYYY-S2" (jul–dez).
     * Formato inválido resulta em IllegalArgumentException (capturado pelo @RestControllerAdvice).
     */
    private SemesterRange parseSemester(String semester) {
        if (semester == null || !semester.matches("\\d{4}-S[12]")) {
            throw new IllegalArgumentException(
                    "Semestre inválido. Use o formato YYYY-S1 ou YYYY-S2 (ex: 2026-S1)");
        }
        int year = Integer.parseInt(semester.substring(0, 4));
        boolean firstHalf = semester.endsWith("S1");

        LocalDateTime start = firstHalf
                ? LocalDate.of(year, 1, 1).atStartOfDay()
                : LocalDate.of(year, 7, 1).atStartOfDay();
        LocalDateTime end = firstHalf
                ? LocalDate.of(year, 7, 1).atStartOfDay()
                : LocalDate.of(year + 1, 1, 1).atStartOfDay();

        return new SemesterRange(start, end);
    }

    private record SemesterRange(LocalDateTime start, LocalDateTime end) {}
}
