# RELATÓRIO DE ENTREGA — TASK-LN-04B

**Tarefa:** Polimento LN: Fallback `listVolumes` no Leitor, Numeração Contínua e Extração `VolumeAccordionItem`  
**Spec:** `docs/orquestracao/frontend/tasks/TASK-LN-04B-READER-NAV-AND-VOLUME-NUMBERING.md`  
**Status:** Concluída  

---

## 1. Resumo das Implementações

1. **Fallback `workApi.listVolumes(work.id)` no Leitor (`frontend/src/components/reader/useReaderState.ts`):**
   - Extraído helper `extractOrderedChapterNumbers(work)` que ordena volumes por `volumeNumber` e capítulos por `number` (ou `work.chapters` caso não haja volumes).
   - Quando `work.volumes` e `work.chapters` estão vazios (ex.: capítulo aberto diretamente do Feed ou URL), o `useEffect` busca `workApi.listVolumes(work.id)` em background com guard `active`, ordenando os capítulos por `volumeNumber` e `chapterNumber` para preencher `orderedChapterNumbers` (mantendo fallback para `workApi.getWorkBySlug(work.slug)` caso `listVolumes` retorne vazio ou falhe).
   - Garante atalhos `← / →` e navegação entre capítulos contínuos mesmo cruzando fronteiras de volumes.

2. **Numeração Contínua entre Volumes e Aviso de `PROLOGUE` (`CreatorChaptersPage.tsx`, `useLightNovelEditor.ts`, `LightNovelChapterWizard.tsx`, `NovelDetailsStep.tsx`):**
   - **`CreatorChaptersPage.tsx`:** consolida `allExistingChapterNumbers` unindo `chapters` e todos os capítulos de `volumes` (`v.chapters`), calculando `suggestedNextChapterNumber = max + 1` (nunca reiniciando em `1` ao criar no Volume 2+). Também inclui `selectedWork.id` na `key` do `ChapterPublishWizard` para remontagem limpa ao trocar de obra.
   - **`useLightNovelEditor.ts`:** consolida `allExistingNumbers` (`existingChapterNumbers` + capítulos de todos os `volumes`), calcula `resolvedNextChapterNumber` sempre como `max + 1` (nunca reiniciando em `1`), atualiza automaticamente o título padrão `Capítulo X` caso os volumes/capítulos cheguem assincronamente com `!dirty`, calcula `prologueTaken` considerando todos os volumes da obra e expõe `nextChapterNumber: resolvedNextChapterNumber` (consumido também em `LightNovelChapterWizard.tsx`).
   - **`NovelDetailsStep.tsx`:** remove bloqueio silencioso (`disabled`) no botão de `PROLOGUE` quando `prologueTaken` é verdadeiro, marcando com `aria-disabled` + selo `"Capítulo 0 já existe na obra"` e exibindo alerta claro (`role="alert"`) + mensagem de erro ao tentar selecionar `PROLOGUE` (enquanto `typeError` e `maxStep = 1` impedem avançar ou publicar um segundo capítulo `0`).

3. **Extração Anti-Monólito (`VolumeAccordionItem.tsx` + `WorkChapterList.tsx`):**
   - Extraído `frontend/src/components/work/VolumeAccordionItem.tsx` com a renderização completa do item de sanfona do volume (capa, status `FINALIZADO`/`EM ANDAMENTO`, contagem de capítulos, lista de capítulos com badges `typeLabel`, `Continuar de onde parou`, `Lido`, `Novo`, visualizações/curtidas, early access e download offline).
   - `frontend/src/components/work/WorkChapterList.tsx` ficou enxuto, delegando a renderização de cada volume para `<VolumeAccordionItem />` com 100% do comportamento preservado.

---

## 2. Arquivos Criados e Modificados

- **Criados:**
  - `frontend/src/components/work/VolumeAccordionItem.tsx`
  - `frontend/src/components/reader/__tests__/useReaderState.test.ts`
  - `frontend/src/components/creator/novel/__tests__/NovelDetailsStep.test.tsx`
- **Modificados:**
  - `frontend/src/components/reader/useReaderState.ts`
  - `frontend/src/pages/CreatorChaptersPage.tsx`
  - `frontend/src/components/creator/LightNovelChapterWizard.tsx`
  - `frontend/src/components/creator/novel/useLightNovelEditor.ts`
  - `frontend/src/components/creator/novel/NovelDetailsStep.tsx`
  - `frontend/src/components/work/WorkChapterList.tsx`
  - `frontend/src/components/creator/novel/__tests__/useLightNovelEditor.test.ts`
  - `frontend/src/components/work/__tests__/WorkChapterList.test.tsx`

---

## 3. Verificações e Testes Executados

- **Build TypeScript + Vite (`npm run build`):** `tsc && vite build` concluído com **0 erros** (`1767 modules transformed`, built in `2.75s`).
- **Suíte Vitest (`npm test -- --run`):** **18 arquivos de teste / 91 testes passando com 0 falhas**, incluindo:
  - `useReaderState.test.ts` (3 testes: fallback `workApi.listVolumes(work.id)` ordenando por `volumeNumber` e `chapterNumber`, guard `active` no unmount, skip quando `work.volumes` já está preenchido).
  - `useLightNovelEditor.test.ts` (10 testes: numeração contínua `max + 1` entre volumes e bloqueio/erro de `PROLOGUE` quando capítulo `0` já existe).
  - `NovelDetailsStep.test.tsx` (1 teste: aviso `role="alert"` ao tentar escolher `PROLOGUE` com capítulo `0` já existente).
  - `WorkChapterList.test.tsx` (2 testes: renderização SSR + interação da sanfona via `VolumeAccordionItem`).

---

## 4. Critérios de Aceite

- [x] `useReaderState.ts` preenche `orderedChapterNumbers` via `workApi.listVolumes(work.id)` quando `work.volumes` e `work.chapters` estiverem vazios.
- [x] Próximo número sugerido no wizard considera todos os capítulos da obra (todos os volumes) e avisa se `PROLOGUE` (0) já existir.
- [x] `VolumeAccordionItem.tsx` extraído de `WorkChapterList.tsx` sem regressão nos testes.
- [x] `npm run build` e `npm test -- --run` passando com **0 falhas**.
- [x] Relatório em `docs/orquestracao/frontend/relatorios/RELATORIO-TASK-LN-04B.md`.

---

Assinado por: OpenCode Frontend
