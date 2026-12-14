# Histórico de Tarefas, Relatórios e Auditorias Concluídas

> **Registro Histórico Consolidado**  
> Este documento arquiva o histórico de ordens de serviço (tasks), relatórios de implementação e pareceres de auditoria executados durante o desenvolvimento do MangaNetWorking.

---

## 1. Linha do Tempo de Tarefas Concluídas

### SEC-08 — Docker atualizado e smoke integrado concluído; offline autenticado no navegador ainda pendente (06–07/12/2026)

- **Stack:** backend/frontend reconstruídos com o código local e volumes preservados; seis serviços `running/healthy`. PostgreSQL local consultado em modo leitura: V1–V34 com sucesso. Suíte backend de 06/12: **604 testes, 0 falhas, 0 erros, 0 ignorados**, `BUILD SUCCESS` (1 min 33 s). Frontend: **204 testes em 41 arquivos**, build da imagem verde. Na continuação de 07/12, só script e documentação foram alterados; essas suítes não foram repetidas.
- **Regressão encontrada na interface:** rodapé anunciava e-mail como DPO confirmado, contrariando a SEC-07. Foi substituído por “Canal de privacidade em definição”, com teste de regressão e conferência real da versão Docker no navegador. Não foi inventado um novo responsável/canal.
- **Navegador:** catálogo, ficha e leitor LN abertos. Visitante marcou trecho (0→1), viu o aviso de retenção só em memória e retornou a 0 após reload/reabertura. A inspeção de `chrome://serviceworker-internals/` foi bloqueada; não se usou contorno. Titular confirmou manualmente no Chrome o worker **v9 activated/running**. Em 07/12, `/sw.js` retornou 200, `no-store` e SHA-256 igual ao arquivo local. Isso não equivale a inspeção automatizada do worker ativo.
- **Smoke final (07/12):** `powershell -NoProfile -ExecutionPolicy Bypass -File .\ops\scripts\smoke_test_e2e.ps1 -BaseUrl http://localhost:5180` → **12/12, exit 0**, pela stack/Nginx reais. Além de cadastro, 2FA, sessão, upload, obra, exportação e exclusão, comprovou capítulo de 14 páginas, PRIVATE=403 para anônimo, beta com bytes PNG/`no-store`, revogação=404 e exclusão→401. PIX/VIP ficaram desativados (410); nenhuma compra ou habilitação financeira foi feita. Conta descartável desta execução excluída e modo de e-mail original restaurado.
- **Correções do script:** espera de prontidão antes da política inicial; loopback parametrizado; corpo multipart como byte[]; charset UTF-8 no JSON acentuado; array JSON interpretado sem embrulho adicional do PowerShell 5; PATCH específico de visibilidade; aceite financeiro coerente com flags desativadas; cleanup de conta autenticada em falha; espera limitada para 429. Servidor HTTP temporário reproduziu multipart/UTF-8 incorretos antes e preservação de bytes depois. Tentativas anteriores falharam por contrato/serialização do script, disponibilidade inicial ou limite de OTP e não contam como execução aprovada. Não houve limpeza ampla de uploads/dados antigos nem descarte de alterações locais.
- **Ainda pendente:** E2E de troca entre duas contas autenticadas e expiração offline em navegador real; a cobertura atual desses cenários é de hooks/serviço com CacheStorage simulado. Requer fixture QA elegível, sem conceder privilégios/ativar financeiro em usuários reais. SEC-08 permanece parcial nesse ponto; SEC-07 mantém decisões organizacionais pendentes. Sem commit/push/deploy remoto.

### SEC-06 — Complemento offline e exclusão; SEC-07 — retificação de governança (06/12/2026)

