# PLAN-MANGA-VOLUMES-ONESHOT-UX.md
## Planejamento Editorial e UX — Mangá: Volumes, Capítulos Semanais e One-Shots

**Status:** REVISADO (v2.1 — Pesquisa Real + Auditoria de Código + Auditoria Visual em Localhost)  
**Data:** 25/11/2026  
**Responsável:** Hermes (Tech Lead & Arquiteto Principal)  
**Referência Irmã:** `PLAN-LIGHT-NOVEL-VOLUMES-UX.md`

---

## 1. Contexto e Objetivo

Este documento consolida a pesquisa real em plataformas e editoras de mangá (**Shueisha / Weekly Shōnen Jump, MANGA Plus Creators, Tezuka & Akatsuka Awards, MangaDex, NamiComi, GlobalComix e Webtoon**) cruzada com a auditoria direta do código-fonte do **MangaNetWorking**.

Objetivo: fechar as regras de domínio e UX para **Mangás Serializados**, **Volumes (Tankōbon)**, **One-Shots** e **Organização do Feed** antes de fatiar em `TASK-XXX`.

---

## 2. Pesquisa Real de Mercado (Fatos Verificados)

### 2.1 Capítulos Semanais e Estreias
- **Revistas Semanais (WSJ, Shōnen Magazine, Sunday):** **15 a 20 páginas** (média real de **19 páginas**). Abaixo de 15 páginas só ocorre em *4-koma/gag manga* (4–7 pgs) ou em situações excepcionais de saúde do autor.
- **Revistas Quinzenais (Bi-weekly):** **22 a 30 páginas**.
- **Revistas Mensais (Jump SQ, Ultra Jump):** **35 a 50+ páginas**.
- **Capítulo de Estreia (`DEBUT` / Cap. 1):** **45 a 70 páginas** (média de 45–54 pgs na WSJ para apresentar mundo e personagens).
- **Plataformas Indie (MANGA Plus Creators, NamiComi, GlobalComix):** Não impõem trava dura de upload para evitar atrito, mas o *MANGA Plus Creators* recomenda explicitamente **mais de 8 páginas** apenas para concorrer ao prêmio mensal, e limita lotes a **100 páginas / 5 MB por arquivo**.

### 2.2 Volumes (*Tankōbon* Real — Sem "Meio-Tanko")
- **Padrão comercial (*Tankōbon*):** **180 a 200 páginas** (raramente abaixo de **160** ou acima de **210** páginas no impresso; *4-koma* costuma ter 120–140 pgs).
- **Como fecha a conta:**
  - Série semanal (~19 pgs/cap): **8 a 10 capítulos** = ~170–190 pgs + extras (*omake*).
  - Série mensal (~40 pgs/cap): **4 a 6 capítulos** = ~180–200 pgs.
- **Conclusão crítica:** Permitir fechar um Volume com 80 páginas (como sugerido na v1.0) **cria o "meio-tankōbon" na prática**. Para manter o padrão de Volume real pedido para o produto, o piso para finalizar um Volume precisa ser compatível com um *tankōbon* de verdade (**mínimo 140 páginas**), com teto folgado de **250 páginas**.

### 2.3 One-Shots (*Yomikiri* 読み切り)
- **Tezuka Award (Shōnen Jump - História):** **31 páginas** (clássico) até **45–55 páginas**.
- **Akatsuka Award (Comédia):** **15, 19 ou 31 páginas**.
- **One-Shots digitais / indie (Jump+, MangaDex, NamiComi):** **15 a 60 páginas** na maioria absoluta; obras experimentais mais densas chegam a **80–100 páginas**.
- **Por que 500–600 páginas está errado:** 500 páginas equivale a **2,5 a 3 volumes inteiros** de mangá. Isso é uma série fechada ou omnibus, nunca um one-shot.

