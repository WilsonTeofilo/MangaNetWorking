# RELATÓRIO DE ENTREGA — TASK-LN-04

**Tarefa:** Workspace do Escritor Literário (Volumes, Rich Text, Caixa de Sistema e Modo Foco)  
**Spec:** `docs/orquestracao/frontend/tasks/TASK-LN-04-WRITER-WORKSPACE-UX.md`  
**Status:** Concluída  

---

## 1. Resumo das Implementações

1. **Gestão de Volumes no Workspace do Criador (`CreatorVolumesPanel.tsx` + `CreatorChaptersPage.tsx` + `workApi.ts`):**
   - Integração completa com `GET /api/works/{workId}/volumes`, `POST /api/works/{workId}/volumes`, `PATCH /api/works/{workId}/volumes/{volumeId}`, `POST /api/works/{workId}/volumes/{volumeId}/complete` e `PATCH /api/works/{workId}/chapters/{chapterId}/volume`.
   - Criação de volumes com título opcional e capa recortada via `ImageCropper` + upload na plataforma (`storageApi.uploadFile`).
   - Edição de título/capa, finalização de volume (`COMPLETED`) com aviso de que capítulos existentes permanecem editáveis e seletor para mover capítulos entre volumes diretamente na lista de capítulos.
   - Medidor ao vivo de ilustrações do volume (`X / 18`) no painel da obra e na barra editorial do editor (`NovelBlockEditorStep.tsx`), bloqueando avanço/publicação quando `projectedVolumeIllustrations > volumeMaxIllustrations`.

2. **Tipos de Capítulo e Política Editorial Espelhada (`proseEditorialPolicy.ts`, `novelEditorTypes.ts`, `useLightNovelEditor.ts`, `NovelDetailsStep.tsx`, `apiMappers.ts`):**
   - Suporte completo a `REGULAR` (`1.000`–`30.000` chars), `PROLOGUE` (cap. 0, mín. `300` chars), `FRONTISPIECE` (`illustrationCount >= 1` até `6`, aceita `0` chars de texto), `INTERLUDE`, `EPILOGUE`, `AFTERWORD` e `SPECIAL` (mín. `300`, máx. `30.000` chars).
   - Seletor de Volume de destino no passo 1 (`NovelDetailsStep.tsx`) pré-selecionado automaticamente no último volume `IN_PROGRESS` (`pickDefaultVolumeId`).
   - Correção de tipagem em `frontend/src/utils/apiMappers.ts` (`ReleaseRow.chapterType: ChapterType`) para alinhar todos os 7 valores de `ChapterType`.

3. **Toolbar Segura, `SystemBoxBlock` (`version: 2`), Contador Duplo, Notas do Autor e Modo Foco:**
   - **Toolbar segura (`NovelBlockItem.tsx`):** botões para `**negrito**`, `*itálico*`, `__sublinhado__`, `~~tachado~~` e `[center]...[/center]` aplicados à seleção do `textarea` (zero HTML livre, zero `dangerouslySetInnerHTML`).
   - **Bloco `system_box` (`NovelBlockEditorStep.tsx`, `NovelBlockItem.tsx`, `NovelReaderPreviewModal.tsx`):** botão `+ CAIXA DE SISTEMA RPG`, inputs de `title` (máx. 200) e `text` (máx. 5.000), envio automático de `version: 2` no `blocksJson` e contabilização de `text` na validação editorial.
   - **Contador Duplo:** exibição destacada de `PALAVRAS` (`countTotalVisibleWords`) ao lado de `CARACTERES` (`countTotalVisibleChars`).
   - **Notas do Autor (`authorNoteTop` e `authorNoteBottom`):** campos dedicados (máx. 2.000 chars cada) com aviso explícito de não contabilização na política editorial e pré-visualização em `NovelReaderPreviewModal.tsx`.
   - **Modo Foco (Zen Mode):** expansão em tela cheia ocultando barras/menus laterais da plataforma, com saída via `Esc` ou botão `SAIR DO MODO FOCO`.

---

## 2. Arquivos Criados e Modificados

- **Criados:**
  - `frontend/src/components/creator/volumes/CreatorVolumesPanel.tsx`
- **Modificados:**
  - `frontend/src/api/workApi.ts`
  - `frontend/src/components/creator/ChapterPublishWizard.tsx`
  - `frontend/src/components/creator/LightNovelChapterWizard.tsx`
  - `frontend/src/components/creator/novel/NovelBlockEditorStep.tsx`
  - `frontend/src/components/creator/novel/NovelBlockItem.tsx`
  - `frontend/src/components/creator/novel/NovelDetailsStep.tsx`
  - `frontend/src/components/creator/novel/NovelReaderPreviewModal.tsx`
  - `frontend/src/components/creator/novel/NovelReviewStep.tsx`
  - `frontend/src/components/creator/novel/novelEditorTypes.ts`
  - `frontend/src/components/creator/novel/useLightNovelEditor.ts`
  - `frontend/src/components/creator/novel/__tests__/useLightNovelEditor.test.ts`
  - `frontend/src/pages/CreatorChaptersPage.tsx`
  - `frontend/src/utils/apiMappers.ts`
  - `frontend/src/utils/proseEditorialPolicy.ts`

---

## 3. Verificações e Testes Executados

- **Segurança XSS:** verificado via busca em `frontend/src/` que não há uso de `dangerouslySetInnerHTML` em código de produção (apenas comentários/descrição de teste em `ProseInlineRenderer`).
- **Build TypeScript + Vite (`npm run build`):** `tsc && vite build` concluído com **0 erros** (`1766 modules transformed`).
- **Suíte Vitest (`npm test -- --run`):** **16 arquivos de teste / 84 testes passando com 0 falhas**, incluindo `useLightNovelEditor.test.ts` (8 testes cobrindo rascunho, step lock, payload `blocksJson` v1 e v2 com `system_box`, `authorNoteTop`/`authorNoteBottom`, `FRONTISPIECE` e cota `X / 18`).

---

## 4. Critérios de Aceite

- [x] Painel de Volumes no Workspace do Criador (criar, editar título/capa, finalizar, mover capítulos, medidor `X / 18`).
- [x] `FRONTISPIECE`, `INTERLUDE`, `EPILOGUE`, `AFTERWORD` selecionáveis e validados no front conforme o backend.
- [x] Toolbar segura de formatação + bloco `system_box` (`version: 2`) + contador duplo (palavras + chars) + Notas do Autor.
- [x] Modo Foco (Zen Mode) funcional.
- [x] `npm run build` e suíte Vitest (`npm test`, incluindo `useLightNovelEditor.test.ts`) passando com **0 falhas**.

---

Assinado por: OpenCode Frontend
