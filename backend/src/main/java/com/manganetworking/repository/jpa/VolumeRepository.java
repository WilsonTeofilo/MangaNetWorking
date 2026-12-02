package com.manganetworking.repository.jpa;

import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.relational.VolumeEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface VolumeRepository extends JpaRepository<VolumeEntity, UUID> {
    List<VolumeEntity> findAllByWorkIdOrderByVolumeNumberAsc(UUID workId);
    Optional<VolumeEntity> findByWorkIdAndVolumeNumber(UUID workId, Integer volumeNumber);
    Optional<VolumeEntity> findFirstByWorkIdAndStatusOrderByVolumeNumberDesc(UUID workId, VolumeStatus status);
    Optional<VolumeEntity> findFirstByWorkIdOrderByVolumeNumberAsc(UUID workId);
    Optional<VolumeEntity> findByIdAndWorkId(UUID id, UUID workId);
}