### 2.4 Organização de Feed (Sem Poluição)
- **MangaDex:** Separa `Latest Updates` (global) de `Follows` (seguidos); usa tag/flag `Oneshot` filtrável e separa status (`Ongoing`, `Completed`, `Hiatus`).
- **NamiComi:** Tem toggle explícito `"Oneshot"` no upload (dispensa número de capítulo e volume). **Regra anti-spam:** editar um capítulo já publicado **não** reenvia a obra para o topo do feed nem dispara notificação de novo capítulo.
- **GlobalComix:** One-shot sobe como release único; atualizações posteriores no mesmo release não spammam seguidores.

---

## 3. Decisões de Domínio Fechadas (Mangá vs. One-Shot)

### 3.1 Reciclagem da Arquitetura de Light Novel (`PLAN-LIGHT-NOVEL-VOLUMES-UX.md`)
A mesma hierarquia limpa da Light Novel se aplica ao **Mangá Serializado**:

```
Mangá Serializado:
  Obra (WorkFormat.MANGA, publicationType = SERIALIZED)
   └── Volume 1 [EM_ANDAMENTO -> FINALIZADO] (capa própria do volume)
         ├── Prólogo (PROLOGUE - cap 0, opcional)
         ├── Capítulo 1 (DEBUT ou REGULAR)
         ├── Capítulos 2, 3, ... (REGULAR)
         └── Extras / Omake (SPECIAL)
   └── Volume 2 [EM_ANDAMENTO]
         └── ...

One-Shot:
  Obra (WorkFormat.MANGA, publicationType = ONE_SHOT)
   └── [SEM Volumes]
         └── Capítulo único (ONESHOT_CHAPTER: 15–100 páginas)
```

> [!IMPORTANT]
> **Por que `ONE_SHOT` NÃO deve estar em `WorkFormat`:**  
> No código atual (`WorkFormat.java`, `FeedController.java`, `HomePage.tsx`, `CatalogPage.tsx`), `WorkFormat` representa a **mídia** (`MANGA` vs `LIGHT_NOVEL`). Um one-shot de mangá **é um Mangá** (usa `IMAGE_PAGES` e o `MangaReaderView`). Misturar formato de mídia com modelo de publicação quebraria filtros e impediria one-shots de Light Novel no futuro.  
> **Decisão:** Manter `WorkFormat` (`MANGA`, `LIGHT_NOVEL`) e adicionar `WorkPublicationType` (`SERIALIZED`, `ONE_SHOT`) na entidade `WorkEntity` e no `WorkFeedDocument`.

### 3.2 Limites de Páginas por Tipo de Capítulo (`IMAGE_PAGES`)

| Tipo (`ChapterType`) | Mínimo (Trava) | Máximo (Trava) | Recomendação Suave na UI | Uso Editorial |
|---|---:|---:|---|---|
| **`REGULAR`** | **14 páginas** | **45 páginas** | *"Padrão semanal: 15–24 pgs"* | Capítulo semanal/quinzenal normal. Evita picotamento de 3–5 pgs para farmar feed. |
| **`DEBUT`** *(novo)* | **20 páginas** | **70 páginas** | *"Estreias costumam ter 45–55 pgs"* | Capítulo 1 de estreia com fôlego de worldbuilding. (Opcional: pode usar `REGULAR` se quiser). |
| **`PROLOGUE`** | **6 páginas** | **30 páginas** | *"Prólogo curto de abertura (Cap. 0)"* | Abertura atmosférica antes do Cap. 1. |
| **`SPECIAL`** | **4 páginas** | **45 páginas** | *"Extras, 4-koma, fichas ou omake"* | Conteúdo bônus curto (4-koma, extras de volume, avisos ilustrados). |
| **`ONESHOT_CHAPTER`** *(novo)* | **15 páginas** | **100 páginas** | *"One-shots costumam ter 24–60 pgs"* | Capítulo único e fechado de obra `ONE_SHOT`. |

