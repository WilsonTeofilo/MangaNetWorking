package com.manganetworking.repository.jpa;

import com.manganetworking.domain.relational.BetaReaderTokenEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BetaReaderTokenRepository extends JpaRepository<BetaReaderTokenEntity, UUID> {

    Optional<BetaReaderTokenEntity> findByTokenHash(String tokenHash);

    @Query("SELECT t FROM BetaReaderTokenEntity t JOIN FETCH t.chapter c WHERE c.work.id = :workId AND t.creatorId = :creatorId ORDER BY t.createdAt DESC")
    List<BetaReaderTokenEntity> findAllByWorkIdAndCreatorIdWithChapter(
            @Param("workId") UUID workId,
            @Param("creatorId") UUID creatorId
    );

    long countByChapterIdAndCreatorIdAndExpiresAtAfter(UUID chapterId, UUID creatorId, LocalDateTime now);

    Optional<BetaReaderTokenEntity> findByIdAndChapterWorkIdAndCreatorId(UUID id, UUID workId, UUID creatorId);
}
