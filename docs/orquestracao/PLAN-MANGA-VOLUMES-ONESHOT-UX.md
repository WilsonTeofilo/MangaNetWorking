# PLAN-MANGA-VOLUMES-ONESHOT-UX.md
## Planejamento Editorial e UX — Mangá: Volumes, Capítulos Semanais e One-Shots

**Status:** EM_REVISÃO  
**Versão:** 1.0  
**Data:** 2026-11-25  
**Assinado por:** Hermes (Tech Lead / Gerente / Arquiteto)

---

## 1. Contexto e Objetivo

Este documento consolida a pesquisa de mercado e a auditoria de código para nortear a evolução
da plataforma MangaNetWorking no domínio de **Mangá**, cobrindo:

- Limites de páginas por capítulo semanal (atualmente 300 — arbitrário, sem base industrial)
- Limites de páginas por volume (tankōbon)
- One-shots: definição, posicionamento no produto e limites de páginas
- Organização do feed sem poluição de conteúdo
- Gaps do workspace atual do escritor e do leitor

Analogamente ao `PLAN-LIGHT-NOVEL-VOLUMES-UX.md`, este documento NÃO gera código.
Ele desbloqueará um conjunto de TASKs cirúrgicas para Backend e Frontend.

---

## 2. Referências de Mercado — Dados Coletados

### 2.1 Capítulo Semanal (Serialização)

| Revista / Plataforma | Mínimo de Páginas | Máximo de Páginas | Observação |
|---|---|---|---|
| Weekly Shōnen Jump (WSJ) | 15 | 20 | Média real: 19 pgs |
| Weekly Shōnen Magazine | 15 | 20 | Padrão idêntico ao WSJ |
| Weekly Young Jump | 17 | 22 | Ligeiramente acima da média |
| Bi-semanal (Jump SQ, etc.) | 22 | 30 | Ritmo quinzenal |
| Mensal (Ultra Jump, etc.) | 35 | 50+ | Capítulos mais densos |
| Capítulo de estreia (debut) | 45 | 70 | Volume de abertura especial |
| Clímax / Marco especial | 23 | 30+ | Eventual, não regular |

**Conclusão industrial:** O padrão semanal situa-se entre **16 e 24 páginas** com centro de gravidade em **19 páginas**.

### 2.2 Volume (Tankōbon)

| Formato | Capítulos por Volume | Páginas por Volume | Observação |
|---|---|---|---|
| Tankōbon padrão (semanal) | 8–10 capítulos | 180–200 pgs | Padrão Shueisha/Kodansha |
| Tankōbon padrão (mensal) | 4–6 capítulos | 180–200 pgs | Mesmo alvo de páginas |
| Kanzenban / Omnibus | — | 300–500+ pgs | Edição especial, não padrão |
| Final volumes | variável | variável | Fecha o que sobrou |

**Observação crítica:** O leitor espera um volume por volta de **180–200 páginas**. O que varia
é o número de capítulos necessários para chegar lá, dependendo da periodicidade.

### 2.3 One-Shot (Yomikiri 読み切り)

| Contexto | Mínimo | Máximo | Observação |
|---|---|---|---|
| Concurso / rookie (Shonen Jump) | 31 | 55 | Exigência editorial |
| One-shot de revista (geral) | 15 | 60 | Publicação avulsa em número especial |
| One-shot web / indie | 15 | 100 | Sem gatekeeper editorial |
| Long one-shot (narrativa complexa) | 60 | 120 | Excepcional, beira o doujin |
| Doujin / Graphic novel curta | 100 | 200+ | Já sai da categoria one-shot |

> [!CAUTION]
> A sugestão inicial do usuário de **500–600 páginas** para one-shot está **errada industrialmente**.
> Um one-shot com 500 páginas é, na prática, um mangá completo de 2–3 volumes.
> O teto superior razoável para a plataforma é **120 páginas** (long one-shot indie).
> Acima de 120 páginas o autor deveria criar uma obra serializada completa.

---

## 3. Decisões de Produto — Limites Adotados para MangaNetWorking

### 3.1 Capítulo Semanal (IMAGE_PAGES)

| Métrica | Valor Atual (Código) | Valor Proposto | Justificativa |
|---|---|---|---|
| Mínimo de páginas | **0** (sem mínimo) | **8 páginas** | Evita capítulos de 1 página por engano |
| Máximo de páginas | **300** (arbitrário) | **40 páginas** | Alinha com o máximo observado em semanas especiais/arco |
| Mínimo para Prólogo | **0** | **8 páginas** | Mesmo floor, prólogo pode ser mais curto |
| Máximo para Especial | **300** | **40 páginas** | Mesmo ceiling |