> [!NOTE]
> **Por que 14 páginas de mínimo no `REGULAR` (e não 8)?**  
> 8 páginas como mínimo de capítulo regular abre brecha para o escritor fatiar 1 capítulo de 16 páginas em 2 partes de 8 páginas para aparecer duas vezes no feed. Com **14 páginas** no `REGULAR` e **4 páginas** no `SPECIAL`, garantimos qualidade mínima na serialização sem impedir extras curtos ou *4-koma*.

### 3.3 Regras de Volume de Mangá (*Tankōbon* Real)
1. **Zero atrito na criação:** Toda obra `MANGA` + `SERIALIZED` nasce automaticamente com `Volume 1 (EM_ANDAMENTO)` criado (espelho exato da Light Novel).
2. **Sem trava rígida de número de capítulos:** Não travar em "X capítulos" (mensais têm menos capítulos que semanais).
3. **Trava real de páginas para finalizar um Volume (`FINALIZADO`):**
   - **Mínimo para finalizar:** **140 páginas** somadas entre os capítulos do volume (impede "meio-tankōbon").
   - **Máximo por Volume:** **250 páginas** (folga generosa acima dos 180–200 comerciais para não cortar um clímax no meio).
   - **Dica visual na UI:** Barra de progresso do Volume: `0 — [140 mín] — [180–200 ideal] — 250 máx`.
4. **Capa própria do Volume:** Cada volume aceita sua própria capa (exibida na estante de volumes da obra).
5. **Edição após finalizado:** Marcar `FINALIZADO` é um sinal editorial para o leitor maratonar; o autor ainda pode corrigir páginas ou trocar uma imagem defeituosa sem gerar spam no feed.

---

## 4. Organização do Feed & Descoberta (Sem Poluição)

O `FeedController.java` e o `WorkFeedDocument.java` já separam `MANGA` e `LIGHT_NOVEL`. Para suportar One-Shots e Concluídos sem poluir o feed de lançamentos:

1. **Feed Principal ("Lançamentos Recentes" / `fresh`):**
   - Exibe apenas obras `SERIALIZED` que receberam **novo capítulo publicado** (edições de capítulos antigos não sobem a obra no feed).
   - One-shots **não** concorrem com capítulos semanais nessa timeline de atualizações contínuas.
2. **Seção Dedicada na Home & Filtro no Catálogo:**
   - Adicionar carrossel/seção **"One-Shots"** na Home (ordenado por publicação/engajamento).
   - No `CatalogPage`, adicionar filtro por **Publicação**: `Todos | Séries | One-Shots` e manter/reforçar **Status**: `Em andamento | Concluídos`.
3. **Badges Claras nos Cards:**
   - `ONE-SHOT` (destaque visual distinto para leitura fechada imediata, exibindo contagem de páginas em vez de "X caps").
   - `EM ANDAMENTO` / `CONCLUÍDO` para séries.
   - `VOL. X FINALIZADO` quando um volume fecha na página da obra.

---

## 5. Auditoria Real do Código Atual (Sem Achismos)

### 5.1 O que JÁ EXISTE no projeto hoje (não precisa reinventar)
- **Reader com 2 modos (`MangaReaderView.tsx` + `ReaderPage.tsx`):** Já suporta modo `paginated` (com atalhos `ArrowRight`, `ArrowLeft`, `Espaço` e contador `{currentPage} DE {totalPages}`) e modo `vertical` (scroll contínuo com `IntersectionObserver` e `loading="lazy"`).
- **Barra de progresso no topo (`ReaderProgressBar.tsx`):** Já existe no `ReaderPage.tsx`.
- **Separação de formato no Feed (`FeedController.java`):** Já aceita `?formato=MANGA|LIGHT_NOVEL` no `/api/feed`, `/trending` e `/fresh`.
- **Upload drag-and-drop com reordenação (`MangaUploadStep.tsx` + `MangaOrganizeStep.tsx`):** Já permite arrastar páginas, mover esquerda/direita, pular para página N e recuperar rascunho de metadados via `localStorage`.

