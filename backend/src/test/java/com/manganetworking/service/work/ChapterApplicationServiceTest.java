package com.manganetworking.service.work;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.config.properties.PlatformProperties;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.MembershipStatus;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.repository.jpa.ChapterLikeRepository;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.MembershipSubscriptionRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.notification.NotificationService;
import com.manganetworking.service.work.dto.ChapterReadResponseDto;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
import com.manganetworking.service.work.dto.CreateChapterRequestDto;
import com.manganetworking.service.work.dto.UpdateChapterRequestDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ChapterApplicationServiceTest {

    @Mock
    private WorkRepository workRepository;

    @Mock
    private ChapterRepository chapterRepository;

    @Mock
    private ChapterFileRepository chapterFileRepository;

    @Mock
    private MembershipSubscriptionRepository membershipRepository;

    @Mock
    private ChapterLikeRepository chapterLikeRepository;

    @Mock
    private VolumeRepository volumeRepository;

    @Mock
    private PlatformProperties properties;

    @Mock
    private NotificationService notificationService;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @Spy
    private ObjectMapper objectMapper = new ObjectMapper();

    private ChapterApplicationService chapterService;

    private CreatorEntity author;
    private WorkEntity work;
    private UUID creatorId;
    private UUID workId;

    @BeforeEach
    void setUp() {
        creatorId = UUID.randomUUID();
        workId = UUID.randomUUID();

        author = new CreatorEntity();
        author.setId(creatorId);
        author.setHandle("autor_independente");

        work = new WorkEntity();
        work.setId(workId);
        work.setAuthor(author);
        work.setTitle("Crônicas de Cyberpunk");
        work.setSlug("cronicas-de-cyberpunk");
        work.setFormat(WorkFormat.MANGA);

        chapterService = new ChapterApplicationService(
                workRepository,
                chapterRepository,
                membershipRepository,
                chapterLikeRepository,
                volumeRepository,
                eventPublisher,
                properties,
                notificationService,
                new WorkAccessGuard(workRepository),
                new ChapterContentSupport(objectMapper),
                new ChapterMediaService(
                        chapterFileRepository,
                        mock(com.manganetworking.service.storage.FileStorageService.class)
                )
        );
    }

    @Test
    @DisplayName("Leitor anônimo recebe 404 em capítulo PUBLISHED de obra DRAFT (anti-vazamento)")
    void shouldHidePublishedChapterOfDraftWorkFromAnonymousReader() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findBySlug(work.getSlug())).thenReturn(Optional.of(work));

        assertThrows(ResourceNotFoundException.class,
                () -> chapterService.readChapter(work.getSlug(), 1, null));

        verifyNoInteractions(chapterRepository);
    }

    @Test
    @DisplayName("Autor da obra DRAFT continua lendo o próprio capítulo")
    void shouldAllowAuthorToReadChapterOfDraftWork() {
        UserEntity user = new UserEntity();
        user.setId(creatorId);
        author.setUser(user);
        work.setStatus(WorkStatus.DRAFT);

        ChapterEntity published = chapter(1, LocalDateTime.now().minusDays(1));
        published.setVisibility(ChapterVisibility.PUBLISHED);

        when(workRepository.findBySlug(work.getSlug())).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(published));
        when(chapterLikeRepository.existsByUser_IdAndChapter_Id(creatorId, published.getId())).thenReturn(false);

        ChapterReadResponseDto response = chapterService.readChapter(work.getSlug(), 1, creatorId);

        assertNotNull(response);
        assertEquals(1, response.chapterNumber());
        assertEquals(published.getId(), response.chapterId());
    }

    private ChapterEntity chapter(int number, LocalDateTime releaseAt) {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        chapter.setWork(work);
        chapter.setChapterNumber(number);
        chapter.setTitle("Capítulo " + number);
        chapter.setPagesJson("[]");
        chapter.setPublicReleaseAt(releaseAt);
        return chapter;
    }

    @Test
    @DisplayName("Publica evento de sincronização do feed ao publicar capítulo")
    void shouldPublishFeedSyncEventOnChapterPublish() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Capítulo 1", null, java.util.Collections.nCopies(14, "p1.png"), LocalDateTime.now().plusDays(2));

        chapterService.createChapter(creatorId, workId, dto);

        verify(eventPublisher).publishEvent(new WorkFeedSyncEvent(workId, "publicação de capítulo"));
    }

    @Test
    @DisplayName("Publicar capítulo em obra DRAFT promove automaticamente para ONGOING")
    void shouldPromoteDraftWorkToOngoingOnChapterPublish() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(1L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Capítulo 1", null, java.util.Collections.nCopies(14, "p1.png"), LocalDateTime.now());

        chapterService.createChapter(creatorId, workId, dto);

        assertEquals(WorkStatus.ONGOING, work.getStatus());
        assertEquals(1, work.getTotalChapters());
        ArgumentCaptor<WorkEntity> workCaptor = ArgumentCaptor.forClass(WorkEntity.class);
        verify(workRepository).save(workCaptor.capture());
        assertEquals(WorkStatus.ONGOING, workCaptor.getValue().getStatus());
    }

    @Test
    @DisplayName("Publicar capítulo em obra COMPLETED mantém status COMPLETED")
    void shouldKeepCompletedStatusWhenChapterPublished() {
        work.setStatus(WorkStatus.COMPLETED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(1L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Epílogo Extra", null, java.util.Collections.nCopies(14, "p1.png"), LocalDateTime.now());

        chapterService.createChapter(creatorId, workId, dto);

        assertEquals(WorkStatus.COMPLETED, work.getStatus());
        assertEquals(1, work.getTotalChapters());
    }

    @Test
    @DisplayName("Rejeita capítulo acima do limite de páginas antes de consultar a obra")
    void rejectsChapterWithTooManyPages() {
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Capítulo extenso", null,
                java.util.Collections.nCopies(301, "pagina.jpg"),
                LocalDateTime.now().plusDays(1));

        assertThrows(IllegalArgumentException.class, () -> chapterService.createChapter(creatorId, workId, dto));
        verifyNoInteractions(workRepository, chapterRepository, chapterFileRepository);
    }

    @Test
    @SuppressWarnings("unchecked")
    @DisplayName("Publicar capítulo registra a relação arquivo→capítulo com o nome do arquivo normalizado")
    void shouldRegisterChapterFilesOnChapterPublish() {
        UUID chapterId = UUID.randomUUID();
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> {
            ChapterEntity saved = invocation.getArgument(0);
            saved.setId(chapterId);
            return saved;
        });
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        List<String> pages = new java.util.ArrayList<>(List.of("/api/storage/aaa.png", "/api/uploads/bbb.png", "ccc.png"));
        for (int i = 4; i <= 14; i++) {
            pages.add("p" + i + ".png");
        }
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Capítulo 1", null,
                pages,
                LocalDateTime.now().plusDays(2));

        chapterService.createChapter(creatorId, workId, dto);

        ArgumentCaptor<List<ChapterFileEntity>> captor = ArgumentCaptor.forClass(List.class);
        verify(chapterFileRepository).saveAll(captor.capture());
        List<ChapterFileEntity> files = captor.getValue();
        assertEquals(14, files.size());
        assertEquals(List.of("aaa.png", "bbb.png", "ccc.png"),
                files.subList(0, 3).stream().map(ChapterFileEntity::getFilename).toList());
        assertEquals(List.of(0, 1, 2), files.subList(0, 3).stream().map(ChapterFileEntity::getPosition).toList());
        assertTrue(files.stream().allMatch(file -> chapterId.equals(file.getChapterId())));
    }

    @Test
    @SuppressWarnings("unchecked")
    @DisplayName("Página repetida no mesmo capítulo é registrada uma única vez")
    void shouldDeduplicateRepeatedChapterPages() {
        UUID chapterId = UUID.randomUUID();
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> {
            ChapterEntity saved = invocation.getArgument(0);
            saved.setId(chapterId);
            return saved;
        });
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        List<String> pages = new java.util.ArrayList<>();
        pages.add("/api/storage/dup.png");
        for (int i = 2; i <= 14; i++) {
            pages.add("dup.png");
        }
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Capítulo 1", null,
                pages,
                LocalDateTime.now().plusDays(2));

        chapterService.createChapter(creatorId, workId, dto);

        ArgumentCaptor<List<ChapterFileEntity>> captor = ArgumentCaptor.forClass(List.class);
        verify(chapterFileRepository).saveAll(captor.capture());
        assertEquals(List.of("dup.png"),
                captor.getValue().stream().map(ChapterFileEntity::getFilename).toList());
    }

    @Test
    @SuppressWarnings("unchecked")
    @DisplayName("Capítulo em blocos registra as ilustrações para herdarem o acesso do capítulo")
    void shouldRegisterIllustrationFilesForAccessControl() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        UUID chapterId = UUID.randomUUID();
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> {
            ChapterEntity saved = invocation.getArgument(0);
            saved.setId(chapterId);
            return saved;
        });
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String text = "Parágrafo " + "a".repeat(1_100);
        String blocksJson = "{\"version\":1,\"blocks\":["
                + "{\"type\":\"text\",\"content\":{\"text\":\"" + text + "\"}},"
                + "{\"type\":\"illustration\",\"content\":{\"fileId\":\"ilustracao-1.png\",\"altText\":\"Cena\"}},"
                + "{\"type\":\"separator\",\"content\":{\"style\":\"scene\"}}"
                + "]}";

        chapterService.createChapter(creatorId, workId, new CreateChapterRequestDto(
                1, "Capítulo 1", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.REGULAR, null, blocksJson));

        ArgumentCaptor<List<ChapterFileEntity>> captor = ArgumentCaptor.forClass(List.class);
        verify(chapterFileRepository).saveAll(captor.capture());
        assertEquals(List.of("ilustracao-1.png"),
                captor.getValue().stream().map(ChapterFileEntity::getFilename).toList());
    }

    @Test
    @DisplayName("Publica capítulo em prosa retornando ChapterSummaryDto imutável")
    void shouldPublishProseChapterForLightNovel() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String longText = "Texto seguro " + "a".repeat(1_000);
        ChapterSummaryDto created = chapterService.createChapter(creatorId, workId, new CreateChapterRequestDto(
                1, "Capítulo 1", null, List.of(), LocalDateTime.now().minusMinutes(1),
                ChapterFormat.PROSE, ChapterType.REGULAR, "<script>alert(1)</script>" + longText, null));

        assertEquals(ChapterFormat.PROSE, created.format());
        assertEquals("Capítulo 1", created.title());
        assertEquals(1, created.chapterNumber());
        verifyNoInteractions(chapterFileRepository);
    }

    @Test
    @DisplayName("Não permite misturar capítulo em prosa com obra de mangá")
    void rejectsProseChapterOnMangaWork() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(IllegalArgumentException.class, () -> chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(1, "Capítulo 1", null, List.of(), LocalDateTime.now(),
                        ChapterFormat.PROSE, ChapterType.REGULAR, "x".repeat(1_000), null)));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Rejeita capítulo zero que não seja prólogo")
    void rejectsNonPrologueAtChapterZero() {
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                0, "Capítulo zero", null, List.of("pagina.png"), LocalDateTime.now(),
                ChapterFormat.IMAGE_PAGES, ChapterType.REGULAR, null, null);

        assertThrows(IllegalArgumentException.class, () -> chapterService.createChapter(creatorId, workId, dto));
        verifyNoInteractions(workRepository, chapterRepository, chapterFileRepository);
    }

    @Test
    @DisplayName("Edição não aceita formato incompatível com a obra")
    void rejectsIncompatibleFormatOnChapterUpdate() {
        ChapterEntity existing = chapter(1, LocalDateTime.now());
        existing.setFormat(ChapterFormat.IMAGE_PAGES);
        existing.setChapterType(ChapterType.REGULAR);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(existing));

        UpdateChapterRequestDto dto = new UpdateChapterRequestDto(
                "Capítulo 1", null, List.of(), "Texto ".repeat(200), ChapterFormat.PROSE,
                ChapterType.REGULAR, LocalDateTime.now(), null);

        assertThrows(IllegalArgumentException.class, () -> chapterService.updateChapter(creatorId, workId, 1, dto));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Edição persiste tipo editorial permitido do capítulo")
    void persistsChapterTypeOnUpdate() {
        ChapterEntity existing = chapter(1, LocalDateTime.now());
        existing.setFormat(ChapterFormat.IMAGE_PAGES);
        existing.setChapterType(ChapterType.REGULAR);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(existing));
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UpdateChapterRequestDto dto = new UpdateChapterRequestDto(
                "Especial", null, List.of("p1.png", "p2.png", "p3.png", "p4.png"), null, ChapterFormat.IMAGE_PAGES,
                ChapterType.SPECIAL, LocalDateTime.now(), null);

        chapterService.updateChapter(creatorId, workId, 1, dto);

        assertEquals(ChapterType.SPECIAL, existing.getChapterType());
    }

    @Test
    @DisplayName("Deve bloquear leitura de capítulo em Early Access para usuário que não é membro quando monetização está ativa")
    void shouldBlockEarlyAccessChapterForNonMember() {
        chapterService.configureMonetizationFlag(true);
        ChapterEntity ch = new ChapterEntity();
        ch.setId(UUID.randomUUID());
        ch.setWork(work);
        ch.setChapterNumber(5);
        ch.setTitle("Capítulo Exclusivo para Membros");
        ch.setPublicReleaseAt(LocalDateTime.now().plusDays(7));

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 5)).thenReturn(Optional.of(ch));
        when(membershipRepository.existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                any(), any(), eq(MembershipStatus.ACTIVE), any()
        )).thenReturn(false);

        UUID nonMemberUserId = UUID.randomUUID();

        assertThrows(AccessDeniedException.class, () ->
                chapterService.readChapter("cronicas-de-cyberpunk", 5, nonMemberUserId)
        );
    }

    @Test
    @DisplayName("Com monetização desligada, capítulo agendado não consulta clube de membros e responde como não liberado")
    void shouldTreatEarlyAccessAsScheduledReleaseWhenMonetizationDisabled() {
        ChapterEntity ch = new ChapterEntity();
        ch.setId(UUID.randomUUID());
        ch.setWork(work);
        ch.setChapterNumber(5);
        ch.setTitle("Capítulo Agendado");
        ch.setPublicReleaseAt(LocalDateTime.now().plusDays(7));

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 5)).thenReturn(Optional.of(ch));

        UUID readerUserId = UUID.randomUUID();

        assertThrows(ResourceNotFoundException.class, () ->
                chapterService.readChapter("cronicas-de-cyberpunk", 5, readerUserId)
        );
        verify(membershipRepository, never()).existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                any(), any(), any(), any());
    }

    @Test
    @DisplayName("O autor lê o próprio capítulo PROGRAMADO (sem trava de acesso antecipado)")
    void shouldAllowAuthorToReadOwnScheduledChapter() {
        UserEntity owner = new UserEntity();
        owner.setId(UUID.randomUUID());
        author.setUser(owner);

        ChapterEntity scheduled = chapter(7, LocalDateTime.now().plusDays(3));
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 7)).thenReturn(Optional.of(scheduled));

        var response = chapterService.readChapter("cronicas-de-cyberpunk", 7, owner.getId());

        assertEquals(7, response.chapterNumber());
        verify(membershipRepository, never()).existsBySubscriberIdAndCreatorIdAndStatusAndExpiresAtAfter(
                any(), any(), any(), any());
    }

    @Test
    @DisplayName("Leitura do capítulo expõe os blocos e o tipo editorial de light novel")
    void shouldExposeBlocksAndChapterTypeOnRead() {
        UserEntity owner = new UserEntity();
        owner.setId(UUID.randomUUID());
        author.setUser(owner);

        ChapterEntity prologue = chapter(0, LocalDateTime.now().minusDays(1));
        prologue.setFormat(ChapterFormat.PROSE);
        prologue.setChapterType(ChapterType.PROLOGUE);
        prologue.setBlocksJson("{\"version\":1,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"Prólogo\"}}]}");
        prologue.setContentText("Prólogo");

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 0)).thenReturn(Optional.of(prologue));

        var response = chapterService.readChapter("cronicas-de-cyberpunk", 0, owner.getId());

        assertEquals(ChapterType.PROLOGUE, response.chapterType());
        assertEquals(prologue.getBlocksJson(), response.blocksJson());
        assertEquals("Prólogo", response.content());
    }

    @Test
    @DisplayName("Abrir o capítulo não conta visualização; quem conta é a primeira página lida")
    void shouldNotCountViewWhenChapterIsOpened() {
        ChapterEntity released = chapter(8, LocalDateTime.now().minusDays(1));
        released.setViews(3L);
        work.setTotalViews(10L);

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 8)).thenReturn(Optional.of(released));

        chapterService.readChapter("cronicas-de-cyberpunk", 8, null);

        assertEquals(3L, released.getViews());
        assertEquals(10L, work.getTotalViews());
        verify(chapterRepository, never()).save(released);
        verify(workRepository, never()).save(work);
    }

    @Test
    @DisplayName("Autor exclui o próprio capítulo decrementando curtidas E visualizações da obra")
    void shouldDeleteChapterAndUpdateWorkCounterAndViews() {
        ChapterEntity scheduled = chapter(3, LocalDateTime.now().plusDays(2));
        scheduled.setLikes(7L);
        scheduled.setViews(42L);
        work.setTotalChapters(4);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 3)).thenReturn(Optional.of(scheduled));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(3L);

        chapterService.deleteChapter(creatorId, workId, 3);

        verify(chapterRepository).delete(scheduled);
        assertEquals(3, work.getTotalChapters());
        verify(workRepository).saveAndFlush(work);
        verify(workRepository).decrementTotalLikesBy(workId, 7L);
        verify(workRepository).decrementTotalViewsBy(workId, 42L);
    }

    @Test
    @DisplayName("Capitulo de outro autor não pode ser excluído")
    void shouldDenyChapterDeletionByNonAuthor() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(AccessDeniedException.class, () ->
                chapterService.deleteChapter(UUID.randomUUID(), workId, 1)
        );
        verify(chapterRepository, never()).delete(any());
    }

    @Test
    @DisplayName("Notas do autor são sanitizadas, blank vira null, retornadas na leitura e isoladas da contagem editorial")
    void shouldSanitizeAndIsolateAuthorNotes() {
        work.setFormat(com.manganetworking.domain.enums.WorkFormat.LIGHT_NOVEL);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> {
            ChapterEntity saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        // 900 chars no corpo + 500 chars em cada nota => ainda deve falhar o mínimo de 1000 do capítulo regular!
        CreateChapterRequestDto tooShortWithNotes = new CreateChapterRequestDto(
                1, "Cap 1", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.REGULAR,
                "a".repeat(900), null,
                "n".repeat(500), "n".repeat(500)
        );
        assertThrows(IllegalArgumentException.class,
                () -> chapterService.createChapter(creatorId, workId, tooShortWithNotes));

        // 30.000 chars no corpo + notas => deve passar pois notas não somam no teto de 30.000!
        CreateChapterRequestDto validWithNotes = new CreateChapterRequestDto(
                1, "Cap 1", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.REGULAR,
                "a".repeat(30_000), null,
                "<script>alert(1)</script><b>Obrigado por ler!</b>",
                "   <script>x</script>   "
        );

        chapterService.createChapter(creatorId, workId, validWithNotes);

        var captor = org.mockito.ArgumentCaptor.forClass(ChapterEntity.class);
        verify(chapterRepository).save(captor.capture());
        ChapterEntity saved = captor.getValue();
        assertEquals("Obrigado por ler!", saved.getAuthorNoteTop());
        assertNull(saved.getAuthorNoteBottom());

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(saved));
        saved.setAuthorNoteBottom("Até o próximo capítulo!");

        var readDto = chapterService.readChapter("cronicas-de-cyberpunk", 1, null);
        assertEquals("Obrigado por ler!", readDto.authorNoteTop());
        assertEquals("Até o próximo capítulo!", readDto.authorNoteBottom());
    }

    @Test
    @DisplayName("FRONTISPIECE aceita blocksJson com ilustração e 0 texto, e rejeita texto legado")
    void shouldValidateFrontispieceInService() {
        work.setFormat(com.manganetworking.domain.enums.WorkFormat.LIGHT_NOVEL);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(invocation -> {
            ChapterEntity saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        CreateChapterRequestDto legacyFrontispiece = new CreateChapterRequestDto(
                1, "Abertura", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.FRONTISPIECE,
                "Texto legado", null, null, null
        );
        assertThrows(IllegalArgumentException.class,
                () -> chapterService.createChapter(creatorId, workId, legacyFrontispiece));

        String validBlocks = "{\"version\":2,\"blocks\":[{\"type\":\"illustration\",\"content\":{\"fileId\":\"front-1.png\",\"altText\":\"<b>Capa</b>\",\"width\":100,\"height\":100}}]}";
        CreateChapterRequestDto validFrontispiece = new CreateChapterRequestDto(
                1, "Abertura", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.FRONTISPIECE,
                null, validBlocks, null, null
        );

        assertDoesNotThrow(() -> chapterService.createChapter(creatorId, workId, validFrontispiece));
        var captor = org.mockito.ArgumentCaptor.forClass(ChapterEntity.class);
        verify(chapterRepository).save(captor.capture());
        assertEquals(ChapterType.FRONTISPIECE, captor.getValue().getChapterType());
        assertFalse(captor.getValue().getBlocksJson().contains("<b>"));
    }

    @Test
    @DisplayName("Deve bloquear criação de capítulo quando volume de Light Novel ultrapassar 18 ilustrações")
    void shouldBlockChapterCreationOn19thIllustrationInVolume() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);

        var volume1 = new com.manganetworking.domain.relational.VolumeEntity();
        volume1.setId(UUID.randomUUID());
        volume1.setWork(work);
        volume1.setVolumeNumber(1);
        volume1.setStatus(com.manganetworking.domain.enums.VolumeStatus.IN_PROGRESS);

        ChapterEntity c1 = new ChapterEntity();
        c1.setId(UUID.randomUUID());
        c1.setBlocksJson(blocksWithIllustrations(6));
        ChapterEntity c2 = new ChapterEntity();
        c2.setId(UUID.randomUUID());
        c2.setBlocksJson(blocksWithIllustrations(6));
        ChapterEntity c3 = new ChapterEntity();
        c3.setId(UUID.randomUUID());
        c3.setBlocksJson(blocksWithIllustrations(6));

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 4)).thenReturn(Optional.empty());
        when(volumeRepository.findFirstByWorkIdAndStatusOrderByVolumeNumberDesc(workId, com.manganetworking.domain.enums.VolumeStatus.IN_PROGRESS))
                .thenReturn(Optional.of(volume1));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(volume1.getId()))
                .thenReturn(List.of(c1, c2, c3)); // 18 ilustrações no volume

        String nineteenthBlocks = blocksWithIllustrations(1);
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                4, "Abertura Extra", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.FRONTISPIECE,
                null, nineteenthBlocks, null, null
        );

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                () -> chapterService.createChapter(creatorId, workId, dto));
        assertTrue(ex.getMessage().contains("18"));
        verify(chapterRepository, never()).save(any());
    }

    private String blocksWithIllustrations(int count) {
        StringBuilder blocks = new StringBuilder();
        for (int i = 0; i < count; i++) {
            if (i > 0) blocks.append(",");
            blocks.append("{\"type\":\"illustration\",\"content\":{\"fileId\":\"/api/storage/")
                  .append(UUID.randomUUID())
                  .append(".png\",\"altText\":\"Ilustração\",\"width\":100,\"height\":100}}");
        }
        return "{\"version\":2,\"blocks\":[" + blocks + "]}";
    }

    @Test
    @DisplayName("Capítulo PRIVATE em prosa permite rascunho curto com XSS sanitizado, sem inflar totalChapters nem notificar")
    void shouldCreatePrivateShortProseDraftWithoutUpdatingCountersOrNotifying() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        work.setStatus(WorkStatus.DRAFT);
        work.setTotalChapters(0);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> {
            ChapterEntity saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        String shortBlocks = "{\"version\":2,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"<script>alert(1)</script>Rascunho curto para beta\"}}]}";
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Rascunho Beta", null, List.of(), LocalDateTime.now().minusMinutes(5),
                ChapterFormat.PROSE, ChapterType.REGULAR, null, shortBlocks,
                null, null, null, ChapterVisibility.PRIVATE
        );

        ChapterSummaryDto summary = chapterService.createChapter(creatorId, workId, dto);

        assertEquals(ChapterVisibility.PRIVATE, summary.visibility());
        assertEquals(0, work.getTotalChapters());
        assertEquals(WorkStatus.DRAFT, work.getStatus());
        verify(eventPublisher, never()).publishEvent(any());
        verify(notificationService, never()).notifyNewChapter(any());

        ArgumentCaptor<ChapterEntity> captor = ArgumentCaptor.forClass(ChapterEntity.class);
        verify(chapterRepository).save(captor.capture());
        assertFalse(captor.getValue().getBlocksJson().contains("<script>"));
        assertEquals(ChapterVisibility.PRIVATE, captor.getValue().getVisibility());
    }

    @Test
    @DisplayName("Capítulo PRIVATE rejeita bloco vazio após sanitização")
    void shouldRejectPrivateDraftWithEmptyBlockAfterSanitization() {
        String emptyAfterSanitization = "{\"version\":2,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"<script>alert(1)</script>   \"}}]}";
        CreateChapterRequestDto dto = new CreateChapterRequestDto(
                1, "Vazio", null, List.of(), LocalDateTime.now(),
                ChapterFormat.PROSE, ChapterType.REGULAR, null, emptyAfterSanitization,
                null, null, null, ChapterVisibility.PRIVATE
        );

        assertThrows(IllegalArgumentException.class, () -> chapterService.createChapter(creatorId, workId, dto));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Promover PRIVATE -> PUBLISHED falha se não atingir política editorial completa (ProseEditorialPolicy/ChapterBlocksPolicy)")
    void shouldRejectPromotionToPublishedWhenEditorialPolicyFails() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        work.setStatus(WorkStatus.DRAFT);

        ChapterEntity draft = chapter(1, LocalDateTime.now());
        draft.setFormat(ChapterFormat.PROSE);
        draft.setChapterType(ChapterType.REGULAR);
        draft.setVisibility(ChapterVisibility.PRIVATE);
        draft.setBlocksJson("{\"version\":2,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"Texto curto demais\"}}]}");
        draft.setContentText("Texto curto demais");

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(draft));

        assertThrows(IllegalArgumentException.class, () ->
                chapterService.updateChapterVisibility(creatorId, workId, 1, ChapterVisibility.PUBLISHED));

        assertEquals(ChapterVisibility.PRIVATE, draft.getVisibility());
        verify(chapterRepository, never()).save(any());
        verify(notificationService, never()).notifyNewChapter(any());

        // Também deve rejeitar via PUT updateChapter ao tentar promover sem cumprir mínimo
        UpdateChapterRequestDto updateDto = new UpdateChapterRequestDto(
                "Capítulo 1", null, List.of(), null, ChapterFormat.PROSE, ChapterType.REGULAR,
                LocalDateTime.now(), null, null, null, ChapterVisibility.PUBLISHED
        );
        assertThrows(IllegalArgumentException.class, () ->
                chapterService.updateChapter(creatorId, workId, 1, updateDto));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Servidor revalida o mínimo pelo tipo: PROLOGUE #0 aceita 350 chars, REGULAR #1 com o mesmo texto é rejeitado")
    void shouldValidateChapterMinimumByTypeOnCreate() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        work.setStatus(WorkStatus.DRAFT);
        work.setTotalChapters(0);

        String blocks350 = "{\"version\":1,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\""
                + "x".repeat(350) + "\"}}]}";

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 0)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> {
            ChapterEntity saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        ChapterSummaryDto prologue = chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(
                        0, "Prólogo", null, List.of(), LocalDateTime.now(),
                        ChapterFormat.PROSE, ChapterType.PROLOGUE, null, blocks350,
                        null, null, null, ChapterVisibility.PUBLISHED
                ));

        assertEquals(ChapterType.PROLOGUE, prologue.chapterType());
        assertEquals(0, prologue.chapterNumber());

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                chapterService.createChapter(creatorId, workId, new CreateChapterRequestDto(
                        1, "Capítulo 1", null, List.of(), LocalDateTime.now(),
                        ChapterFormat.PROSE, ChapterType.REGULAR, null, blocks350,
                        null, null, null, ChapterVisibility.PUBLISHED
                )));
        assertTrue(ex.getMessage().contains("pelo menos 1000"));
        verify(chapterRepository, times(1)).save(any(ChapterEntity.class));
    }

    @Test
    @DisplayName("Edição de mangá/prosa preserva PRIVATE explícito ou omitido, sem publicação nem notificação")
    void shouldKeepPrivateChapterOnOrdinaryEdit() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        String blocks = "{\"version\":2,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"Rascunho privado ainda curto\"}}]}";

        for (ChapterFormat format : ChapterFormat.values()) {
            work.setFormat(format == ChapterFormat.PROSE ? WorkFormat.LIGHT_NOVEL : WorkFormat.MANGA);
            for (boolean explicitVisibility : List.of(true, false)) {
                work.setStatus(WorkStatus.DRAFT);
                ChapterEntity privateChapter = chapter(1, LocalDateTime.now());
                privateChapter.setFormat(format);
                privateChapter.setChapterType(ChapterType.REGULAR);
                privateChapter.setVisibility(ChapterVisibility.PRIVATE);
                when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1))
                        .thenReturn(Optional.of(privateChapter));
                UpdateChapterRequestDto dto = new UpdateChapterRequestDto(
                        "Revisão privada", null,
                        format == ChapterFormat.PROSE ? List.of() : List.of("/api/storage/11111111-1111-1111-1111-111111111111.jpg"),
                        null, format, ChapterType.REGULAR, LocalDateTime.now(),
                        format == ChapterFormat.PROSE ? blocks : null, null, null,
                        explicitVisibility ? ChapterVisibility.PRIVATE : null);

                ChapterSummaryDto result = chapterService.updateChapter(creatorId, workId, 1, dto);

                assertEquals(ChapterVisibility.PRIVATE, result.visibility());
                assertEquals(ChapterVisibility.PRIVATE, privateChapter.getVisibility());
                assertEquals(WorkStatus.DRAFT, work.getStatus());
                assertEquals(0, work.getTotalChapters());
            }
        }
        verifyNoInteractions(notificationService, eventPublisher);
    }

    @Test
    @DisplayName("Outro autor não pode editar nem publicar capítulo privado")
    void shouldRejectChapterUpdateFromAnotherAuthor() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        UpdateChapterRequestDto dto = new UpdateChapterRequestDto(
                "Publicação indevida", null, List.of(), null, ChapterFormat.PROSE,
                ChapterType.REGULAR, LocalDateTime.now(), null, null, null, ChapterVisibility.PUBLISHED);

        assertThrows(AccessDeniedException.class,
                () -> chapterService.updateChapter(UUID.randomUUID(), workId, 1, dto));

        verify(workRepository, never()).save(any());
        verifyNoInteractions(chapterRepository, notificationService, eventPublisher);
    }

    @Test
    @DisplayName("Promover PRIVATE -> PUBLISHED válido atualiza totalChapters, promove obra DRAFT->ONGOING, sincroniza feed e notifica")
    void shouldPromotePrivateToPublishedWhenValid() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        work.setStatus(WorkStatus.DRAFT);
        work.setTotalChapters(0);

        String validText = "Narrativa completa ".repeat(80);
        ChapterEntity draft = chapter(1, LocalDateTime.now());
        draft.setFormat(ChapterFormat.PROSE);
        draft.setChapterType(ChapterType.REGULAR);
        draft.setVisibility(ChapterVisibility.PRIVATE);
        draft.setBlocksJson("{\"version\":2,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\"" + validText + "\"}}]}");
        draft.setContentText(validText);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(draft));
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(1L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        ChapterSummaryDto result = chapterService.updateChapterVisibility(creatorId, workId, 1, ChapterVisibility.PUBLISHED);

        assertEquals(ChapterVisibility.PUBLISHED, result.visibility());
        assertEquals(ChapterVisibility.PUBLISHED, draft.getVisibility());
        assertEquals(1, work.getTotalChapters());
        assertEquals(WorkStatus.ONGOING, work.getStatus());
        verify(eventPublisher).publishEvent(new WorkFeedSyncEvent(workId, "publicação de capítulo"));
        verify(notificationService).notifyNewChapter(draft);
    }

    @Test
    @DisplayName("readChapter retorna 404 para leitor comum em capítulo PRIVATE (mesmo com publicReleaseAt futuro), mas autor lê normalmente")
    void shouldHidePrivateChapterFromReadersWith404WhileAllowingAuthor() {
        UserEntity owner = new UserEntity();
        owner.setId(UUID.randomUUID());
        author.setUser(owner);

        ChapterEntity privateCap = chapter(2, LocalDateTime.now().plusDays(5));
        privateCap.setVisibility(ChapterVisibility.PRIVATE);

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 2)).thenReturn(Optional.of(privateCap));

        // Visitante anônimo e outro usuário recebem 404 (nunca 403 Early Access!)
        assertThrows(ResourceNotFoundException.class, () ->
                chapterService.readChapter("cronicas-de-cyberpunk", 2, null));
        assertThrows(ResourceNotFoundException.class, () ->
                chapterService.readChapter("cronicas-de-cyberpunk", 2, UUID.randomUUID()));

        // Autor lê normalmente
        var authorResponse = chapterService.readChapter("cronicas-de-cyberpunk", 2, owner.getId());
        assertEquals(2, authorResponse.chapterNumber());
        assertEquals(ChapterVisibility.PRIVATE, authorResponse.visibility());
    }

    @Test
    @DisplayName("ONE_SHOT: aceita capítulo único ONESHOT_CHAPTER (15 páginas), bloqueia 2º capítulo e bloqueia outros tipos")
    void shouldEnforceOneShotChapterRules() {
        work.setPublicationType(com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkId(workId)).thenReturn(0L);
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        List<String> fifteenPages = java.util.Collections.nCopies(15, "p.png");

        // Tipo REGULAR em obra ONE_SHOT é rejeitado
        assertThrows(IllegalArgumentException.class, () -> chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(1, "Cap 1", null, fifteenPages, LocalDateTime.now(),
                        ChapterFormat.IMAGE_PAGES, ChapterType.REGULAR, null, null)));

        // Tipo ONESHOT_CHAPTER com 15 páginas funciona
        ChapterSummaryDto created = chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(1, "One-Shot", null, fifteenPages, LocalDateTime.now(),
                        ChapterFormat.IMAGE_PAGES, ChapterType.ONESHOT_CHAPTER, null, null));
        assertEquals(ChapterType.ONESHOT_CHAPTER, created.chapterType());

        // 2º capítulo em obra ONE_SHOT é bloqueado
        when(chapterRepository.countByWorkId(workId)).thenReturn(1L);
        IllegalArgumentException secondEx = assertThrows(IllegalArgumentException.class, () ->
                chapterService.createChapter(creatorId, workId,
                        new CreateChapterRequestDto(2, "Segundo", null, fifteenPages, LocalDateTime.now(),
                                ChapterFormat.IMAGE_PAGES, ChapterType.ONESHOT_CHAPTER, null, null)));
        assertTrue(secondEx.getMessage().contains("One-Shot"));
    }

    @Test
    @DisplayName("SERIALIZED: bloqueia tipo ONESHOT_CHAPTER em obra seriada")
    void shouldBlockOneshotChapterInSerializedWork() {
        work.setPublicationType(com.manganetworking.domain.enums.WorkPublicationType.SERIALIZED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        List<String> fifteenPages = java.util.Collections.nCopies(15, "p.png");
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                chapterService.createChapter(creatorId, workId,
                        new CreateChapterRequestDto(1, "One-Shot indevido", null, fifteenPages, LocalDateTime.now(),
                                ChapterFormat.IMAGE_PAGES, ChapterType.ONESHOT_CHAPTER, null, null)));
        assertTrue(ex.getMessage().contains("ONESHOT_CHAPTER"));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mangá PRIVATE permite 2 páginas, mas promoção PRIVATE -> PUBLISHED exige mínimo do tipo (14 para REGULAR)")
    void shouldEnforceMangaMinimumPagesOnPromotionFromPrivateToPublished() throws Exception {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        // Criação PRIVATE com 2 páginas é permitida
        ChapterSummaryDto privateDraft = chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(1, "Rascunho Mangá", null, List.of("p1.png", "p2.png"), LocalDateTime.now(),
                        ChapterFormat.IMAGE_PAGES, ChapterType.REGULAR, null, null,
                        null, null, null, ChapterVisibility.PRIVATE));
        assertEquals(ChapterVisibility.PRIVATE, privateDraft.visibility());

        // Promoção PRIVATE -> PUBLISHED com apenas 2 páginas falha
        ChapterEntity storedShort = chapter(1, LocalDateTime.now());
        storedShort.setFormat(ChapterFormat.IMAGE_PAGES);
        storedShort.setChapterType(ChapterType.REGULAR);
        storedShort.setVisibility(ChapterVisibility.PRIVATE);
        storedShort.setPagesJson("[\"p1.png\",\"p2.png\"]");
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.of(storedShort));

        assertThrows(IllegalArgumentException.class, () ->
                chapterService.updateChapterVisibility(creatorId, workId, 1, ChapterVisibility.PUBLISHED));

        // Promoção PRIVATE -> PUBLISHED com 14 páginas passa
        String fourteenJson = "[\"" + String.join("\",\"", java.util.Collections.nCopies(14, "p.png")) + "\"]";
        storedShort.setPagesJson(fourteenJson);
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(1L);

        ChapterSummaryDto promoted = chapterService.updateChapterVisibility(creatorId, workId, 1, ChapterVisibility.PUBLISHED);
        assertEquals(ChapterVisibility.PUBLISHED, promoted.visibility());
    }

    @Test
    @DisplayName("ONE_SHOT: publicar capítulo mantém volume == null e nunca cria Volume 1 automático")
    void shouldKeepVolumeNullAndNeverCreateAutoVolumeForOneShotWork() {
        work.setPublicationType(com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkId(workId)).thenReturn(0L);
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        List<String> fifteenPages = java.util.Collections.nCopies(15, "p.png");
        ChapterSummaryDto created = chapterService.createChapter(creatorId, workId,
                new CreateChapterRequestDto(1, "One-Shot", null, fifteenPages, LocalDateTime.now(),
                        ChapterFormat.IMAGE_PAGES, ChapterType.ONESHOT_CHAPTER, null, null));

        assertNull(created.volumeId());
        verify(volumeRepository, never()).save(any());
        verify(volumeRepository, never()).findFirstByWorkIdAndStatusOrderByVolumeNumberDesc(any(), any());
    }

    @Test
    @DisplayName("ONE_SHOT: enviar volumeId ao criar capítulo lança IllegalArgumentException")
    void shouldRejectVolumeIdWhenCreatingChapterInOneShotWork() {
        work.setPublicationType(com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkId(workId)).thenReturn(0L);
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 1)).thenReturn(Optional.empty());

        List<String> fifteenPages = java.util.Collections.nCopies(15, "p.png");
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                chapterService.createChapter(creatorId, workId,
                        new CreateChapterRequestDto(1, "One-Shot", null, fifteenPages, LocalDateTime.now(),
                                ChapterFormat.IMAGE_PAGES, ChapterType.ONESHOT_CHAPTER, null, null,
                                null, null, UUID.randomUUID(), ChapterVisibility.PUBLISHED)));

        assertTrue(ex.getMessage().contains("One-Shot"));
        verify(chapterRepository, never()).save(any());
    }

    @Test
    @DisplayName("Mangá: bloqueia criação de capítulo quando volume excede 250 páginas")
    void shouldRejectMangaChapterWhenVolumeExceeds250Pages() {
        com.manganetworking.domain.relational.VolumeEntity vol = new com.manganetworking.domain.relational.VolumeEntity();
        vol.setId(UUID.randomUUID());
        vol.setWork(work);
        vol.setVolumeNumber(1);

        ChapterEntity existing = chapter(1, LocalDateTime.now());
        String pages235 = "[\"" + String.join("\",\"", java.util.Collections.nCopies(235, "p.png")) + "\"]";
        existing.setPagesJson(pages235);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.findByWorkIdAndChapterNumber(workId, 2)).thenReturn(Optional.empty());
        when(volumeRepository.findByIdAndWorkId(vol.getId(), workId)).thenReturn(Optional.of(vol));
        when(chapterRepository.findAllByVolumeIdOrderByChapterNumberAsc(vol.getId())).thenReturn(List.of(existing));

        List<String> sixteenPages = java.util.Collections.nCopies(16, "p.png");
        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () ->
                chapterService.createChapter(creatorId, workId,
                        new CreateChapterRequestDto(2, "Cap 2", null, sixteenPages, LocalDateTime.now(),
                                ChapterFormat.IMAGE_PAGES, ChapterType.REGULAR, null, null,
                                null, null, vol.getId(), ChapterVisibility.PUBLISHED)));

        assertTrue(ex.getMessage().contains("250"));
        verify(chapterRepository, never()).save(any());
    }
}