> [!NOTE]
> O mínimo de 8 páginas é deliberadamente mais baixo que o industrial (15–19)
> para dar espaço a criadores iniciantes e conteúdo especial curtíssimo.
> O sistema **não impõe o padrão profissional como regra técnica**, apenas como orientação de UI.

**UI Helper (não-bloqueante):** Exibir aviso amarelo se o capítulo tiver < 15 páginas:
_"Capítulos semanais profissionais têm entre 15 e 24 páginas. O seu tem X — tudo bem, mas considere isso."_

### 3.2 Volume de Mangá

| Métrica | Valor Atual | Valor Proposto | Justificativa |
|---|---|---|---|
| Conceito de Volume | **Não existe** | Criar entidade `Volume` | Espelho do que foi planejado para LN |
| Mínimo de páginas no volume | — | **80 páginas** (~4–5 capítulos min.) | Floor para ser chamado de "volume" |
| Máximo de páginas no volume | — | **250 páginas** | Folga acima do padrão (180–200) |
| Mínimo de capítulos por volume | — | **Soft: 4 capítulos** | Sugestão na UI, não bloqueante |
| Máximo de capítulos por volume | — | **Sem limite fixo** | Autor finaliza quando quiser |
| Status `EM_ANDAMENTO` auto-criado | — | Sim, ao criar a obra | Zero-friction: Volume 1 já existe |

> [!IMPORTANT]
> O máximo de **250 páginas** (não 220) foi escolhido para dar folga criativa ao autor.
> Um volume "gordo" de 250 páginas é melhor recebido pelo leitor do que um volume
> interrompido artificialmente por um teto muito rígido.

### 3.3 One-Shot

| Métrica | Valor Atual | Valor Proposto | Justificativa |
|---|---|---|---|
| Tipo de obra ONE_SHOT | **Não existe** | Adicionar ao `WorkFormat` | É uma obra, não um capítulo |
| Mínimo de páginas | — | **15 páginas** | Floor industrial |
| Máximo de páginas | — | **120 páginas** | Teto superior one-shot indie |
| Capítulos dentro do one-shot | — | **1 capítulo único** | Por definição, é autocontido |
| Publicação de Volume | — | **Não aplicável** | One-shot não tem hierarquia de volumes |

> [!NOTE]
> One-shot **não é um ChapterType** (como PROLOGUE ou SPECIAL).
> É um **WorkFormat** diferente: `MANGA`, `LIGHT_NOVEL`, **`ONE_SHOT`**.
> Isso determina validações de backend, UI de criação e separação de feed.

---

## 4. Hierarquia de Dados — Mangá vs One-Shot

```
Mangá Serializado:
  Obra (WorkFormat.MANGA)
    └── Volume 1 (EM_ANDAMENTO)
          ├── Capítulo 0 — Prólogo (opcional)
          ├── Capítulo 1 — Regular (semanal)
          ├── Capítulo 2 — Regular (semanal)
          └── ...
    └── Volume 2 (EM_ANDAMENTO ou FINALIZADO)
          └── ...

One-Shot:
  Obra (WorkFormat.ONE_SHOT)
    └── [SEM volumes, sem hierarquia]
          └── Capítulo único (15–120 páginas)
```

---

## 5. Organização do Feed — Sem Poluição

### 5.1 Referências de Mercado

| Plataforma | Como separa One-Shots | Como separa Concluídos |
|---|---|---|
| MangaDex | Tag `Oneshot` filtrável no search; badge visual na listagem | Filtro de status `Completed` / `Ongoing` / `Hiatus` |
| Webtoon | One-shots em eventos/canvas showcases separados, não no feed principal | Aba "Completed" + badge de cadeado/Daily Pass |
| Tapas | Tags indie + comunidade separada dos Originals | Badge de relógio ("Esperar" vs "Ler agora") |
| GlobalComix | Filtros por formato (ongoing / complete / one-shot) em sidebar | Status editorial visível no card |

### 5.2 Decisão para MangaNetWorking

#### Feed Principal (Discover / Novo)
- Exibe **apenas obras serializadas** (`WorkFormat.MANGA` e `WorkFormat.LIGHT_NOVEL`) com status `ONGOING`
- One-shots aparecem em **seção dedicada** no mesmo feed: "One-Shots" com card visual diferenciado
- Separação por **filtros horizontais (chips)**: `Mangá | Light Novel | One-Shot | Concluídos`

#### Cards de Feed — Badges Visuais Obrigatórios