### 5.2 Gaps Reais Encontrados no Código

| Camada | Gap Real | Arquivo(s) |
|---|---|---|
| **Backend** | `MAX_CHAPTER_PAGES = 300` e **zero** mínimo de páginas para `IMAGE_PAGES` | `ChapterApplicationService.java:48,142-147` |
| **Backend** | Não existe `WorkPublicationType` (`SERIALIZED` / `ONE_SHOT`) | `WorkEntity.java`, `WorkFeedDocument.java` |
| **Backend** | Não existe entidade `Volume` nem agrupamento de capítulos por volume | Domínio + Flyway |
| **Backend** | `ChapterType` só tem `REGULAR`, `PROLOGUE`, `SPECIAL` (falta `DEBUT`, `ONESHOT_CHAPTER`) | `ChapterType.java` |
| **Backend** | Edição de capítulo precisa garantir que não dispare `freshRelease` indevido no feed | `ChapterApplicationService.java` |
| **Frontend (Criador)** | Limite de `300 páginas` hardcoded no hook e na UI de upload | `useMangaChapterEditor.ts:11`, `MangaUploadStep.tsx:44,63` |
| **Frontend (Criador)** | Sem seleção de tipo `DEBUT` / `ONESHOT_CHAPTER` nem aviso de faixa ideal por tipo | `useMangaChapterEditor.ts:9` |
| **Frontend (Criador)** | Sem workspace de Volumes (criar volume, subir capa do volume, barra 140–250 pgs, finalizar) | `CreatorWorksPage` / Workspace |
| **Frontend (Reader)** | Modo paginado é **LTR fixo** (`ArrowRight` = próxima página, botão "PRÓXIMA" à direita), sem toggle **RTL (Mangá Japonês) / LTR** | `MangaReaderView.tsx:86-93,222-246` |
| **Frontend (Reader)** | Sem **tap zones** na imagem (toque esquerda/direita no mobile para virar página) | `MangaReaderView.tsx:210-219` |
| **Frontend (Reader)** | Sem **preload** da próxima página (`currentPage + 1`) no modo paginado | `MangaReaderView.tsx` |
| **Frontend (Reader)** | Navegação entre capítulos não agrupa nem troca por **Volume** (drawer/seletor de volumes) | `ReaderPage.tsx`, `WorkDetailPage.tsx` |
| **Frontend (Feed)** | `HomePage` e `CatalogPage` filtram apenas `MANGA` / `LIGHT_NOVEL`, sem seção/filtro `ONE_SHOT` | `HomePage.tsx`, `CatalogPage.tsx` |

### 5.3 Achados da Auditoria Visual ao Vivo (`http://localhost:5173`)
Navegação completa realizada no navegador (desktop `1280×800` e mobile `390×844`):
- **Home & Catálogo:** Identidade visual forte (preto + amarelo `#FFD000`), drawer de filtros do catálogo (`Status`, `Público`, `Ordem`) bem organizado. Porém:
  - A barra sticky `VER POR FORMATO` na Home e a barra sticky de gêneros no Catálogo **recortam levemente** o topo do título/cards abaixo ao rolar.
  - Na Home, o link `VER TODOS` da sidebar `MAIS VISUALIZADOS` quebra em 2 linhas e `?inicio=manga` vaza na URL ao ir para o Catálogo.
