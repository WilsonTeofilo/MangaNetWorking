# RELATÓRIO DE ENTREGA — TASK-LN-01

**Tarefa:** Limpeza Editorial de Prosa, Novos Tipos de Capítulo e Notas do Autor  
**Spec:** `docs/orquestracao/backend/tasks/TASK-LN-01-PROSE-EDITORIAL-AND-NOTES.md`  
**Repositório:** `D:\Projetos\MangaNetWorking`

---

## 1. Resumo das Alterações Realizadas

### 1.1 Sanitização Centralizada (`ProseTextSanitizer`)
- Verificado `ProseTextSanitizer.java` (já commitado previamente) com remoção de `<script>...</script>`, tags HTML `<[^>]*>`, esquema `javascript:`, normalização Unicode `Normalizer.Form.NFC`, padronização de quebras `\n` e contagem via `codePointCount`.
- Refatoradas `ProseEditorialPolicy.java` e `ChapterBlocksPolicy.java` para delegar integralmente à `ProseTextSanitizer`, removendo todos os `Pattern` e métodos duplicados de sanitização/contagem.

### 1.2 Expansão de `ChapterType` & Regras Editoriais
- Verificado `ChapterType.java` contendo `REGULAR`, `PROLOGUE`, `SPECIAL`, `FRONTISPIECE`, `INTERLUDE`, `EPILOGUE` e `AFTERWORD`.
- Em `ChapterBlocksPolicy` e `ChapterApplicationService`:
  - `FRONTISPIECE`: aceita exclusivamente `ChapterFormat.PROSE` com `blocksJson`, exige `illustrationCount >= 1` (respeitando `<= 6`) e permite `0` caracteres de texto.
  - `INTERLUDE`, `EPILOGUE`, `AFTERWORD`: validados com piso `SPECIAL_MIN_VISIBLE_CHARACTERS` (300) e teto `MAX_VISIBLE_CHARACTERS_TOTAL` (30.000).
  - `PROLOGUE`: mantém capítulo `0` e mínimo de 300 caracteres com texto obrigatório.
  - `REGULAR`: mantém 1.000 a 30.000 caracteres visíveis.

### 1.3 `SystemBoxBlock` e Sanitização de Blocos
- Verificado `ChapterBlockDto.java` (versão 2 com compatibilidade retroativa v1) contendo `SystemBoxBlock` (`"type": "system_box"`, `title` até 200 chars, `text` até 5.000 chars).
- `ChapterBlocksPolicy` valida e sanitiza `title` e `text` de `SystemBoxBlock` (rejeitando se ficarem vazios após sanitização XSS), soma `text` na contagem editorial de caracteres visíveis e inclui em `blocksToPlainText`.
- Adicionado `ChapterBlocksPolicy.sanitizeBlocksJson(...)` invocado em `ChapterApplicationService` antes da persistência de `blocksJson`.

### 1.4 Notas do Autor Isoladas (`authorNoteTop` e `authorNoteBottom`)
- Criada migration `backend/src/main/resources/db/migration/V28__chapter_author_notes.sql`:
  ```sql
  ALTER TABLE chapters ADD COLUMN author_note_top VARCHAR(2000);
  ALTER TABLE chapters ADD COLUMN author_note_bottom VARCHAR(2000);
  ```
- Atualizados `ChapterEntity`, `CreateChapterRequestDto`, `UpdateChapterRequestDto`, `ChapterReadResponseDto` (mantendo construtores retrocompatíveis) e `ChapterApplicationService`.
- Notas sanitizadas com `ProseTextSanitizer.normalizePlainText(...)` (strings vazias/blank após sanitização são gravadas como `null`), limite de 2.000 caracteres, e **nunca** somadas na validação editorial de caracteres do capítulo.

---

## 2. Arquivos Criados / Alterados

- `backend/src/main/java/com/manganetworking/service/work/ProseTextSanitizer.java` (verificado)
- `backend/src/main/java/com/manganetworking/domain/enums/ChapterType.java` (verificado)
- `backend/src/main/java/com/manganetworking/service/work/dto/ChapterBlockDto.java` (verificado)
- `backend/src/main/java/com/manganetworking/service/work/ProseEditorialPolicy.java`
- `backend/src/main/java/com/manganetworking/service/work/ChapterBlocksPolicy.java`
- `backend/src/main/java/com/manganetworking/domain/relational/ChapterEntity.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/CreateChapterRequestDto.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/UpdateChapterRequestDto.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/ChapterReadResponseDto.java`
- `backend/src/main/java/com/manganetworking/service/work/ChapterApplicationService.java`
- `backend/src/main/resources/db/migration/V28__chapter_author_notes.sql` (novo)
- `backend/src/test/java/com/manganetworking/service/work/ProseTextSanitizerTest.java` (novo)
- `backend/src/test/java/com/manganetworking/service/work/ChapterBlocksPolicyTest.java`
- `backend/src/test/java/com/manganetworking/service/work/ChapterApplicationServiceTest.java`

---

## 3. Resultado da Suíte de Testes (`mvn -o test`)

```text
[INFO] Results:
[INFO]
[INFO] Tests run: 497, Failures: 0, Errors: 0, Skipped: 0
[INFO]
[INFO] ------------------------------------------------------------------------
[INFO] BUILD SUCCESS
[INFO] ------------------------------------------------------------------------
[INFO] Total time:  01:13 min
[INFO] Finished at: 2026-11-25T18:27:51-03:00
[INFO] ------------------------------------------------------------------------
```

---

Assinado por: OpenCode Backend