| Tipo | Badge | Cor |
|---|---|---|
| Em andamento | `EM ANDAMENTO` | Verde (`--mn-green`) |
| Concluído | `CONCLUÍDO` | Azul (`--mn-blue`) |
| Suspenso | `SUSPENSO` | Cinza (`--mn-mute`) |
| One-Shot | `ONE-SHOT` | Roxo / Âmbar (definir no Design System) |
| Novo capítulo | `NOVO` | Amarelo (`--mn-yellow`) |

#### Lógica de Feed para One-Shots
- One-shots aparecem **uma vez** no feed ao serem publicados (não geram "novo capítulo" semanal)
- Ficam na seção de "One-Shots" com ordenação por data de publicação
- Não poluem o feed de capítulos de obras serializadas

---

## 6. Gaps do Workspace Atual — Auditoria

### 6.1 Backend — Lacunas Críticas

| Gap | Localização | Impacto |
|---|---|---|
| `MAX_CHAPTER_PAGES = 300` sem mínimo | `ChapterApplicationService.java:48` | Aceita capítulo com 1 página sem aviso |
| Não há `WorkFormat.ONE_SHOT` | `WorkFormat.java` | One-shot não é modelado como obra |
| Não há entidade `Volume` para mangá | Banco de dados / domínio | Autor não consegue agrupar em volumes |
| `ChapterType` não tem tipo específico de mangá | `ChapterType.java` | REGULAR, PROLOGUE, SPECIAL são genéricos |
| Nenhuma validação de mínimo de páginas | `ChapterApplicationService.java:142–147` | Zero floor: capítulo de 0 páginas é aceito hoje |
| Feed não filtra por WorkFormat | `WorkFeedDocument.java` (inferido) | One-shots e mangás misturados ao ser implementado |

### 6.2 Frontend — Lacunas Críticas

| Gap | Localização | Impacto |
|---|---|---|
| UI exibe "300 páginas" como limite | `MangaUploadStep.tsx:44,63` | Número errado em produção |
| Sem contador de páginas restantes | `useMangaChapterEditor.ts` | Autor não sabe quantas páginas restam |
| Sem feedback de "abaixo do ideal" | `MangaUploadStep.tsx` | Sem orientação editorial ao iniciante |
| Sem conceito de Volume na criação de obra | Wizard de criação de obra | Autor cria capítulos "soltos" sem hierarquia |
| Sem ChapterType específico para debut | `useMangaChapterEditor.ts:9` | Sem distinção de capítulo de estreia (45–70 pgs) |
| `MangaOrganizeStep.tsx` sem batch selection | `MangaOrganizeStep.tsx:100–178` | Sem Shift+Click para mover múltiplas páginas |
| Sem lightbox / zoom de página no Reader | `MangaReaderView.tsx` (inferido) | Leitura degradada em mobile para páginas densas |
| Sem modo de leitura RTL/LTR alternável | `MangaReaderView.tsx` | Sem suporte a quadrinho ocidental (LTR) |

### 6.3 Leitor — Lacunas de UX

| Gap | Descrição | Referência de Mercado |
|---|---|---|
| Sem Jump de Volume | Não dá para pular de Volume 1 → Volume 2 no Reader | MangaDex, Shonen Jump app |
| Sem indicador de progresso no capítulo | Não há barra "Página X de Y" fixa | Webtoon, MangaDex |
| Sem navegação por toque intuitiva | Tap zones não mapeadas (esq/dir = página ant/prox) | MangaDex, Webtoon, Crunchyroll Manga |
| Sem lazy-load otimizado | Sem virtualização de imagens | Necessário para capítulos de 20–40 páginas |
| Sem "Continuar de onde parou" na obra | Já na LN, mas no Mangá? | A validar se existe |

---

## 7. Novos Tipos de Capítulo de Mangá Necessários

Assim como a LN precisou de `FRONTISPIECE`, `EPILOGUE`, `INTERLUDE`, `AFTERWORD`,
o mangá também precisa expandir o `ChapterType`:

| ChapterType | Descrição | Regras Especiais |
|---|---|---|
| `REGULAR` | Capítulo semanal padrão | 8–40 páginas |
| `PROLOGUE` | Capítulo 0 (único, posição inicial) | Já existe — manter |
| `SPECIAL` | Side story, omake, extra | 8–40 páginas |
| `DEBUT` *(novo)* | Capítulo de estreia da série | 20–60 páginas (teto expandido) |
| `ONESHOT_CHAPTER` *(novo)* | Capítulo único de uma obra ONE_SHOT | 15–120 páginas |

> [!NOTE]
> `DEBUT` permite o capítulo de abertura ter mais páginas sem violar o limite padrão.
> Isso reflete o padrão industrial: capítulos de estreia no WSJ chegam a 50–70 páginas.

---