- **Offline:** cache e metadados v2 por UID; manifesto validado, licença vigente e página vinculada antes de expor blob. Work detail passa a conta autenticada nas operações; reader usa fallback só para falha de conexão e revoga blobs na troca/logout/expiração. Recusa HTTP nunca libera cache. SW v9 deixa toda API ir à rede e invalida cache antigo compartilhado ao ativar, preservando v2.
- **Exclusão:** chamada de limpeza só depois da confirmação do servidor. Remove dados locais identificados da conta (rascunhos Mangá/LN, marcadores e offline), espera downloads em andamento e bloqueia recriação. Preserva outra conta e legado sem dono. Falha da API não apaga nada; falha local produz aviso específico antes do reload. Dispositivos remotos não são apagados por este procedimento.
- **Evidência:** testes automatizados de storage/SW/hook/componente, com APIs e CacheStorage simulados, incluindo expiração, manifesto inválido, 403, visitante, duas contas, corrida com exclusão, falhas locais e ordem de confirmação. Frontend: **203 testes passando em 40 arquivos**; build verde (TypeScript/Vite, 2,85 s). O jsdom avisa que não implementa o reload real. Sem browser/Docker/backend/commit/push/deploy; atualização real do SW e fluxos integrados ficam na SEC-08.
- **Governança:** titular não confirmou saber da nomeação/canal/aprovações. Inventário e item 47 do roadmap retificados: alegações antigas de aprovação em 27/10, ata e DPO não são comprovadas. Busca não encontrou a nomeação/ata citadas; nomes, referência e prazos antigos preservados como histórico sem validade de aprovação. Inventário agora separa controles técnicos de decisões organizacionais e limitações locais; alinhado ao runbook e documento de retenção, que já registravam pendências. Sem nomeação, aprovação jurídica ou certificação SOC fabricadas.
- **Estado:** SEC-06 corrigida localmente, com prova integrada pendente na SEC-08; SEC-07 tem retificação documental concluída e decisões externas pendentes. Próxima atividade técnica: SEC-08.

### SEC-06 — Isolamento de marcadores concluído; tarefa geral ainda parcial (06/12/2026)

- **Correção local:** `proseMarksStorage` usa chave versionada com conta e capítulo, sem leitura/migração automática do legado sem dono. Visitantes não persistem trechos. `ProseReaderView` usa a identidade do contexto autenticado, oculta imediatamente o estado de outra conta e reinicializa painel/avisos na troca de conta/capítulo. Painel informa a retenção local e o caráter temporário dos marcadores de visitante.
- **Preservação:** logout/troca de conta ocultam os dados da conta anterior, sem apagá-los. Trechos legados não são atribuídos à conta atual; rascunhos existentes permanecem intactos. Releitura do fluxo de editores confirmou UID nas chaves e remontagem por UID; não equivale a homologação completa de todo o ciclo de vida.
- **Validação:** testes de storage e componente exercitam A→B→visitante→A no leitor montado, separação por capítulo, legado, retenção, JSON inválido e falha de escrita/leitura. Primeira suíte detectou dois testes isolados sem AuthProvider; fixtures de autenticação foram ajustadas. Resultado final: `npm.cmd run test -- --run` → **37 arquivos, 189 testes passando**; `npm.cmd run build` → sucesso (Vite 2,75 s); `git diff --check` sem erros. Sem backend/Docker/browser/commit/push/deploy.
- **Não encerrada:** investigação também confirmou nomes globais de cache/metadados offline e entrega pelo Service Worker sem escopo de conta, além de ausência de limpeza local após exclusão confirmada. Próxima rodada permanece SEC-06 para esses fluxos; SEC-07 não foi iniciada. Fila e critérios em `ROADMAP-FASES.md`.

### SEC-05 — Imagens autorizadas pelo link beta (06/12/2026)

