package com.manganetworking.repository.jpa;

import com.manganetworking.domain.enums.VipSubscriptionStatus;
import com.manganetworking.domain.relational.VipSubscriptionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VipSubscriptionRepository extends JpaRepository<VipSubscriptionEntity, UUID> {

    Optional<VipSubscriptionEntity> findTopByUserIdAndStatusOrderByCreatedAtDesc(
            UUID userId, VipSubscriptionStatus status);

    /** Busca todas as assinaturas ACTIVE que já venceram — para o scheduler de rebaixamento. */
    @Query("SELECT v FROM VipSubscriptionEntity v WHERE v.status = 'ACTIVE' AND v.expiresAt < :now")
    List<VipSubscriptionEntity> findExpiredActive(@Param("now") LocalDateTime now);

    Optional<VipSubscriptionEntity> findTopByUserIdOrderByCreatedAtDesc(UUID userId);
}