## 8. Comparativo: Estado Atual vs. Proposta

| Dimensão | Estado Atual | Proposta |
|---|---|---|
| Limite máx. capítulo | 300 pgs (arbitrário) | 40 pgs (padrão semanal) |
| Limite máx. capítulo DEBUT | Igual ao regular | 60 pgs |
| Limite máx. ONE_SHOT | Não existe | 120 pgs |
| Limite mín. capítulo | 0 pgs (sem validação) | 8 pgs |
| Volume de mangá | Não existe | Entidade Volume (80–250 pgs) |
| One-shot como obra | Não existe | WorkFormat.ONE_SHOT |
| Feed one-shot | Não existe | Seção dedicada + badge |
| Chips de filtro no feed | Não existe | Mangá / LN / One-Shot / Concluídos |
| Aviso editorial (< 15 pgs) | Não existe | Toast/inline warning (não-bloqueante) |
| Tipos de capítulo de mangá | REGULAR, PROLOGUE, SPECIAL | + DEBUT, ONESHOT_CHAPTER |
| Batch selection de páginas | Não existe | Shift+Click + operações em lote |
| RTL/LTR alternável | Não existe | Toggle no reader |
| Jump de Volume no reader | Não existe | Drawer lateral de Volumes/Capítulos |

---

## 9. Plano de Tasks a Fatiar

### Bloco MANGA-1 — Backend: Limites e Tipos
> **Pré-requisito:** Nenhum  
> **Escopo:** Ajustar `MAX_CHAPTER_PAGES`, adicionar mínimo, expandir `ChapterType`, adicionar `WorkFormat.ONE_SHOT`

### Bloco MANGA-2 — Backend: Volume Entity
> **Pré-requisito:** MANGA-1  
> **Escopo:** Criar entidade `VolumeEntity` para mangá, migration Flyway `V24__manga_volumes.sql`, auto-criação de Volume 1 ao criar obra MANGA

### Bloco MANGA-3 — Backend: Feed e One-Shot
> **Pré-requisito:** MANGA-1  
> **Escopo:** Ajustar `WorkFeedDocument` para incluir `workFormat`, endpoints de filtro por formato, one-shot sem hierarquia de volumes

### Bloco MANGA-4 — Frontend: Upload e Limites
> **Pré-requisito:** MANGA-1  
> **Escopo:** Atualizar UI de 300 → 40 pgs, contador de páginas restantes, warning editorial < 15 pgs, chips de tipo DEBUT/ONESHOT_CHAPTER

### Bloco MANGA-5 — Frontend: Volume Workspace
> **Pré-requisito:** MANGA-2  
> **Escopo:** Componente de Prateleira de Volumes no workspace do criador, status do volume (EM_ANDAMENTO / FINALIZADO)

### Bloco MANGA-6 — Frontend: Feed e One-Shot
> **Pré-requisito:** MANGA-3  
> **Escopo:** Chips de filtro no feed (Mangá / LN / One-Shot / Concluídos), badge visual ONE-SHOT, seção dedicada no feed

### Bloco MANGA-7 — Frontend: Reader
> **Pré-requisito:** MANGA-5  
> **Escopo:** Drawer de Volume/Capítulo no reader, barra de progresso de páginas, tap zones (mobile), RTL/LTR toggle

---

## 10. Decisões Finais Consolidadas (Para Referência do Operário)

```
MAX_CHAPTER_PAGES       = 40
MIN_CHAPTER_PAGES       = 8
MAX_DEBUT_PAGES         = 60
MAX_ONESHOT_PAGES       = 120
MIN_ONESHOT_PAGES       = 15
MIN_VOLUME_PAGES        = 80
MAX_VOLUME_PAGES        = 250
SOFT_MIN_CHAPTERS_VOL   = 4   (sugestão UI, não bloqueante)
EDITORIAL_WARN_PAGES    = 15  (aviso se capítulo semanal < 15 pgs)
```

---

## 11. O Que NÃO Faremos (Decisões de Escopo Negativo)

- ❌ **Meio-tankōbon (half-volume):** Não implementar. Apenas volume padrão.
- ❌ **Limite rígido de capítulos por volume:** Apenas sugestão soft na UI.
- ❌ **Webtoon vertical mode:** Fora de escopo nesta fase (plataforma é manga RTL-first).
- ❌ **Multi-uploader ZIP/CBZ:** Fora de escopo nesta fase (drag-and-drop é suficiente).
- ❌ **One-shot com múltiplos capítulos:** Por definição, one-shot = 1 capítulo único.
- ❌ **500–600 páginas de one-shot:** Industrialmente errado. Teto é 120 páginas.

---

*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