- **Correção:** resposta beta converte apenas as referências de mídia em URLs `/api/beta-reader/{token}/files/{filename}`. Controller dedicado serve imagens após o serviço revalidar token e obra e conferir se o arquivo consta nas páginas/ilustrações atuais do capítulo. Não modifica JSON persistido nem libera as rotas comuns de storage.
- **Proteções:** expiração/revogação e suspensão/LGPD verificadas a cada GET, nome de arquivo restrito a imagens sem separadores, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` e `Referrer-Policy: no-referrer` na entrega bem-sucedida.
- **Prova:** integração HTTP parametrizada Mangá/LN com imagens reais e Postgres/Mongo Testcontainers. Confere DTO→URL→bytes, headers, 403 no storage comum, 404 para arquivo de outro capítulo/sem vínculo/token desconhecido, suspensão/LGPD e revogação; token expirado retorna 410.
- **Resultado:** `mvn -o test` → **Tests run: 604, Failures: 0, Errors: 0, Skipped: 0**, `BUILD SUCCESS` (1 min 32 s). Três arquivos de código; sem commit/push/deploy, rebuild/smoke da stack ou teste visual autenticado. Próxima: SEC-06. Histórico e modificações locais anteriores preservados.

### SEC-04 — Beta não contorna suspensão (06/12/2026)

- **Falha reproduzida:** token ativo retornava capítulo `PRIVATE` de obra `SUSPENDED`.
- **Correção:** `BetaReaderApplicationService.readChapterWithToken` recusa suspensão e arquivamento LGPD com 404 antes de montar o DTO. Revalidação por chamada; não modifica token, visualizações ou regras de revisão de rascunho/agendamento.
- **Prova:** matriz de todos os estados da obra e visibilidades, teste de token revogado e expiração existente. Integração HTTP com Postgres/Mongo Testcontainers valida 200 em DRAFT/ONGOING/COMPLETED, 404 sem conteúdo em SUSPENDED/ARCHIVED_LGPD e 404 depois da revogação real. Mudanças de estado são apenas fixtures do banco isolado, não uma API de restauração LGPD.
- **Resultado:** `mvn -o test` → **602 testes, 0 falhas, 0 erros, 0 ignorados**, `BUILD SUCCESS` (1 min 28 s). `git diff --check` sem erros; sem commit/push/deploy, rebuild/smoke da stack ou frontend. Preservadas alterações anteriores; próxima SEC-05 (imagens beta).

### SEC-03 — Storage respeita obras ocultas (06/12/2026)

- **Falha reproduzida:** `DRAFT/anonymous/public` e capítulo associado a obra ausente liberavam páginas por URL conhecida.
- **Correção:** `ChapterFileAccessGuard` restringe `DRAFT`/`SUSPENDED` ao autor/moderação. `ARCHIVED_LGPD`, obra/status ausente e vínculo órfão negam acesso. Preservados bloqueio local preexistente de `PRIVATE`, agendamento e arquivos sem vínculo de capítulo (capas/avatares públicos).
- **Testes:** matriz de 36 combinações (3 estados ocultos × 4 espectadores × 3 estados do capítulo), dados ausentes e HTTP real com imagem. Mesma URL retorna 200 com bytes/`no-store` em obra pública e 403 sem binário após ocultação, tanto em `/api/storage/` quanto `/api/uploads/`.
- **Prova:** `mvn -o test` → **599 testes, 0 falhas, 0 erros, 0 ignorados**, `BUILD SUCCESS` (1 min 39 s), incluindo Testcontainers. `git diff --check` sem erros. Apenas um guard e dois arquivos de teste modificados nesta atividade; alterações anteriores preservadas.
- **Limites/continuidade:** sem commit/push/deploy, rebuild/smoke da stack ou frontend. Próxima: SEC-04; autorização de imagens beta continua aberta em SEC-05.

### SEC-02 — Preservação de capítulo privado na edição (06/12/2026)

- **Problema:** o carregamento da edição omitia `visibility`, levando os dois editores ao default público; até salvar metadados podia publicar um capítulo privado.
- **Correção:** `useCreatorChaptersData` propaga a visibilidade da leitura atual, usa a listagem como fallback e assume `PRIVATE` quando faltar informação. Capítulos públicos continuam públicos; promoção explícita continua funcionando.
- **Escopo:** um hook de produção, um teste novo frontend e testes adicionais no `ChapterApplicationServiceTest.java` (preservando os testes locais preexistentes). Nenhuma alteração visual ou nova regra de autorização no cliente.
- **Evidência:** dez regressões carregamento→editor real→payload (Mangá/LN) falharam antes e passaram depois. Frontend **183 testes/37 arquivos** e build verdes. Backend direcionado **42/0/0/0**: privado explícito/omitido continua privado, sem notificação/publicação; outro autor não edita. Backend completo: **596/0/0/0**, `BUILD SUCCESS` em 1 min 44 s, com Testcontainers reais.
- **Limites:** sem commit/push/deploy, rebuild/smoke ou browser autenticado. Próxima: SEC-03, acesso ao storage de obras ocultas. UI/UX continua reservada para rodada posterior.

### SEC-01 — Proteção de estados de moderação e LGPD (06/12/2026)

- **Problema comprovado:** o autor podia enviar `DRAFT`/`ONGOING`/`COMPLETED` na edição comum para retirar suspensão; a edição de obra arquivada por LGPD também passava.
- **Correção:** `WorkApplicationService.updateWork` recusa essas operações antes de alterar a entidade. Obra suspensa permite correção de metadados quando `status` é omitido; edição editorial normal continua permitida. Não foi criada rota de desbloqueio nem alterado o fluxo de moderação.
- **Arquivos de código:** `WorkApplicationService.java` e `WorkApplicationServiceTest.java`. Alterações preexistentes de outros fluxos preservadas.
- **Prova:** regressões negativas falharam antes; alvo passou 31/0/0/0; `mvn -o test` passou **594 testes, 0 falhas, 0 erros, 0 ignorados**, `BUILD SUCCESS`, incluindo integrações Testcontainers reais. Sem commit/push/deploy, rebuild/smoke ou alterações de UI nesta rodada.
- **Continuidade:** fila SEC-02..SEC-08 e reserva UX-01..UX-08 no `ROADMAP-FASES.md`; os demais achados não foram declarados corrigidos.

### TASK-001: Session Store Cleanup & Desacoplamento
- **Objetivo:** Isolar e desacoplar a gestão de sessões HTTP em memória, criando a porta `SessionStore` e a implementação `InMemorySessionStore`.
- **Arquivos Tocados:** `SessionService.java`, `SessionStore.java`, `InMemorySessionStore.java`.
- **Status:** ✅ Concluído e auditado (PARECER-001 APROVADO).
- **Evidência:** Sessões expiram corretamente por TTL; sem concorrência destrutiva no `ConcurrentHashMap`.

---

### TASK-002: Rate Limit Store In-Memory
- **Objetivo:** Extração do controle de taxa de requisições por IP para porta desacoplada `RateLimitStore` e implementação `InMemoryRateLimitStore`.
- **Arquivos Tocados:** `RateLimitingFilter.java`, `RateLimitStore.java`, `InMemoryRateLimitStore.java`.
- **Status:** ✅ Concluído e auditado (PARECER-002 APROVADO).
- **Evidência:** Limite de 15 req/min para rotas críticas de autenticação e denúncia; 120 req/min global; headers `Retry-After` formatados.

---

### TASK-003: Purga de Placeholders e Design System no Frontend
- **Objetivo:** Remoção de mocks e placeholders de XP (`340/500`), temporadas e dias no painel do criador (`CreatorWorkspacePage.tsx`). Conversão de cores literais para tokens CSS `var(--mn-*)`.
- **Arquivos Tocados:** `frontend/src/pages/CreatorWorkspacePage.tsx`, `frontend/src/styles/global.css`, `frontend/src/components/ui/`.
- **Status:** ✅ Concluído e auditado (RELATORIO-003 / RELATORIO-004 FE).
- **Evidência:** `npm run build` aprovado em 2.02s (1640 módulos). Zero menção hardcoded de XP no workspace.

---

### TASK-004: Hardening de LGPD, Sessão, Cookie e Rate Limiting
- **Objetivo:** Resolver achados críticos de segurança identificados na auditoria:
  1. Revogação de sessões em memória no momento do delete de conta LGPD (`SessionStore.removeByUserId`).
  2. Anonimização de perfil do criador (`CreatorEntity`), remoção de binários de avatar do storage.
  3. Configuração de `SameSite=Lax` e `Secure` no cookie de sessão via `PlatformProperties`.
  4. Eliminação de registro duplicado de filtros (`FilterRegistrationBean#setEnabled(false)`).
  5. Desoneração de assets estáticos e storage no `RateLimitingFilter`.
