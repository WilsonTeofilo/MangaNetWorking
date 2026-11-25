# TASK-131 — Anti-Monólito: Decomposição do WorkCommentService

## Contexto & Motivação
`WorkCommentService.java` acumulou 461 linhas e múltiplas responsabilidades:
1. Ciclo de vida de comentários e interação (criar, listar, editar, deletar, curtir).
2. Fluxo de denúncias e moderação administrativa (reportar comentário, listar denúncias pendentes, julgar denúncias com ações de moderação).

Isso viola o Princípio da Responsabilidade Única (SRP) e cria acoplamento entre o domínio do leitor e o backoffice de moderação.

## Objetivos
1. **Criar `CommentModerationService`:**
   - Mover os métodos de denúncia e moderação:
     - `reportComment(...)`
     - `listPendingReports(...)`
     - `moderateReport(...)`
   - Injetar neste novo serviço as dependências pertinentes (`CommentReportRepository`, `WorkCommentRepository`, etc.).
2. **Refatorar `WorkCommentService`:**
   - Manter apenas as responsabilidades de interação do leitor:
     - `listComments(...)`
     - `createComment(...)`
     - `editComment(...)`
     - `deleteComment(...)`
     - `toggleLike(...)`
3. **Ajustar Controllers:**
   - Atualizar `WorkController` e `ReportController` (ou os controllers que chamam esses métodos) para injetar o serviço correto.
4. **Testes:**
   - Garantir que `WorkCommentServiceTest` e quaisquer outros testes continuem 100% verdes no `mvn test`.

## Critérios de Aceite
- [ ] `CommentModerationService` criado em `com.manganetworking.service.work` (ou subpacote de moderação) com responsabilidade exclusiva sobre denúncias e moderação.
- [ ] `WorkCommentService` reduzido e focado nas interações de comentários.
- [ ] Nenhum método quebrado; controllers adaptados sem alteração de contratos HTTP externos.
- [ ] `mvn test` no backend executado com 0 falhas e 0 erros.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
