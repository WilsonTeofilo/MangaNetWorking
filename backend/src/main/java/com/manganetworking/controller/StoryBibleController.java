package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.storybible.StoryBibleApplicationService;
import com.manganetworking.service.storybible.dto.CreateStoryBibleNoteRequestDto;
import com.manganetworking.service.storybible.dto.StoryBibleNoteDto;
import com.manganetworking.service.storybible.dto.UpdateStoryBibleNoteRequestDto;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/works/{workId}/story-bible")
public class StoryBibleController {

    private final StoryBibleApplicationService storyBibleService;

    public StoryBibleController(StoryBibleApplicationService storyBibleService) {
        this.storyBibleService = storyBibleService;
    }

    @GetMapping
    public ResponseEntity<List<StoryBibleNoteDto>> listNotes(@PathVariable UUID workId) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(storyBibleService.listNotes(creatorId, workId));
    }

    @PostMapping
    public ResponseEntity<StoryBibleNoteDto> createNote(
            @PathVariable UUID workId,
            @Valid @RequestBody CreateStoryBibleNoteRequestDto dto
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(storyBibleService.createNote(creatorId, workId, dto));
    }

    @PutMapping("/{noteId}")
    public ResponseEntity<StoryBibleNoteDto> updateNote(
            @PathVariable UUID workId,
            @PathVariable UUID noteId,
            @Valid @RequestBody UpdateStoryBibleNoteRequestDto dto
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(storyBibleService.updateNote(creatorId, workId, noteId, dto));
    }

    @DeleteMapping("/{noteId}")
    public ResponseEntity<Void> deleteNote(
            @PathVariable UUID workId,
            @PathVariable UUID noteId
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        storyBibleService.deleteNote(creatorId, workId, noteId);
        return ResponseEntity.noContent().build();
    }
}