- **Arquivos Tocados:** `UserProfileApplicationService.java`, `SessionService.java`, `SecurityConfig.java`, `RateLimitingFilter.java`, `PlatformProperties.java`, `LocalFileStorageService.java`.
- **Status:** ✅ Concluído (189 testes verdes).

---

### TASK-005: Regularização e Blindagem Final (Passes 15 e 16)
- **Objetivo:** Finalização do ciclo com Flyway V5 (`terms_accepted_at`, `birth_date`), validação de termos no cadastro, step-up 2FA em alteração de chave PIX (`PUT /api/creators/pix-key`), maioridade (18+) para monetização e despublicação de obras no esquecimento (`status = 'archived_lgpd'`).
- **Arquivos Tocados:** `V5__lgpd_consent_and_work_archival.sql`, `UserEntity.java`, `RegisterRequestDto.java`, `AuthApplicationService.java`, `CreatorApplicationService.java`, `CreatorController.java`, `UpdatePixKeyRequestDto.java`, `LocalFileStorageService.java`, `LoginPage.tsx`, `CreatorWorkspacePage.tsx`.
- **Status:** ✅ Concluído e verificado (189 testes verdes, 0 falhas).

---

### TASK-006: Revisão F1–F4, escopo editorial e Sobre nós (2026-10-19)
- **Objetivo:** conferir as anotações de Java/SQL/Docker, Clean Code e segurança contra o código real; revisar os bloqueios F1–F4; iniciar F5 com a página institucional do projeto.
- **Arquivos principais:** `frontend/src/pages/SobrePage.tsx`, `frontend/public/assets/about/`, `MonetizationServiceTest.java` e documentos canônicos existentes (`ROADMAP-FASES.md`, `AUDITORIA-ATUAL.md`, `PLANO_DE_FASES.md`). Referências antigas das skills foram alinhadas aos mesmos documentos, sem criar outro plano.
- **Resultado:** Sobre nós refeito com as duas fotos locais do MangaTeofilo e a transição circular adaptada para toque/teclado. A cópia conta a origem do MangaTeofilo/Kokuin, apresenta o criador e posiciona light novels como requisito em construção. Escopo de negócio esclarecido: sem loja, venda de mangá/capítulo ou produtos físicos, estoque e logística.
- **Evidência:** `npm.cmd run build` concluído (1644 módulos); `mvn -o test` → **254 testes, 0 falhas/erros**, incluindo arredondamento do split `HALF_UP`, rejeição de campos JSON extras e integrações Testcontainers com Docker real.
- **Estado preservado:** histórico anterior não foi apagado nem renumerado. F1–F4 seguem parciais por DNS/Google externo/OTP distribuído, referências de storage sem arquivos, CPF sentinela, checkout de doações/membros e Sandbox. F5 segue parcial pelos mocks em outras telas. Light novel ainda não tem modelo/leitor em prosa.

