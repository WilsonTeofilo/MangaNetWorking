package com.manganetworking.integration;

import com.manganetworking.domain.enums.Genre;
import com.manganetworking.domain.enums.WorkStatus;
import com.manganetworking.domain.enums.PixKeyType;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.domain.relational.CreatorEntity;
import com.manganetworking.domain.relational.UserEntity;
import com.manganetworking.domain.relational.WorkEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.repository.jpa.CreatorRepository;
import com.manganetworking.repository.jpa.UserRepository;
import com.manganetworking.repository.jpa.WorkRepository;
import com.manganetworking.service.storage.ChapterFileAccessGuard;
import com.manganetworking.service.betareader.BetaReaderApplicationService;
import com.manganetworking.service.storage.FileStorageService;
import com.manganetworking.service.work.WorkApplicationService;
import com.manganetworking.service.work.ChapterApplicationService;
import com.manganetworking.service.work.dto.WorkDetailsResponseDto;
import com.manganetworking.service.work.dto.CreateChapterRequestDto;
import com.manganetworking.service.work.dto.CreateWorkRequestDto;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import com.manganetworking.domain.enums.WorkFormat;
import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;
import com.manganetworking.repository.jpa.BetaReaderTokenRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.testcontainers.containers.MongoDBContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.URI;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doCallRealMethod;

