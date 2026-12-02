package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
import com.manganetworking.service.work.dto.CreateVolumeRequestDto;
import com.manganetworking.service.work.dto.UpdateVolumeRequestDto;
import com.manganetworking.service.work.dto.VolumeSummaryDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VolumeApplicationServiceTest {

    @Mock
    private WorkRepository workRepository;

    @Mock
    private VolumeRepository volumeRepository;

    @Mock
    private ChapterRepository chapterRepository;

    private VolumeApplicationService volumeService;

    private UUID creatorId;
    private UUID otherCreatorId;
    private UUID workId;
    private WorkEntity lightNovelWork;
    private VolumeEntity volume1;
    private VolumeEntity volume2;

    @BeforeEach
    void setUp() {
        creatorId = UUID.randomUUID();
        otherCreatorId = UUID.randomUUID();
        workId = UUID.randomUUID();

        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());

        CreatorEntity author = new CreatorEntity();
        author.setId(creatorId);
        author.setHandle("autor_ln");
        author.setUser(user);

        lightNovelWork = new WorkEntity();
        lightNovelWork.setId(workId);
        lightNovelWork.setAuthor(author);
        lightNovelWork.setTitle("Crônicas de Éter");
        lightNovelWork.setStatus(WorkStatus.ONGOING);
        lightNovelWork.setFormat(WorkFormat.LIGHT_NOVEL);

        volume1 = new VolumeEntity();
        volume1.setId(UUID.randomUUID());
        volume1.setWork(lightNovelWork);
        volume1.setVolumeNumber(1);
        volume1.setTitle("Volume 1");
        volume1.setStatus(VolumeStatus.IN_PROGRESS);

        volume2 = new VolumeEntity();
        volume2.setId(UUID.randomUUID());
        volume2.setWork(lightNovelWork);
        volume2.setVolumeNumber(2);
        volume2.setTitle("Volume 2");
        volume2.setStatus(VolumeStatus.IN_PROGRESS);

        volumeService = new VolumeApplicationService(
                workRepository, volumeRepository, chapterRepository, new WorkAccessGuard(workRepository));
    }

    @Test
    @DisplayName("Deve criar novo volume auto-incrementando o número quando omitido")
    void shouldCreateVolumeAutoIncrementingNumber() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(volume1));
        when(volumeRepository.findByWorkIdAndVolumeNumber(workId, 2)).thenReturn(Optional.empty());
        when(volumeRepository.save(any(VolumeEntity.class))).thenAnswer(inv -> {
            VolumeEntity v = inv.getArgument(0);
            v.setId(UUID.randomUUID());
            return v;
        });

        String validCover = "/api/storage/" + UUID.randomUUID() + ".png";
        VolumeSummaryDto created = volumeService.createVolume(
                creatorId, workId, new CreateVolumeRequestDto(null, "Arco da Aurora", validCover));

        assertEquals(2, created.volumeNumber());
        assertEquals("Arco da Aurora", created.title());
        assertEquals(validCover, created.coverUrl());
        assertEquals(VolumeStatus.IN_PROGRESS, created.status());
        assertEquals(18, created.maxIllustrations());
    }

    @Test
    @DisplayName("Deve bloquear criação/edição/finalização/movimentação por usuário que não é o dono da obra")
    void shouldDenyMutationsFromNonOwner() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));

        assertThrows(AccessDeniedException.class, () ->
                volumeService.createVolume(otherCreatorId, workId, new CreateVolumeRequestDto(2, "V2", null)));
        assertThrows(AccessDeniedException.class, () ->
                volumeService.updateVolume(otherCreatorId, workId, volume1.getId(), new UpdateVolumeRequestDto("X", null, null)));
        assertThrows(AccessDeniedException.class, () ->
                volumeService.completeVolume(otherCreatorId, workId, volume1.getId()));
        assertThrows(AccessDeniedException.class, () ->
                volumeService.moveChapterToVolume(otherCreatorId, workId, UUID.randomUUID(), volume2.getId()));
    }

    @Test
    @DisplayName("Deve finalizar volume marcando status como COMPLETED")
    void shouldCompleteVolume() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(volumeRepository.findByIdAndWorkId(volume1.getId(), workId)).thenReturn(Optional.of(volume1));
        when(volumeRepository.save(any(VolumeEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume1.getId())).thenReturn(List.of());

        VolumeSummaryDto result = volumeService.completeVolume(creatorId, workId, volume1.getId());

        assertEquals(VolumeStatus.COMPLETED, result.status());
    }

    @Test
    @DisplayName("Deve mover capítulo para outro volume da mesma obra quando dentro da cota")
    void shouldMoveChapterBetweenVolumes() {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        chapter.setWork(lightNovelWork);
        chapter.setVolume(volume1);
        chapter.setChapterNumber(1);
        chapter.setTitle("Cap 1");
        chapter.setFormat(ChapterFormat.PROSE);
        chapter.setChapterType(ChapterType.REGULAR);
        chapter.setBlocksJson(blocksWithIllustrations(3));
        chapter.setPublicReleaseAt(LocalDateTime.now());

        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(chapterRepository.findById(chapter.getId())).thenReturn(Optional.of(chapter));
        when(volumeRepository.findByIdAndWorkId(volume2.getId(), workId)).thenReturn(Optional.of(volume2));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume2.getId())).thenReturn(List.of());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        ChapterSummaryDto moved = volumeService.moveChapterToVolume(creatorId, workId, chapter.getId(), volume2.getId());

        assertEquals(volume2.getId(), moved.volumeId());
        assertEquals(volume2, chapter.getVolume());
    }

    @Test
    @DisplayName("Deve bloquear movimentação de capítulo se volume destino ultrapassar 18 ilustrações")
    void shouldBlockMoveWhenTargetVolumeExceeds18Illustrations() {
        ChapterEntity movingChapter = new ChapterEntity();
        movingChapter.setId(UUID.randomUUID());
        movingChapter.setWork(lightNovelWork);
        movingChapter.setVolume(volume1);
        movingChapter.setBlocksJson(blocksWithIllustrations(1));

        List<ChapterEntity> targetChapters = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            ChapterEntity existing = new ChapterEntity();
            existing.setId(UUID.randomUUID());
            existing.setBlocksJson(blocksWithIllustrations(6)); // 3 * 6 = 18 ilustrações
            targetChapters.add(existing);
        }

        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(chapterRepository.findById(movingChapter.getId())).thenReturn(Optional.of(movingChapter));
        when(volumeRepository.findByIdAndWorkId(volume2.getId(), workId)).thenReturn(Optional.of(volume2));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume2.getId())).thenReturn(targetChapters);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                volumeService.moveChapterToVolume(creatorId, workId, movingChapter.getId(), volume2.getId()));

        assertTrue(ex.getMessage().contains("18"));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Deve ocultar volumes de obra em DRAFT para usuário público")
    void shouldHideVolumesOfDraftWorkFromPublic() {
        lightNovelWork.setStatus(WorkStatus.DRAFT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));

        assertThrows(ResourceNotFoundException.class, () -> volumeService.listVolumes(workId, null));
    }

    @Test
    @DisplayName("Deve listar volumes com contagem de ilustrações corretamente")
    void shouldListVolumesWithIllustrationCount() {
        ChapterEntity c1 = new ChapterEntity();
        c1.setId(UUID.randomUUID());
        c1.setChapterNumber(1);
        c1.setTitle("Frontispício");
        c1.setFormat(ChapterFormat.PROSE);
        c1.setChapterType(ChapterType.FRONTISPIECE);
        c1.setVolume(volume1);
        c1.setBlocksJson(blocksWithIllustrations(4));
        c1.setPublicReleaseAt(LocalDateTime.now().minusHours(1));

        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(volume1));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume1.getId())).thenReturn(List.of(c1));

        List<VolumeSummaryDto> volumes = volumeService.listVolumes(workId, null);

        assertEquals(1, volumes.size());
        assertEquals(4, volumes.get(0).illustrationCount());
        assertEquals(18, volumes.get(0).maxIllustrations());
        assertEquals(1, volumes.get(0).chapters().size());
        assertEquals(ChapterType.FRONTISPIECE, volumes.get(0).chapters().get(0).chapterType());
    }

    @Test
    @DisplayName("listVolumes oculta capítulos PRIVATE em obra pública para leitores, mas exibe para o autor")
    void shouldHidePrivateChaptersInPublicWorkVolumesForReaders() {
        ChapterEntity publishedCap = new ChapterEntity();
        publishedCap.setId(UUID.randomUUID());
        publishedCap.setChapterNumber(1);
        publishedCap.setTitle("Publicado");
        publishedCap.setFormat(ChapterFormat.PROSE);
        publishedCap.setChapterType(ChapterType.REGULAR);
        publishedCap.setVisibility(ChapterVisibility.PUBLISHED);
        publishedCap.setVolume(volume1);
        publishedCap.setPublicReleaseAt(LocalDateTime.now().minusHours(2));

        ChapterEntity privateCap = new ChapterEntity();
        privateCap.setId(UUID.randomUUID());
        privateCap.setChapterNumber(2);
        privateCap.setTitle("Beta Privado");
        privateCap.setFormat(ChapterFormat.PROSE);
        privateCap.setChapterType(ChapterType.REGULAR);
        privateCap.setVisibility(ChapterVisibility.PRIVATE);
        privateCap.setVolume(volume1);
        privateCap.setPublicReleaseAt(LocalDateTime.now().minusMinutes(5));

        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(volume1));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume1.getId()))
                .thenReturn(List.of(publishedCap, privateCap));

        List<VolumeSummaryDto> publicVolumes = volumeService.listVolumes(workId, null);
        assertEquals(1, publicVolumes.get(0).chapters().size());
        assertEquals(1, publicVolumes.get(0).chapters().get(0).chapterNumber());

        UUID authorUserId = lightNovelWork.getAuthor().getUser().getId();
        List<VolumeSummaryDto> authorVolumes = volumeService.listVolumes(workId, authorUserId);
        assertEquals(2, authorVolumes.get(0).chapters().size());
        assertEquals(List.of(1, 2), authorVolumes.get(0).chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
    }

    @Test
    @DisplayName("createVolume bloqueia criação de volume em obra ONE_SHOT")
    void shouldBlockCreateVolumeForOneShotWork() {
        lightNovelWork.setPublicationType(com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(lightNovelWork));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                volumeService.createVolume(creatorId, workId, new CreateVolumeRequestDto(2, "Volume 2", null)));

        assertTrue(ex.getMessage().contains("One-Shot"));
        verify(volumeRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mangá: completeVolume e updateVolume(COMPLETED) exigem 140 páginas publicadas (ignorando PRIVATE)")
    void shouldEnforce140PublishedPagesToCompleteMangaVolume() {
        WorkEntity mangaWork = new WorkEntity();
        mangaWork.setId(workId);
        mangaWork.setAuthor(lightNovelWork.getAuthor());
        mangaWork.setStatus(WorkStatus.ONGOING);
        mangaWork.setFormat(WorkFormat.MANGA);

        VolumeEntity mangaVolume = new VolumeEntity();
        mangaVolume.setId(UUID.randomUUID());
        mangaVolume.setWork(mangaWork);
        mangaVolume.setVolumeNumber(1);
        mangaVolume.setStatus(VolumeStatus.IN_PROGRESS);

        ChapterEntity pub120 = mangaChapter(1, 120, ChapterVisibility.PUBLISHED, mangaVolume);
        ChapterEntity priv40 = mangaChapter(2, 40, ChapterVisibility.PRIVATE, mangaVolume);

        when(workRepository.findById(workId)).thenReturn(Optional.of(mangaWork));
        when(volumeRepository.findByIdAndWorkId(mangaVolume.getId(), workId)).thenReturn(Optional.of(mangaVolume));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(mangaVolume.getId()))
                .thenReturn(List.of(pub120, priv40));

        IllegalArgumentException exComplete = assertThrows(IllegalArgumentException.class, () ->
                volumeService.completeVolume(creatorId, workId, mangaVolume.getId()));
        assertTrue(exComplete.getMessage().contains("140"));

        IllegalArgumentException exUpdate = assertThrows(IllegalArgumentException.class, () ->
                volumeService.updateVolume(creatorId, workId, mangaVolume.getId(),
                        new UpdateVolumeRequestDto(null, null, VolumeStatus.COMPLETED)));
        assertTrue(exUpdate.getMessage().contains("140"));
        verify(volumeRepository, never()).save(any());

        ChapterEntity pub20 = mangaChapter(3, 20, ChapterVisibility.PUBLISHED, mangaVolume);
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(mangaVolume.getId()))
                .thenReturn(List.of(pub120, priv40, pub20));
        when(volumeRepository.save(any(VolumeEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        VolumeSummaryDto completed = volumeService.completeVolume(creatorId, workId, mangaVolume.getId());
        assertEquals(VolumeStatus.COMPLETED, completed.status());
        assertEquals(180, completed.pageCount());
        assertEquals(140, completed.minPagesToComplete());
        assertEquals(250, completed.maxPages());
    }

    @Test
    @DisplayName("Mangá: moveChapterToVolume bloqueia se volume de destino exceder 250 páginas")
    void shouldBlockMoveChapterWhenMangaVolumeExceeds250Pages() {
        WorkEntity mangaWork = new WorkEntity();
        mangaWork.setId(workId);
        mangaWork.setAuthor(lightNovelWork.getAuthor());
        mangaWork.setStatus(WorkStatus.ONGOING);
        mangaWork.setFormat(WorkFormat.MANGA);

        VolumeEntity targetVol = new VolumeEntity();
        targetVol.setId(UUID.randomUUID());
        targetVol.setWork(mangaWork);
        targetVol.setVolumeNumber(2);

        ChapterEntity existingTarget = mangaChapter(1, 230, ChapterVisibility.PUBLISHED, targetVol);
        ChapterEntity movedChapter = mangaChapter(2, 25, ChapterVisibility.PUBLISHED, volume1);
        movedChapter.setWork(mangaWork);

        when(workRepository.findById(workId)).thenReturn(Optional.of(mangaWork));
        when(chapterRepository.findById(movedChapter.getId())).thenReturn(Optional.of(movedChapter));
        when(volumeRepository.findByIdAndWorkId(targetVol.getId(), workId)).thenReturn(Optional.of(targetVol));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(targetVol.getId()))
                .thenReturn(List.of(existingTarget));

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                volumeService.moveChapterToVolume(creatorId, workId, movedChapter.getId(), targetVol.getId()));
        assertTrue(ex.getMessage().contains("250"));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("VolumeSummaryDto expõe pageCount, minPagesToComplete (140) e maxPages (250) para mangá ocultando PRIVATE de leitores")
    void shouldExposeMangaPageCountsAndHidePrivatePagesFromReadersInVolumeSummaryDto() {
        WorkEntity mangaWork = new WorkEntity();
        mangaWork.setId(workId);
        mangaWork.setAuthor(lightNovelWork.getAuthor());
        mangaWork.setStatus(WorkStatus.ONGOING);
        mangaWork.setFormat(WorkFormat.MANGA);

        VolumeEntity mangaVolume = new VolumeEntity();
        mangaVolume.setId(UUID.randomUUID());
        mangaVolume.setWork(mangaWork);
        mangaVolume.setVolumeNumber(1);
        mangaVolume.setStatus(VolumeStatus.IN_PROGRESS);

        ChapterEntity pubCap = mangaChapter(1, 45, ChapterVisibility.PUBLISHED, mangaVolume);
        pubCap.setPublicReleaseAt(LocalDateTime.now().minusHours(1));
        ChapterEntity privCap = mangaChapter(2, 30, ChapterVisibility.PRIVATE, mangaVolume);
        privCap.setPublicReleaseAt(LocalDateTime.now().minusHours(1));

        when(workRepository.findById(workId)).thenReturn(Optional.of(mangaWork));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(mangaVolume));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(mangaVolume.getId()))
                .thenReturn(List.of(pubCap, privCap));

        VolumeSummaryDto readerDto = volumeService.listVolumes(workId, null).get(0);
        assertEquals(45, readerDto.pageCount());
        assertEquals(140, readerDto.minPagesToComplete());
        assertEquals(250, readerDto.maxPages());

        UUID authorUserId = mangaWork.getAuthor().getUser().getId();
        VolumeSummaryDto authorDto = volumeService.listVolumes(workId, authorUserId).get(0);
        assertEquals(75, authorDto.pageCount());
        assertEquals(140, authorDto.minPagesToComplete());
        assertEquals(250, authorDto.maxPages());
    }

    private ChapterEntity mangaChapter(int number, int pageCount, ChapterVisibility visibility, VolumeEntity volume) {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        chapter.setChapterNumber(number);
        chapter.setTitle("Cap " + number);
        chapter.setFormat(ChapterFormat.IMAGE_PAGES);
        chapter.setChapterType(ChapterType.REGULAR);
        chapter.setVisibility(visibility);
        chapter.setVolume(volume);
        String json = "[" + java.util.stream.IntStream.range(0, pageCount)
                .mapToObj(i -> "\"https://cdn.example.com/p" + i + ".jpg\"")
                .collect(java.util.stream.Collectors.joining(",")) + "]";
        chapter.setPagesJson(json);
        return chapter;
    }

    private String blocksWithIllustrations(int count) {
        StringBuilder blocks = new StringBuilder();
        for (int i = 0; i < count; i++) {
            if (i > 0) blocks.append(",");
            blocks.append("{\"type\":\"illustration\",\"content\":{\"fileId\":\"/api/storage/")
                  .append(UUID.randomUUID())
                  .append(".png\"}}");
        }
        return "{\"version\":1,\"blocks\":[" + blocks + "]}";
    }
}
