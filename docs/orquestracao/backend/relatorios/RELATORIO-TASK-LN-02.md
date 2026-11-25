# RELATÓRIO DE ENTREGA — TASK-LN-02

**Tarefa:** Domínio de Volumes, `VolumeApplicationService` e Cota de 18 Ilustrações  
**Data:** 2026-11-25  
**Status:** Concluído com sucesso  

---

## 1. Resumo das Alterações

### 1.1 Migration Flyway (`V29__volumes.sql`)
- Criado `backend/src/main/resources/db/migration/V29__volumes.sql`:
  - Tabela `volumes` com `id`, `work_id` (`ON DELETE CASCADE`), `volume_number`, `title`, `cover_url`, `status` (`DEFAULT 'IN_PROGRESS'`), `created_at`, `updated_at` e constraint única `uq_volumes_work_number (work_id, volume_number)`.
  - Adição da coluna `chapters.volume_id` referenciando `volumes(id)`.
  - Backfill automático criando `Volume 1 (IN_PROGRESS)` para toda obra existente e vinculando capítulos existentes ao `Volume 1` da respectiva obra.
  - Aplicação de `NOT NULL` em `chapters.volume_id` e criação do índice `idx_chapters_volume_id`.

### 1.2 Domínio, Repositórios e Políticas
- **`VolumeStatus`** (`domain/enums/VolumeStatus.java`): `IN_PROGRESS`, `COMPLETED`.
- **`VolumeEntity`** (`domain/relational/VolumeEntity.java`): mapeamento JPA da tabela `volumes`.
- **`VolumeRepository`** (`repository/jpa/VolumeRepository.java`): consultas ordenadas por `volumeNumber`, busca por `id` e `workId`, e busca do último volume `IN_PROGRESS`.
- **`ChapterEntity`** & **`ChapterRepository`**: vínculo `@ManyToOne(fetch = FetchType.LAZY) volume` (`volume_id NOT NULL`) e consultas por `volumeId`.
- **`ChapterBlocksPolicy.countIllustrations(String blocksJson)`**: helper estático para contagem de blocos `illustration`.
- **`VolumeQuotaPolicy`** (`service/work/VolumeQuotaPolicy.java`): validação centralizada de cota dupla para `WorkFormat.LIGHT_NOVEL` (máx. 18 ilustrações por volume, somando com o teto de 6 por capítulo) e teto técnico de 100 capítulos por volume.

### 1.3 Serviços, Controllers e DTOs
- **`VolumeApplicationService`** & **`VolumeController`**:
  - `GET /api/works/{workId}/volumes`: listagem ordenada por `volumeNumber` com `illustrationCount` e `maxIllustrations = 18`, respeitando visibilidade de obras em `DRAFT` / `SUSPENDED` / `ARCHIVED_LGPD`.
  - `POST /api/works/{workId}/volumes`: criação com auto-incremento opcional de `volumeNumber`, validação de `coverUrl` via `WorkImageUrlPolicy.cover` quando informada, e checagem estrita de ownership.
  - `PATCH /api/works/{workId}/volumes/{volumeId}`: edição de `title`, `coverUrl` e `status` validando ownership e pertencimento do volume à obra.
  - `POST /api/works/{workId}/volumes/{volumeId}/complete`: finalização do volume (`COMPLETED`) validando ownership.
  - `PATCH /api/works/{workId}/chapters/{chapterId}/volume`: movimentação de capítulo entre volumes da mesma obra com validação de ownership, pertencimento à obra, limite de 100 capítulos e cota de 18 ilustrações no volume de destino.
- **`WorkApplicationService`**:
  - Auto-criação de `Volume 1 (IN_PROGRESS)` ao cadastrar qualquer obra em `createWork(...)`.
  - `getWorkBySlug(...)` retorna `volumes` agrupados com `illustrationCount` e capítulos visíveis.
- **`ChapterApplicationService`**:
  - `createChapter(...)`: aceita `volumeId` opcional no `CreateChapterRequestDto` (retrocompatível); quando omitido, associa ao último volume `IN_PROGRESS` (ou `Volume 1`/fallback) e valida cota de 18 ilustrações e limite de 100 capítulos.
  - `updateChapter(...)`: valida cota de 18 ilustrações no volume ao editar capítulos de Light Novel.
- **DTOs**:
  - Criados: `VolumeSummaryDto`, `CreateVolumeRequestDto`, `UpdateVolumeRequestDto`, `MoveChapterVolumeRequestDto`.
  - Atualizados com retrocompatibilidade: `ChapterSummaryDto` (`chapterType`, `volumeId`), `WorkDetailsResponseDto` (`volumes`), `CreateChapterRequestDto` (`volumeId`).

---

## 2. Evidência de Testes (`mvn -o test`)

Comando executado em `D:\Projetos\MangaNetWorking\backend`:
```text
mvn -o test
```

Saída real:
```text
[INFO] Running com.manganetworking.service.work.ChapterApplicationServiceTest
[INFO] Tests run: 21, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.357 s -- in com.manganetworking.service.work.ChapterApplicationServiceTest
[INFO] Running com.manganetworking.service.work.VolumeApplicationServiceTest
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.017 s -- in com.manganetworking.service.work.VolumeApplicationServiceTest
[INFO] Running com.manganetworking.service.work.WorkApplicationServiceTest
[INFO] Tests run: 13, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.017 s -- in com.manganetworking.service.work.WorkApplicationServiceTest
...
[INFO] Results:
[INFO]
[INFO] Tests run: 506, Failures: 0, Errors: 0, Skipped: 0
[INFO]
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  01:06 min
[INFO] Finished at: 2026-11-25T18:35:23-03:00
[INFO] ------------------------------------------------------------------------
```

---

Assinado por: OpenCode Backend
