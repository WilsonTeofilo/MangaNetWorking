# TASK-LN-01 — Limpeza Editorial de Prosa, Novos Tipos de Capítulo e Notas do Autor

**Responsável:** OpenCode Backend  
**Tech Lead / Arquiteto:** Hermes (Tech Lead / Gerente / Arquiteto)  
**Prioridade:** Alta (Etapa 1 do Bloco Light Novel)  
**Pré-requisito:** Nenhum

---

## 1. Objetivo Técnico
Preparar o domínio de capítulos em prosa (Light Novel) com Clean Code e segurança estrita antes da introdução de Volumes (`TASK-LN-02`):
1. Eliminar duplicação de sanitização e contagem de caracteres entre `ChapterBlocksPolicy` e `ProseEditorialPolicy`.
2. Expandir `ChapterType` para suportar os tipos literários completos: `FRONTISPIECE`, `INTERLUDE`, `EPILOGUE`, `AFTERWORD` (além de `REGULAR`, `PROLOGUE`, `SPECIAL`).
3. Implementar regra editorial específica para `FRONTISPIECE` (abertura ilustrada do volume): exige pelo menos 1 bloco `IllustrationBlock` e permite 0 caracteres de texto.
4. Adicionar campos dedicados e sanitizados de Notas do Autor (`authorNoteTop` e `authorNoteBottom`) na tabela `chapters`, nos DTOs de criação/edição/leitura, isolados da contagem de palavras/caracteres.
5. Suportar validação segura de texto enriquecido (apenas marcação inline controlada / Caixa de Sistema RPG) sem permitir HTML livre ou XSS.

---

## 2. Arquivos de Contexto Permitidos (Orçamento de Contexto)
Leia **estritamente** estes arquivos antes de editar:
- `backend/src/main/java/com/manganetworking/domain/enums/ChapterType.java`
- `backend/src/main/java/com/manganetworking/service/work/ChapterBlocksPolicy.java`
- `backend/src/main/java/com/manganetworking/service/work/ProseEditorialPolicy.java`
- `backend/src/main/java/com/manganetworking/domain/relational/ChapterEntity.java`
- `backend/src/main/java/com/manganetworking/service/work/ChapterApplicationService.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/CreateChapterRequestDto.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/UpdateChapterRequestDto.java`
- `backend/src/main/java/com/manganetworking/service/work/dto/ChapterReadResponseDto.java`

---

## 3. Especificação Detalhada

### 3.1 Clean Code: Utilitário Único de Sanitização de Prosa (`ProseTextSanitizer`)
- Criar classe utilitária package-private ou pública em `com.manganetworking.service.work` (`ProseTextSanitizer`) contendo:
  - Remoção de `<script>...</script>`, tags HTML `<[^>]*>` e esquema `javascript:`.
  - Normalização Unicode `Normalizer.Form.NFC` e quebra de linha `\n`.
  - `visibleCharacterCount(String normalizedText)` via `codePointCount`.
- Fazer `ChapterBlocksPolicy` e `ProseEditorialPolicy` reutilizarem `ProseTextSanitizer`, removendo os `Pattern` e métodos duplicados.

### 3.2 Expansão de `ChapterType`
- Adicionar ao enum `ChapterType`:
  - `FRONTISPIECE` (Abertura colorida / fichas ilustradas do volume)
  - `INTERLUDE` (Interlúdio)
  - `EPILOGUE` (Epílogo)
  - `AFTERWORD` (Posfácio / Atogaki)
- Regras de validação em `ChapterBlocksPolicy` e `ChapterApplicationService`:
  - `PROLOGUE` continua sendo capítulo `0` e único por obra (ou por volume quando `TASK-LN-02` entrar; por ora manter regra atual de `chapterNumber == 0` para `PROLOGUE`).
  - `FRONTISPIECE`: aceita apenas `ChapterFormat.PROSE` com `blocksJson`; **exige** `illustrationCount >= 1` (e respeita `<= 6` por capítulo); **não exige** bloco de texto nem mínimo de caracteres (`0` caracteres permitidos).
  - `INTERLUDE`, `EPILOGUE`, `AFTERWORD`: seguem o piso flexível de `SPECIAL_MIN_VISIBLE_CHARACTERS` (300 caracteres) e teto `MAX_VISIBLE_CHARACTERS_TOTAL` (30.000).
  - `REGULAR`: mantém `1.000` a `30.000` caracteres visíveis.