- **Página da Obra (`teste miomya`):** Estrutura em 2 colunas (`LISTA DE CAPÍTULOS` + `SOBRE O CRIADOR` / `CRONOGRAMA EDITORIAL`) já é a base perfeita para receber a **Estante de Volumes em Sanfona** sem quebrar o layout.
- **Leitor de Mangá (`MangaReaderView` em ação):**
  - Em `1280×800` no modo `PÁGINA`, a altura máxima da imagem (`85vh`) empurra os botões `ANTERIOR / 1 DE 8 / PRÓXIMA` para baixo da dobra, parcialmente atrás do rodapé fixo.
  - Faltam **Ajuste de Tela (`Fit Width` / `Fit Height` / `Original`)**, **Página Dupla (Double Spread)**, **Toggle RTL/LTR** e **Seletor rápido de Capítulo/Página**.
  - O modal de `AdOverlay` (15s) no modo `SCROLL` disparou **prematuramente** com ~600px de rolagem (antes do fim real do capítulo), e o botão `×` após `0s` sobrepõe o rótulo de tempo.
  - Botão desabilitado `PRÓXIMO CAP.` mantém borda amarela brilhante parecendo clicável.
- **Mobile (`390×844`):** No perfil público do criador, `SEGUIDORES` estoura levemente a borda do box de 3 colunas e a barra fixa inferior cobre parte dos últimos cards.

---

## 6. Plano de Execução Sugerido (Para Fatiamento Futuro em TASKs)

1. **Bloco MANGA-1 (Backend — Domínio & Limites):**
   - Criar `WorkPublicationType` (`SERIALIZED`, `ONE_SHOT`) em `WorkEntity` e `WorkFeedDocument`.
   - Expandir `ChapterType` (`DEBUT`, `ONESHOT_CHAPTER`) e aplicar matriz de limites (`14–45`, `20–70`, `6–30`, `4–45`, `15–100`) no `ChapterApplicationService` (substituindo o `300` arbitrário).
   - Impedir criação de 2º capítulo ou volumes em obra `ONE_SHOT`.
2. **Bloco MANGA-2 (Backend — Volumes Compartilhados com LN):**
   - Criar entidade `VolumeEntity` única para `WorkEntity` (serve tanto para `MANGA` quanto para `LIGHT_NOVEL`), com migration Flyway criando `Volume 1 (EM_ANDAMENTO)` para obras serializadas existentes.
   - Regra de finalização de volume no mangá: **140 a 250 páginas** totais.
3. **Bloco MANGA-3 (Frontend — Upload & Limites Reais):**
   - Atualizar `useMangaChapterEditor.ts` e `MangaUploadStep.tsx` para respeitar os limites dinâmicos por `ChapterType` / `WorkPublicationType`, com contador de páginas e dica editorial não-bloqueante.
   - Garantir ordenação natural alfanumérica no drop de múltiplos arquivos (`pag_2` antes de `pag_10`).
4. **Bloco MANGA-4 (Frontend — Prateleira & Workspace de Volumes):**
   - Reaproveitar o mesmo layout de estante/sanfona de Volumes planejado para a Light Novel na `WorkDetailPage` e no Workspace do Criador (com medidor `X / 250 pgs` e trava visual de `140 pgs mín` para finalizar).
5. **Bloco MANGA-5 (Frontend — Feed & One-Shots):**
   - Seção dedicada de One-Shots na `HomePage` + filtro `Séries | One-Shots` na `CatalogPage` + badge `ONE-SHOT`.
6. **Bloco MANGA-6 (Frontend — Evolução do MangaReaderView + Correções Visuais):**
   - Toggle **RTL / LTR** no modo paginado (com default `RTL` para mangá japonês), **Ajuste de Tela (`Fit Width` / `Fit Height` / `Original`)**, opção de **Página Dupla** no desktop, **tap zones** laterais na imagem, **preload** da página seguinte e seletor rápido de Volume/Capítulo.
   - Corrigir altura da imagem no modo `PÁGINA` para os botões `ANTERIOR / PRÓXIMA` não ficarem atrás do rodapé fixo em `1280×800`, corrigir disparo prematuro do `AdOverlay` no modo `SCROLL`, e corrigir recorte das barras sticky na Home/Catálogo.

---

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
