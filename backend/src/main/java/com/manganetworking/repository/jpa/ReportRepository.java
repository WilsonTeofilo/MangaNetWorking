package com.manganetworking.repository.jpa;

import com.manganetworking.domain.enums.ReportStatus;
import com.manganetworking.domain.relational.ReportEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface ReportRepository extends JpaRepository<ReportEntity, UUID> {
    List<ReportEntity> findAllByStatusOrderByCreatedAtDesc(ReportStatus status);
    List<ReportEntity> findAllByWorkIdOrderByCreatedAtDesc(UUID workId);

    /** Contagem agregada em lote para evitar N+1 e carregamento de blobs de denúncias. */
    @Query("select r.work.id, count(r) from ReportEntity r where r.work.id in :workIds group by r.work.id")
    List<Object[]> countReportsByWorkIds(@Param("workIds") Collection<UUID> workIds);
}
