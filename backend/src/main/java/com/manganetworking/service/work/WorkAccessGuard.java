package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.WorkRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Guard centralizado para ownership, visibilidade de obras e regras de acesso a capítulos.
 */
@Component
public class WorkAccessGuard {

    private final WorkRepository workRepository;

    public WorkAccessGuard(WorkRepository workRepository) {
        this.workRepository = workRepository;
    }

    public WorkEntity requireOwnedWork(UUID creatorId, UUID workId, String deniedMessage) {
        WorkEntity work = workRepository.findById(workId)
                .orElseThrow(() -> new ResourceNotFoundException("Obra não encontrada: " + workId));
        if (creatorId == null || work.getAuthor() == null || !creatorId.equals(work.getAuthor().getId())) {
            throw new AccessDeniedException(deniedMessage);
        }
        return work;
    }

    public boolean isAuthorOrModerator(WorkEntity work, UUID currentUserId) {
        if (work == null) {
            return false;
        }
        if (currentUserId != null
                && work.getAuthor() != null
                && work.getAuthor().getUser() != null
                && currentUserId.equals(work.getAuthor().getUser().getId())) {
            return true;
        }
        return SecurityContextUtils.getCurrentSession()
                .map(session -> session.isModerator()
                        || (session.creatorId() != null
                            && work.getAuthor() != null
                            && session.creatorId().equals(work.getAuthor().getId())))
                .orElse(false);
    }

    public void assertWorkVisible(WorkEntity work, UUID currentUserId) {
        if (work == null) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }
        WorkStatus status = work.getStatus();
        if (status == null) {
            return;
        }
        if (status == WorkStatus.ARCHIVED_LGPD) {
            throw new ResourceNotFoundException("Obra não encontrada.");
        }
        if (status == WorkStatus.DRAFT) {
            if (!isAuthorOrModerator(work, currentUserId)) {
                // Retorna 404 (nunca 403) para não vazar a existência da obra em rascunho.
                throw new ResourceNotFoundException("Obra não encontrada.");
            }
            return;
        }
        if (status == WorkStatus.SUSPENDED && !isAuthorOrModerator(work, currentUserId)) {
            throw new AccessDeniedException("Esta obra está suspensa cautelarmente e indisponível.");
        }
    }

    public boolean isChapterVisible(
            ChapterEntity chapter,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        return isChapterVisibleForViewer(chapter, privilegedViewer, workIsPublic, now);
    }

    static boolean isChapterVisibleForViewer(
            ChapterEntity chapter,
            boolean privilegedViewer,
            boolean workIsPublic,
            LocalDateTime now
    ) {
        if (privilegedViewer) {
            return true;
        }
        if (!chapter.isPubliclyVisible()) {
            return false;
        }
        return workIsPublic
                || (chapter.getPublicReleaseAt() != null && !chapter.getPublicReleaseAt().isAfter(now));
    }
}
