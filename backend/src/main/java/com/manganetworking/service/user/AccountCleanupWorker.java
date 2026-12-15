package com.manganetworking.service.user;

import com.manganetworking.repository.mongo.EngagementEventMongoRepository;
import com.manganetworking.repository.mongo.ReadingProgressMongoRepository;
import com.manganetworking.service.session.SessionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Component
public class AccountCleanupWorker {
    private static final Logger LOG = LoggerFactory.getLogger(AccountCleanupWorker.class);
    private final JdbcTemplate jdbc;
    private final ReadingProgressMongoRepository progress;
    private final EngagementEventMongoRepository engagement;
    private final SessionService sessions;

    public AccountCleanupWorker(JdbcTemplate jdbc, ReadingProgressMongoRepository progress,
                                EngagementEventMongoRepository engagement, SessionService sessions) {
        this.jdbc = jdbc;
        this.progress = progress;
        this.engagement = engagement;
        this.sessions = sessions;
    }

    @Scheduled(fixedDelayString = "${platform.privacy.cleanup-delay-ms:60000}")
    @Transactional
    public void retryPending() {
        var pending = jdbc.queryForList("""
                SELECT user_id FROM account_cleanup_pending
                WHERE next_attempt_at <= now()
                ORDER BY next_attempt_at LIMIT 20 FOR UPDATE SKIP LOCKED
                """, UUID.class);
        for (UUID userId : pending) {
            try {
                sessions.revokeSessionsForUser(userId);
                progress.deleteAllByUserId(userId.toString());
                engagement.deleteAllByUserId(userId.toString());
            } catch (RuntimeException failure) {
                LOG.warn("Limpeza de conta pendente. Falha em {}", failure.getClass().getSimpleName());
                jdbc.update("""
                        UPDATE account_cleanup_pending SET next_attempt_at = now() + interval '1 minute'
                        WHERE user_id = ?
                        """, userId);
                continue;
            }
            jdbc.update("DELETE FROM account_cleanup_pending WHERE user_id = ?", userId);
        }
    }
}
