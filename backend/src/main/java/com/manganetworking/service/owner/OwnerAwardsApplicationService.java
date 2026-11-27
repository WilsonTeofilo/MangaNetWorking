package com.manganetworking.service.owner;

import com.manganetworking.controller.dto.owner.AwardsCandidateItemDto;
import com.manganetworking.controller.dto.owner.AwardsCandidatesResponseDto;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ReportRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Serviço de apuração de candidatos à Premiação Semestral.
 * Responsabilidade única: ranking das obras públicas por formato dentro de um semestre.
 */
@Service
@Transactional(readOnly = true)
public class OwnerAwardsApplicationService {

    private static final List<WorkStatus> PUBLIC_STATUSES = List.of(WorkStatus.ONGOING, WorkStatus.COMPLETED);
    private static final int MAX_LIMIT = 10;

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
     * @param limit    Quantidade de obras por formato (1–10)
     */
    public AwardsCandidatesResponseDto getCandidates(String semester, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, MAX_LIMIT));
        SemesterRange range = parseSemester(semester);
        PageRequest topPage = PageRequest.of(0, safeLimit);

        List<WorkEntity> mangaWorks = workRepository.findTopAwardCandidates(
                WorkFormat.MANGA, PUBLIC_STATUSES, range.start(), range.end(), topPage);
        List<WorkEntity> novelWorks = workRepository.findTopAwardCandidates(
                WorkFormat.LIGHT_NOVEL, PUBLIC_STATUSES, range.start(), range.end(), topPage);

        Map<UUID, Long> reportCounts = loadReportCounts(mangaWorks, novelWorks);

        List<AwardsCandidateItemDto> topManga = mangaWorks.stream()
                .map(w -> toDto(w, reportCounts))
                .toList();
        List<AwardsCandidateItemDto> topLightNovel = novelWorks.stream()
                .map(w -> toDto(w, reportCounts))
                .toList();

        return new AwardsCandidatesResponseDto(semester, topManga, topLightNovel);
    }

    // ─── private helpers ────────────────────────────────────────────────────────

    private Map<UUID, Long> loadReportCounts(List<WorkEntity> mangaWorks, List<WorkEntity> novelWorks) {
        List<UUID> workIds = new ArrayList<>(mangaWorks.size() + novelWorks.size());
        mangaWorks.forEach(w -> workIds.add(w.getId()));
        novelWorks.forEach(w -> workIds.add(w.getId()));
        if (workIds.isEmpty()) {
            return Map.of();
        }
        return reportRepository.countReportsByWorkIds(workIds).stream()
                .collect(Collectors.toMap(
                        row -> (UUID) row[0],
                        row -> ((Number) row[1]).longValue()
                ));
    }

    private AwardsCandidateItemDto toDto(WorkEntity w, Map<UUID, Long> reportCounts) {
        long reportCount = reportCounts.getOrDefault(w.getId(), 0L);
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
