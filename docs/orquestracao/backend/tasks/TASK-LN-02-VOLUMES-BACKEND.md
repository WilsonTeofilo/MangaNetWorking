# TASK-LN-02 — Domínio de Volumes, VolumeApplicationService e Cota de 18 Ilustrações

**Responsável:** OpenCode Backend  
**Tech Lead / Arquiteto:** Hermes (Tech Lead / Gerente / Arquiteto)  
**Prioridade:** Alta (Etapa 2 do Bloco Light Novel)  
**Pré-requisito:** `TASK-LN-01` concluída

---

## 1. Objetivo Técnico
Introduzir a hierarquia `Obra (Work) → Volume → Capítulo` no backend de forma limpa e modular (anti-monólito), sem quebrar contratos legados:
1. Criar tabela `volumes` e vincular `chapters.volume_id` via migration `V29__volumes.sql` (com backfill automático de obras/capítulos existentes para `Volume 1`).
2. Fazer toda nova obra nascer automaticamente com `Volume 1 (IN_PROGRESS)`.
3. Isolar regras e endpoints de volume em `VolumeApplicationService` e `VolumeController` dedicados (sem inchar `ChapterApplicationService`).
4. Implementar cota dupla de ilustrações em Light Novel: **máximo 18 ilustrações por Volume** + **6 por Capítulo** (já existente), além de teto técnico de 100 capítulos por volume.
5. Atualizar `WorkDetailsResponseDto` para retornar os volumes com seus capítulos agrupados e contagem de ilustrações (`illustrationCount` / `maxIllustrations`).

---

## 2. Arquivos de Contexto Permitidos (Orçamento de Contexto)
Leia **estritamente** estes arquivos antes de implementar:
- `backend/src/main/java/com/manganetworking/domain/relational/WorkEntity.java`
- `backend/src/main/java/com/manganetworking/domain/relational/ChapterEntity.java`
- `backend/src/main/java/com/manganetworking/service/work/WorkApplicationService.java`
- `backend/src/main/java/com/manganetworking/service/work/ChapterApplicationService.java`
- `backend/src/main/java/com/manganetworking/service/work/WorkImageUrlPolicy.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/WorkDetailsResponseDto.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/ChapterSummaryDto.java`
- `backend/src/main/java/com/manganetworking/controller/WorkController.java`

---

## 3. Especificação Detalhada

### 3.1 Migration Flyway `V29__volumes.sql`
Criar `backend/src/main/resources/db/migration/V29__volumes.sql`:
- Tabela `volumes`:
  - `id UUID PRIMARY KEY`
  - `work_id UUID NOT NULL REFERENCES works(id) ON DELETE CASCADE`
  - `volume_number INT NOT NULL`
  - `title VARCHAR(150)`
  - `cover_url VARCHAR(500)`
  - `status VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS'`
  - `created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP`
  - `CONSTRAINT uq_volumes_work_number UNIQUE (work_id, volume_number)`
- Em `chapters`:
  - `ALTER TABLE chapters ADD COLUMN volume_id UUID REFERENCES volumes(id);`
  - Backfill: para cada `work` existente em `works`, inserir `Volume 1` (`id = gen_random_uuid()`, `volume_number = 1`, `status = 'IN_PROGRESS'`) caso não exista, e atualizar `chapters.volume_id` dos capítulos da obra onde `volume_id IS NULL`.
  - `ALTER TABLE chapters ALTER COLUMN volume_id SET NOT NULL;`
  - `CREATE INDEX idx_chapters_volume_id ON chapters(volume_id);`

### 3.2 Entidades, Enum e Repositório
- Criar `VolumeStatus` em `com.manganetworking.domain.enums`: `IN_PROGRESS`, `COMPLETED`.
- Criar `VolumeEntity` em `com.manganetworking.domain.relational` mapeando `volumes`.
- Criar `VolumeRepository` seguindo o padrão dos repositórios do projeto.
- Atualizar `ChapterEntity` adicionando `@ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "volume_id", nullable = false) private VolumeEntity volume;`.

