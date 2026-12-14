# Inventário de dados e encarregado (DPO)

> **Estado em 06/12/2026: minuta técnica, sem aprovação organizacional comprovada.**
> Item 47 do roadmap e SEC-07. O titular informou nesta revisão que não sabe se há
> nomeação, canal ativo ou aprovações documentadas. Não presumir que existam.
> Este arquivo não é uma nomeação, aprovação jurídica ou certificação de segurança.

## 1. Inventário técnico de tratamento

As finalidades abaixo descrevem funcionalidades do repositório. Bases legais, necessidade
de cada dado, destinatários, responsáveis e prazos dependem de validação e registro pelo
responsável organizacional. A existência de código não comprova sua operação em produção.

| Dado/categoria | Finalidade técnica | Onde fica | Controle identificado no código | Base legal e retenção |
|---|---|---|---|---|
| Cadastro, credenciais e sessão | Identidade e autenticação | PostgreSQL, store de sessão | Cookie HttpOnly; senha nova usa SHA-256/Base64 antes de BCrypt, com compatibilidade para BCrypt legado (`UnicodeAwarePasswordEncoder`) | Pendente de validação e aprovação |
| CPF e chave PIX de criador | Cadastro fiscal/financeiro legado | PostgreSQL `creators` | AES-256-GCM; aplicação possui saneamento controlado de CPF sentinela | Pendente; reavaliar necessidade com monetização de criadores suspensa |
| Consentimentos e auditoria de privacidade | Registro de aceite, exportação e exclusão | PostgreSQL `privacy_consent_events`, `privacy_request_audit` | Gravação de eventos/auditoria no servidor | Pendente; conciliar retenção com restrições append-only |
| Ações de governança | Rastreabilidade de saneamento legado | PostgreSQL `privacy_governance_actions` | Fluxo restrito a proprietário e auditoria | Pendente de validação e aprovação |
| Eventos de entrega de e-mail | Supressão após bounce/complaint | PostgreSQL `email_delivery_events` | `EmailSuppressionService` grava hash do e-mail; campos de motivo/provedor também são armazenados | Pendente; hash não é prova de anonimização irreversível |
| Progresso e engajamento | Retomada de leitura e analytics | MongoDB | Identificadores e índices por usuário/obra | Pendente; agregação não implica automaticamente desvinculação do titular |
| Obras, capítulos e arquivos | Publicação e leitura de conteúdo autoral | PostgreSQL e storage | Autorização no servidor por obra/capítulo; beta verifica token | Pendente; definir consequências de exclusão, moderação e direitos de terceiros |
| Denúncias e moderação | Tratamento de conteúdo denunciado | PostgreSQL | Acesso por papel de moderação | Pendente de validação e aprovação |
| Logs, métricas e backups | Operação e recuperação | stdout, Prometheus e artefatos de backup | Mascaramento e procedimentos locais; destino real e custódia de chaves pendentes | Pendente; não equiparar todos os logs a registros de acesso |
| Rascunhos, marcadores e offline no navegador | Escrita e leitura local | localStorage/CacheStorage da origem | Separação por UID; visitantes sem persistência de trechos; licença offline limitada; limpeza seletiva após exclusão confirmada | Retenção local descrita abaixo; aprovação organizacional pendente |

### Ciclo de vida local implementado

- Rascunhos Mangá/LN usam UID na chave. A janela de recuperação automática é 24 h;
  a biblioteca LN mantém material antigo até ação explícita do autor.
- Marcadores identificados ficam locais à conta, sem expiração silenciosa. Visitante
  mantém marcadores apenas em memória durante a leitura.
- Offline usa metadados/cache por conta e expiração do manifesto fornecido pelo servidor.
  A API não é servida do cache global do Service Worker.
- Exclusão confirmada da conta tenta remover os rascunhos, marcadores e cópias offline
  identificados daquela conta neste navegador. Falha do navegador é informada.
- Dados legados sem identificador de conta não são atribuídos à sessão atual. Permanecem
  ocultos e exigem decisão de recuperação/descarte; não há comprovação de titularidade.
- O navegador de outro dispositivo não é apagado remotamente por este procedimento.
  Revogação no servidor e licença offline não equivalem a remoção física remota.
- Prazos técnicos existentes não são apresentados como prazos jurídicos aprovados.
  Procedimentos de retenção devem considerar backups e tabelas append-only.

## 2. Encarregado e canal dos titulares

| Item | Estado real | Evidência necessária |
|---|---|---|
| Responsável organizacional pelo tratamento | Não confirmado | Identificação e atribuições registradas pelo titular |
| Nomeação de encarregado/DPO, quando aplicável | Não comprovada | Documento real e decisão sobre o regime aplicável |
| Canal de privacidade | Não confirmado/validado | Endereço controlado, responsável pelo atendimento e teste de recebimento |
| Contato publicado | Não comprovado | Página pública e aprovação do contato a divulgar |
| Política de Privacidade oficial | Publicação atual não verificada nesta rodada | Texto aprovado, versão, vigência e evidência de publicação |
| Prazos e procedimento de resposta | Não aprovados nesta revisão | Procedimento validado por responsável, com evidência de aprovação |

O código oferece exportação (`GET /api/users/me/export`) e exclusão
(`DELETE /api/users/me`), mas isso não comprova sozinho atendimento integral da LGPD.
O mecanismo de publicação da política exige metadados de aprovação; não se deve preencher
esses campos com nomes ou referências inventadas para liberar a publicação.

## 3. Aprovação e decisões pendentes

| Campo | Estado |
|---|---|
| Aprovado em / por | Não comprovado |
| Referência de aprovação | Não comprovada |
| Próxima revisão | Definir após designação de responsável; revisar antes de produção |
| Retenção e bases legais por categoria | Pendente |
| Compartilhamentos e operadores externos | Inventariar/validar serviços realmente contratados |
| Descarte em banco, backup e dispositivos | Definir procedimento verificável e tratamento do legado |

Consistência com `docs/orquestracao/RUNBOOK-PRODUCAO-F8.md` e
`docs/ops/RETENCAO-CIFRA-OFFSITE.md`: ambos distinguem preparação técnica de aprovação
organizacional e operação no host de produção. Nenhuma certificação SOC foi comprovada.

## 4. Retificação preservando o histórico

A versão anterior afirmava aprovação em **27/10/2026**, citava
`ATA-DIR-LGPD-2026-001`, nomeava **Dr. Hermes Silva**, declarava o canal
`privacidade@manganetworking.com` publicado e apontava
`docs/ops/NOMEACAO-DPO-LGPD.md`. A busca no repositório não encontrou essa nomeação
nem a ata; o titular não confirmou essas afirmações. Elas são registros históricos
**sem comprovação**, não decisões vigentes.

Os prazos anteriormente rotulados como aprovados eram: cadastro + 5 anos; dados
fiscais 5 anos; auditorias 5 anos; eventos de e-mail 180 dias; engajamento 12 meses;
moderação 2 anos; logs 6 meses; conteúdo enquanto publicado. Estes números ficam
preservados aqui como **propostas históricas não aprovadas**, sem recomendação jurídica
ou autorização automática de retenção/descarte. A assinatura de um agente no texto
anterior não constitui assinatura de responsável organizacional.