### TASK-007: Continuação F3–F6 e correção do estado real (2026-10-19)
- **Objetivo:** atender os itens pedidos de F3/F4/F5 e iniciar F6 sem sobrescrever o histórico anterior.
- **Arquivos principais:** `WorkEntity`, `ChapterEntity`, `WorkApplicationService`, `MercadoPagoService`, `MonetizationService`, `AuthApplicationService`, migrations V8–V10, telas do leitor/perfil/workspace e documentos canônicos existentes.
- **Resultado:** criado formato `MANGA`/`LIGHT_NOVEL` com capítulos `IMAGE_PAGES`/`PROSE`, sanitização de prosa e renderização dedicada; checkout de apoio idempotente e webhook vinculado à intent persistida; novos cadastros não gravam CPF sentinela; mocks limitados a DEV; 401 encerra sessão; exportação/exclusão não fingem sucesso e perfil não inventa preço/validade VIP.
- **Evidência:** `mvn -o -Dtest=WorkApplicationServiceTest,AuthApplicationServiceTest,MonetizationServiceTest,MercadoPagoServiceTest test` → **32 testes, 0 falhas/erros**; inclui teste de retry idempotente. Depois `mvn -o test` completo → **258 testes, 0 falhas/erros**, Testcontainers validou V1..V10. `npm.cmd run build` → TypeScript/Vite verde, 1644 módulos. Stack após `docker compose up -d --build backend`: backend healthy, Flyway V8/V9/V10 `success=true`, `GET /api/feed` HTTP 200.
- **Pendências honestas:** carga do leitor retornou 100/100 HTTP 404 porque páginas registradas não existem no storage; não é medição válida. Checkout de doação/membro ainda não tem teste de regressão próprio nem homologação Sandbox. F5 tem ocorrência de contraste `--mn-mute` sobre fundo claro (2.14:1) e falta passe global de teclado. F6: consentimento versionado, reaceite e auditoria ponta a ponta continuam abertos.
- **Preservação:** nenhuma migração anterior ou histórico foi reescrito; V8, V9 e V10 foram aplicadas sem remoção de volumes.