/**
 * Integração real (PostgreSQL + MongoDB efêmeros) da relação {@code chapter_files} criada na migração V4.
 *
 * <p>Fecha o que os testes unitários não alcançam: o mapeamento JPA da tabela nova (nomes de tabela e
 * colunas têm de bater com o DDL), a escrita das linhas por
 * {@link WorkApplicationService#createChapter} e a leitura pelo
 * {@link ChapterFileAccessGuard} — tudo contra o Postgres de verdade, com o índice único ativo.</p>
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers(disabledWithoutDocker = true)
class ChapterFileAccessIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static final MongoDBContainer MONGO = new MongoDBContainer("mongo:7.0");

    @DynamicPropertySource
    static void datasourceProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.mongodb.uri", MONGO::getReplicaSetUrl);
    }

    @Autowired
    private WorkApplicationService workApplicationService;

    @Autowired
    private ChapterApplicationService chapterApplicationService;

    @Autowired
    private BetaReaderApplicationService betaReaderService;

    @Autowired
    private BetaReaderTokenRepository betaTokenRepository;

    @Autowired
    private ChapterFileAccessGuard guard;

    @Autowired
    private ChapterFileRepository chapterFileRepository;

    @Autowired
    private WorkRepository workRepository;

    @Autowired
    private CreatorRepository creatorRepository;

    @Autowired
    private UserRepository userRepository;

    @MockitoSpyBean
    private FileStorageService fileStorageService;

    @LocalServerPort
    private int port;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Página publicada: URL vira linha indexada em chapter_files e o guard libera o arquivo para anônimo")
    void registersChapterFileAndAllowsPublicAccess() {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());

        List<String> pages = java.util.stream.IntStream.rangeClosed(1, 14)
                .mapToObj(i -> "/api/storage/pagina-" + i + ".png")
                .toList();
        chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                1, "Capítulo 1", null,
                pages,
                LocalDateTime.now().minusDays(1)));

        // A URL gravada em pages_json foi reduzida ao nome do arquivo que chega na rota do storage.
        ChapterFileEntity first = chapterFileRepository.findByFilename("pagina-1.png").orElseThrow();
        assertThat(first.getChapterId()).isNotNull();
        assertThat(first.getPosition()).isZero();
        assertThat(chapterFileRepository.findByFilename("pagina-2.png").orElseThrow().getPosition()).isEqualTo(1);
        // A URL completa não é a chave da relação.
        assertThat(chapterFileRepository.findByFilename("/api/storage/pagina-1.png")).isEmpty();

        ChapterFileAccessGuard.AccessDecision decision = guard.evaluate("pagina-1.png");
        assertThat(decision.allowed()).isTrue();
        // Página de capítulo nunca é cacheável por CDN/proxy compartilhado, mesmo liberada.
        assertThat(decision.privateContent()).isTrue();

        chapterFileRepository.save(new ChapterFileEntity(null, "capa-do-autor.jpg", ChapterFileEntity.PUBLIC_UPLOAD));
        ChapterFileAccessGuard.AccessDecision coverDecision = guard.evaluate("capa-do-autor.jpg");
        assertThat(coverDecision.allowed()).isTrue();
        assertThat(coverDecision.privateContent()).isFalse();
    }

    @Test
    @DisplayName("Capítulo excluído: página que ficou no disco continua bloqueada, capa e avatar seguem públicos")
    void keepsRetiredPagePrivateWhenStorageCannotRemoveIt() throws Exception {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());
        byte[] image = Files.readAllBytes(Path.of("../frontend/public/assets/kokuin/shito.jpg"));
        String page = fileStorageService.storeFile(image, "page.jpg", "image/jpeg");
        String cover = fileStorageService.storeFile(image, "cover.jpg", "image/jpeg");
        String avatar = fileStorageService.storeFile(image, "avatar.jpg", "image/jpeg");
        for (String publicImage : List.of(cover, avatar)) {
            assertThat(betaGet(HttpClient.newHttpClient(), "/api/storage/" + publicImage).statusCode()).isEqualTo(403);
            chapterFileRepository.save(new ChapterFileEntity(null, publicImage, ChapterFileEntity.PUBLIC_UPLOAD));
        }
        try {
            List<String> pages = new java.util.ArrayList<>();
            pages.add("/api/storage/" + page);
            for (int i = 2; i <= 14; i++) pages.add("/api/storage/" + UUID.randomUUID() + ".png");
            chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                    1, "Capítulo de teste", null, pages, LocalDateTime.now().minusDays(1)));
            HttpClient client = HttpClient.newHttpClient();
            assertThat(betaGet(client, "/api/storage/" + page).statusCode()).isEqualTo(200);

            // O adaptador local pode retornar sem remover o arquivo após um erro de I/O.
            doNothing().when(fileStorageService).deleteFile(page);
            chapterApplicationService.deleteChapter(creator.getId(), work.getId(), 1);

            assertThat(fileStorageService.exists(page)).isTrue();
            assertThat(chapterFileRepository.findByFilename(page).orElseThrow().getChapterId()).isNull();
            for (String route : List.of("/api/storage/", "/api/uploads/")) {
                var denied = betaGet(client, route + page);
                assertThat(denied.statusCode()).isEqualTo(403);
                assertThat(denied.body()).isEmpty();
                for (String publicFile : List.of(cover, avatar)) {
                    var allowed = betaGet(client, route + publicFile);
                    assertThat(allowed.statusCode()).isEqualTo(200);
                    assertThat(allowed.body()).isEqualTo(image);
                }
            }
        } finally {
            doCallRealMethod().when(fileStorageService).deleteFile(page);
            for (String filename : List.of(page, cover, avatar)) fileStorageService.deleteFile(filename);
        }
    }

    @Test
    @DisplayName("Capítulo em early access: guard nega a página para anônimo mesmo com a linha registrada")
    void deniesEarlyAccessPageForAnonymous() {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());

        List<String> pages = java.util.stream.IntStream.rangeClosed(1, 14)
                .mapToObj(i -> "/api/storage/antecipada-" + i + ".png")
                .toList();
        chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                1, "Capítulo 1", null,
                pages,
                LocalDateTime.now().plusDays(2)));

        assertThat(chapterFileRepository.findByFilename("antecipada-1.png")).isPresent();
        assertThat(guard.canRead("antecipada-1.png")).isFalse();
    }

    @Test
    @DisplayName("Carga do leitor: 100 GETs concorrentes servem bytes reais de imagem sem 404/429")
    void servesRealImagePageUnderConcurrentReaderLoad() throws Exception {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());
        byte[] realImage = Files.readAllBytes(Path.of("../frontend/public/assets/kokuin/shito.jpg"));
        String filename = fileStorageService.storeFile(realImage, "shito.jpg", "image/jpeg");

        List<String> pages = new java.util.ArrayList<>();
        pages.add("/api/storage/" + filename);
        for (int i = 2; i <= 14; i++) {
            pages.add("/api/storage/carga-" + i + ".png");
        }
        chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                1, "Página de carga", null,
                pages,
                LocalDateTime.now().minusDays(1)));

        HttpClient client = HttpClient.newHttpClient();
        var executor = Executors.newFixedThreadPool(10);
        try {
            record TimedResponse(HttpResponse<byte[]> response, long elapsedNanos) {}
            long started = System.nanoTime();
            var requests = java.util.stream.IntStream.range(0, 100)
                    .mapToObj(index -> java.util.concurrent.CompletableFuture.supplyAsync(() -> {
                        try {
                            long requestStarted = System.nanoTime();
                            HttpRequest request = HttpRequest.newBuilder()
                                    .uri(URI.create("http://localhost:" + port + "/api/storage/" + filename))
                                    .GET().build();
                            HttpResponse<byte[]> response = client.send(request, HttpResponse.BodyHandlers.ofByteArray());
                            return new TimedResponse(response, System.nanoTime() - requestStarted);
                        } catch (Exception exception) {
                            throw new java.util.concurrent.CompletionException(exception);
                        }
                    }, executor)).toList();

            var timedResponses = requests.stream().map(java.util.concurrent.CompletableFuture::join).toList();
            var responses = timedResponses.stream().map(TimedResponse::response).toList();
            long elapsedMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
            long[] latenciesMs = timedResponses.stream().mapToLong(result -> TimeUnit.NANOSECONDS.toMillis(result.elapsedNanos())).sorted().toArray();
            assertThat(responses).hasSize(100).allSatisfy(response -> {
                assertThat(response.statusCode()).isEqualTo(200);
                assertThat(response.headers().firstValue("content-type").orElse("")).startsWith("image/jpeg");
                assertThat(response.body()).isEqualTo(realImage);
            });
            System.out.printf("Reader load evidence: requests=100, concurrency=10, status=200:100, elapsedMs=%d, p50Ms=%d, p95Ms=%d, maxMs=%d, payloadBytes=%d%n",
                    elapsedMs, latenciesMs[49], latenciesMs[94], latenciesMs[99], realImage.length);
        } finally {
            executor.shutdownNow();
            fileStorageService.deleteFile(filename);
        }
    }

    @Test
    @DisplayName("URL conhecida: arquivo público deixa de ser servido ao ocultar obra em ambas as rotas")
    void deniesKnownImageUrlAfterWorkBecomesHidden() throws Exception {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());
        byte[] image = Files.readAllBytes(Path.of("../frontend/public/assets/kokuin/shito.jpg"));
        String filename = fileStorageService.storeFile(image, "shito.jpg", "image/jpeg");
        try {
            List<String> pages = new java.util.ArrayList<>();
            pages.add("/api/storage/" + filename);
            for (int i = 2; i <= 14; i++) pages.add("/api/storage/hidden-" + UUID.randomUUID() + ".png");
            chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                    1, "Capítulo antes de ocultar", null, pages, LocalDateTime.now().minusDays(1)));
            HttpClient client = HttpClient.newHttpClient();

            for (WorkStatus status : List.of(WorkStatus.ONGOING, WorkStatus.DRAFT,
                    WorkStatus.SUSPENDED, WorkStatus.ARCHIVED_LGPD)) {
                WorkEntity stored = workRepository.findById(work.getId()).orElseThrow();
                stored.setStatus(status);
                workRepository.saveAndFlush(stored);
                for (String route : List.of("/api/storage/", "/api/uploads/")) {
                    HttpResponse<byte[]> response = client.send(HttpRequest.newBuilder()
                                    .uri(URI.create("http://localhost:" + port + route + filename)).GET().build(),
                            HttpResponse.BodyHandlers.ofByteArray());
                    if (status == WorkStatus.ONGOING) {
                        assertThat(response.statusCode()).isEqualTo(200);
                        assertThat(response.body()).isEqualTo(image);
                        assertThat(response.headers().firstValue("cache-control").orElse("")).contains("no-store");
                    } else {
                        assertThat(response.statusCode()).as(status + " " + route).isEqualTo(403);
                        assertThat(response.body()).isEmpty();
                    }
                }
            }
        } finally {
            fileStorageService.deleteFile(filename);
        }
    }

    @Test
    @DisplayName("Beta HTTP: token válido não contorna suspensão/LGPD e revogação remove acesso")
    void betaTokenCannotBypassHiddenWorkRestrictions() throws Exception {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());
        List<String> pages = java.util.stream.IntStream.rangeClosed(1, 14)
                .mapToObj(i -> "/api/storage/beta-" + UUID.randomUUID() + ".png").toList();
        chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                1, "Capítulo protegido beta", null, pages, LocalDateTime.now().plusDays(1)));
        var token = betaReaderService.generateToken(creator.getId(), work.getId(), 1);
        String rawToken = token.readerUrl().substring("/read-beta/".length());
        HttpClient client = HttpClient.newHttpClient();
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/beta-reader/" + rawToken)).GET().build();

        for (WorkStatus status : List.of(WorkStatus.DRAFT, WorkStatus.ONGOING, WorkStatus.COMPLETED,
                WorkStatus.SUSPENDED, WorkStatus.ARCHIVED_LGPD)) {
            WorkEntity stored = workRepository.findById(work.getId()).orElseThrow();
            stored.setStatus(status);
            workRepository.saveAndFlush(stored);
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            boolean blocked = status == WorkStatus.SUSPENDED || status == WorkStatus.ARCHIVED_LGPD;
            assertThat(response.statusCode()).as(status.name()).isEqualTo(blocked ? 404 : 200);
            if (blocked) assertThat(response.body()).doesNotContain("Capítulo protegido beta", "pagesJson");
            else assertThat(response.body()).contains("Capítulo protegido beta");
        }

        WorkEntity restored = workRepository.findById(work.getId()).orElseThrow();
        restored.setStatus(WorkStatus.ONGOING);
        workRepository.saveAndFlush(restored);
        assertThat(client.send(request, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(200);
        betaReaderService.revokeToken(creator.getId(), work.getId(), token.tokenId());
        assertThat(client.send(request, HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(404);
    }

    @ParameterizedTest
    @EnumSource(value = WorkFormat.class, names = {"MANGA", "LIGHT_NOVEL"})
    @DisplayName("Imagens beta: somente o capítulo autorizado, sem cache nem bypass do storage privado")
    void betaImagesAreBoundToLiveTokenAndChapter(WorkFormat format) throws Exception {
        CreatorEntity creator = newCreator();
        WorkEntity work = newWork(creator.getId());
        work.setFormat(format);
        work.setStatus(WorkStatus.DRAFT);
        workRepository.saveAndFlush(work);
        byte[] image = Files.readAllBytes(Path.of("../frontend/public/assets/kokuin/shito.jpg"));
        List<String> filenames = new java.util.ArrayList<>();
        HttpClient client = HttpClient.newHttpClient();
        ObjectMapper json = new ObjectMapper();
        try {
            for (int chapterNumber = 1; chapterNumber <= 2; chapterNumber++) {
                String filename = fileStorageService.storeFile(image, "beta.jpg", "image/jpeg");
                filenames.add(filename);
                List<String> pages = new java.util.ArrayList<>();
                String blocks = null;
                if (format == WorkFormat.MANGA) {
                    pages.add("/api/storage/" + filename);
                    for (int i = 2; i <= 14; i++) pages.add("/api/storage/" + UUID.randomUUID() + ".png");
                } else {
                    blocks = "{\"version\":1,\"blocks\":[{\"type\":\"text\",\"content\":{\"text\":\""
                            + "Narrativa ".repeat(180) + "\"}},{\"type\":\"illustration\",\"content\":{\"fileId\":\""
                            + filename + "\",\"altText\":\"Ilustração privada\"}}]}";
                }
                chapterApplicationService.createChapter(creator.getId(), work.getId(), new CreateChapterRequestDto(
                        chapterNumber, "Revisão privada", null, pages, LocalDateTime.now().plusDays(1),
                        format == WorkFormat.MANGA ? ChapterFormat.IMAGE_PAGES : ChapterFormat.PROSE,
                        ChapterType.REGULAR, null, blocks, null, null, null, ChapterVisibility.PRIVATE));
            }
            String orphan = fileStorageService.storeFile(image, "unlinked.jpg", "image/jpeg");
            filenames.add(orphan);
            var token = betaReaderService.generateToken(creator.getId(), work.getId(), 1);
            String raw = token.readerUrl().substring("/read-beta/".length());
            String base = "/api/beta-reader/" + raw;
            var chapterResponse = betaGet(client, base);
            assertThat(chapterResponse.statusCode()).isEqualTo(200);
            var chapterJson = json.readTree(chapterResponse.body());
            String mediaUrl = format == WorkFormat.MANGA
                    ? json.readTree(chapterJson.path("pagesJson").asText()).get(0).asText()
                    : json.readTree(chapterJson.path("blocksJson").asText()).path("blocks").get(1)
                            .path("content").path("fileId").asText();
            assertThat(mediaUrl).isEqualTo(base + "/files/" + filenames.getFirst());
            var response = betaGet(client, mediaUrl);
            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.body()).isEqualTo(image);
            assertThat(response.headers().firstValue("cache-control").orElse("")).contains("private", "no-store");
            assertThat(response.headers().firstValue("content-type").orElse("")).startsWith("image/jpeg");
            assertThat(response.headers().firstValue("x-content-type-options")).contains("nosniff");
            assertThat(response.headers().firstValue("referrer-policy")).contains("no-referrer");
            for (String route : List.of("/api/storage/", "/api/uploads/")) {
                var denied = betaGet(client, route + filenames.getFirst());
                assertThat(denied.statusCode()).isEqualTo(403);
                assertThat(denied.body()).isEmpty();
            }
            for (String forbiddenFile : List.of(filenames.get(1), orphan, "missing.jpg")) {
                var denied = betaGet(client, base + "/files/" + forbiddenFile);
                assertThat(denied.statusCode()).isEqualTo(404);
                assertThat(denied.body()).isNotEqualTo(image);
            }
            var other = betaReaderService.generateToken(creator.getId(), work.getId(), 2);
            String otherRaw = other.readerUrl().substring("/read-beta/".length());
            assertThat(betaGet(client, "/api/beta-reader/" + otherRaw + "/files/" + filenames.getFirst())
                    .statusCode()).isEqualTo(404);
            assertThat(betaGet(client, "/api/beta-reader/" + "x".repeat(43) + "/files/" + filenames.getFirst())
                    .statusCode()).isEqualTo(404);
            for (WorkStatus status : List.of(WorkStatus.SUSPENDED, WorkStatus.ARCHIVED_LGPD)) {
                WorkEntity hidden = workRepository.findById(work.getId()).orElseThrow();
                hidden.setStatus(status);
                workRepository.saveAndFlush(hidden);
                assertThat(betaGet(client, mediaUrl).statusCode()).isEqualTo(404);
            }
            WorkEntity restored = workRepository.findById(work.getId()).orElseThrow();
            restored.setStatus(WorkStatus.DRAFT);
            workRepository.saveAndFlush(restored);
            var expired = betaTokenRepository.findById(token.tokenId()).orElseThrow();
            expired.setExpiresAt(LocalDateTime.now().minusMinutes(1));
            betaTokenRepository.saveAndFlush(expired);
            assertThat(betaGet(client, mediaUrl).statusCode()).isEqualTo(410);
            expired.setExpiresAt(LocalDateTime.now().plusHours(1));
            betaTokenRepository.saveAndFlush(expired);
            assertThat(betaGet(client, mediaUrl).statusCode()).isEqualTo(200);
            betaReaderService.revokeToken(creator.getId(), work.getId(), token.tokenId());
            assertThat(betaGet(client, mediaUrl).statusCode()).isEqualTo(404);
        } finally {
            filenames.forEach(fileStorageService::deleteFile);
        }
    }

    private HttpResponse<byte[]> betaGet(HttpClient client, String path) throws Exception {
        return client.send(HttpRequest.newBuilder().uri(URI.create("http://localhost:" + port + path))
                .GET().build(), HttpResponse.BodyHandlers.ofByteArray());
    }

    private CreatorEntity newCreator() {
        String handle = "autor" + UUID.randomUUID().toString().substring(0, 10);

        UserEntity user = new UserEntity();
        user.setEmail(handle + "@exemplo.test");
        user.setUsername(handle);
        user.setName("Autor de Integração");
        user.setCreator(true);
        user.setPasswordHash("$2a$12$testeDeIntegracaoSemLogin");
        UserEntity savedUser = userRepository.save(user);

        CreatorEntity creator = new CreatorEntity();
        creator.setUser(savedUser);
        creator.setHandle(handle);
        creator.setDocumentCpf("12345678900");
        creator.setPixKey("chave-pix-" + handle);
        creator.setPixKeyType(PixKeyType.CPF);
        return creatorRepository.save(creator);
    }

    private WorkEntity newWork(UUID creatorId) {
        CreateWorkRequestDto dto = new CreateWorkRequestDto(
                "Obra " + UUID.randomUUID().toString().substring(0, 6),
                null,
                "Sinopse de teste de integração",
                "/api/storage/11111111-1111-1111-1111-111111111111.png",
                null,
                List.of(Genre.ACAO),
                true
        );
        WorkDetailsResponseDto created = workApplicationService.createWork(creatorId, dto);
        return workRepository.findById(created.id()).orElseThrow();
    }
}
