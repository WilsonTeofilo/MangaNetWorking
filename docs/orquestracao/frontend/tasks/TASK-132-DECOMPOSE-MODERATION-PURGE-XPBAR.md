# TASK-132 — Anti-Monólito: Decomposição de ModerationBackofficePage & Purga de XpBar

## Contexto & Motivação
1. `XpBar.tsx` é um componente legado órfão, que não é utilizado em nenhuma tela de produção da aplicação (estava presente apenas como resquício na página de showcase do design system).
2. `ModerationBackofficePage.tsx` (202 linhas) concentra cabeçalho, filtros, listagem tabular de denúncias e modais de ação em um único arquivo.

## Objetivos
1. **Purgar `XpBar.tsx`:**
   - Remover `frontend/src/components/ui/XpBar.tsx`.
   - Remover a referência/import de `XpBar` em `DesignSystemShowcasePage.tsx` (ou substituir por componente padrão do design system se necessário).
2. **Decompor `ModerationBackofficePage.tsx`:**
   - Extrair `ModerationReportsTable.tsx` para gerenciar a tabela de itens reportados e botões de ação.
   - Extrair `ModerationFilterBar.tsx` para os filtros e busca.
   - Manter a página principal focada apenas na orquestração de carregamento e estado global da moderação.
3. **Testes:**
   - Executar `npx vitest run` e `npm run build` para certificar ausência de erros de compilação ou imports quebrados.

## Critérios de Aceite
- [ ] `XpBar.tsx` deletado e sem referências quebradas no projeto.
- [ ] `ModerationBackofficePage.tsx` decomposto em componentes menores com responsabilidade clara.
- [ ] `npm run build` (tsc + vite) compila sem nenhum erro.
- [ ] `npx vitest run` passa 100% verde.

---
*Assinado por: Hermes (Tech Lead / Gerente / Arquiteto)*
