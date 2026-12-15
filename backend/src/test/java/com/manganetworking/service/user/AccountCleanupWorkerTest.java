package com.manganetworking.service.user;

import com.manganetworking.repository.mongo.EngagementEventMongoRepository;
import com.manganetworking.repository.mongo.ReadingProgressMongoRepository;
import com.manganetworking.service.session.SessionService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AccountCleanupWorkerTest {
    @Test
    void retriesPartialFailureWithoutLosingTheCleanupRequest() {
        var jdbc = mock(JdbcTemplate.class);
        var progress = mock(ReadingProgressMongoRepository.class);
        var engagement = mock(EngagementEventMongoRepository.class);
        var sessions = mock(SessionService.class);
        var user = UUID.randomUUID();
        when(jdbc.queryForList(anyString(), eq(UUID.class))).thenReturn(List.of(user));
        doThrow(new IllegalStateException("Mongo indisponível")).doNothing()
                .when(engagement).deleteAllByUserId(user.toString());
        var worker = new AccountCleanupWorker(jdbc, progress, engagement, sessions);

        worker.retryPending();
        verify(jdbc).update(startsWith("UPDATE account_cleanup_pending"), eq(user));
        verify(jdbc, never()).update(startsWith("DELETE"), eq(user));

        worker.retryPending();
        verify(progress, times(2)).deleteAllByUserId(user.toString());
        verify(jdbc).update(startsWith("DELETE FROM account_cleanup_pending"), eq(user));
    }
}
