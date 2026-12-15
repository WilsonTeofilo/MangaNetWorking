# AUDITORIA ATUAL — MangaNetWorking (Beta 2026)

## 14/12/2026 — Revisão de segurança e manutenção

Atualização de 15/12/2026. O [roadmap](ROADMAP-FASES.md) registra a validação das migrações V36–V38, o inventário local de mídia, a atualização do Vite e o restore isolado. Continuam abertos a classificação de arquivos legados, a auditoria de imagens na CI, a reabertura autenticada sem rede e as extrações restantes. A validação local de regras e alertas ainda exige evidência de entrega ao plantão em produção.

Revisão do código em `b750699`, com verificação do Nginx na stack local, auditoria npm e leitura das execuções reais do GitHub Actions. A SEC-08 mantém o aceite do cenário já testado com sessão aberta. O teste offline a partir de uma nova abertura do site continua separado.

| Ordem | Achado | Correção e critério de aceite |
|---|---|---|
| 1 · Corrigido localmente | **Segredos nos logs de leitura beta.** O Nginx ativo registra a linha completa da requisição. Um marcador inofensivo enviado à rota da SPA apareceu integralmente no log. A API de mídia também recebe o token no caminho. O log de exceção do Spring inclui a URI bruta. | Sanitizar as rotas no proxy e no backend, mantendo status, tempo e identificador da requisição. Validar com marcadores de teste em navegação, API e falhas. Verificar a exposição e a retenção de logs já existentes no ambiente aplicável. [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) |
| 2 · Corrigido e validado localmente | **Smoke remoto interrompido.** O workflow aponta para `./smoke_test_e2e.ps1`, mas o script está em `ops/scripts/`. Backend, compilação do frontend e Docker passaram. O job de frontend também omite Vitest. | Corrigir o caminho, rodar Vitest no job e exigir evidência remota do smoke 12/12. Execuções verificadas em [develop](https://github.com/WilsonTeofilo/MangaNetWorking/actions/runs/49351795214) e [main](https://github.com/WilsonTeofilo/MangaNetWorking/actions/runs/49351796518). |
| 3 · Parcialmente corrigido | **A autorização de mídia dependia do vínculo atual.** `ChapterFileAccessGuard` trata ausência de vínculo como arquivo público. `ChapterContentSupport` ignora arquivos já vinculados a outro capítulo e remove vínculos antes da limpeza física, que pode falhar. A revisão estática indica risco de visibilidade incorreta e exclusão de mídia ainda referenciada. | A V35 reserva o nome após remover o vínculo, e o guard bloqueia a leitura mesmo se restarem bytes no disco. O serviço rejeita nomes já vinculados a outro capítulo ou retirados. Restam a titularidade no upload e o inventário de arquivos legados sem registro. [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) |
| 4 · Alta | **Vite de desenvolvimento desatualizado.** Lockfile em 6.4.4 e `server.host: true`. A versão 6.4.5 corrige o alerta aplicável ao servidor de desenvolvimento. Router e Router DOM aparecem no lockfile sem import no app ou entrada no manifesto. | Atualizar Vite, regerar o lockfile sem os pacotes do router e validar instalação limpa, testes, build e auditoria. Adicionar verificação de dependências e imagens à CI. [Advisory do Vite](https://github.com/advisories/GHSA-8g5g-mxqh-grgj) |
| 5 · Alta | **Exclusão LGPD deixa identificador anterior.** `deleteUserAccountLgpd` troca nome e e-mail, mas preserva `username`. O perfil privado ainda devolve o username e a data de criação. A exclusão também altera disco, Redis e MongoDB na transação relacional, sem mecanismo persistente de reprocessamento visível nesse fluxo. | Desvincular o identificador anterior conforme política aprovada, limitar atributos públicos e tornar a limpeza entre sistemas idempotente e recuperável. Cobrir conta legada, sessão revogada, leitura pública, comentários e falhas parciais. |
| 6 · Média | **Offline após reabrir o site e descarte local.** `AuthProvider` inicia como visitante se a sessão não pode ser consultada e a navegação depende de buscar a ficha pela rede. `offlineStorage` filtra licenças vencidas, mas não expurga regularmente os bytes. | Testar abertura da PWA com a ficha fechada e fallback após falha de conexão. Se esse fluxo fizer parte da promessa de produto, usar um modo de leitura com identidade local limitada e licença válida. Expurgar vencidos e downloads incompletos, sem afetar cópias válidas da mesma conta. |
| 7 · Média | **Divisão de responsabilidades e remoção.** Serviço de capítulos concentra escrita, leitura, visibilidade, mídia e analytics. Serviço de perfil inclui preferências, biblioteca, exportação e exclusão. O hook do leitor mistura conteúdo offline, progresso, reações, navegação e anúncio. | Extrair por caso de uso conforme os testes forem adicionados. Priorizar política compartilhada de mídia e leitura e ciclo de exclusão. O overlay de demonstração de anúncios está desligado e pode sair quando a decisão sobre o fluxo real for tomada. Preservar ADRs, migrações e histórico. |
| 8 · Operação | **LGPD e SOC.** Inventário, scripts de restore e alertas existem. Há pendências registradas de aprovação, canal de privacidade, retenção, plantão e execução no host de produção. | Vincular controle a responsável, frequência, evidência e ação corretiva. Confirmar restore com RPO/RTO, alerta entregue e descarte verificável. [Guia da ANPD](https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/guia-vf.pdf) · [Critérios SOC 2 da AICPA](https://www.aicpa-cima.com/resources/download/get-description-criteria-for-your-organizations-soc-2-r-report) |

Validação de 15/12/2026 dos itens 1 e 2. Nginx recompilado e aprovado por `nginx -t`. Três requisições beta com marcador fictício ficaram mascaradas, com registro normal da rota de controle e ausência do marcador em caminho, query e Referer. O proxy mantém método, status, tempos e ID da requisição. O log de erros do Nginx usa nível crítico para evitar linhas brutas em falhas comuns de upstream. O Spring registra o tipo da exceção em rotas beta, com o caminho mascarado também na resposta.

O workflow chama `ops/scripts/smoke_test_e2e.ps1` via proxy na porta 5180 e executa Vitest. Validação local com 605 testes Maven sem falhas, 208 testes Vitest, build aprovado e smoke 12/12 no PowerShell 7. As evidências anteriores de falha remota ficam preservadas.

O npm reportou três entradas no grafo completo, duas altas associadas ao router e uma moderada do Vite. O resultado com `--omit=dev` foi zero. A inconsistência entre manifesto e lockfile entra na revisão da instalação limpa. Não foi feita validação de exploração, auditoria externa ou varredura completa do backend e das imagens.

## Atualização prioritária — 07/12/2026 (preserva evidências de 06/12)

Os quadros de novembro abaixo são históricos. As expressões “blindado” e “homologado” não encerram os achados desta revisão. Fila e critérios completos em `ROADMAP-FASES.md`, seção “Fila vigente — segurança primeiro”.

| Achado | Severidade | Estado atual |
|---|---|---|
| SEC-01 — autor retirava obra de suspensão enviando status editorial permitido; obra arquivada por LGPD também aceitava edição | Alta | ✅ Correção local no `WorkApplicationService.updateWork`, antes da mutação: suspensão impede mudança de status no fluxo do autor; arquivamento LGPD impede toda edição. 31 testes do serviço passaram; suíte completa 594/0/0/0, incluindo Testcontainers. Sem deploy. |
| SEC-02 — `useCreatorChaptersData.handleEditChapter` omitia `visibility` e ambos os editores assumiam `PUBLISHED` | Alta | ✅ Correção local: leitura atual prevalece sobre listagem; na ausência de visibilidade, inicia privado. Dez cenários carregamento→editor real→payload em Mangá/LN passaram (falhavam antes). Frontend 183/183 e build verdes; backend direcionado 42/0/0/0 e integral 596/0/0/0 confirma privacidade/ownership. Sem deploy. |
| SEC-03 — `ChapterFileAccessGuard.evaluate` não verificava status `DRAFT` da obra | Alta | ✅ Guard aplica a restrição da obra antes da visibilidade/data do capítulo; obra/status ausente falha fechada. Matriz unitária cobre 36 combinações de status, visitante/terceiro/autor/moderador e capítulo público/privado/agendado. Teste HTTP real confirma 200→403 sem bytes ao ocultar obra, nas rotas storage/uploads. Suíte 599/0/0/0, sem deploy. |
| SEC-04 — `BetaReaderApplicationService.readChapterWithToken` não bloqueava suspensão | Alta | ✅ Serviço verifica suspensão/LGPD em cada leitura e retorna 404 sem capítulo. Regressão falhava em SUSPENDED/PRIVATE; matriz de status/visibilidade e revogação passaram. HTTP real confirmou 200→404, sem conteúdo, e revogação efetiva. Suíte completa 602/0/0/0, `BUILD SUCCESS` (1 min 28 s). Sem deploy. Imagens continuam SEC-05. |
| SEC-05 — beta autoriza DTO, mas imagens usam storage comum e não recebem autorização do token | Alta funcional/controle de acesso | ✅ URLs beta dedicadas para páginas Mangá/ilustrações LN e autorização server-side por referência atual do capítulo a cada GET. Token inválido/revogado/de outro capítulo, arquivo sem vínculo e suspensão/LGPD recebem 404; expirado recebe 410. HTTP real comprova bytes, headers privados e storage comum ainda 403. Suíte 604/0/0/0, `BUILD SUCCESS` (1 min 32 s). Sem deploy/browser. |
| SEC-06 — marcadores locais guardam trechos por capítulo, sem escopo de conta | Média | ✅ Chaves v2 e reset por identidade; visitante em memória e legado oculto. Prova anterior 189 testes/build. Complemento de offline e exclusão descrito abaixo; browser integrado em SEC-08. |
| SEC-06 — cache offline e metadados globais no navegador | Alta | ✅ Cache/metadados v2 por conta e licença; blob só para referência válida. SW deixa toda API ir à rede; versão antiga compartilhada invalidada na ativação, caches v2 preservados. Leitor usa fallback apenas por falha de conexão, nunca após recusa HTTP, e revoga blobs no logout/expiração. Testes de serviço, hook e SW passaram; sem deploy/browser. |
| SEC-06 — exclusão de conta não limpa dados locais pertencentes à conta excluída | Média/LGPD | ✅ Limpeza seletiva após API confirmar exclusão, com preservação de outra conta/legado sem dono. Bloqueia novos downloads da conta excluída, espera os pendentes e remove cache/metadados/rascunhos/marcadores próprios. Falha local gera aviso distinto da confirmação do servidor. Prova de ordem da API, falha da API, corrida e falha de storage/cache. |
| SEC-07 — inventário registra aprovações/DPO e aponta nomeação inexistente; runbook registra decisões pendentes | Governança | 🟡 Documentos retificados e histórico preservado; rodapé corrigido para não anunciar DPO/canal como confirmados (regressão automatizada e conferência no navegador). Titular não confirmou nomeação/canal/aprovações. Continuam pendentes decisões e evidências externas; nenhuma certificação SOC foi comprovada. |
| SEC-08 — comprovação integrada da stack atual | Validação | ✅ Concluída localmente em 14/12/2026. Chrome com fuso de São Paulo e Service Worker ativo, na mesma aba com duas sessões de teste alternadas por cookie. A conta A recebeu licença local de 70 segundos e baixou um capítulo de 14 páginas. Sem rede, abriu o capítulo, voltou à ficha e reabriu. A conta B ficou sem acesso à cópia de A. De volta a A, o vencimento pelo relógio real removeu as páginas abertas e bloqueou nova leitura offline. O servidor recusou a renovação com HTTP 403. As duas contas descartáveis foram excluídas com HTTP 200. |

**SEC-08 — limites da evidência:** navegador real validou marcação de visitante 0→1→reload/reabertura→0 e rodapé atualizado. A tela interna de Service Workers foi bloqueada pela política da ferramenta; confirmação de ativação v9 veio do titular, não de inspeção automatizada privilegiada. O script de smoke foi corrigido para contratos atuais e particularidades do PowerShell 5 (multipart byte[], UTF-8, array JSON), aguarda 429 sem desativar proteção e limpa a própria conta autenticada em falha. Tentativas anteriores falharam e estão registradas no histórico/roadmap; somente a execução final com exit 0 conta como smoke 12/12. SMTP original restaurado. Pendência daquela rodada, concluída em 14/12/2026: cenário offline autenticado no navegador com conta QA elegível, sem promover usuários reais ou ativar monetização para o teste.

UX e integridade: autosave debounced sem flush na desmontagem, recuperação parcial dos metadados, aba Rascunhos inválida ao trocar para Mangá, seleção de tipo de Mangá posterior ao upload, CTA de agendamento por mera presença de data e redundância na navegação final do leitor. Ficam na fila UX-01..UX-08 para a próxima rodada. Não houve alteração visual nesta rodada.

**Evidência da SEC-01:** os dois novos casos de recusa falharam antes da correção por ausência da exceção esperada. Depois: `mvn -o -Dtest=WorkApplicationServiceTest test` → 31/0/0/0; `mvn -o test` → **Tests run: 594, Failures: 0, Errors: 0, Skipped: 0**, `BUILD SUCCESS` (1 min 32 s).

**Evidência da SEC-02:** `CreatorChapterEditPrivacy.test.ts` comprova dez cenários de Mangá/LN com API mockada e hooks reais; os dez falharam antes e passaram após a correção. Frontend completo: **183/183**, 37 arquivos; build verde. Backend direcionado 42/0/0/0 e completo **596 testes, 0 falhas, 0 erros, 0 ignorados**, `BUILD SUCCESS` (1 min 44 s), com Testcontainers reais. Sem rebuild/smoke da stack, browser autenticado ou produção; não se confunde teste de hooks com E2E visual. Próxima atividade: SEC-03.

---

## Registro histórico — novembro de 2026

> **Data:** 20/11/2026 · **Escopo:** working tree real (backend Spring Boot, frontend React, Docker, documentação).
> **Status de Verificação:**
> - Backend: `mvn test` → **475+ testes, 0 falhas, 0 erros** (82 suites, Testcontainers PostgreSQL 16.15 e MongoDB).
> - Frontend: `npx vitest run` → **63 testes, 11 arquivos, 0 falhas**. Bundle inicial otimizado em **109.55 kB** (-76%).
> - Histórico detalhado anterior (Outubro de 2026): arquivado em [historico/AUDITORIA-OUTUBRO-2026.md](file:///D:/Projetos/MangaTeofilo/docs/orquestracao/historico/AUDITORIA-OUTUBRO-2026.md).

---

## 1. Resumo Executivo do Beta

| Área | Status | Detalhes |
|---|---|---|
| **Segurança & Sessão** | ✅ Blindado | CSRF Origin Filter, timing-safe tokens, HSTS, CORS restrito, PBKDF2/BCrypt, HMAC-SHA256 OTP. |
| **Ciclo de Obras** | ✅ Homologado | Obras nascem em `DRAFT` e são promovidas a `ONGOING` na publicação do 1º capítulo. DRAFT visível apenas ao autor/admin. |
| **Leitura (Mangá + Prosa)** | ✅ Homologado | Leitor duplo (imagens e prosa estruturada em blocos). Telemetria e barra de progresso sincronizadas. |
| **Monetização / Pagamentos** | 🟡 Parcial | Fluxos de VIP, Doações e Apoio implementados; dependente de Sandbox externo para E2E final. |
| **Desempenho & Bundle** | ✅ Otimizado | Code-splitting com React.lazy, rotas administrativas isoladas, bundle de entrada 109 kB. |
| **Infraestrutura / Deploy** | 🟡 Pendente | Docker Compose pronto (local e prod); pendente provisionamento de VM OCI, DNS (SPF/DKIM) e SMTP prod. |

---

## 2. Pontos de Atenção & Tarefas em Execução

1. **Preço no Modal VIP (`TASK-128`)**: O `VipModal` precisa carregar o valor oficial na abertura para não exibir `—`.
2. **Inversão de Dependência (`TASK-129`)**: `MercadoPagoController` deve injetar `PaymentGatewayPort` em vez da classe concreta.
3. **Decomposição Anti-monólito (`TASK-131` / `TASK-132`)**:
   - `WorkCommentService.java` (extrair moderação e denúncias).
   - `ModerationBackofficePage.tsx` e purga de `XpBar.tsx` órfão.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