### 3.3 `VolumeApplicationService` & `VolumeController` (Anti-Monólito & Segurança)
Criar serviço e controller dedicados. **Todas as mutações devem validar que o usuário autenticado é o criador dono da obra** (`work.getAuthor().getId()` / ownership check padrão do projeto):
- `GET /api/works/{workId}/volumes`: lista volumes da obra ordenados por `volumeNumber` (respeitando visibilidade de obra em DRAFT — somente dono vê obra não publicada).
- `POST /api/works/{workId}/volumes`: cria novo volume (auto-incrementando `volumeNumber` se omitido; valida `coverUrl` opcional via `WorkImageUrlPolicy.cover` apenas quando não nulo/blank).
- `PATCH /api/works/{workId}/volumes/{volumeId}`: atualiza `title`, `coverUrl` (via `WorkImageUrlPolicy.cover` se informado) e/ou `status` (`IN_PROGRESS` / `COMPLETED`). Validar que o volume pertence à `workId`.
- `POST /api/works/{workId}/volumes/{volumeId}/complete`: marca o volume como `COMPLETED` (criador pode continuar editando capítulos existentes após finalizado).
- `PATCH /api/works/{workId}/chapters/{chapterId}/volume`: move capítulo para outro volume da **mesma obra** (validar `chapter.work.id == workId` e `targetVolume.work.id == workId`, além da cota de ilustrações e limite de 100 capítulos no volume destino).

### 3.4 Integração com Obra e Capítulo (Zero Atrito)
- Em `WorkApplicationService.createWork(...)`: criar automaticamente `Volume 1 (IN_PROGRESS)` ao criar qualquer obra.
- Em `ChapterApplicationService.createChapter(...)`: aceitar `volumeId` opcional no `CreateChapterRequestDto` (mantendo construtor legado retrocompatível). Se `volumeId == null`, associar ao último volume `IN_PROGRESS` da obra (ou ao `Volume 1` se todos estiverem `COMPLETED`, ou criar `Volume 1` se não existir).
- **Cota Dupla de Ilustrações (para `WorkFormat.LIGHT_NOVEL`):**
  - Manter máximo de **6 ilustrações por capítulo**.
  - Somar ilustrações de todos os capítulos (incluindo `FRONTISPIECE`) no volume e bloquear se ultrapassar **18 ilustrações no volume** (ao criar, atualizar ou mover capítulo).
  - Limite técnico de **100 capítulos por volume**.

### 3.5 DTOs e `WorkDetailsResponseDto`
- Criar `VolumeSummaryDto` (record imutável) com:
  `id`, `volumeNumber`, `title`, `coverUrl`, `status` (`VolumeStatus`), `illustrationCount`, `maxIllustrations` (`18`), `chapters` (`List<ChapterSummaryDto>`).
- Atualizar `ChapterSummaryDto` adicionando `ChapterType chapterType` e `UUID volumeId` (mantendo construtor/fábrica retrocompatível se necessário).
- Atualizar `WorkDetailsResponseDto` adicionando `List<VolumeSummaryDto> volumes` (mantendo `List<ChapterSummaryDto> chapters` para retrocompatibilidade com consumidores atuais).

---

## 4. Critérios de Aceite
- [ ] Migration `V29__volumes.sql` criada com backfill para `Volume 1` e `chapters.volume_id NOT NULL`.
- [ ] `VolumeStatus`, `VolumeEntity`, `VolumeRepository`, `VolumeApplicationService` e `VolumeController` implementados com checagem estrita de ownership.
- [ ] Nova obra nasce automaticamente com `Volume 1 (IN_PROGRESS)`.
- [ ] Cota de **18 ilustrações por Volume** validada ao criar/editar/mover capítulos de Light Novel.
- [ ] `WorkDetailsResponseDto` retorna `volumes` com capítulos agrupados e `illustrationCount`.
- [ ] Testes unitários/integração cobrindo criação automática de Volume 1, CRUD/finalização de volume, movimentação entre volumes, ownership e bloqueio na 19ª ilustração do volume.
- [ ] `mvn test` rodando com **100% de sucesso (0 falhas, 0 erros)**.

---

## 5. Entrega Esperada
Ao finalizar, gere o relatório técnico em:
- `docs/orquestracao/backend/relatorios/RELATORIO-TASK-LN-02.md`
Assinando como: `Assinado por: OpenCode Backend`

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
