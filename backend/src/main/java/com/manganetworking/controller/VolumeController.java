package com.manganetworking.controller;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.service.work.VolumeApplicationService;
import com.manganetworking.service.work.dto.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/works/{workId}")
public class VolumeController {

    private final VolumeApplicationService volumeService;

    public VolumeController(VolumeApplicationService volumeService) {
        this.volumeService = volumeService;
    }

    @GetMapping("/volumes")
    public ResponseEntity<List<VolumeSummaryDto>> listVolumes(@PathVariable UUID workId) {
        UUID currentUserId = SecurityContextUtils.resolveCurrentUserId(null);
        return ResponseEntity.ok(volumeService.listVolumes(workId, currentUserId));
    }

    @PostMapping("/volumes")
    public ResponseEntity<VolumeSummaryDto> createVolume(
            @PathVariable UUID workId,
            @Valid @RequestBody(required = false) CreateVolumeRequestDto dto
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        CreateVolumeRequestDto payload = dto != null ? dto : new CreateVolumeRequestDto(null, null, null);
        return ResponseEntity.ok(volumeService.createVolume(creatorId, workId, payload));
    }

    @PatchMapping("/volumes/{volumeId}")
    public ResponseEntity<VolumeSummaryDto> updateVolume(
            @PathVariable UUID workId,
            @PathVariable UUID volumeId,
            @Valid @RequestBody UpdateVolumeRequestDto dto
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(volumeService.updateVolume(creatorId, workId, volumeId, dto));
    }

    @PostMapping("/volumes/{volumeId}/complete")
    public ResponseEntity<VolumeSummaryDto> completeVolume(
            @PathVariable UUID workId,
            @PathVariable UUID volumeId
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(volumeService.completeVolume(creatorId, workId, volumeId));
    }

    @PatchMapping("/chapters/{chapterId}/volume")
    public ResponseEntity<ChapterSummaryDto> moveChapterToVolume(
            @PathVariable UUID workId,
            @PathVariable UUID chapterId,
            @Valid @RequestBody MoveChapterVolumeRequestDto dto
    ) {
        UUID creatorId = SecurityContextUtils.requireCurrentCreatorId();
        return ResponseEntity.ok(volumeService.moveChapterToVolume(creatorId, workId, chapterId, dto.volumeId()));
    }
}
