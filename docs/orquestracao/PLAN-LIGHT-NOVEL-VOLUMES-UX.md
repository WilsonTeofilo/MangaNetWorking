# PLANO MESTRE — Light Novel, Volumes & Experiência Literária (Leitor + Escritor)

**Data:** 25/11/2026  
**Responsável:** Hermes (Tech Lead & Arquiteto Principal)  
**Escopo:** Especificação funcional, regras de domínio e roadmap de UI/UX para evolução do módulo de Light Novels, Volumes e Leitura em Prosa no **MangaNetWorking**.  
**Status:** Planejamento fechado (pronto para fatiamento em `TASK-XXX` quando autorizado).

---

## 1. Modelo de Produto Validado (Fluxo Híbrido J-Novel Club / Tankōbon)

Não separar "Web Novel" e "Light Novel" como dois formatos incompatíveis no catálogo. Adotar uma única hierarquia limpa que serve tanto para **Light Novel** quanto para **Mangá**:

```
Obra (Work)
 └── Volume (ex.: Volume 1 [FINALIZADO], Volume 2 [EM_ANDAMENTO])
       ├── (Opcional) Abertura Ilustrada / Frontispício (artes coloridas + ficha de personagens)
       ├── Prólogo (capítulo 0 ou abertura do volume)
       ├── Capítulos numerados contínuos (1, 2, 3...)
       ├── Interlúdios / Especiais
       └── Epílogo / Posfácio (Atogaki)
```

### Decisões de Domínio Fechadas (Anti-Alucinação)
1. **Zero atrito na criação:** Toda obra criada já nasce automaticamente com **`Volume 1 (EM_ANDAMENTO)`** (e capítulos legados sem volume caem em `Volume 1` na migração). O escritor não precisa entender o conceito de volume para publicar seu primeiro capítulo.
2. **Sem duplicação de capítulos:** Quando um escritor fecha um arco e finaliza o Volume, os capítulos **não são clonados**. O Volume é apenas o agrupador estrutural que preserva URLs, comentários, curtidas e histórico de leitura.
3. **Sem limite rígido de capítulos por Volume:** Não travar em 13 ou 14 capítulos (capítulos variam muito de tamanho entre autores). Aplicar apenas um teto técnico anti-abuso alto (ex.: 100 capítulos por volume) e exibir dica visual suave no workspace (*"Volumes comerciais costumam ter entre 8 e 20 capítulos"*).
4. **Orçamento de Ilustrações em 2 Camadas (Light Novel):**
   * **Teto do Volume:** Máximo de **18 ilustrações por Volume** (somando abertura ilustrada + todos os capítulos do volume).
   * **Teto por Capítulo:** Manter **máximo de 6 ilustrações por capítulo** (já existente em `ChapterBlocksPolicy.java`) para evitar chapters pesados ou abuso de imagens sem texto.
5. **Ponta solta crítica identificada (`FRONTISPIECE` / Abertura Colorida):**
   * Hoje `ChapterBlocksPolicy.java` exige mínimo de `300` caracteres em `PROLOGUE` e `SPECIAL`.
   * Para o autor poder publicar a **Abertura Ilustrada do Volume** (ex.: 3 a 4 artes coloridas iniciais + ficha curta sem texto longo), é necessário criar o tipo `FRONTISPIECE` (ou flexibilizar a regra de caracteres mínimos para `0` quando houver ao menos 1 ilustração nesse bloco de abertura).
6. **Edição após Volume Finalizado:** Marcar um volume como `FINALIZADO` é um sinal editorial para o leitor (indica arco fechado para maratonar). O autor continua podendo corrigir erros ortográficos ou atualizar artes se necessário.

---

## 2. Experiência do LEITOR (Vitrine da Obra + Leitor de Prosa)

### A. Página da Obra (Layout Validado)
* **Coluna Esquerda (Fixa):** Capa principal da obra, título, `@autor`, estado geral da obra (`Em lançamento`, `Finalizado`, `Hiato`) e sinopse.
* **Coluna Direita (Estante de Volumes em Sanfona/Accordion):**
  * Cada Volume tem seu bloco com **miniatura da capa própria do volume**, título do volume e badge **`FINALIZADO`** ou **`EM ANDAMENTO`**.
  * **Abertura inteligente:** Por padrão, expande **apenas o Volume onde o leitor parou** (ou o último Volume para visitantes novos). Volumes anteriores já concluídos começam recolhidos.
  * **Badges por capítulo:**
    * `Lido` (discreto/acinzentado).
    * `Continuar de onde parou` (destaque visual retomando o scroll salvo).
    * `Novo` (verde, para lançamentos recentes).

### B. Leitor de Prosa (`ProseReaderView` + `ReaderProseSettingsBar`)
*(Além do que já existe hoje: Serifa/Sem serifa, tamanho 15–26px, entrelinha, largura da coluna e progresso por scroll)*

