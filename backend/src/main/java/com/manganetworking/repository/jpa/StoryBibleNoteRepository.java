package com.manganetworking.repository.jpa;

import com.manganetworking.domain.relational.StoryBibleNoteEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StoryBibleNoteRepository extends JpaRepository<StoryBibleNoteEntity, UUID> {

    List<StoryBibleNoteEntity> findByWorkIdAndCreatorIdOrderByUpdatedAtDesc(UUID workId, UUID creatorId);

    Optional<StoryBibleNoteEntity> findByIdAndWorkIdAndCreatorId(UUID id, UUID workId, UUID creatorId);

    long countByWorkIdAndCreatorId(UUID workId, UUID creatorId);
}
