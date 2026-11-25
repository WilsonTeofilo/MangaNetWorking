package com.manganetworking.service.work;

import com.manganetworking.domain.enums.CommentReportStatus;
import com.manganetworking.domain.enums.CommentStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CommentReportEntity;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.WorkCommentEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.CommentReportRepository;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.repository.jpa.WorkCommentRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.work.dto.CommentReportResponseDto;
import com.manganetworking.service.work.dto.ReportCommentRequestDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CommentModerationServiceTest {

    @Mock private CommentReportRepository commentReportRepository;
    @Mock private WorkCommentRepository commentRepository;
    @Mock private UserRepository userRepository;
    @Mock private WorkRepository workRepository;
    @Mock private ChapterRepository chapterRepository;

    @InjectMocks
    private CommentModerationService service;

    private UUID reporterId;
    private UUID authorId;
    private UUID workId;
    private UUID commentId;
    private UUID reportId;
    private WorkEntity work;
    private UserEntity author;
    private UserEntity reporter;
    private WorkCommentEntity comment;

    @BeforeEach
    void setUp() {
        reporterId = UUID.randomUUID();
        authorId = UUID.randomUUID();
        workId = UUID.randomUUID();
        commentId = UUID.randomUUID();
        reportId = UUID.randomUUID();

        work = new WorkEntity();
        work.setId(workId);
        work.setTitle("Obra Teste");

        author = new UserEntity();
        author.setId(authorId);
        author.setUsername("autor_comentario");

        reporter = new UserEntity();
        reporter.setId(reporterId);
        reporter.setUsername("denunciante");

        comment = new WorkCommentEntity();
        comment.setId(commentId);
        comment.setWork(work);
        comment.setUser(author);
        comment.setBody("Comentário publicado");
        comment.setStatus(CommentStatus.VISIBLE);
    }

    @Test
    @DisplayName("denúncia válida é persistida com status PENDING")
    void shouldReportCommentSuccessfully() {
        ReportCommentRequestDto request = new ReportCommentRequestDto("Spam", "Propaganda indevida");

        when(commentRepository.findByIdAndWorkId(commentId, workId)).thenReturn(Optional.of(comment));
        when(commentReportRepository.existsByComment_IdAndReporter_Id(commentId, reporterId)).thenReturn(false);
        when(userRepository.findById(reporterId)).thenReturn(Optional.of(reporter));

        CommentReportResponseDto response = service.reportComment(reporterId, workId, commentId, request);

        ArgumentCaptor<CommentReportEntity> captor = ArgumentCaptor.forClass(CommentReportEntity.class);
        verify(commentReportRepository).save(captor.capture());
        CommentReportEntity saved = captor.getValue();

        assertThat(saved.getComment()).isEqualTo(comment);
        assertThat(saved.getReporter()).isEqualTo(reporter);
        assertThat(saved.getReason()).isEqualTo("Spam");
        assertThat(saved.getDetails()).isEqualTo("Propaganda indevida");
        assertThat(response.commentId()).isEqualTo(commentId.toString());
        assertThat(response.reporterUsername()).isEqualTo("denunciante");
    }

    @Test
    @DisplayName("não é permitido denunciar o próprio comentário")
    void shouldRejectReportingOwnComment() {
        ReportCommentRequestDto request = new ReportCommentRequestDto("Spam", "detalhes");
        comment.setUser(reporter);

        when(commentRepository.findByIdAndWorkId(commentId, workId)).thenReturn(Optional.of(comment));

        assertThatThrownBy(() -> service.reportComment(reporterId, workId, commentId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("próprio comentário");

        verify(commentReportRepository, never()).save(any());
    }

    @Test
    @DisplayName("denúncia duplicada pelo mesmo usuário é rejeitada")
    void shouldRejectDuplicateReport() {
        ReportCommentRequestDto request = new ReportCommentRequestDto("Ofensivo", null);

        when(commentRepository.findByIdAndWorkId(commentId, workId)).thenReturn(Optional.of(comment));
        when(commentReportRepository.existsByComment_IdAndReporter_Id(commentId, reporterId)).thenReturn(true);

        assertThatThrownBy(() -> service.reportComment(reporterId, workId, commentId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("já denunciou");

        verify(commentReportRepository, never()).save(any());
    }

    @Test
    @DisplayName("comentário já excluído ou oculto não pode ser denunciado")
    void shouldRejectReportingInvisibleComment() {
        comment.setStatus(CommentStatus.DELETED);
        ReportCommentRequestDto request = new ReportCommentRequestDto("Ofensivo", null);

        when(commentRepository.findByIdAndWorkId(commentId, workId)).thenReturn(Optional.of(comment));

        assertThatThrownBy(() -> service.reportComment(reporterId, workId, commentId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("não está disponível para denúncia");

        verify(commentReportRepository, never()).save(any());
    }

    @Test
    @DisplayName("denúncia com motivo em branco é rejeitada")
    void shouldRejectBlankReason() {
        ReportCommentRequestDto request = new ReportCommentRequestDto("   ", "detalhes");

        when(commentRepository.findByIdAndWorkId(commentId, workId)).thenReturn(Optional.of(comment));
        when(commentReportRepository.existsByComment_IdAndReporter_Id(commentId, reporterId)).thenReturn(false);
        when(userRepository.findById(reporterId)).thenReturn(Optional.of(reporter));

        assertThatThrownBy(() -> service.reportComment(reporterId, workId, commentId, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Informe o motivo da denúncia");

        verify(commentReportRepository, never()).save(any());
    }

    @Test
    @DisplayName("lista denúncias pendentes ordenadas por data de criação")
    void shouldListPendingReports() {
        CommentReportEntity report = new CommentReportEntity();
        ReflectionTestUtils.setField(report, "id", reportId);
        ReflectionTestUtils.setField(report, "createdAt", LocalDateTime.now());
        report.setComment(comment);
        report.setReporter(reporter);
        report.setReason("Spam");
        report.setStatus(CommentReportStatus.PENDING);

        when(commentReportRepository.findAllByStatusOrderByCreatedAtAsc(eq(CommentReportStatus.PENDING), any(PageRequest.class)))
                .thenReturn(List.of(report));

        List<CommentReportResponseDto> result = service.listPendingReports();

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().id()).isEqualTo(reportId.toString());
        assertThat(result.getFirst().reason()).isEqualTo("Spam");
        assertThat(result.getFirst().status()).isEqualTo("PENDING");
    }

    @Test
    @DisplayName("moderação com HIDE oculta o comentário, decrementa contadores e resolve a denúncia")
    void shouldModerateWithHide() {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        comment.setChapter(chapter);

        CommentReportEntity report = new CommentReportEntity();
        ReflectionTestUtils.setField(report, "id", reportId);
        report.setComment(comment);
        report.setStatus(CommentReportStatus.PENDING);

        when(commentReportRepository.findById(reportId)).thenReturn(Optional.of(report));

        service.moderateReport(reportId, "HIDE", "Comentário viola diretrizes");

        assertThat(comment.getStatus()).isEqualTo(CommentStatus.HIDDEN);
        assertThat(comment.getBody()).isEqualTo("[comentário excluído]");
        assertThat(comment.getDeletedAt()).isNotNull();
        verify(commentRepository).save(comment);
        verify(workRepository).decrementTotalComments(workId);
        verify(chapterRepository).decrementCommentsCount(chapter.getId());

        assertThat(report.getStatus()).isEqualTo(CommentReportStatus.RESOLVED);
        assertThat(report.getResolutionNotes()).isEqualTo("Comentário viola diretrizes");
        assertThat(report.getResolvedAt()).isNotNull();
        verify(commentReportRepository).save(report);
    }

    @Test
    @DisplayName("moderação com DISMISS arquiva a denúncia sem alterar o comentário")
    void shouldModerateWithDismiss() {
        CommentReportEntity report = new CommentReportEntity();
        ReflectionTestUtils.setField(report, "id", reportId);
        report.setComment(comment);
        report.setStatus(CommentReportStatus.PENDING);

        when(commentReportRepository.findById(reportId)).thenReturn(Optional.of(report));

        service.moderateReport(reportId, "DISMISS", "Denúncia improcedente");

        assertThat(report.getStatus()).isEqualTo(CommentReportStatus.DISMISSED);
        assertThat(report.getResolutionNotes()).isEqualTo("Denúncia improcedente");
        assertThat(report.getResolvedAt()).isNotNull();
        verify(commentReportRepository).save(report);
        verify(commentRepository, never()).save(any());
        verify(workRepository, never()).decrementTotalComments(any());
    }

    @Test
    @DisplayName("não permite re-moderar denúncia já analisada")
    void shouldRejectModeratingAlreadyProcessedReport() {
        CommentReportEntity report = new CommentReportEntity();
        ReflectionTestUtils.setField(report, "id", reportId);
        report.setStatus(CommentReportStatus.RESOLVED);

        when(commentReportRepository.findById(reportId)).thenReturn(Optional.of(report));

        assertThatThrownBy(() -> service.moderateReport(reportId, "DISMISS", "nova tentativa"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("já foi analisada");

        verify(commentReportRepository, never()).save(any());
    }

    @Test
    @DisplayName("ação de moderação inválida é rejeitada")
    void shouldRejectInvalidModerationAction() {
        CommentReportEntity report = new CommentReportEntity();
        ReflectionTestUtils.setField(report, "id", reportId);
        report.setStatus(CommentReportStatus.PENDING);

        when(commentReportRepository.findById(reportId)).thenReturn(Optional.of(report));

        assertThatThrownBy(() -> service.moderateReport(reportId, "DELETE", "notas"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Ação inválida. Use DISMISS ou HIDE.");

        verify(commentReportRepository, never()).save(any());
    }
}
