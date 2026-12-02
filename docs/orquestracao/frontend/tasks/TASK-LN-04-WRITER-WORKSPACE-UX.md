# TASK-LN-04 — Workspace do Escritor Literário (Volumes, Rich Text, Caixa de Sistema e Modo Foco)

**Responsável:** OpenCode Frontend  
**Tech Lead / Arquiteto:** Hermes (Tech Lead / Gerente / Arquiteto)  
**Prioridade:** Alta (Etapa 4 do Bloco Light Novel)  
**Pré-requisito:** `TASK-LN-01`, `TASK-LN-02` e `TASK-LN-03` concluídas

---

## 1. Objetivo Técnico
Atualizar o Workspace do Escritor para Light Novel com gestão completa de Volumes, medidor ao vivo de ilustrações (`X / 18`), editor de prosa com toolbar segura (sem HTML livre), Caixa de Sistema RPG (`system_box`), novos tipos de capítulo, contador duplo (Palavras + Caracteres), Notas do Autor dedicadas e Modo Foco (Zen Mode).

---

## 2. Arquivos de Contexto Permitidos (Orçamento de Contexto)
Leia **estritamente** estes arquivos antes de editar:
- `frontend/src/utils/proseEditorialPolicy.ts`
- `frontend/src/components/creator/novel/novelEditorTypes.ts`
- `frontend/src/components/creator/novel/useLightNovelEditor.ts`
- `frontend/src/components/creator/novel/NovelBlockEditorStep.tsx`
- `frontend/src/components/creator/novel/NovelBlockItem.tsx`
- `frontend/src/components/creator/CreatorWorksList.tsx` (ou componente onde o criador gerencia capítulos/volumes da obra — localizar via import do workspace)

---

## 3. Especificação Detalhada

### 3.1 Gestão de Volumes no Workspace do Criador
- Integrar com os endpoints da `TASK-LN-02`:
  - `GET /api/works/{workId}/volumes`
  - `POST /api/works/{workId}/volumes` (criar novo volume)
  - `PATCH /api/works/{workId}/volumes/{volumeId}` (editar título e capa própria via upload da plataforma)
  - `POST /api/works/{workId}/volumes/{volumeId}/complete` (marcar volume como `COMPLETED` / `FINALIZADO`, informando que capítulos existentes continuam editáveis)
  - `PATCH /api/works/{workId}/chapters/{chapterId}/volume` (mover capítulo entre volumes)
- Exibir no painel da obra e no editor de capítulo o **medidor ao vivo de ilustrações do volume (`X / 18`)**, bloqueando/alertando quando o capítulo atual somado ao volume ultrapassar 18 ilustrações.

### 3.2 Tipos de Capítulo & Política Editorial Espelhada
- Atualizar `proseEditorialPolicy.ts` e `useLightNovelEditor.ts` para suportar:
  - `FRONTISPIECE` (Abertura Ilustrada): exige `illustrationCount >= 1` (`<= 6`), aceita `0` caracteres de texto.
  - `PROLOGUE`, `INTERLUDE`, `EPILOGUE`, `AFTERWORD`, `SPECIAL`: piso `300` caracteres, teto `30.000`.
  - `REGULAR`: `1.000` a `30.000` caracteres.
- Seletor de Volume destino no wizard de criação de capítulo (pré-selecionado no último volume `IN_PROGRESS`).

### 3.3 Toolbar Segura, `SystemBoxBlock`, Contador Duplo, Notas e Modo Foco
- **Toolbar segura no `TextBlock` (`NovelBlockItem`):** botões para aplicar na seleção do textarea `**negrito**`, `*itálico*`, `__sublinhado__`, `~~tachado~~` e `[center]...[/center]` (zero HTML livre).
- **Novo bloco `SystemBoxBlock` (`type: 'system_box'`):** botão "+ Caixa de Sistema RPG" no `NovelBlockEditorStep`, com inputs de `title` (máx. 200) e `text` (máx. 5.000), enviando `version: 2` no `blocksJson` e somando `text` na contagem editorial.
- **Contador Duplo:** exibir contagem de **palavras** em destaque ao lado da contagem de caracteres da política.
- **Notas do Autor (`authorNoteTop` e `authorNoteBottom`):** campos dedicados (máx. 2.000 chars cada) com aviso explícito de que não entram na contagem de palavras/caracteres do capítulo.
- **Modo Foco (Zen Mode):** botão para expandir o editor em tela cheia ocultando barras/menus laterais da plataforma (`Esc` ou botão "Sair do Modo Foco" para restaurar).

---

## 4. Critérios de Aceite
- [ ] Painel de Volumes no Workspace do Criador (criar, editar título/capa, finalizar, mover capítulos, medidor `X / 18`).
- [ ] `FRONTISPIECE`, `INTERLUDE`, `EPILOGUE`, `AFTERWORD` selecionáveis e validados no front conforme o backend.
- [ ] Toolbar segura de formatação + bloco `system_box` (`version: 2`) + contador duplo (palavras + chars) + Notas do Autor.
- [ ] Modo Foco (Zen Mode) funcional.
- [ ] `npm run build` e suíte Vitest (`npm test`, incluindo `useLightNovelEditor.test.ts`) passando com **0 falhas**.

---

## 5. Entrega Esperada
Ao finalizar, gere o relatório técnico em:
- `docs/orquestracao/frontend/relatorios/RELATORIO-TASK-LN-04.md`
Assinando como: `Assinado por: OpenCode Frontend`

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