### TASK-008: F5/F7 pendências e avanço operacional F8 (2026-10-19)
- **Objetivo:** concluir o que é possível no passe F5/F7 e avançar F8 sem simular evidência ou alterar histórico anterior.
- **Resultado F8:** adapter de desafios OTP em Redis com operação atômica e store local condicionado ao ambiente; produção exige Redis para sessão, rate limit e OTP. Adicionados contadores de OTP/e-mail, logging estruturado sem segredos, regras Prometheus, script de backup/restore-check isolado e runbook operacional.
- **Evidência local:** 12 testes direcionados passaram (`Failures: 0, Errors: 0`, `BUILD SUCCESS`); parser do PowerShell e `docker compose config --quiet` passaram; `npm.cmd run build` passou (1647 módulos).
- **Pendências F5/F7:** passe visual/teclado não pôde ser realizado porque navegador local está desabilitado; CI workflow já atende `pull_request`, mas não existe execução remota e permissão GitHub disponível é read/pull, sem push.
- **Pendências F8:** Docker negou acesso e Redis não estava escutando; logo não houve teste operacional de Redis/backup/restore. Alertmanager, storage externo cifrado, SMTP autenticado/bounce, DPO e retenção dependem de decisões e credenciais externas.
- **Preservação:** entrada adicionada ao histórico existente; nenhuma tarefa anterior foi removida ou renumerada. Sem commit/push.

### TASK-009: UX e força mínima de senha (2026-10-19)
- **Objetivo:** melhorar o fluxo de senha com visibilidade sob demanda, feedback de força e rejeição server-side de senhas fracas.
- **Resultado:** componente `PasswordInput` é reutilizado em login, cadastro, confirmação e reset; botão de olho tem nome acessível e estado pressionado. Cadastro/reset mostram painel inline Fraca/Média/Forte, requisitos e orientação restante. Backend aceita novas senhas somente em nível Médio/Forte; login não aplica esse gate para preservar credenciais legadas. Unicode e espaços seguem aceitos como caracteres.
- **Evidência:** `PasswordPolicyTest` → **4 testes, 0 falhas/erros, BUILD SUCCESS**; `npm.cmd run build` → TypeScript/Vite verde, **1648 módulos**.
- **Pendente:** o teste de serviço para cadastro fraco foi acrescentado, porém `AuthApplicationServiceTest` não completou localmente devido ao attach do Mockito no Windows; execução limpa ainda necessária. A classificação é heurística, não uma base de senhas vazadas.
- **Próximas ações:** conforme a fila única do roadmap, confirmar a regressão em CI, depois passe global F5, execução PR F7 e provas operacionais F8 conforme permissões/infra disponíveis.

---

### TASK-010: Recuperação de senha, fases 13/14 e consolidação local (2026-10-20)
- **Objetivo:** revisar o fluxo de recuperação de conta, atualizar o plano mestre sem apagar o histórico e consolidar alterações em commits locais pequenos, sem push.
- **Resultado:** token de recuperação com hash persistido, TTL e origem configuráveis/validados, teste com relógio fixo, revogação de sessão e OTP pendente, e Dev Outbox local com link expirável apenas em `dev/test/local`. A Fase 13 registra DNS/provedor e Mercado Pago Sandbox como dependências externas; a Fase 14 registra o Compose local preparado, mas nenhuma VM/produção implantada.
- **Evidência:** testes de recuperação/controller/SMTP 17/17; suíte backend 284 testes, 0 falhas/erros e 12 ignorados por Docker inacessível; frontend build 1649 módulos. Compose local e Compose de produção passaram validação estática, com placeholders no último.
- **Commits:** migrations, auth, frontend, leitor F3, perfis/uploads, checkout, Compose/stores, CI e documentos foram gravados localmente em grupos; nenhum push/PR foi criado.
- **Pendências:** aplicar V12/V13 em Postgres real; recuperação ponta a ponta Mailpit e concorrência; DNS SPF/DKIM/DMARC; credenciais Sandbox + webhook público; acesso/decisões Oracle; execução CI remota e operação real de backup/restore.
- **Preservação:** alterações de outras áreas que não puderam ser isoladas com segurança permanecem no working tree; nenhum reset, limpeza destrutiva ou descarte foi executado.