* **Obrigatórios para adicionar:**
  1. **Temas de Leitura (4 modos):** Escuro (atual), **Sépia** (tom de papel confortável), **Claro** e **AMOLED** (preto puro para economia e leitura noturna).
  2. **Lightbox / Zoom de Ilustrações:** Clicar em qualquer arte no meio do texto abre visualização em tela cheia com zoom e legenda (`altText`), removendo a limitação visual de `50vh`.
  3. **Cabeçalho de Ritmo:** Exibir contagem de palavras e tempo estimado de leitura (ex.: `2.150 palavras · ~9 min`).
  4. **Notas do Autor Isoladas:** Cards colapsáveis/distintos no topo e rodapé do capítulo para recados do autor sem quebrar a imersão da história.
  5. **Navegação Fluida:** Atalhos de teclado (`←` / `→`) e transição limpa entre capítulos (incluindo transição automática do último capítulo do Volume 1 para a abertura do Volume 2).
* **Diferenciais Extras de Alto Valor (Pós-Core):**
  * **Marcador de Parágrafo / Citação:** Salvar ou destacar um parágrafo favorito dentro do capítulo.
  * **Glossário Rápido / Ficha de Personagens (Drawer Lateral):** Útil em fantasia/isekai para consultar termos e nomes sem sair da página de leitura.

---

## 3. Experiência do ESCRITOR (Workspace Literário)

*(Além do que já existe hoje: Wizard em 4 etapas, blocos reordenáveis de Texto/Ilustração/Separador, preview, agendamento e rascunho privado)*

* **Obrigatórios para adicionar:**
  1. **Painel de Volumes no Workspace:** Criar/editar Volumes, subir capa individual do Volume, gerenciar status (`EM_ANDAMENTO` ↔ `FINALIZADO`), reordenar/mover capítulos entre volumes e visualizar o **medidor ao vivo de ilustrações do volume (`X / 18`)**.
  2. **Rich Text Seguro no Bloco de Texto:** Suporte estruturado (JSON/Markdown sanitizado, sem HTML livre) para **Negrito**, **Itálico** (essencial para pensamentos e diálogos internos), **Sublinhado**, **Tachado**, **Alinhamento Centralizado** e **Caixa de Sistema / Status RPG** (bloco visual clássico de LitRPG/Isekai).
  3. **Contador Duplo (Palavras + Caracteres):** Exibir contagem de **palavras** em destaque ao lado da contagem de caracteres exigida pela política editorial.
  4. **Tipos Completos de Capítulo:** `PROLOGUE` (Prólogo), `REGULAR` (Capítulo), `INTERLUDE` (Interlúdio), `EPILOGUE` (Epílogo), `AFTERWORD` (Posfácio) e `FRONTISPIECE` (Abertura Ilustrada).
  5. **Campos Dedicados de Notas do Autor (`authorNoteTop` e `authorNoteBottom`):** Separados do corpo do texto para não inflar a contagem de palavras da obra.
* **Diferenciais Extras de Alto Valor (Pós-Core):**
  * **Modo Foco (Zen Mode):** Expansão do editor em tela cheia ocultando menus da plataforma para escrita sem distrações.
  * **Link Privado para Beta Reader:** Geração de link temporário de leitura para revisores/amigos lerem um capítulo ainda em `DRAFT` antes da publicação.
  * **Bíblia da Obra (Story Bible / Notas Privadas):** Aba privada no workspace da obra para o autor guardar fichas de personagens, regras de magia e linha do tempo sem depender de arquivos externos.
  * **Retenção / Abandono por Capítulo e Volume:** Já possuímos base de analytics; cruzar queda de leitura dentro de capítulos longos ajuda o autor a calibrar o tamanho ideal dos capítulos.

---

## 4. Ordem Sugerida de Execução (Fatiamento Seguro)

1. **Fase LN-1 (Domínio & Limites):** Criar entidade `Volume` (Work → Volume → Chapter), migração Flyway compatível com obras atuais (`Volume 1` padrão), cota de **18 ilustrações por volume** + **6 por capítulo**, e tipo `FRONTISPIECE` / tipos completos (`EPILOGUE`, `INTERLUDE`, `AFTERWORD`).
2. **Fase LN-2 (Vitrine & Leitor):** Atualizar página da obra com o layout em sanfonas de Volume do rascunho + adicionar **Temas Sépia/Claro/AMOLED**, **Lightbox de ilustrações**, **tempo de leitura** e **Notas do Autor separadas** no leitor.
3. **Fase LN-3 (Workspace do Escritor):** Gestão de Volumes no criador, **Rich Text + Caixa de Sistema** no bloco de texto, **Contador de Palavras**, **Notas do Autor**, e **Modo Foco**.
4. **Fase LN-4 (Diferenciais de Comunidade):** Link de Beta Reader, Glossário/Story Bible e pacote offline por Volume.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
