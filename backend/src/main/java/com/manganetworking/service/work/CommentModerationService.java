package com.manganetworking.service.work;

import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.CommentReportStatus;
import com.manganetworking.domain.enums.CommentStatus;
import com.manganetworking.domain.relational.CommentReportEntity;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.WorkCommentEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.CommentReportRepository;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.repository.jpa.WorkCommentRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.work.dto.CommentReportResponseDto;
import com.manganetworking.service.work.dto.ReportCommentRequestDto;
import com.manganetworking.util.SanitizationUtils;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Serviço responsável pelo fluxo de denúncias e moderação de comentários.
 *
 * <p>Isola a moderação e auditoria administrativa das interações normais do leitor,
 * garantindo o Princípio da Responsabilidade Única (SRP).</p>
 */
@Service
public class CommentModerationService {

    private static final String DELETED_BODY = "[comentário excluído]";

    private final CommentReportRepository commentReportRepository;
    private final WorkCommentRepository commentRepository;
    private final UserRepository userRepository;
    private final WorkRepository workRepository;
    private final ChapterRepository chapterRepository;

    public CommentModerationService(
            CommentReportRepository commentReportRepository,
            WorkCommentRepository commentRepository,
            UserRepository userRepository,
            WorkRepository workRepository,
            ChapterRepository chapterRepository
    ) {
        this.commentReportRepository = commentReportRepository;
        this.commentRepository = commentRepository;
        this.userRepository = userRepository;
        this.workRepository = workRepository;
        this.chapterRepository = chapterRepository;
    }

    @Transactional
    public CommentReportResponseDto reportComment(
            UUID reporterId,
            UUID workId,
            UUID commentId,
            ReportCommentRequestDto request
    ) {
        WorkCommentEntity comment = commentRepository.findByIdAndWorkId(commentId, workId)
                .orElseThrow(() -> new ResourceNotFoundException("Comentário não encontrado"));
        if (!comment.isVisible()) {
            throw new IllegalArgumentException("Este comentário não está disponível para denúncia.");
        }
        if (comment.getUser() != null && comment.getUser().getId().equals(reporterId)) {
            throw new IllegalArgumentException("Não é possível denunciar o próprio comentário.");
        }
        if (commentReportRepository.existsByComment_IdAndReporter_Id(commentId, reporterId)) {
            throw new IllegalArgumentException("Você já denunciou este comentário.");
        }

        UserEntity reporter = userRepository.findById(reporterId)
                .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado"));
        String reason = sanitizeShortText(request.reason(), 40);
        if (reason.isBlank()) {
            throw new IllegalArgumentException("Informe o motivo da denúncia.");
        }
        String details = request.details() == null ? null : sanitizeShortText(request.details(), 500);

        CommentReportEntity report = new CommentReportEntity();
        report.setComment(comment);
        report.setReporter(reporter);
        report.setReason(reason);
        report.setDetails(details == null || details.isBlank() ? null : details);
        commentReportRepository.save(report);
        return toReportResponse(report);
    }

    @Transactional(readOnly = true)
    public List<CommentReportResponseDto> listPendingReports() {
        return commentReportRepository
                .findAllByStatusOrderByCreatedAtAsc(CommentReportStatus.PENDING, PageRequest.of(0, 100))
                .stream()
                .map(this::toReportResponse)
                .toList();
    }

    @Transactional
    public void moderateReport(UUID reportId, String action, String notes) {
        CommentReportEntity report = commentReportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Denúncia não encontrada"));
        if (report.getStatus() != CommentReportStatus.PENDING) {
            throw new IllegalArgumentException("Esta denúncia já foi analisada.");
        }
        String normalized = action == null ? "" : action.trim().toUpperCase();
        if (!"DISMISS".equals(normalized) && !"HIDE".equals(normalized)) {
            throw new IllegalArgumentException("Ação inválida. Use DISMISS ou HIDE.");
        }

        if ("HIDE".equals(normalized)) {
            WorkCommentEntity comment = report.getComment();
            if (comment != null && comment.isVisible()) {
                comment.setStatus(CommentStatus.HIDDEN);
                comment.setBody(DELETED_BODY);
                comment.setDeletedAt(LocalDateTime.now());
                commentRepository.save(comment);
                decrementCommentCounters(comment);
            }
            report.setStatus(CommentReportStatus.RESOLVED);
        } else {
            report.setStatus(CommentReportStatus.DISMISSED);
        }
        report.setResolutionNotes(notes == null ? null : sanitizeShortText(notes, 500));
        report.setResolvedAt(LocalDateTime.now());
        commentReportRepository.save(report);
    }

    private void decrementCommentCounters(WorkCommentEntity comment) {
        if (comment.getWork() != null) {
            workRepository.decrementTotalComments(comment.getWork().getId());
        }
        if (comment.getChapter() != null) {
            chapterRepository.decrementCommentsCount(comment.getChapter().getId());
        }
    }

    private String sanitizeShortText(String raw, int maxLength) {
        String value = SanitizationUtils.stripAllHtml(raw == null ? "" : raw.trim());
        return value.length() > maxLength ? value.substring(0, maxLength) : value;
    }

    private CommentReportResponseDto toReportResponse(CommentReportEntity report) {
        WorkCommentEntity comment = report.getComment();
        return new CommentReportResponseDto(
                report.getId() != null ? report.getId().toString() : "",
                comment != null && comment.getId() != null ? comment.getId().toString() : "",
                comment != null && comment.getWork() != null ? comment.getWork().getId().toString() : "",
                comment != null ? comment.getBody() : "",
                report.getReporter() != null ? report.getReporter().getUsername() : "",
                report.getReason(),
                report.getDetails(),
                report.getStatus() != null ? report.getStatus().name() : null,
                report.getCreatedAt());
    }
}