### 3.3 Rich Text Estruturado Seguro & Caixa de Sistema (`TextBlock` / `SystemBoxBlock`)
- **PROIBIDO HTML livre.** Toda formatação dentro de `TextBlock` usa marcação textual controlada (ex.: `**negrito**`, `*itálico*`, `__sublinhado__`, `~~tachado~~`, `[center]...[/center]`), que continua passando integralmente pela sanitização anti-HTML/anti-XSS do `ProseTextSanitizer` (qualquer tag `<...>` é removida).
- Opcionalmente, adicionar suporte em `ChapterBlockDto` (mantendo compatibilidade retroativa com `version = 1`, ou aceitando `version` 1 e 2) para bloco `SystemBoxBlock` (`"type": "system_box"` com `"content": { "title": String, "text": String }`), sanitizando `title` e `text` com `ProseTextSanitizer` e somando `text` na contagem de caracteres visíveis do capítulo (respeitando teto de 30.000).

### 3.4 Notas do Autor Isoladas (`authorNoteTop` e `authorNoteBottom`)
- **Migration Flyway:** Criar `backend/src/main/resources/db/migration/V28__chapter_author_notes.sql` (a última atual é `V27`):
  - `ALTER TABLE chapters ADD COLUMN author_note_top VARCHAR(2000);`
  - `ALTER TABLE chapters ADD COLUMN author_note_bottom VARCHAR(2000);`
- Atualizar `ChapterEntity`, `CreateChapterRequestDto`, `UpdateChapterRequestDto` e `ChapterReadResponseDto`:
  - Aceitar `authorNoteTop` e `authorNoteBottom` opcionais (máx. 2.000 caracteres cada).
  - Sanitizar ambos com `ProseTextSanitizer.normalizePlainText(...)` no backend antes de persistir (se resultar vazio/blank após sanitização, gravar `null`).
  - Garantir que `authorNoteTop` e `authorNoteBottom` **nunca** sejam somados na validação de caracteres mínimos/máximos do capítulo.
  - Garantir retrocompatibilidade com construtores/chamadas existentes nos testes de `CreateChapterRequestDto`, `UpdateChapterRequestDto` e `ChapterReadResponseDto`.

---

## 4. Critérios de Aceite
- [ ] `ProseTextSanitizer` criado e reutilizado por `ChapterBlocksPolicy` e `ProseEditorialPolicy` (zero regex duplicado).
- [ ] `ChapterType` possui `REGULAR`, `PROLOGUE`, `SPECIAL`, `FRONTISPIECE`, `INTERLUDE`, `EPILOGUE`, `AFTERWORD`.
- [ ] `FRONTISPIECE` aceita capítulo em blocos com 1+ ilustração e 0 caracteres de texto, e rejeita `FRONTISPIECE` sem ilustração.
- [ ] `SystemBoxBlock` (`type = "system_box"`) e marcação inline segura validados sem aceitar HTML/script.
- [ ] Migration `V28__chapter_author_notes.sql` criada e aplicada com sucesso nos testes.
- [ ] `authorNoteTop` e `authorNoteBottom` persistidos sanitizados, retornados no `ChapterReadResponseDto`, e isolados da contagem editorial do capítulo.
- [ ] Testes unitários/integração cobrindo `FRONTISPIECE`, novos `ChapterType`, `SystemBoxBlock`, `authorNoteTop/Bottom` e sanitização XSS.
- [ ] `mvn test` rodando com **100% de sucesso (0 falhas, 0 erros)**.

---

## 5. Entrega Esperada
Ao finalizar, gere o relatório técnico em:
`docs/orquestracao/backend/relatorios/RELATORIO-TASK-LN-01.md`
Assinando como: `Assinado por: OpenCode Backend`

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
