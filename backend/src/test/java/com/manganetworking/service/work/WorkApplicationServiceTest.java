package com.manganetworking.service.work;

import com.manganetworking.config.exception.AccessDeniedException;
import com.manganetworking.config.exception.ResourceNotFoundException;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.domain.enums.Genre;
import com.manganetworking.domain.enums.VolumeStatus;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.WorkPublicationType;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.relational.ChapterEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.VolumeEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterRepository;
import com.manganetworking.repository.jpa.CreatorRepository;
import com.manganetworking.repository.jpa.VolumeRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.feed.event.WorkFeedSyncEvent;
import com.manganetworking.service.session.SessionService;
import com.manganetworking.service.storage.FilePolicyException;
import com.manganetworking.service.work.dto.ChapterSummaryDto;
import com.manganetworking.service.work.dto.CreateWorkRequestDto;
import com.manganetworking.service.work.dto.UpdateWorkRequestDto;
import com.manganetworking.service.work.dto.WorkDetailsResponseDto;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WorkApplicationServiceTest {

    @Mock
    private WorkRepository workRepository;

    @Mock
    private ChapterRepository chapterRepository;

    @Mock
    private CreatorRepository creatorRepository;

    @Mock
    private VolumeRepository volumeRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    private WorkApplicationService workService;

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
        work.setStatus(WorkStatus.ONGOING);

        workService = new WorkApplicationService(
                workRepository, chapterRepository, creatorRepository, volumeRepository,
                eventPublisher, new WorkAccessGuard(workRepository), mock(ChapterContentSupport.class));
    }

    @Test
    @DisplayName("Deve criar obra com sucesso com status DRAFT se declaração de autoria original for verdadeira")
    void shouldCreateWorkWithOriginalAuthorDeclaration() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));
        when(workRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(i -> i.getArgument(0));

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Nova Obra Original",
                "Original",
                "Sinopse rica de mangá.",
                "/api/storage/11111111-1111-1111-1111-111111111111.jpg",
                null,
                List.of(Genre.ACAO, Genre.FANTASIA),
                true
        );

        WorkDetailsResponseDto created = workService.createWork(creatorId, dto);

        assertNotNull(created);
        assertEquals("Nova Obra Original", created.title());
        assertEquals(WorkStatus.DRAFT.name(), created.status());

        ArgumentCaptor<WorkEntity> workCaptor = ArgumentCaptor.forClass(WorkEntity.class);
        verify(workRepository).save(workCaptor.capture());
        assertEquals(WorkStatus.DRAFT, workCaptor.getValue().getStatus());
    }

    @Test
    @DisplayName("Publica evento de sincronização do feed ao criar a obra (tratado fora da transação, em AFTER_COMMIT)")
    void shouldPublishFeedSyncEventAfterCreate() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));
        when(workRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> {
            WorkEntity saved = invocation.getArgument(0);
            saved.setId(workId);
            return saved;
        });

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Obra com sync por evento",
                "Original",
                "Sinopse rica de mangá.",
                "/api/storage/11111111-1111-1111-1111-111111111111.jpg",
                null,
                List.of(Genre.ACAO),
                true
        );

        WorkDetailsResponseDto created = workService.createWork(creatorId, dto);

        assertNotNull(created);
        verify(eventPublisher).publishEvent(new WorkFeedSyncEvent(workId, "cadastro"));
    }

    @Test
    @DisplayName("Autor pode definir apenas status editoriais permitidos")
    void shouldRejectReservedAndUnknownWorkStatusesFromAuthor() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        for (String status : List.of("SUSPENDED", "ARCHIVED_LGPD", "INVALID")) {
            UpdateWorkRequestDto dto = new UpdateWorkRequestDto(
                    "Título atualizado", "Sinopse válida com mais de cem caracteres para passar a validação do serviço.",
                    "/api/storage/11111111-1111-1111-1111-111111111111.jpg", null, null, null, status);

            assertThrows(IllegalArgumentException.class, () -> workService.updateWork(creatorId, workId, dto), status);
        }

        verify(workRepository, never()).save(any(WorkEntity.class));
        assertThrows(IllegalArgumentException.class, () -> WorkStatus.fromString("INVALID"));
    }

    @Test
    @DisplayName("Autor pode definir estados editoriais permitidos")
    void shouldAllowEditorialWorkStatusesFromAuthor() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        for (String status : List.of("DRAFT", "ONGOING", "COMPLETED")) {
            UpdateWorkRequestDto dto = new UpdateWorkRequestDto(
                    "Título atualizado", "Sinopse válida com mais de cem caracteres para passar a validação do serviço.",
                    "/api/storage/11111111-1111-1111-1111-111111111111.jpg", null, null, null, status);

            workService.updateWork(creatorId, workId, dto);
            assertEquals(WorkStatus.valueOf(status), work.getStatus());
        }
    }

    @Test
    @DisplayName("Autor não pode retirar suspensão pela edição comum, sem mutação ou evento")
    void shouldRejectAuthorStatusChangesFromSuspendedWork() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        lenient().when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        for (String status : List.of("DRAFT", "ONGOING", "COMPLETED")) {
            work.setStatus(WorkStatus.SUSPENDED);
            String originalTitle = work.getTitle();
            UpdateWorkRequestDto dto = editorialUpdate(status);

            assertThrows(AccessDeniedException.class,
                    () -> workService.updateWork(creatorId, workId, dto), status);

            assertEquals(WorkStatus.SUSPENDED, work.getStatus());
            assertEquals(originalTitle, work.getTitle());
        }
        verify(workRepository, never()).save(any(WorkEntity.class));
        verifyNoInteractions(eventPublisher);
    }

    @Test
    @DisplayName("Autor pode corrigir metadados sem alterar a suspensão")
    void shouldAllowMetadataCorrectionWhileKeepingSuspension() {
        work.setStatus(WorkStatus.SUSPENDED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));

        WorkDetailsResponseDto result = workService.updateWork(creatorId, workId, editorialUpdate(null));

        assertEquals(WorkStatus.SUSPENDED.name(), result.status());
        assertEquals("Título atualizado", result.title());
    }

    @Test
    @DisplayName("Obra arquivada por LGPD não aceita edição, com ou sem novo estado")
    void shouldRejectAnyAuthorUpdateOnLgpdArchivedWork() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        lenient().when(workRepository.save(any(WorkEntity.class))).thenAnswer(invocation -> invocation.getArgument(0));
        work.setStatus(WorkStatus.ARCHIVED_LGPD);
        String originalTitle = work.getTitle();

        assertThrows(AccessDeniedException.class,
                () -> workService.updateWork(creatorId, workId, editorialUpdate(null)));
        for (String status : List.of("DRAFT", "ONGOING", "COMPLETED")) {
            assertThrows(AccessDeniedException.class,
                    () -> workService.updateWork(creatorId, workId, editorialUpdate(status)), status);
        }

        assertEquals(WorkStatus.ARCHIVED_LGPD, work.getStatus());
        assertEquals(originalTitle, work.getTitle());
        verify(workRepository, never()).save(any(WorkEntity.class));
        verifyNoInteractions(eventPublisher);
    }

    private UpdateWorkRequestDto editorialUpdate(String status) {
        return new UpdateWorkRequestDto(
                "Título atualizado", "Sinopse válida com mais de cem caracteres para passar a validação do serviço.",
                "/api/storage/11111111-1111-1111-1111-111111111111.jpg", null, null, null, status);
    }

    @Test
    @DisplayName("Obra suspensa cautelarmente não é exposta no detalhe para visitante → 403")
    void shouldHideSuspendedWorkFromPublicDetail() {
        work.setStatus(WorkStatus.SUSPENDED);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));

        assertThrows(AccessDeniedException.class, () ->
                workService.getWorkBySlug("cronicas-de-cyberpunk", null));
    }

    @Test
    @DisplayName("Detalhe público lista o capítulo PROGRAMADO (o leitor vê que vem mais)")
    void shouldListScheduledChapterForPublicViewer() {
        ChapterEntity released = chapter(1, LocalDateTime.now().minusMinutes(1));
        ChapterEntity scheduled = chapter(2, LocalDateTime.now().plusDays(1));
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId))
                .thenReturn(List.of(scheduled, released));

        WorkDetailsResponseDto response = workService.getWorkBySlug("cronicas-de-cyberpunk", null);

        assertEquals(List.of(2, 1), response.chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
        assertTrue(response.chapters().stream()
                .filter(c -> c.chapterNumber() == 2)
                .allMatch(ChapterSummaryDto::isEarlyAccess));
    }

    @Test
    @DisplayName("Obras arquivadas por exclusão LGPD não podem mais ser consultadas")
    void shouldHideLgpdArchivedWork() {
        work.setStatus(WorkStatus.ARCHIVED_LGPD);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));

        assertThrows(ResourceNotFoundException.class, () ->
                workService.getWorkBySlug("cronicas-de-cyberpunk", null));
        verifyNoInteractions(chapterRepository);
    }

    @Test
    @DisplayName("createWork rejeita capa com URL externa ou fora do padrão do storage")
    void shouldRejectInvalidCoverUrlOnCreateWork() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Nova Obra",
                "Original",
                "Sinopse",
                "https://malicious.com/fake.jpg",
                null,
                List.of(Genre.ACAO),
                true
        );

        assertThrows(FilePolicyException.class, () ->
                workService.createWork(creatorId, dto));
    }

    @Test
    @DisplayName("Obra em DRAFT não é exposta para visitante anônimo → 404")
    void shouldHideDraftWorkFromAnonymousViewer() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));

        assertThrows(ResourceNotFoundException.class, () ->
                workService.getWorkBySlug("cronicas-de-cyberpunk", null));
        verifyNoInteractions(chapterRepository);
    }

    @Test
    @DisplayName("Obra em DRAFT não é exposta para leitor/usuário que não seja o autor nem moderador → 404")
    void shouldHideDraftWorkFromOtherUser() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));

        SessionService.UserSession readerSession = new SessionService.UserSession(
                "sid-reader", UUID.randomUUID(), "leitor@manganetworking.com", "Leitor",
                false, false, UUID.randomUUID(), "outro_autor", Instant.now().plusSeconds(3600)
        );
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(readerSession, null, Collections.emptyList())
        );
        try {
            assertThrows(ResourceNotFoundException.class, () ->
                    workService.getWorkBySlug("cronicas-de-cyberpunk", null));
            verifyNoInteractions(chapterRepository);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    @DisplayName("Obra em DRAFT é acessível pelo autor criador da obra")
    void shouldAllowAuthorToViewDraftWork() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId)).thenReturn(Collections.emptyList());

        SessionService.UserSession authorSession = new SessionService.UserSession(
                "sid-author", UUID.randomUUID(), "autor@manganetworking.com", "Autor",
                true, false, creatorId, "autor_independente", Instant.now().plusSeconds(3600)
        );
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(authorSession, null, Collections.emptyList())
        );
        try {
            WorkDetailsResponseDto response = workService.getWorkBySlug("cronicas-de-cyberpunk", null);
            assertNotNull(response);
            assertEquals("Crônicas de Cyberpunk", response.title());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    @DisplayName("Obra em DRAFT é acessível por moderador")
    void shouldAllowModeratorToViewDraftWork() {
        work.setStatus(WorkStatus.DRAFT);
        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId)).thenReturn(Collections.emptyList());

        SessionService.UserSession modSession = new SessionService.UserSession(
                "sid-mod", UUID.randomUUID(), "mod@manganetworking.com", "Moderador",
                false, true, null, null, Instant.now().plusSeconds(3600)
        );
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(modSession, null, Collections.emptyList())
        );
        try {
            WorkDetailsResponseDto response = workService.getWorkBySlug("cronicas-de-cyberpunk", null);
            assertNotNull(response);
            assertEquals("Crônicas de Cyberpunk", response.title());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    @DisplayName("Deve criar Volume 1 (IN_PROGRESS) automaticamente ao cadastrar obra")
    void shouldAutoCreateVolume1OnCreateWork() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));
        when(workRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(i -> {
            WorkEntity w = i.getArgument(0);
            w.setId(UUID.randomUUID());
            return w;
        });
        when(volumeRepository.save(any(com.manganetworking.domain.relational.VolumeEntity.class))).thenAnswer(i -> {
            var v = i.getArgument(0, com.manganetworking.domain.relational.VolumeEntity.class);
            v.setId(UUID.randomUUID());
            return v;
        });

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Novel Nova",
                null,
                "Uma sinopse válida para light novel.",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.FANTASIA),
                true,
                com.manganetworking.domain.enums.WorkFormat.LIGHT_NOVEL
        );

        WorkDetailsResponseDto response = workService.createWork(creatorId, dto);

        assertNotNull(response.volumes());
        assertEquals(1, response.volumes().size());
        assertEquals(1, response.volumes().get(0).volumeNumber());
        assertEquals(com.manganetworking.domain.enums.VolumeStatus.IN_PROGRESS, response.volumes().get(0).status());
        verify(volumeRepository).save(any(com.manganetworking.domain.relational.VolumeEntity.class));
    }

    @Test
    @DisplayName("getWorkBySlug oculta capítulos PRIVATE para leitor comum, mas exibe para o autor")
    void shouldHidePrivateChaptersFromPublicAndExposeToAuthorInWorkDetail() {
        com.manganetworking.domain.relational.UserEntity ownerUser = new com.manganetworking.domain.relational.UserEntity();
        UUID ownerUserId = UUID.randomUUID();
        ownerUser.setId(ownerUserId);
        author.setUser(ownerUser);

        var volume = new com.manganetworking.domain.relational.VolumeEntity();
        volume.setId(UUID.randomUUID());
        volume.setWork(work);
        volume.setVolumeNumber(1);
        volume.setTitle("Volume 1");
        volume.setStatus(com.manganetworking.domain.enums.VolumeStatus.IN_PROGRESS);

        ChapterEntity publishedCap = chapter(1, LocalDateTime.now().minusHours(2));
        publishedCap.setVisibility(ChapterVisibility.PUBLISHED);
        publishedCap.setVolume(volume);

        ChapterEntity privateCap = chapter(2, LocalDateTime.now().minusMinutes(10));
        privateCap.setVisibility(ChapterVisibility.PRIVATE);
        privateCap.setVolume(volume);

        work.setTotalChapters(1);

        when(workRepository.findBySlug("cronicas-de-cyberpunk")).thenReturn(Optional.of(work));
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId))
                .thenReturn(List.of(privateCap, publishedCap));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId))
                .thenReturn(List.of(volume));

        // Visitante anônimo e outro usuário NÃO veem capítulo PRIVATE
        WorkDetailsResponseDto publicResponse = workService.getWorkBySlug("cronicas-de-cyberpunk", null);
        assertEquals(List.of(1), publicResponse.chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
        assertEquals(List.of(1), publicResponse.volumes().get(0).chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
        assertEquals(1, publicResponse.totalChapters());

        WorkDetailsResponseDto otherReaderResponse = workService.getWorkBySlug("cronicas-de-cyberpunk", UUID.randomUUID());
        assertEquals(List.of(1), otherReaderResponse.chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());

        // Autor vê ambos (PUBLISHED e PRIVATE)
        WorkDetailsResponseDto authorResponse = workService.getWorkBySlug("cronicas-de-cyberpunk", ownerUserId);
        assertEquals(List.of(2, 1), authorResponse.chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
        assertEquals(List.of(1, 2), authorResponse.volumes().get(0).chapters().stream().map(ChapterSummaryDto::chapterNumber).toList());
    }

    @Test
    @DisplayName("createWork com ONE_SHOT persiste publicationType=ONE_SHOT e não cria Volume 1 automático")
    void shouldCreateOneShotWorkWithoutAutomaticVolume() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));
        when(workRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> {
            WorkEntity saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "One-Shot de Ação",
                null,
                "Sinopse completa com mais de cem caracteres para satisfazer a validação de cadastro de obra no backend.",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.ACAO),
                true,
                WorkFormat.MANGA,
                com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT
        );

        WorkDetailsResponseDto response = workService.createWork(creatorId, dto);

        assertEquals(com.manganetworking.domain.enums.WorkPublicationType.ONE_SHOT, response.publicationType());
        assertTrue(response.volumes().isEmpty());
        verify(volumeRepository, never()).save(any());
    }

    @Test
    @DisplayName("createWork com SERIALIZED cria Volume 1 automático")
    void shouldCreateSerializedWorkWithAutomaticVolume1() {
        when(creatorRepository.findById(creatorId)).thenReturn(Optional.of(author));
        when(workRepository.findBySlug(any())).thenReturn(Optional.empty());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> {
            WorkEntity saved = inv.getArgument(0);
            saved.setId(UUID.randomUUID());
            return saved;
        });
        when(volumeRepository.save(any(VolumeEntity.class))).thenAnswer(inv -> {
            VolumeEntity v = inv.getArgument(0);
            v.setId(UUID.randomUUID());
            return v;
        });

        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Série Mensal",
                null,
                "Sinopse completa com mais de cem caracteres para satisfazer a validação de cadastro de obra no backend.",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.ACAO),
                true,
                WorkFormat.MANGA,
                com.manganetworking.domain.enums.WorkPublicationType.SERIALIZED
        );

        WorkDetailsResponseDto response = workService.createWork(creatorId, dto);

        assertEquals(com.manganetworking.domain.enums.WorkPublicationType.SERIALIZED, response.publicationType());
        assertEquals(1, response.volumes().size());
        assertEquals(1, response.volumes().get(0).volumeNumber());
        verify(volumeRepository).save(any(VolumeEntity.class));
    }

    @Test
    @DisplayName("T1: SERIALIZED -> ONE_SHOT sem capítulos publicados remove Volume 1 vazio")
    void shouldSwitchSerializedToOneShotAndDeleteEmptyVolume1() {
        work.setPublicationType(WorkPublicationType.SERIALIZED);
        VolumeEntity v1 = new VolumeEntity();
        v1.setId(UUID.randomUUID());
        v1.setWork(work);
        v1.setVolumeNumber(1);
        v1.setTitle("Volume 1");
        v1.setStatus(VolumeStatus.IN_PROGRESS);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(v1));
        when(chapterRepository.countByVolumeId(v1.getId())).thenReturn(0L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        WorkDetailsResponseDto response = workService.updatePublicationType(
                creatorId, workId, WorkPublicationType.ONE_SHOT);

        assertEquals(WorkPublicationType.ONE_SHOT, response.publicationType());
        verify(volumeRepository).deleteAll(List.of(v1));
        verify(workRepository).save(work);
    }

    @Test
    @DisplayName("T2: SERIALIZED -> ONE_SHOT com capítulos PUBLISHED lança IllegalStateException")
    void shouldRejectPublicationTypeChangeWhenWorkHasPublishedChapters() {
        work.setPublicationType(WorkPublicationType.SERIALIZED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(1L);

        assertThrows(IllegalStateException.class, () ->
                workService.updatePublicationType(creatorId, workId, WorkPublicationType.ONE_SHOT));
        verify(workRepository, never()).save(any());
        verify(volumeRepository, never()).deleteAll(any());
    }

    @Test
    @DisplayName("T3: ONE_SHOT -> SERIALIZED sem volumes cria Volume 1 automaticamente")
    void shouldSwitchOneShotToSerializedAndCreateVolume1() {
        work.setPublicationType(WorkPublicationType.ONE_SHOT);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of());
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        WorkDetailsResponseDto response = workService.updatePublicationType(
                creatorId, workId, WorkPublicationType.SERIALIZED);

        assertEquals(WorkPublicationType.SERIALIZED, response.publicationType());
        ArgumentCaptor<VolumeEntity> volumeCaptor = ArgumentCaptor.forClass(VolumeEntity.class);
        verify(volumeRepository).save(volumeCaptor.capture());
        assertEquals(1, volumeCaptor.getValue().getVolumeNumber());
        assertEquals("Volume 1", volumeCaptor.getValue().getTitle());
        assertEquals(VolumeStatus.IN_PROGRESS, volumeCaptor.getValue().getStatus());
        verify(workRepository).save(work);
    }

    @Test
    @DisplayName("T4: Alterar tipo de publicação por criador que não é o autor lança AccessDeniedException")
    void shouldRejectPublicationTypeChangeForNonAuthor() {
        UUID otherCreatorId = UUID.randomUUID();
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(AccessDeniedException.class, () ->
                workService.updatePublicationType(otherCreatorId, workId, WorkPublicationType.ONE_SHOT));
        verifyNoInteractions(chapterRepository, volumeRepository);
        verify(workRepository, never()).save(any());
    }

    @Test
    @DisplayName("T5: Alterar para o mesmo tipo já configurado é idempotente e não persiste")
    void shouldReturnWithoutSavingWhenPublicationTypeIsUnchanged() {
        work.setPublicationType(WorkPublicationType.SERIALIZED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);

        WorkDetailsResponseDto response = workService.updatePublicationType(
                creatorId, workId, WorkPublicationType.SERIALIZED);

        assertEquals(WorkPublicationType.SERIALIZED, response.publicationType());
        verify(workRepository, never()).save(any());
        verifyNoInteractions(volumeRepository);
    }

    @Test
    @DisplayName("T6: Alterar tipo de publicação de obra inexistente lança ResourceNotFoundException")
    void shouldThrowNotFoundWhenUpdatingPublicationTypeOfMissingWork() {
        UUID missingWorkId = UUID.randomUUID();
        when(workRepository.findById(missingWorkId)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () ->
                workService.updatePublicationType(creatorId, missingWorkId, WorkPublicationType.ONE_SHOT));
        verifyNoInteractions(chapterRepository, volumeRepository);
    }

    @Test
    @DisplayName("createWork com LIGHT_NOVEL + ONE_SHOT lança IllegalArgumentException (regra editorial)")
    void shouldRejectLightNovelOneShotOnCreate() {
        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Novel Única",
                null,
                "Sinopse completa com mais de cem caracteres para satisfazer a validação de cadastro de obra no backend.",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.FANTASIA),
                true,
                WorkFormat.LIGHT_NOVEL,
                WorkPublicationType.ONE_SHOT
        );

        assertThrows(IllegalArgumentException.class, () -> workService.createWork(creatorId, dto));
        verifyNoInteractions(workRepository, creatorRepository, volumeRepository);
    }

    @Test
    @DisplayName("updateWork bloqueia troca de formato quando a obra já possui capítulos")
    void shouldBlockFormatChangeWhenWorkAlreadyHasChapters() {
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkId(workId)).thenReturn(1L);

        UpdateWorkRequestDto dto = new UpdateWorkRequestDto(
                "Crônicas de Cyberpunk",
                "Sinopse completa com mais de cem caracteres para satisfazer a validação de edição de obra no backend.",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.ACAO),
                WorkFormat.LIGHT_NOVEL,
                null
        );

        assertThrows(IllegalArgumentException.class, () -> workService.updateWork(creatorId, workId, dto));
        verify(workRepository, never()).save(any());
    }

    @Test
    @DisplayName("updatePublicationType bloqueia ONE_SHOT quando a obra é LIGHT_NOVEL")
    void shouldRejectOneShotForLightNovelWork() {
        work.setFormat(WorkFormat.LIGHT_NOVEL);
        work.setPublicationType(WorkPublicationType.SERIALIZED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));

        assertThrows(IllegalArgumentException.class, () ->
                workService.updatePublicationType(creatorId, workId, WorkPublicationType.ONE_SHOT));
        verify(workRepository, never()).save(any());
    }

    @Test
    @DisplayName("SERIALIZED -> ONE_SHOT com mais de um capítulo lança IllegalStateException")
    void shouldRejectOneShotConversionWhenWorkHasMultipleChapters() {
        work.setFormat(WorkFormat.MANGA);
        work.setPublicationType(WorkPublicationType.SERIALIZED);
        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);
        when(chapterRepository.countByWorkId(workId)).thenReturn(2L);

        assertThrows(IllegalStateException.class, () ->
                workService.updatePublicationType(creatorId, workId, WorkPublicationType.ONE_SHOT));
        verify(workRepository, never()).save(any());
    }

    @Test
    @DisplayName("SERIALIZED -> ONE_SHOT com 1 capítulo PRIVATE desvincula volume, vira ONESHOT_CHAPTER e sincroniza o feed")
    void shouldConvertSinglePrivateChapterToOneShot() {
        work.setFormat(WorkFormat.MANGA);
        work.setPublicationType(WorkPublicationType.SERIALIZED);

        VolumeEntity v1 = new VolumeEntity();
        v1.setId(UUID.randomUUID());
        v1.setWork(work);
        v1.setVolumeNumber(1);
        v1.setTitle("Volume 1");
        v1.setStatus(VolumeStatus.IN_PROGRESS);

        ChapterEntity privateChapter = chapter(1, null);
        privateChapter.setVolume(v1);
        privateChapter.setChapterType(ChapterType.REGULAR);
        privateChapter.setVisibility(ChapterVisibility.PRIVATE);

        when(workRepository.findById(workId)).thenReturn(Optional.of(work));
        when(chapterRepository.countByWorkIdAndVisibility(workId, ChapterVisibility.PUBLISHED)).thenReturn(0L);
        when(chapterRepository.countByWorkId(workId)).thenReturn(1L);
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId)).thenReturn(List.of(privateChapter));
        when(chapterRepository.save(any(ChapterEntity.class))).thenAnswer(inv -> inv.getArgument(0));
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of(v1));
        when(chapterRepository.countByVolumeId(v1.getId())).thenReturn(0L);
        when(workRepository.save(any(WorkEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        WorkDetailsResponseDto response = workService.updatePublicationType(
                creatorId, workId, WorkPublicationType.ONE_SHOT);

        assertEquals(WorkPublicationType.ONE_SHOT, response.publicationType());
        assertNull(privateChapter.getVolume());
        assertEquals(ChapterType.ONESHOT_CHAPTER, privateChapter.getChapterType());
        verify(chapterRepository).save(privateChapter);
        verify(volumeRepository).deleteAll(List.of(v1));
        verify(eventPublisher).publishEvent(new WorkFeedSyncEvent(workId, "alteracao de tipo de publicacao"));
    }

    @Test
    @DisplayName("getWorkBySlug copia a coleção genres dentro da transação para evitar LazyInitializationException")
    void shouldCopyGenresCollectionInsideTransactionOnGetWorkBySlug() {
        List<Genre> mutableGenres = new java.util.ArrayList<>(List.of(Genre.ACAO, Genre.FANTASIA));
        work.setGenres(mutableGenres);
        work.setStatus(WorkStatus.ONGOING);

        when(workRepository.findBySlug(work.getSlug())).thenReturn(Optional.of(work));
        when(chapterRepository.findAllByWorkIdOrderByChapterNumberDesc(workId)).thenReturn(List.of());
        when(volumeRepository.findAllByWorkIdOrderByVolumeNumberAsc(workId)).thenReturn(List.of());

        WorkDetailsResponseDto response = workService.getWorkBySlug(work.getSlug(), null);

        assertEquals(List.of(Genre.ACAO, Genre.FANTASIA), response.genres());
        assertNotSame(mutableGenres, response.genres());
        assertThrows(UnsupportedOperationException.class, () -> response.genres().add(Genre.DRAMA));
    }

    private ChapterEntity chapter(int number, LocalDateTime releaseAt) {
        ChapterEntity chapter = new ChapterEntity();
        chapter.setId(UUID.randomUUID());
        chapter.setWork(work);
        chapter.setChapterNumber(number);
        chapter.setTitle("Capítulo " + number);
        chapter.setPagesJson("[\"p1.png\"]");
        chapter.setPublicReleaseAt(releaseAt);
        return chapter;
    }
}
