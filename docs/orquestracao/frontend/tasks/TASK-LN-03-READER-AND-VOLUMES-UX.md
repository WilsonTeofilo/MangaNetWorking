# TASK-LN-03 — Estante de Volumes em Sanfona & Leitor de Prosa Completo

**Responsável:** OpenCode Frontend  
**Tech Lead / Arquiteto:** Hermes (Tech Lead / Gerente / Arquiteto)  
**Prioridade:** Alta (Etapa 3 do Bloco Light Novel)  
**Pré-requisito:** `TASK-LN-01` e `TASK-LN-02` concluídas no Backend

---

## 1. Objetivo Técnico
Entregar a experiência completa do **Leitor de Light Novel** na Página da Obra e no Leitor de Prosa, consumindo os contratos reais entregues em `TASK-LN-01` e `TASK-LN-02` (`volumes`, `authorNoteTop/Bottom`, `SystemBoxBlock`, `ChapterType`), seguindo estritamente `DESIGN-SYSTEM-OFICIAL.md` e `NEGATIVE-PROMPTS-FRONTEND.md`.

---

## 2. Arquivos de Contexto Permitidos (Orçamento de Contexto)
Leia **estritamente** estes arquivos antes de editar:
- `frontend/src/types.ts` (ou onde `Work`, `Chapter`, `VolumeSummary` estão tipados)
- `frontend/src/pages/WorkDetailPage.tsx`
- `frontend/src/components/work/WorkChapterList.tsx`
- `frontend/src/components/work/useWorkDetailData.ts`
- `frontend/src/pages/ReaderPage.tsx`
- `frontend/src/components/reader/ProseReaderView.tsx`
- `frontend/src/components/reader/ReaderProseSettingsBar.tsx`
- `frontend/src/components/reader/readerTypes.ts`
- `frontend/src/components/reader/useReaderTelemetry.ts`
- `frontend/src/components/reader/ChapterEndPanel.tsx`

---

## 3. Especificação Detalhada

### 3.1 Estante de Volumes em Sanfona (`WorkDetailPage` / `WorkChapterList`)
- Atualizar tipos (`VolumeSummary`, `ChapterType`, `authorNoteTop`, `authorNoteBottom`, `system_box`) para espelhar `WorkDetailsResponseDto` e `ChapterReadResponseDto`.
- Quando a obra possuir `volumes` (ou fallback para `Volume 1` se ausente em resposta legada), exibir os capítulos agrupados em **Sanfona (Accordion) por Volume**:
  - Cabeçalho de cada Volume: miniatura da capa do volume (fallback para capa da obra), título (`Volume N` ou `Volume N — Título`), contagem de capítulos e badge **`FINALIZADO`** (`COMPLETED`) ou **`EM ANDAMENTO`** (`IN_PROGRESS`).
  - **Abertura inteligente:** expandir por padrão apenas o Volume onde está o capítulo de retomada (`resumeChapter`), ou o último Volume disponível para novos visitantes; volumes anteriores concluídos iniciam recolhidos.
  - **Badges por capítulo:** `Lido` (discreto), `Continuar de onde parou` (destaque), `Novo` (capítulo publicado recentemente), e rótulo do tipo (`Abertura Ilustrada`, `Prólogo`, `Interlúdio`, `Epílogo`, `Posfácio`).

### 3.2 Leitor de Prosa (`ProseReaderView` + `ReaderProseSettingsBar` + `ReaderPage`)
1. **4 Temas de Leitura:**
   - Adicionar `theme: 'dark' | 'sepia' | 'light' | 'amoled'` em `ProseSettings` (persistido em `localStorage`).
   - Seletor visual na `ReaderProseSettingsBar`: **Escuro** (padrão), **Sépia** (tom papel quente com contraste confortável), **Claro** e **AMOLED** (`#000000` puro).
2. **Lightbox / Zoom de Ilustrações:**
   - Clicar em qualquer ilustração dentro do texto abre um modal Lightbox em tela cheia (com fechamento por `Esc`, clique no backdrop ou botão `X`), legenda (`altText`) e zoom toggle (`1x` / `1.5x` ou ajuste à tela), sem corte de `50vh` no modal.
3. **Cabeçalho de Ritmo:**
   - No topo do `ProseReaderView`, exibir contagem total de palavras e tempo estimado de leitura (ex.: `2.150 palavras · ~9 min`, considerando ~230 palavras/min) calculados sobre `proseBlocks` / `proseContent` (sem incluir `authorNoteTop/Bottom`).
4. **Renderizador Seguro (ZERO `dangerouslySetInnerHTML`) & `SystemBoxBlock`:**
   - Criar helper React puro (`ProseInlineRenderer`) que converte texto seguro em JSX para: `**negrito**`, `*itálico*`, `__sublinhado__`, `~~tachado~~` e `[center]...[/center]`, sem nunca injetar HTML bruto.
   - Suportar bloco `type === 'system_box'` (`content: { title, text }`) com card estilizado (borda pixel/RPG do Design System, título em destaque e corpo formatado via `ProseInlineRenderer`).
5. **Notas do Autor Isoladas:**
   - Exibir cards colapsáveis/distintos no topo (`authorNoteTop`) e no rodapé (`authorNoteBottom`, antes do `ChapterEndPanel`) quando presentes na resposta do capítulo.
6. **Atalhos de Teclado & Navegação Fluida:**
   - Atalhos `←` (capítulo anterior) e `→` (próximo capítulo, cruzando automaticamente entre volumes pela ordem da obra), ignorando quando o foco estiver em `input`, `textarea`, `select` ou lightbox aberto.
7. **Correções de UX Auditadas:**
   - Corrigir disparo prematuro do `AdOverlay` durante scroll em prosa (garantir que só dispare no momento intencionado de transição/fim, nunca no meio da leitura inicial).
   - Corrigir recorte/sobreposição de barras `sticky` no topo do `ReaderPage` / `ProseReaderView`.
   - Em `ChapterEndPanel` e `ReaderNavigationFooter`: botão desabilitado ("PRÓXIMO CAP." quando no último capítulo) deve ter aparência claramente desabilitada (`opacity-40 cursor-not-allowed`, sem hover ativo).

---

## 4. Critérios de Aceite
- [ ] Estante de Volumes em sanfona na `WorkDetailPage` com capa do volume, badges `FINALIZADO`/`EM ANDAMENTO`, abertura inteligente e badges de capítulo.
- [ ] `ReaderProseSettingsBar` com 4 temas (`dark`, `sepia`, `light`, `amoled`) aplicados no `ProseReaderView` / `ReaderPage`.
- [ ] Lightbox ao clicar em ilustrações + cabeçalho com palavras e tempo estimado.
- [ ] Renderização segura (sem `dangerouslySetInnerHTML`) de marcação inline e `SystemBoxBlock` + cards de `authorNoteTop` / `authorNoteBottom`.
- [ ] Atalhos `←`/`→`, correção do `AdOverlay`, correção de barras `sticky` e estado visual de botão desabilitado.
- [ ] `npm run build` e suíte Vitest (`npm test`) passando com **0 falhas**.

---

## 5. Entrega Esperada
Ao finalizar, gere o relatório técnico em:
- `docs/orquestracao/frontend/relatorios/RELATORIO-TASK-LN-03.md`
Assinando como: `Assinado por: OpenCode Frontend`

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
