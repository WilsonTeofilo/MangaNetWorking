package com.manganetworking.service.storage;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.domain.enums.MembershipStatus;
import com.manganetworking.repository.jpa.MembershipSubscriptionRepository;
import com.manganetworking.service.session.SessionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * Controle de acesso às páginas de capítulo servidas pelo storage.
 *
 * <p>As capas, banners e avatares são conteúdo público. Já as páginas de capítulo herdam o
 * controle de acesso do capítulo a que pertencem: capítulos em early access exigem assinatura
 * ativa do autor e obras suspensas ficam restritas ao autor e à moderação. Sem este guard, a URL
 * opaca do arquivo funcionaria como se fosse um controle de acesso — o que ela não é.</p>
 *
 * <p>A associação arquivo -> capítulo é resolvida pela relação {@code chapter_files}, consultada
 * por igualdade no nome do arquivo (índice único). O guard avaliou antes com {@code LIKE} em
 * {@code chapters.pages_json}, que varria a tabela e casava substrings indevidas.</p>
 */
@Service
public class ChapterFileAccessGuard {

    private final ChapterRepository chapterRepository;
    private final ChapterFileRepository chapterFileRepository;
    private final MembershipSubscriptionRepository membershipRepository;
    private boolean creatorMonetizationEnabled = false;

    @Autowired(required = false)
    void configureMonetizationFlag(
            @Value("${platform.monetization.creator-enabled:false}") boolean creatorMonetizationEnabled
    ) {
        this.creatorMonetizationEnabled = creatorMonetizationEnabled;
    }

    public ChapterFileAccessGuard(
            ChapterRepository chapterRepository,
            ChapterFileRepository chapterFileRepository,
            MembershipSubscriptionRepository membershipRepository
    ) {
        this.chapterRepository = chapterRepository;
        this.chapterFileRepository = chapterFileRepository;
        this.membershipRepository = membershipRepository;
    }

    /**
     * Resultado do guard: se a leitura é permitida e se o conteúdo é privado (página de capítulo,
     * que não pode ser cacheada por CDN/proxy compartilhado).
     */
    public record AccessDecision(boolean allowed, boolean privateContent) {}

    @Transactional
    public void registerUpload(String filename, boolean forChapter) {
        UUID owner = SecurityContextUtils.requireCurrentUserId();
        var file = new ChapterFileEntity(null, filename, forChapter
                ? ChapterFileEntity.PENDING_CHAPTER_UPLOAD : ChapterFileEntity.PUBLIC_UPLOAD);
        file.setUploaderId(owner);
        chapterFileRepository.save(file);
    }

    /**
     * Decide se a requisição corrente pode ler o arquivo informado.
     * Só arquivos com classificação pública são tratados como públicos.
     */
    @Transactional(readOnly = true)
    public AccessDecision evaluate(String filename) {
        if (filename == null || filename.isBlank()) {
            return new AccessDecision(false, false);
        }

        Optional<ChapterFileEntity> file = chapterFileRepository.findByFilename(filename);
        if (file.isEmpty()) {
            return new AccessDecision(false, true);
        }

        UUID chapterId = file.get().getChapterId();
        if (chapterId == null) {
            if (file.get().getPosition() == ChapterFileEntity.PUBLIC_UPLOAD) {
                return new AccessDecision(true, false);
            }
            if (file.get().getPosition() == ChapterFileEntity.PENDING_CHAPTER_UPLOAD) {
                boolean owner = SecurityContextUtils.getCurrentSession()
                        .map(session -> session.userId().equals(file.get().getUploaderId()))
                        .orElse(false);
                return new AccessDecision(owner, true);
            }
            return new AccessDecision(false, true);
        }
        ChapterEntity chapter = chapterRepository.findById(chapterId).orElse(null);
        if (chapter == null) {
            // Associação inconsistente também é tratada como mídia privada indisponível.
            return new AccessDecision(false, true);
        }

        WorkEntity work = chapter.getWork();
        // A exclusão LGPD despublica a obra; URLs antigas não podem contornar o arquivo.
        // Associação/status ausente também falha fechada: não é conteúdo público confirmado.
        if (work == null || work.getStatus() == null || work.getStatus() == WorkStatus.ARCHIVED_LGPD) {
            return new AccessDecision(false, true);
        }
        CreatorEntity author = work.getAuthor();

        SessionService.UserSession session = SecurityContextUtils.getCurrentSession().orElse(null);
        UUID userId = session != null ? session.userId() : null;
        UUID sessionCreatorId = session != null ? session.creatorId() : null;
        boolean isModerator = session != null && session.isModerator();
        boolean isAuthor = sessionCreatorId != null && author != null && sessionCreatorId.equals(author.getId());

        // Rascunho ou suspensão da obra prevalece sobre visibilidade/data do capítulo.
        if (work.getStatus() == WorkStatus.DRAFT || work.getStatus() == WorkStatus.SUSPENDED) {
            return new AccessDecision(isAuthor || isModerator, true);
        }

        // Capítulo privado: apenas autor e moderação têm acesso direto.
        // O Beta Reader acessa o conteúdo via endpoint dedicado que valida o token,
        // não por URL direta de arquivo. Imagens de capítulo privado não são publicamente cacheáveis.
        if (chapter.getVisibility() == ChapterVisibility.PRIVATE) {
            return new AccessDecision(isAuthor || isModerator, true);
        }

        // Capítulo agendado / Early access: antes da liberação pública só o autor (ou membro ativo se monetização estiver ligada) pode ler.

        if (chapter.isEarlyAccessForMembers()) {
            if (isAuthor || isModerator) {
                return new AccessDecision(true, true);
            }
            if (!creatorMonetizationEnabled || userId == null || author == null) {
                return new AccessDecision(false, true);
            }
            boolean isActiveMember = membershipRepository.existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                    userId, author.getId(), MembershipStatus.ACTIVE, LocalDateTime.now());
            return new AccessDecision(isActiveMember, true);
        }

        return new AccessDecision(true, true);
    }

    /** Atalho booleano sobre {@link #evaluate(String)}. */
    @Transactional(readOnly = true)
    public boolean canRead(String filename) {
        return evaluate(filename).allowed();
    }
}
